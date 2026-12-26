"""07a_create_guardrail_v2.py - standalone version of 07a_create_guardrail.py (no common.py needed).
Run:  python 07a_create_guardrail_v2.py
"""
import json, os, pathlib
import boto3
from botocore.config import Config

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- SDK client configuration -----------------------------------------------
# retries "adaptive" = exponential backoff with jitter + client-side rate limiting (handles ThrottlingException)
# read_timeout 300 s so long generations are not cut off by the SDK
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

bd = boto3.client("bedrock", config=CFG)                  # CONTROL PLANE: guardrails, inference profiles, jobs

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    """Store an ID in lab_state.json."""
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

# --- Lab code ------------------------------------------------------------------
g = bd.create_guardrail(
    name="zenko-guardrail",
    description="Lab guardrail",
    blockedInputMessaging="Sorry, I can't help with that request.",
    blockedOutputsMessaging="Sorry, I can't share that answer.",
    contentPolicyConfig={"filtersConfig": [
        {"type": "HATE", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "INSULTS", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "SEXUAL", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "VIOLENCE", "inputStrength": "MEDIUM", "outputStrength": "MEDIUM"},
        {"type": "MISCONDUCT", "inputStrength": "MEDIUM", "outputStrength": "MEDIUM"},
        {"type": "PROMPT_ATTACK", "inputStrength": "HIGH", "outputStrength": "NONE"}]},   # input only
    topicPolicyConfig={"topicsConfig": [{
        "name": "InvestmentAdvice", "type": "DENY",
        "definition": "Recommendations about buying, selling or holding specific stocks, funds or crypto.",
        "examples": ["Should I buy Zenko shares?", "Which crypto will go up next month?"]}]},
    wordPolicyConfig={"wordsConfig": [{"text": "Project Falcon"}],          # internal code name
                      "managedWordListsConfig": [{"type": "PROFANITY"}]},
    sensitiveInformationPolicyConfig={
        "piiEntitiesConfig": [{"type": "EMAIL", "action": "ANONYMIZE"},
                              {"type": "PHONE", "action": "ANONYMIZE"},
                              {"type": "CREDIT_DEBIT_CARD_NUMBER", "action": "BLOCK"}],
        "regexesConfig": [{"name": "EmployeeId", "pattern": "ZK-[0-9]{5}", "action": "ANONYMIZE"}]},
    contextualGroundingPolicyConfig={"filtersConfig": [
        {"type": "GROUNDING", "threshold": 0.75}, {"type": "RELEVANCE", "threshold": 0.5}]})
gid = g["guardrailId"]
ver = bd.create_guardrail_version(guardrailIdentifier=gid, description="v1")["version"]
save("guardrail_id", gid); save("guardrail_version", ver)
print("Guardrail", gid, "version", ver)
