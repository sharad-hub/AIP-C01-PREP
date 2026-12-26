"""08b_save_ids_v2.py - standalone version of 08b_save_ids.py (no common.py needed).
Run:  python 08b_save_ids_v2.py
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

ag = boto3.client("bedrock-agent", config=CFG)            # BUILD: knowledge bases, agents, prompts, flows

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    """Store an ID in lab_state.json."""
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

# --- Lab code ------------------------------------------------------------------
kbs = ag.list_knowledge_bases()["knowledgeBaseSummaries"]
kb = next(k for k in kbs if k["name"] == "zenko-kb")
ds = ag.list_data_sources(knowledgeBaseId=kb["knowledgeBaseId"])["dataSourceSummaries"][0]
save("kb_id", kb["knowledgeBaseId"]); save("ds_id", ds["dataSourceId"])
print("KB", kb["knowledgeBaseId"], "DS", ds["dataSourceId"])
