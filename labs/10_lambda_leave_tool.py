import json

BALANCES = {"ZK-10001": 12, "ZK-10002": 3, "ZK-10003": 20}

def lambda_handler(event, context):
    params = {p["name"]: p["value"] for p in event.get("parameters", [])}
    emp = params.get("employee_id", "").upper()
    if emp in BALANCES:
        result = {"employee_id": emp, "remaining_days": BALANCES[emp]}
    else:
        result = {"error": f"No employee {emp}"}
    print(json.dumps({"function": event.get("function"), "params": params, "result": result}))  # CloudWatch
    return {
        "messageVersion": event.get("messageVersion", "1.0"),
        "response": {
            "actionGroup": event["actionGroup"],
            "function": event["function"],
            "functionResponse": {"responseBody": {"TEXT": {"body": json.dumps(result)}}},
        },
    }
