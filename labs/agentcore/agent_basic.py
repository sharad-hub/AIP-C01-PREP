import json, os
import boto3
from strands import Agent, tool
from strands.models import BedrockModel
from bedrock_agentcore.runtime import BedrockAgentCoreApp

app = BedrockAgentCoreApp()

BALANCES = {"ZK-10001": 12, "ZK-10002": 3}

@tool
def get_leave_balance(employee_id: str) -> str:
    """Return remaining annual leave days for a Zenko Labs employee ID like ZK-10001."""
    days = BALANCES.get(employee_id.upper())
    return json.dumps({"employee_id": employee_id, "remaining_days": days} if days is not None else {"error": "unknown id"})

@tool
def days_until(date_iso: str) -> int:
    """Number of days from today until the given ISO date (YYYY-MM-DD)."""
    from datetime import date
    return (date.fromisoformat(date_iso) - date.today()).days

# Region-aware model ID: us. / eu. / apac. cross-Region inference profile (AgentCore sets AWS_REGION for you)
REGION = os.environ.get("AWS_REGION") or boto3.session.Session().region_name or "us-west-2"
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"

agent = Agent(model=BedrockModel(model_id=f"{GEO}.amazon.nova-pro-v1:0", region_name=REGION),
              system_prompt="You are Zenko Labs' HR helper. Use tools for employee data and date maths. Be brief.",
              tools=[get_leave_balance, days_until])

@app.entrypoint
def invoke(payload):
    result = agent(payload.get("prompt", "Hello"))
    return {"result": str(result)}

if __name__ == "__main__":
    app.run()          # local server on http://localhost:8080
