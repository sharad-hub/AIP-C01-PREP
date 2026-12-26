"""08_upload_docs_v2.py - standalone version of 08_upload_docs.py (no common.py needed).
Run:  python 08_upload_docs_v2.py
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

ACCOUNT = boto3.client("sts", config=CFG).get_caller_identity()["Account"]   # your 12-digit account ID

# --- Tiny state file -----------------------------------------------------------
# IDs created in one lab (guardrail ID, KB ID, ...) are saved here so later labs can reuse them.
STATE = pathlib.Path(__file__).with_name("lab_state.json")

def save(key, value):
    """Store an ID in lab_state.json."""
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

# --- Lab code ------------------------------------------------------------------
s3 = boto3.client("s3", region_name=REGION)
bucket = f"zenko-kb-{ACCOUNT}-{REGION}"
try:
    s3.create_bucket(Bucket=bucket, CreateBucketConfiguration={"LocationConstraint": REGION})
except s3.exceptions.BucketAlreadyOwnedByYou:
    pass
for f in pathlib.Path(__file__).parent.joinpath("data", "kb").iterdir():
    s3.upload_file(str(f), bucket, f"docs/{f.name}")
    print("uploaded", f.name)
save("kb_bucket", bucket)
print("Bucket:", bucket)
