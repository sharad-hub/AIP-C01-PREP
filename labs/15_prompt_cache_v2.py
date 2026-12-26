"""15_prompt_cache_v2.py - standalone version of 15_prompt_cache.py (no common.py needed).
Run:  python 15_prompt_cache_v2.py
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

# --- Lab code ------------------------------------------------------------------
# ~2,500 tokens of "policy handbook" (caching needs a minimum prefix size, ~1K tokens for Nova)
handbook = "\n".join(f"Rule {i}: Employees must follow procedure {i} for case type {i % 17}." for i in range(1, 260))
system = [{"text": "You answer questions using only this handbook:\n" + handbook},
          {"cachePoint": {"type": "default"}}]           # everything before this point is cached

for q in ["Which procedure applies to rule 42?", "What does rule 100 say?", "Summarise rule 7."]:
    t = time.time()
    r = rt.converse(modelId=MODEL, system=system, inferenceConfig={"maxTokens": 60},
                    messages=[{"role": "user", "content": [{"text": q}]}])
    u = r["usage"]
    print(f"{time.time()-t:.2f}s input={u['inputTokens']} cacheWrite={u.get('cacheWriteInputTokens', 0)} "
          f"cacheRead={u.get('cacheReadInputTokens', 0)}")
# 1st call writes the cache, later calls (within ~5 min) read it: cheaper and faster.
