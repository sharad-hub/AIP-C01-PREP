"""03_stream_v2.py - standalone version of 03_stream.py (no common.py needed).
Run:  python 03_stream_v2.py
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

# --- Lab code ------------------------------------------------------------------
msgs = [{"role": "user", "content": [{"text": "Explain vector embeddings to a new developer in about 150 words."}]}]

t0 = time.time(); first = None; meta = {}
resp = rt.converse_stream(modelId=MODEL, messages=msgs, inferenceConfig={"maxTokens": 400})
for ev in resp["stream"]:
    if "contentBlockDelta" in ev:
        if first is None:
            first = time.time() - t0
        print(ev["contentBlockDelta"]["delta"].get("text", ""), end="", flush=True)
    elif "metadata" in ev:
        meta = ev["metadata"]
total = time.time() - t0
print(f"\n\nTime to first token: {first:.2f}s | total: {total:.2f}s")
print("usage:", meta.get("usage"), "| output tokens/s:", round(meta["usage"]["outputTokens"] / total, 1))

# compare: non-streaming - the user sees nothing until 'total'
t0 = time.time(); ask(msgs[0]["content"][0]["text"], inferenceConfig={"maxTokens": 400})
print(f"Non-streaming wait before ANY text: {time.time()-t0:.2f}s")
