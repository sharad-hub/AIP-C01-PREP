"""09c_chunk_embed_v2.py - Lab 9c: parsing -> chunking -> embeddings -> search, on your laptop.

A tiny, transparent version of what a Bedrock Knowledge Base does during ingestion and retrieval:
  1. PARSE     read a document, clean it, keep structure (title, numbered sections)
  2. CHUNK     fixed-size + overlap  |  hierarchical (parent/child)  |  semantic  |  none
  3. EMBED     Amazon Titan Text Embeddings V2 -> one vector per chunk (dimensions 256/512/1024)
  4. SEARCH    embed the question, cosine similarity, top-k
  5. HIERARCHICAL: search the small CHILD chunks, return their big PARENT chunk to the model

  python 09c_chunk_embed_v2.py            # pauses between parts
  python 09c_chunk_embed_v2.py --auto

Uses only the 4 small files in data/kb. Cost: ~40 embedding calls of a few hundred tokens = far below 1 cent.
"""
import json, math, os, pathlib, re, sys, textwrap
import boto3
from botocore.config import Config

REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)
rt = boto3.client("bedrock-runtime", config=CFG)
EMBED_MODEL = "amazon.titan-embed-text-v2:0"
DATA = pathlib.Path(__file__).with_name("data") / "kb"
AUTO = "--auto" in sys.argv

def part(title, why=""):
    print("\n" + "=" * 100 + f"\n{title}")
    if why: print(textwrap.fill(why, 100))
    if not AUTO: input("  [Enter] to run ")

def tokens(text):
    """Rough token estimate: ~0.75 words per token for English (good enough to compare strategies)."""
    return round(len(text.split()) / 0.75)

_cache = {}
def embed(text, dims=512):
    key = (text, dims)
    if key not in _cache:
        body = json.dumps({"inputText": text, "dimensions": dims, "normalize": True})
        r = json.loads(rt.invoke_model(modelId=EMBED_MODEL, body=body)["body"].read())
        _cache[key] = r["embedding"]
    return _cache[key]

def cos(a, b):
    return sum(x * y for x, y in zip(a, b)) / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

# ---------------------------------------------------------------------------------------
part("1. PARSE - read, clean and keep structure",
     "A KB's default parser extracts text from .txt/.md/.html/.docx/.csv/.pdf. For PDFs with tables, charts "
     "or scanned pages you choose a FOUNDATION-MODEL parser or Bedrock Data Automation (multimodal) instead. "
     "Here we parse plain text and keep the numbered sections, plus the .metadata.json sidecar.")
docs = []
for f in sorted(DATA.glob("*.txt")):
    raw = f.read_text(encoding="utf-8")
    title, *rest = [l.strip() for l in raw.strip().splitlines() if l.strip()]
    sections = [s for s in rest if re.match(r"^\d+\.", s)] or rest
    meta = json.loads(f.with_name(f.name + ".metadata.json").read_text())["metadataAttributes"]
    docs.append({"file": f.name, "title": title, "sections": sections, "text": " ".join(rest), "meta": meta})
    print(f"  {f.name:28} title={title[:45]!r:48} sections={len(sections)}  ~{tokens(' '.join(rest))} tokens  meta={meta}")

# ---------------------------------------------------------------------------------------
def fixed(text, size=60, overlap=15):
    """FIXED-SIZE: windows of `size` words that overlap by `overlap` words (overlap keeps sentences that cross a cut)."""
    w = text.split(); out = []
    for i in range(0, len(w), size - overlap):
        out.append(" ".join(w[i:i + size]))
        if i + size >= len(w): break
    return out

def hierarchical(doc, parent_sections=3, child_words=30):
    """HIERARCHICAL: big PARENT chunks (here 3 sections) split into small CHILD chunks. Children are embedded."""
    parents = [" ".join(doc["sections"][i:i + parent_sections]) for i in range(0, len(doc["sections"]), parent_sections)]
    pairs = []
    for pi, p in enumerate(parents):
        for c in fixed(p, child_words, 5):
            pairs.append({"child": c, "parent": p, "pid": f"{doc['file']}#P{pi}"})
    return parents, pairs

def semantic(doc, threshold=0.55):
    """SEMANTIC: split into sentences, start a new chunk when the next sentence's meaning changes (low similarity)."""
    sents = [s for s in re.split(r"(?<=[.!?])\s+", doc["text"]) if s]
    chunks, cur = [], [sents[0]]
    for prev, s in zip(sents, sents[1:]):
        if cos(embed(prev, 256), embed(s, 256)) < threshold:
            chunks.append(" ".join(cur)); cur = []
        cur.append(s)
    chunks.append(" ".join(cur))
    return chunks

