"""02_converse_v2.py - standalone version of 02_converse.py (no common.py needed).
Run:  python 02_converse_v2.py
"""
import json, os, pathlib
import boto3
from botocore.config import Config
import time

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- Model IDs ----------------------------------------------------------------
# Many models are called through a *cross-Region inference profile*.
# Its ID starts with the geography of your Region: us. / eu. / apac.
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"

MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")   # default model for the labs
SMALL_MODEL = f"{GEO}.amazon.nova-micro-v1:0"    # cheapest / fastest, text only
BIG_MODEL = f"{GEO}.amazon.nova-pro-v1:0"        # more capable, more expensive

# --- SDK client configuration -----------------------------------------------
# retries "adaptive" = exponential backoff with jitter + client-side rate limiting (handles ThrottlingException)
# read_timeout 300 s so long generations are not cut off by the SDK
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

rt = boto3.client("bedrock-runtime", config=CFG)          # INFERENCE: Converse, ConverseStream, InvokeModel, ApplyGuardrail

def ask(text, model=MODEL, system=None, **kw):
    """One-shot Converse call.
    messages = list of turns; each turn has a role (user/assistant) and content blocks ({"text": ...}).
    system   = optional system prompt (role, rules, tone).
    **kw     = any other Converse parameter, e.g. inferenceConfig={"maxTokens": 200, "temperature": 0.2},
               guardrailConfig={...}, toolConfig={...}, additionalModelRequestFields={...}
    """
    args = {"modelId": model, "messages": [{"role": "user", "content": [{"text": text}]}]}
    if system:
        args["system"] = [{"text": system}]
    args.update(kw)
    return rt.converse(**args)

def text_of(resp):
    """The answer text is in resp["output"]["message"]["content"] - a list of blocks; join the text ones."""
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])

# --- Lab code ------------------------------------------------------------------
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
