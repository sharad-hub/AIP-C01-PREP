"""Lab C11 - Lambda behind an AgentCore Gateway (paste this into the Lambda console).

Runtime: Python 3.12 · handler: lambda_function.lambda_handler

How Gateway calls a Lambda target:
  * event   = the tool's ARGUMENTS only, e.g. {"employee_id": "ZK-10001"}
  * context.client_context.custom["bedrockAgentCoreToolName"] = "<target-name>___<tool-name>"
One Lambda can therefore serve several tools: read the tool name, then branch.
"""
import json

LEAVE = {"ZK-10001": {"name": "Priya", "annual_left": 14, "sick_left": 8},
         "ZK-10002": {"name": "Arjun", "annual_left": 6, "sick_left": 10}}
HOTEL_CAP = {"new york": 220, "london": 220, "tokyo": 220, "singapore": 220}


def lambda_handler(event, context):
    tool = ""
    if context is not None and getattr(context, "client_context", None):
        tool = (context.client_context.custom or {}).get("bedrockAgentCoreToolName", "")
    tool = tool.split("___")[-1]          # drop the "<target>___" prefix
    print(json.dumps({"tool": tool, "event": event}))   # shows up in CloudWatch Logs

    if tool == "get_leave_balance":
        emp = str(event.get("employee_id", "")).upper()
        row = LEAVE.get(emp)
        if not row:
            return {"error": f"unknown employee {emp}"}
        return {"employee_id": emp, **row}

    if tool == "get_hotel_cap":
        city = str(event.get("city", "")).strip().lower()
        return {"city": city, "nightly_cap_usd": HOTEL_CAP.get(city, 150),
                "tier": "tier-1" if city in HOTEL_CAP else "other"}

    return {"error": f"unknown tool '{tool}'"}
