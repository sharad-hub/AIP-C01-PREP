"""04c_json_v2.py - standalone version of 04c_json.py (no common.py needed).
Run:  python 04c_json_v2.py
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

# --- Lab code ------------------------------------------------------------------
ticket_tool = {"tools": [{"toolSpec": {
    "name": "record_ticket",
    "description": "Record a structured support ticket.",
    "inputSchema": {"json": {"type": "object", "properties": {
        "product": {"type": "string"},
        "error_code": {"type": "string"},
        "severity": {"type": "string", "enum": ["low", "medium", "high"]},
        "summary": {"type": "string"}},
        "required": ["product", "severity", "summary"]}}}}],
    "toolChoice": {"tool": {"name": "record_ticket"}}}       # force this tool

email = ("Hi, my Zenko Sweep X2 stopped mid-clean again and shows E104. "
         "This is the third time this week and the warranty ends soon!")
r = rt.converse(modelId=MODEL, toolConfig=ticket_tool,
                messages=[{"role": "user", "content": [{"text": "Create a ticket from this email:\n" + email}]}])
for b in r["output"]["message"]["content"]:
    if "toolUse" in b:
        print(b["toolUse"]["input"])      # already a Python dict that matches the schema
