from common import *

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