part("2. CHUNK - the same HR document, four strategies",
     "KB options: DEFAULT (~300 tokens, sentence-aware), FIXED-SIZE (max tokens + overlap %), HIERARCHICAL "
     "(parent e.g. 1500 / child 300 tokens + overlap), SEMANTIC (breakpoint threshold, buffer size), NONE (each "
     "file = one chunk; you pre-chunk), or a Lambda for custom chunking. Sizes here are tiny so you can read them.")
hr = next(d for d in docs if d["file"].startswith("hr_"))
print("\n  -- NONE (1 chunk = whole file):", f"~{tokens(hr['text'])} tokens")
fx = fixed(hr["text"])
print(f"\n  -- FIXED-SIZE 60 words, overlap 15 -> {len(fx)} chunks")
for i, c in enumerate(fx): print(f"     [{i}] ~{tokens(c):3} tok | {c[:70]}... ...{c[-35:]}")
print("     (look: the end of each chunk repeats at the start of the next = OVERLAP)")
parents, pairs = hierarchical(hr)
print(f"\n  -- HIERARCHICAL: {len(parents)} parents, {len(pairs)} children")
for p in parents: print(f"     PARENT ~{tokens(p):3} tok | {p[:80]}...")
for x in pairs[:4]: print(f"       child ~{tokens(x['child']):3} tok -> {x['pid']} | {x['child'][:60]}...")
sem = semantic(hr)
print(f"\n  -- SEMANTIC (split where meaning changes) -> {len(sem)} chunks")
for i, c in enumerate(sem): print(f"     [{i}] ~{tokens(c):3} tok | {c[:90]}...")

# ---------------------------------------------------------------------------------------
part("3. EMBED - one vector per chunk",
     "Titan Text Embeddings V2: up to 8,192 tokens in, vector of 256 / 512 / 1024 numbers out (normalize=true "
     "for cosine). Smaller dimensions = cheaper storage and faster search, slightly lower accuracy. The SAME "
     "model and dimensions must embed both the documents and the question.")
v = embed(fx[0])
print(f"  model {EMBED_MODEL}  dims={len(v)}  first 6 numbers: {[round(x, 4) for x in v[:6]]}")
for d in (256, 1024):
    print(f"  dimensions={d:4} -> vector length {len(embed(fx[0], d))}")
a, b, c = "How many vacation days do I get?", "What is my annual leave entitlement?", "How do I reset the Sweep X2?"
print(f"\n  Similar meaning, different words: cos({a!r}, {b!r}) = {cos(embed(a), embed(b)):.3f}")
print(f"  Different meaning:                cos({a!r}, {c!r}) = {cos(embed(a), embed(c)):.3f}")
print("  -> semantic search finds 'vacation' even though the document says 'annual leave'. Keyword search would not.")

# ---------------------------------------------------------------------------------------
part("4. SEARCH - fixed-size chunks across all 4 documents, with and without a metadata filter")
index = [{"text": ch, "file": d["file"], "meta": d["meta"], "vec": embed(ch)} for d in docs for ch in fixed(d["text"])]
print(f"  indexed {len(index)} chunks")
def search(q, k=3, dept=None):
    qv = embed(q)
    pool = [x for x in index if dept is None or x["meta"]["department"] == dept]
    return sorted(((cos(qv, x["vec"]), x) for x in pool), key=lambda t: -t[0])[:k]
for q, dept in [("How many vacation days do new staff get?", None), ("What is the limit?", None), ("What is the limit?", "finance")]:
    print(f"\n  Q: {q!r}  filter department={dept}")
    for s, x in search(q, dept=dept):
        print(f"     {s:.3f} {x['file']:28} {x['text'][:70]}...")
print("\n  'What is the limit?' is vague -> results from several departments. The metadata filter fixes it (Lab 9b).")

# ---------------------------------------------------------------------------------------
part("5. HIERARCHICAL retrieval - match small, answer big",
     "Small child chunks give PRECISE matching; the model then receives the whole PARENT for full context. "
     "Bedrock does this automatically for hierarchical chunking: Retrieve returns the parent text.")
q = "What happens to unused leave days at the end of the year?"
qv = embed(q)
best = max(pairs, key=lambda x: cos(qv, embed(x["child"])))
print(f"  Q: {q}\n  best CHILD  ({cos(qv, embed(best['child'])):.3f}): {best['child']}")
print(f"  returned PARENT ~{tokens(best['parent'])} tok: {best['parent'][:300]}...")
print("""
  Choosing a strategy (exam):
    short FAQ-style docs, one fact each ........ default / fixed-size (small chunks)
    long manuals, answers need surrounding text  HIERARCHICAL
    documents whose topics shift irregularly ... SEMANTIC (costs embedding calls at ingestion)
    you already split the data yourself ........ NONE  (or a Lambda for custom logic)
    answers cut in half at chunk borders ....... increase OVERLAP or chunk size
    tables / charts / scanned PDFs ............. FM parser or Bedrock Data Automation (parsing, not chunking!)
""")
