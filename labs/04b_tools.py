import json
from common import *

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
