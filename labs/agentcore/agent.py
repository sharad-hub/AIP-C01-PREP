"""agentcore/agent.py - Zenko HR agent for AgentCore Runtime, with AgentCore Memory.

What's new compared with agent_basic.py (the first version you deployed):
  * The conversation is stored in AgentCore MEMORY, not just in the container's RAM.
      - short-term memory (STM): every user/assistant turn is saved as an "event" under (actor_id, session_id)
      - long-term memory (LTM): if the memory has strategies (12b_add_ltm_v2.py), AgentCore extracts
        facts/preferences in the background and this agent retrieves them for the same actor in ANY session.
  * actor_id   = who is talking   -> from the payload: {"prompt": "...", "user": "priya"}
    session_id = which conversation -> the runtime session ID (agentcore invoke --session-id ...)
  * BEDROCK_AGENTCORE_MEMORY_ID is set by the starter toolkit when it deploys the agent.
    Without it (e.g. plain local run without the env var) the agent still works, just without memory.
"""
import json, os
from datetime import date
import boto3
from strands import Agent, tool
from strands.models import BedrockModel
from bedrock_agentcore.runtime import BedrockAgentCoreApp

app = BedrockAgentCoreApp()

REGION = os.environ.get("AWS_REGION") or boto3.session.Session().region_name or "us-west-2"
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
MODEL_ID = f"{GEO}.amazon.nova-pro-v1:0"
MEMORY_ID = os.environ.get("BEDROCK_AGENTCORE_MEMORY_ID")

BALANCES = {"ZK-10001": 12, "ZK-10002": 3}

@tool
def get_leave_balance(employee_id: str) -> str:
    """Return remaining annual leave days for a Zenko Labs employee ID like ZK-10001."""
    days = BALANCES.get(employee_id.upper())
    return json.dumps({"employee_id": employee_id, "remaining_days": days} if days is not None else {"error": "unknown id"})

@tool
def days_until(date_iso: str) -> int:
    """Number of days from today until the given ISO date (YYYY-MM-DD)."""
    return (date.fromisoformat(date_iso) - date.today()).days

SYSTEM = ("You are Zenko Labs' HR helper. Use tools for employee data and date maths. "
          "Use what you remember about the user (name, employee ID, preferences) when it helps. Be brief.")

def memory_session_manager(actor_id, session_id):
    """Connects the Strands agent to AgentCore Memory. Returns None when no memory is configured."""
    if not MEMORY_ID:
        return None
    from bedrock_agentcore.memory.integrations.strands.config import AgentCoreMemoryConfig, RetrievalConfig
    from bedrock_agentcore.memory.integrations.strands.session_manager import AgentCoreMemorySessionManager
    cfg = AgentCoreMemoryConfig(
        memory_id=MEMORY_ID, actor_id=actor_id, session_id=session_id,
        # LTM namespaces written by the strategies in 12b_add_ltm_v2.py (empty until you add them - harmless)
        retrieval_config={"/preferences/{actorId}/": RetrievalConfig(top_k=5, relevance_score=0.3),
                          "/facts/{actorId}/": RetrievalConfig(top_k=5, relevance_score=0.3)})
    return AgentCoreMemorySessionManager(cfg, region_name=REGION)

AGENTS = {}   # one Strands agent per (actor, session) inside this microVM

def agent_for(actor_id, session_id):
    key = (actor_id, session_id)
    if key not in AGENTS:
        AGENTS[key] = Agent(model=BedrockModel(model_id=MODEL_ID, region_name=REGION),
                            system_prompt=SYSTEM, tools=[get_leave_balance, days_until],
                            session_manager=memory_session_manager(actor_id, session_id),
                            callback_handler=None)
    return AGENTS[key]

@app.entrypoint
def invoke(payload, context):
    actor_id = payload.get("user", "anonymous")
    session_id = (context.session_id if context else None) or "local-session"
    result = agent_for(actor_id, session_id)(payload.get("prompt", "Hello"))
    answer = str(result).split("</thinking>")[-1].strip()      # hide Nova's <thinking> block
    return {"result": answer, "actor_id": actor_id, "session_id": session_id, "memory": bool(MEMORY_ID)}

if __name__ == "__main__":
    app.run()          # local server on http://localhost:8080
