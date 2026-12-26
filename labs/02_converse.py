import json, time
from common import *

q = "In two sentences, what is Amazon Bedrock?"

# 1) Converse: one request shape for every model
r = ask(q, system="You are a concise AWS tutor.", inferenceConfig={"maxTokens": 200, "temperature": 0.2})
print("CONVERSE:", text_of(r))
print("  usage", r["usage"], "stop", r["stopReason"])

# 2) InvokeModel: the provider's NATIVE body (Nova format shown) - differs per model family
body = {
    "schemaVersion": "messages-v1",
    "system": [{"text": "You are a concise AWS tutor."}],
    "messages": [{"role": "user", "content": [{"text": q}]}],
    "inferenceConfig": {"maxTokens": 200, "temperature": 0.2},
}
raw = rt.invoke_model(modelId=MODEL, body=json.dumps(body))
out = json.loads(raw["body"].read())
print("\nINVOKEMODEL:", out["output"]["message"]["content"][0]["text"])
print("  usage", out["usage"])

# 3) Same question, three models: quality / latency / tokens
for m in (SMALL_MODEL, MODEL, BIG_MODEL):
    t = time.time()
    r = ask(q, model=m, inferenceConfig={"maxTokens": 200})
    print(f"\n{m}: {time.time()-t:.2f}s  out={r['usage']['outputTokens']} tokens\n  {text_of(r)[:160]}")

# 4) Truncation: stopReason == max_tokens
r = ask("List ten AWS AI services with one line each.", inferenceConfig={"maxTokens": 25})
print("\nTRUNCATED stopReason:", r["stopReason"])

# 5) Provider-specific settings that Converse does not standardise
r = ask(q, additionalModelRequestFields={"inferenceConfig": {"topK": 20}})
print("\nwith topK via additionalModelRequestFields:", r["stopReason"])
