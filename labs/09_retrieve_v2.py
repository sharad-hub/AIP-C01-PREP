"""09_retrieve_v2.py - standalone version of 09_retrieve.py (no common.py needed).
Run:  python 09_retrieve_v2.py
"""
import json, os, pathlib
import boto3
from botocore.config import Config

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- Model IDs ----------------------------------------------------------------
# Many models are called through a *cross-Region inference profile*.
# Its ID starts with the geography of your Region: us. / eu. / apac.
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"

MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")   # default model for the labs

# --- SDK client configuration -----------------------------------------------
# retries "adaptive" = exponential backoff with jitter + client-side rate limiting (handles ThrottlingException)
# read_timeout 300 s so long generations are not cut off by the SDK
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

ar = boto3.client("bedrock-agent-runtime", config=CFG)    # RUN: Retrieve, RetrieveAndGenerate, InvokeAgent, InvokeFlow

ACCOUNT = boto3.client("sts", config=CFG).get_caller_identity()["Account"]   # your 12-digit account ID

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def load(key, default=None):
    """Read an ID saved by an earlier lab."""
    return json.loads(STATE.read_text()).get(key, default) if STATE.exists() else default

# --- Lab code ------------------------------------------------------------------
KB = load("kb_id")
MODEL_ARN = f"arn:aws:bedrock:{REGION}:{ACCOUNT}:inference-profile/{MODEL}"

def show(title, results):
    print(f"\n== {title}")
    for x in results:
        meta = x.get("metadata", {})
        print(f"  {x.get('score', 0):.3f} [{meta.get('department')}] {x['content']['text'][:90]!r}")

q = "What does error E104 mean and how do I fix it?"
# 1) plain semantic retrieval
r = ar.retrieve(knowledgeBaseId=KB, retrievalQuery={"text": q},
                retrievalConfiguration={"vectorSearchConfiguration": {"numberOfResults": 4}})
show("semantic top-4", r["retrievalResults"])

# 2) metadata filter (multi-tenant / department scoping pattern)
r = ar.retrieve(knowledgeBaseId=KB, retrievalQuery={"text": "How many leave days do I get?"},
                retrievalConfiguration={"vectorSearchConfiguration": {
                    "numberOfResults": 3, "filter": {"equals": {"key": "department", "value": "hr"}}}})
show("filtered to department=hr", r["retrievalResults"])

# 3) reranking: retrieve more, let a rerank model reorder
rerank_arn = f"arn:aws:bedrock:{REGION}::foundation-model/amazon.rerank-v1:0"
r = ar.retrieve(knowledgeBaseId=KB, retrievalQuery={"text": q},
                retrievalConfiguration={"vectorSearchConfiguration": {
                    "numberOfResults": 8,
                    "rerankingConfiguration": {"type": "BEDROCK_RERANKING_MODEL", "bedrockRerankingConfiguration": {
                        "modelConfiguration": {"modelArn": rerank_arn}, "numberOfRerankedResults": 3}}}})
show("after reranking", r["retrievalResults"])

# 4) RetrieveAndGenerate with citations + guardrail
gen = {"guardrailConfiguration": {"guardrailId": load("guardrail_id"), "guardrailVersion": load("guardrail_version")}}
r = ar.retrieve_and_generate(input={"text": "How long is the Sweep X2 battery covered, and how do I claim?"},
    retrieveAndGenerateConfiguration={"type": "KNOWLEDGE_BASE", "knowledgeBaseConfiguration": {
        "knowledgeBaseId": KB, "modelArn": MODEL_ARN, "generationConfiguration": gen}})
print("\n== RetrieveAndGenerate:\n", r["output"]["text"])
for c in r.get("citations", []):
    for ref in c["retrievedReferences"]:
        print("  cited:", ref["location"]["s3Location"]["uri"])

# 5) A question the documents do NOT answer -> the model should say it doesn't know
r = ar.retrieve_and_generate(input={"text": "What is Zenko Labs' share price?"},
    retrieveAndGenerateConfiguration={"type": "KNOWLEDGE_BASE", "knowledgeBaseConfiguration": {
        "knowledgeBaseId": KB, "modelArn": MODEL_ARN}})
print("\n== Unanswerable:", r["output"]["text"])
