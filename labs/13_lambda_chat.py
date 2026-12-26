import json, os, boto3

rt = boto3.client("bedrock-runtime")
MODEL = os.environ["MODEL_ID"]
GUARD = {"guardrailIdentifier": os.environ["GUARDRAIL_ID"], "guardrailVersion": os.environ["GUARDRAIL_VERSION"]}

def lambda_handler(event, context):
    body = json.loads(event.get("body") or "{}")
    question = (body.get("question") or "").strip()[:2000]          # input size limit
    if not question:
        return {"statusCode": 400, "body": json.dumps({"error": "question is required"})}
    r = rt.converse(modelId=MODEL,
                    system=[{"text": "You are Zenko Labs' support assistant. Be brief and factual."}],
                    messages=[{"role": "user", "content": [{"text": question}]}],
                    inferenceConfig={"maxTokens": 300, "temperature": 0.2},
                    guardrailConfig=GUARD,
                    requestMetadata={"app": "zenko-chat", "route": "faq"})     # shows up in invocation logs
    text = "".join(b.get("text", "") for b in r["output"]["message"]["content"])
    print(json.dumps({"usage": r["usage"], "stop": r["stopReason"], "latencyMs": r["metrics"]["latencyMs"]}))
    return {"statusCode": 200, "headers": {"content-type": "application/json"},
            "body": json.dumps({"answer": text, "stopReason": r["stopReason"], "usage": r["usage"]})}
