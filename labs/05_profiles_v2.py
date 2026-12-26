"""05_profiles_v2.py - standalone version of 05_profiles.py (no common.py needed).
Run:  python 05_profiles_v2.py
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

rt = boto3.client("bedrock-runtime", config=CFG)          # INFERENCE: Converse, ConverseStream, InvokeModel, ApplyGuardrail
bd = boto3.client("bedrock", config=CFG)                  # CONTROL PLANE: guardrails, inference profiles, jobs

ACCOUNT = boto3.client("sts", config=CFG).get_caller_identity()["Account"]   # your 12-digit account ID

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    """Store an ID in lab_state.json."""
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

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
src = f"arn:aws:bedrock:{REGION}:{ACCOUNT}:inference-profile/{MODEL}"
p = bd.create_inference_profile(
    inferenceProfileName="zenko-support-app",
    description="Per-application profile for cost tracking",
    modelSource={"copyFrom": src},
    tags=[{"key": "app", "value": "support-assistant"}, {"key": "team", "value": "cx"}])
arn = p["inferenceProfileArn"]; save("app_profile_arn", arn)
print("Application profile:", arn)

r = ask("One tip to reduce LLM cost?", model=arn, inferenceConfig={"maxTokens": 80})
print(text_of(r))
# Activate the 'app' and 'team' tags in Billing -> Cost allocation tags to see Bedrock cost per app in Cost Explorer.
