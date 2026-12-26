"""06_prompts_v2.py - standalone version of 06_prompts.py (no common.py needed).
Run:  python 06_prompts_v2.py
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
ag = boto3.client("bedrock-agent", config=CFG)            # BUILD: knowledge bases, agents, prompts, flows

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    """Store an ID in lab_state.json."""
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

def text_of(resp):
    """The answer text is in resp["output"]["message"]["content"] - a list of blocks; join the text ones."""
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])

# --- Lab code ------------------------------------------------------------------
p = ag.create_prompt(
    name="zenko-explainer",
    description="Explains a topic for a given audience",
    defaultVariant="v1",
    variants=[{
        "name": "v1",
        "templateType": "TEXT",
        "modelId": MODEL,
        "inferenceConfiguration": {"text": {"maxTokens": 250, "temperature": 0.2}},
        "templateConfiguration": {"text": {
            "text": "Explain {{topic}} to {{audience}} in at most 5 bullet points. Use plain language.",
            "inputVariables": [{"name": "topic"}, {"name": "audience"}]}}}])
pid = p["id"]; save("prompt_id", pid)
v = ag.create_prompt_version(promptIdentifier=pid, description="first release")
save("prompt_version_arn", v["arn"])
print("Prompt version ARN:", v["arn"])

# The version ARN is used as the modelId; variables are filled at call time
r = rt.converse(modelId=v["arn"],
                promptVariables={"topic": {"text": "guardrails"}, "audience": {"text": "a finance manager"}})
print(text_of(r))
