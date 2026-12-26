"""99_cleanup_v2.py - standalone version of 99_cleanup.py (no common.py needed).
Run:  python 99_cleanup_v2.py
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
ag = boto3.client("bedrock-agent", config=CFG)            # BUILD: knowledge bases, agents, prompts, flows

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def load(key, default=None):
    """Read an ID saved by an earlier lab."""
    return json.loads(STATE.read_text()).get(key, default) if STATE.exists() else default

# --- Lab code ------------------------------------------------------------------
def attempt(label, fn):
    try:
        fn(); print("deleted", label)
    except Exception as e:
        print("skip", label, "-", type(e).__name__, str(e)[:80])

if load("guardrail_id"):
    attempt("guardrail", lambda: bd.delete_guardrail(guardrailIdentifier=load("guardrail_id")))
if load("guardrail_ui_id"):   # Lab 7b (console guardrail)
    attempt("guardrail (lab 7b)", lambda: bd.delete_guardrail(guardrailIdentifier=load("guardrail_ui_id")))
if load("prompt_id"):
    attempt("prompt", lambda: ag.delete_prompt(promptIdentifier=load("prompt_id")))
if load("prompt_e2e_id"):   # Lab 6b
    attempt("prompt (lab 6b)", lambda: ag.delete_prompt(promptIdentifier=load("prompt_e2e_id")))
if load("app_profile_arn"):
    attempt("application inference profile", lambda: bd.delete_inference_profile(inferenceProfileIdentifier=load("app_profile_arn")))
print("Now delete the console-created resources listed in the guide.")
