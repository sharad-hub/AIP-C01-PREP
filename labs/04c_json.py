from common import *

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
