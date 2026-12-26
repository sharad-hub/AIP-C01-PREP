"""16b_eval_family_v2.py - Lab 16b: the Bedrock Evaluations family and what each metric really measures.

Part 1  builds the 3 dataset formats Bedrock evaluation jobs expect (written to data/eval/):
          model_eval.jsonl            model evaluation (programmatic or LLM-as-a-judge)
          rag_retrieve_only.jsonl     RAG evaluation - retrieval only
          rag_retrieve_generate.jsonl RAG evaluation - retrieve and generate
Part 2  a MINI JUDGE on your laptop: 4 crafted RAG cases scored for context relevance, faithfulness,
        correctness and completeness, so you SEE why the metrics disagree.
Part 3  (--upload) copies the datasets to your KB bucket under eval/ for the console jobs in Lab 16b.

  python 16b_eval_family_v2.py             # parts 1 + 2
  python 16b_eval_family_v2.py --upload    # also part 3

Cost: 4 judge calls on Nova Pro (about 1 cent). The console evaluation jobs cost more (see the guide).
"""
import json, os, pathlib, sys
import boto3
from botocore.config import Config

REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
JUDGE = os.environ.get("JUDGE_MODEL", f"{GEO}.amazon.nova-pro-v1:0")
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)
rt = boto3.client("bedrock-runtime", config=CFG)

HERE = pathlib.Path(__file__).parent
EVAL = HERE / "data" / "eval"
STATE = HERE / "lab_state.json"
def load(key, default=None):
    return json.loads(STATE.read_text()).get(key, default) if STATE.exists() else default

# ------------------------------------------------------------------------------------------
# PART 1 - dataset formats
# ------------------------------------------------------------------------------------------
golden = [json.loads(l) for l in (EVAL / "eval_dataset.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]

# (a) Model evaluation: one JSON object per line. "referenceResponse" is the ground truth.
#     Programmatic jobs (accuracy / robustness / toxicity) and LLM-as-a-judge jobs both read this shape.
model_lines = [{"prompt": g["prompt"], "referenceResponse": g["referenceResponse"], "category": g.get("category", "")}
               for g in golden]

# (b) RAG evaluation: conversationTurns -> prompt.content[].text + referenceResponses[].content[].text
#     Retrieve-only and retrieve-and-generate jobs use the same shape. A reference answer is needed for
#     ground-truth metrics such as context coverage and correctness.
def turn(g):
    return {"conversationTurns": [{
        "prompt": {"content": [{"text": g["prompt"]}]},
        "referenceResponses": [{"content": [{"text": g["referenceResponse"]}]}]}]}
rag_lines = [turn(g) for g in golden]

files = {"model_eval.jsonl": model_lines, "rag_retrieve_only.jsonl": rag_lines, "rag_retrieve_generate.jsonl": rag_lines}
print("PART 1 - dataset formats written to data/eval/")
for name, lines in files.items():
    (EVAL / name).write_text("\n".join(json.dumps(x) for x in lines) + "\n", encoding="utf-8")
    print(f"\n  {name}  ({len(lines)} records). First record:\n    {json.dumps(lines[0])[:230]}")

# ------------------------------------------------------------------------------------------
# PART 2 - mini judge: why faithfulness != correctness
# ------------------------------------------------------------------------------------------
Q = "How many days of annual leave does a new employee get?"
REF = "New employees get 20 days of paid annual leave per year (25 after three years)."
GOOD_CTX = "New employees receive 20 days of paid annual leave per calendar year. After three full years the entitlement rises to 25 days."
OLD_CTX = "(2019 policy) New employees receive 18 days of paid annual leave per calendar year."
OFF_CTX = "Hotels: nightly cap of USD 220 in tier-1 cities and USD 150 elsewhere."
CASES = [
    ("1 Ideal RAG",                  GOOD_CTX, "New employees get 20 days per year, rising to 25 after three years.",
     "all high"),
    ("2 Right answer, NOT from docs", OFF_CTX, "New employees get 20 days of annual leave.",
     "correctness high, FAITHFULNESS low (not supported by the context), context relevance low -> retrieval problem"),
    ("3 Faithful to OUTDATED doc",   OLD_CTX,  "New employees get 18 days of annual leave.",
     "FAITHFULNESS high, CORRECTNESS low -> data/freshness problem, not a model problem"),
    ("4 Wrong chunk, honest refusal", OFF_CTX, "The documents don't say how many leave days new employees get.",
     "faithfulness high, context relevance low, completeness low -> fix retrieval (chunking, filters, reranking)"),
]
RUBRIC = """You are an evaluator for a RAG system. Score each metric from 0.0 to 1.0.
- context_relevance: is the CONTEXT relevant to the QUESTION?
- faithfulness: is every claim in the ANSWER supported by the CONTEXT? (ignore whether it is true in the world)
- correctness: does the ANSWER agree with the REFERENCE answer?
- completeness: does the ANSWER cover everything the REFERENCE contains?
Return ONLY JSON: {"context_relevance":x,"faithfulness":x,"correctness":x,"completeness":x,"reason":"one sentence"}"""

def judge(ctx, ans):
    msg = f"QUESTION: {Q}\nCONTEXT: {ctx}\nANSWER: {ans}\nREFERENCE: {REF}"
    r = rt.converse(modelId=JUDGE, system=[{"text": RUBRIC}], inferenceConfig={"maxTokens": 300, "temperature": 0},
                    messages=[{"role": "user", "content": [{"text": msg}]}])
    t = r["output"]["message"]["content"][0]["text"]
    return json.loads(t[t.find("{"): t.rfind("}") + 1])

if "--no-judge" not in sys.argv:
    print("\n" + "=" * 100 + f"\nPART 2 - mini judge ({JUDGE})   question: {Q}\n")
    print(f"  {'case':32} {'ctxRel':>6} {'faith':>6} {'correct':>7} {'complete':>8}")
    for name, ctx, ans, expect in CASES:
        s = judge(ctx, ans)
        print(f"  {name:32} {s['context_relevance']:6.2f} {s['faithfulness']:6.2f} {s['correctness']:7.2f} {s['completeness']:8.2f}")
        print(f"     answer : {ans}\n     expect : {expect}\n     judge  : {s.get('reason', '')}\n")
    print("""  Read it like the exam:
    low CONTEXT RELEVANCE / COVERAGE  -> retrieval is the problem (chunking, embeddings, filters, reranking, hybrid)
    low FAITHFULNESS                  -> the model adds facts not in the context (hallucination) -> grounding check, prompt
    low CORRECTNESS, high faithfulness-> the documents are wrong or stale -> fix data / re-sync the KB
    citation precision / coverage     -> are the cited chunks really the ones that support the answer?""")

# ------------------------------------------------------------------------------------------
# PART 3 - upload for the console jobs
# ------------------------------------------------------------------------------------------
if "--upload" in sys.argv:
    bucket = load("kb_bucket")
    if not bucket:
        raise SystemExit("No kb_bucket in lab_state.json (Lab 8). Upload data/eval/*.jsonl to any bucket you own.")
    s3 = boto3.client("s3", config=CFG)
    for name in files:
        s3.upload_file(str(EVAL / name), bucket, f"eval/{name}")
        print(f"  uploaded s3://{bucket}/eval/{name}")
    print(f"  Output location for the jobs: s3://{bucket}/eval-results/")
