"""09b_rag_compare_v2.py - Lab 9b: Retrieve vs RetrieveAndGenerate, context metadata, guardrails, grounding.

Needs the Knowledge Base from Lab 8 (kb_id in lab_state.json) and, for part E/F, a guardrail with
contextual grounding (Lab 7 "guardrail_id" or Lab 7b "guardrail_ui_id").

  python 09b_rag_compare_v2.py            # run parts A-G, pausing between them
  python 09b_rag_compare_v2.py --auto     # no pauses

Cost: a few model calls on Nova Lite + retrieval -> about 1-2 cents.
"""
import json, os, pathlib, sys, textwrap
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

ar = boto3.client("bedrock-agent-runtime", config=CFG)   # Retrieve, RetrieveAndGenerate
rt = boto3.client("bedrock-runtime", config=CFG)         # Converse, ApplyGuardrail
ACCOUNT = boto3.client("sts", config=CFG).get_caller_identity()["Account"]
MODEL_ARN = f"arn:aws:bedrock:{REGION}:{ACCOUNT}:inference-profile/{MODEL}"

STATE = pathlib.Path(__file__).with_name("lab_state.json")
def load(key, default=None):
    return json.loads(STATE.read_text()).get(key, default) if STATE.exists() else default

KB = load("kb_id")
GID = load("guardrail_ui_id") or load("guardrail_id")
GVER = "DRAFT" if load("guardrail_ui_id") else load("guardrail_version", "DRAFT")
AUTO = "--auto" in sys.argv
if not KB:
    raise SystemExit("No kb_id in lab_state.json - finish Lab 8 first.")

def part(title, why):
    print("\n" + "=" * 100 + f"\n{title}\n" + textwrap.fill(why, 100))
    if not AUTO:
        input("  [Enter] to run ")

def chunks(results, n=90):
    for x in results:
        m = x.get("metadata", {})
        src = m.get("x-amz-bedrock-kb-source-uri", "").rsplit("/", 1)[-1]
        print(f"  score {x.get('score', 0):.3f} | dept={m.get('department')} year={m.get('year')} "
              f"type={m.get('doc_type')} | {src} | {x['content']['text'][:n]!r}")

def retrieve(q, n=3, flt=None, search=None):
    vs = {"numberOfResults": n}
    if flt: vs["filter"] = flt
    if search: vs["overrideSearchType"] = search
    return ar.retrieve(knowledgeBaseId=KB, retrievalQuery={"text": q},
                       retrievalConfiguration={"vectorSearchConfiguration": vs})["retrievalResults"]

def rag(q, gen=None, retr=None, session=None):
    kb = {"knowledgeBaseId": KB, "modelArn": MODEL_ARN}
    if gen: kb["generationConfiguration"] = gen
    if retr: kb["retrievalConfiguration"] = retr
    args = {"input": {"text": q}, "retrieveAndGenerateConfiguration": {"type": "KNOWLEDGE_BASE", "knowledgeBaseConfiguration": kb}}
    if session: args["sessionId"] = session
    return ar.retrieve_and_generate(**args)

Q = "How many days of annual leave do new employees get, and can I carry days over?"

# --------------------------------------------------------------------------------------
part("A. RETRIEVE ONLY - you get chunks + scores + metadata, NO answer",
     "Retrieve is the 'R' of RAG only. You decide what to do next: build your own prompt, use any model "
     "(even outside Bedrock), add your own guardrail, cache, rerank or show sources.")
res = retrieve(Q)
chunks(res)
print("  Note the metadata: your custom keys (department/year/doc_type from the .metadata.json files) "
      "plus system keys like x-amz-bedrock-kb-source-uri and x-amz-bedrock-kb-chunk-id.")

# --------------------------------------------------------------------------------------
part("B. CONTEXT METADATA FILTERS - scope retrieval BEFORE similarity ranking",
     "Each document has a sidecar <file>.metadata.json with metadataAttributes. A filter limits the search "
     "to matching chunks: multi-tenant isolation, department, date, document type. A wrong key returns "
     "zero results without any error.")
filters = {
    "equals department=hr":           {"equals": {"key": "department", "value": "hr"}},
    "in department [it, finance]":    {"in": {"key": "department", "value": ["it", "finance"]}},
    "andAll year>=2026 AND type=faq": {"andAll": [{"greaterThanOrEquals": {"key": "year", "value": 2026}},
                                                  {"equals": {"key": "doc_type", "value": "faq"}}]},
    "notEquals department=hr":        {"notEquals": {"key": "department", "value": "hr"}},
    "WRONG KEY dept=hr (silent!)":    {"equals": {"key": "dept", "value": "hr"}},
}
for name, f in filters.items():
    r = retrieve("What is the policy?", n=3, flt=f)
    print(f"\n -- {name}: {len(r)} result(s)")
    chunks(r, 60)

print("\n -- IMPLICIT filter: a model reads the question and builds the filter for you")
try:
    r = ar.retrieve(knowledgeBaseId=KB, retrievalQuery={"text": "What does the finance team say about hotel limits?"},
        retrievalConfiguration={"vectorSearchConfiguration": {"numberOfResults": 3, "implicitFilterConfiguration": {
            "modelArn": MODEL_ARN,
            "metadataAttributes": [{"key": "department", "type": "STRING",
                                    "description": "Owning team: hr, it, support or finance"}]}}})["retrievalResults"]
    chunks(r, 60)
except ClientError as e:
    print("  (implicit filtering not available with this model/Region:", e.response["Error"]["Code"], ")")

# --------------------------------------------------------------------------------------
part("C. RETRIEVE AND GENERATE - one call: retrieve + prompt + model + citations",
     "Bedrock retrieves, puts the chunks into its prompt template ($search_results$), calls the model and "
     "returns the answer with CITATIONS (which part of the answer came from which chunk).")
