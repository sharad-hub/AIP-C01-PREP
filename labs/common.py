"""Shared settings and helpers for the AIP-C01 Bedrock labs."""
import json, os, pathlib
import boto3
from botocore.config import Config

# Region: AWS_REGION, then AWS_DEFAULT_REGION, then your CLI profile's region, else us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
# Cross-Region inference profile prefix must match the Region's geography
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")   # cross-Region inference profile
SMALL_MODEL = f"{GEO}.amazon.nova-micro-v1:0"
BIG_MODEL = f"{GEO}.amazon.nova-pro-v1:0"
EMBED_MODEL = "amazon.titan-embed-text-v2:0"

# adaptive retries = client-side rate limiting + exponential backoff with jitter
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)
rt = boto3.client("bedrock-runtime", config=CFG)          # inference: Converse, InvokeModel, ApplyGuardrail
bd = boto3.client("bedrock", config=CFG)                  # control plane: guardrails, profiles, jobs
ag = boto3.client("bedrock-agent", config=CFG)            # build: KBs, agents, prompts, flows
ar = boto3.client("bedrock-agent-runtime", config=CFG)    # run: Retrieve, RetrieveAndGenerate, InvokeAgent
ACCOUNT = boto3.client("sts", config=CFG).get_caller_identity()["Account"]

STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

def load(key, default=None):
    return json.loads(STATE.read_text()).get(key, default) if STATE.exists() else default

def ask(text, model=MODEL, system=None, **kw):
    """One-shot Converse call; returns the full response."""
    args = {"modelId": model, "messages": [{"role": "user", "content": [{"text": text}]}]}
    if system:
        args["system"] = [{"text": system}]
    args.update(kw)
    return rt.converse(**args)

def text_of(resp):
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])
