"""04b_tools_v2.py - standalone version of 04b_tools.py (no common.py needed).
Run:  python 04b_tools_v2.py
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

def text_of(resp):
    """The answer text is in resp["output"]["message"]["content"] - a list of blocks; join the text ones."""
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])

# --- Lab code ------------------------------------------------------------------
ORDERS = {"A-1001": {"status": "shipped", "eta": "2026-12-28", "carrier": "FastShip"},
          "A-1002": {"status": "processing", "eta": "2027-01-04", "carrier": None}}

TOOLS = {"tools": [{"toolSpec": {
    "name": "get_order_status",
    "description": "Look up the shipping status and ETA for a Zenko Labs order ID such as A-1001.",
    "inputSchema": {"json": {"type": "object",
                             "properties": {"order_id": {"type": "string", "description": "Order ID"}},
                             "required": ["order_id"]}}}}]}

messages = [{"role": "user", "content": [{"text": "Where are my orders A-1001 and A-1002?"}]}]
while True:
    r = rt.converse(modelId=MODEL, messages=messages, toolConfig=TOOLS, inferenceConfig={"maxTokens": 400})
    msg = r["output"]["message"]; messages.append(msg)
    if r["stopReason"] != "tool_use":
        print("FINAL:", text_of(r)); break
    results = []
    for block in msg["content"]:
        if "toolUse" in block:
            tu = block["toolUse"]
            print("model asked for tool:", tu["name"], tu["input"])
            data = ORDERS.get(tu["input"]["order_id"], {"error": "order not found"})
            results.append({"toolResult": {"toolUseId": tu["toolUseId"], "content": [{"json": data}]}})
    messages.append({"role": "user", "content": results})