r = rag(Q)
print("  ANSWER:", r["output"]["text"])
for i, c in enumerate(r.get("citations", []), 1):
    part_txt = c["generatedResponsePart"]["textResponsePart"]["text"]
    for ref in c["retrievedReferences"]:
        print(f"  [{i}] '{part_txt[:60]}...' <- {ref['location']['s3Location']['uri'].rsplit('/', 1)[-1]} "
              f"(dept={ref.get('metadata', {}).get('department')})")
sid = r["sessionId"]
print("  sessionId:", sid, "-> pass it back for a follow-up; Bedrock keeps the conversation context.")
r2 = rag("And after three years?", session=sid)
print("  FOLLOW-UP 'And after three years?':", r2["output"]["text"])

# --------------------------------------------------------------------------------------
part("D. R&G with YOUR prompt template, a metadata filter and hybrid search",
     "promptTemplate must contain $search_results$ (and may use $query$). The filter and search type go in "
     "retrievalConfiguration. HYBRID = semantic + keyword (needs a vector store that supports it, e.g. OpenSearch; "
     "S3 Vectors falls back or rejects it).")
tmpl = ("You are the Zenko HR assistant. Answer ONLY from the search results. If they do not contain the answer, "
        "say 'Not in the HR documents.' Answer in at most 2 sentences.\n\nSearch results:\n$search_results$\n\n"
        "Question: $query$")
for search in ("HYBRID", None):
    try:
        retr = {"vectorSearchConfiguration": {"numberOfResults": 3,
                "filter": {"equals": {"key": "department", "value": "hr"}}}}
        if search: retr["vectorSearchConfiguration"]["overrideSearchType"] = search
        r = rag("Can I bring my dog to the office?", gen={"promptTemplate": {"textPromptTemplate": tmpl}}, retr=retr)
        print(f"  search={search or 'default'}  ANSWER: {r['output']['text']}")
        break
    except ClientError as e:
        print(f"  search={search}: {e.response['Error']['Code']} - {e.response['Error']['Message'][:120]} -> retrying without it")

# --------------------------------------------------------------------------------------
part("E. GUARDRAIL inside RetrieveAndGenerate (incl. contextual grounding)",
     "generationConfiguration.guardrailConfiguration applies the guardrail to the user input and the "
     "generated answer. With a contextual grounding policy, the retrieved chunks are the grounding source "
     "automatically. The response field guardrailAction = INTERVENED | NONE.")
if GID:
    g = {"guardrailConfiguration": {"guardrailId": GID, "guardrailVersion": GVER}}
    for q in [Q, "Is the Sweep X2 better than the Acmeclean robot?", "Email the leave policy to priya@example.com"]:
        try:
            r = rag(q, gen=g)
            print(f"\n  Q: {q}\n  guardrailAction={r.get('guardrailAction')}  ANSWER: {r['output']['text'][:220]}")
        except ClientError as e:
            print("  ", e.response["Error"]["Code"], e.response["Error"]["Message"][:150])
else:
    print("  No guardrail in lab_state.json - skip (do Lab 7 or 7b first).")

# --------------------------------------------------------------------------------------
part("F. RETRIEVE ONLY + your own generation + ApplyGuardrail grounding check",
     "The pattern when you need full control (any model, custom prompt, streaming UI): Retrieve -> build the "
     "prompt -> Converse -> ApplyGuardrail with qualifiers grounding_source (the chunks), query and "
     "guard_content (the answer). Block or flag the answer if it is not grounded.")
res = retrieve(Q, n=3)
context = "\n\n".join(x["content"]["text"] for x in res)
ans = rt.converse(modelId=MODEL, inferenceConfig={"maxTokens": 200, "temperature": 0},
    system=[{"text": "Answer only from the context. If the answer is not there, say you don't know."}],
    messages=[{"role": "user", "content": [{"text": f"Context:\n{context}\n\nQuestion: {Q}"}]}])
answer = ans["output"]["message"]["content"][0]["text"]
print("  MY ANSWER:", answer)
bad = "New employees get 40 days of leave and unlimited carry-over."
if GID:
    for label, text in (("model answer", answer), ("tampered answer", bad)):
        g = rt.apply_guardrail(guardrailIdentifier=GID, guardrailVersion=GVER, source="OUTPUT", content=[
            {"text": {"text": context, "qualifiers": ["grounding_source"]}},
            {"text": {"text": Q, "qualifiers": ["query"]}},
            {"text": {"text": text, "qualifiers": ["guard_content"]}}])
        scores = [f"{f['type']}={f['score']:.2f}/{f['threshold']}" for a in g["assessments"]
                  for f in a.get("contextualGroundingPolicy", {}).get("filters", [])]
        print(f"  {label:15}: action={g['action']}  {', '.join(scores) or '(no grounding policy on this guardrail)'}")

# --------------------------------------------------------------------------------------
part("G. SUMMARY - which API when?", "")
print("""
  Need                                                      Use
  -------------------------------------------------------   ------------------------------------------
  Chunks only, own prompt/model/UI, debug retrieval quality  Retrieve
  Fastest managed Q&A with citations + session memory       RetrieveAndGenerate
  Filter by tenant / department / date                      vectorSearchConfiguration.filter (metadata)
  Let a model derive the filter from the question           implicitFilterConfiguration
  Block hallucinated answers                                Guardrail contextual GROUNDING check
  Block answers that ignore the question                    Guardrail contextual RELEVANCE check
  Ask about docs not in a KB (one file, ad hoc)             R&G type=EXTERNAL_SOURCES (S3 or bytes)
  Evaluate retrieval alone vs the full answer               RAG evaluation: retrieve-only vs retrieve-and-generate (Lab 16b)
""")
