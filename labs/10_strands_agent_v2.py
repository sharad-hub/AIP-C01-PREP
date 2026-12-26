"""10_strands_agent_v2.py - Lab 10 replacement: the same HR agent, built with Strands instead of Bedrock Agents (classic).

Why: Bedrock Agents (classic) is closed to new customers from 30 July 2026, so a new account cannot create one.
This script rebuilds the classic agent's parts in ~60 lines of code and runs it on your laptop:

    Bedrock Agents (classic)             ->  here (Strands)
    -----------------------------------------------------------------------------
    Agent instructions                   ->  system_prompt
    Foundation model                     ->  BedrockModel(model_id=...)
    Action group + Lambda function       ->  @tool get_leave_balance (same logic as 10_lambda_leave_tool.py)
    Attached knowledge base              ->  @tool search_policies (calls bedrock-agent-runtime Retrieve on zenko-kb)
    Guardrail on the agent               ->  ApplyGuardrail on the user's message (INPUT) and the final answer (OUTPUT)
    Session memory (sessionId)           ->  the Agent object keeps the conversation (agent.messages)
    Orchestration / trace                ->  Strands' agent loop: model -> tool call -> result -> model ...

Lab 12 deploys this kind of agent to AgentCore Runtime (managed hosting).

Needs: Lab 7 (guardrail) and Lab 8 (kb_id in lab_state.json).   pip install strands-agents
Run:   python 10_strands_agent_v2.py          (scripted demo)
       python 10_strands_agent_v2.py -i       (chat with it; empty line quits)
"""
import json, os, pathlib, sys
import boto3
from strands import Agent, tool
from strands.models import BedrockModel

# --- Region and model ------------------------------------------------------------
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-pro-v1:0")   # Pro follows tool instructions better than Lite

# --- IDs from earlier labs ---------------------------------------------------------
STATE = pathlib.Path(__file__).with_name("lab_state.json")
state = json.loads(STATE.read_text()) if STATE.exists() else {}
KB_ID = state.get("kb_id") or sys.exit("No kb_id in lab_state.json - finish Lab 8 (08b_save_ids_v2.py) first.")
GID, GV = state.get("guardrail_id"), state.get("guardrail_version")

kb_rt = boto3.client("bedrock-agent-runtime", region_name=REGION)   # Retrieve / RetrieveAndGenerate
rt = boto3.client("bedrock-runtime", region_name=REGION)            # ApplyGuardrail

# --- Tool 1: the "action group" ------------------------------------------------------
# In classic Agents this was a Lambda + function schema. Here the docstring and type hints ARE the schema:
# Strands sends them to the model as the tool's description and input JSON schema.
BALANCES = {"ZK-10001": 12, "ZK-10002": 3, "ZK-10003": 20}

@tool
def get_leave_balance(employee_id: str) -> str:
    """Return the remaining annual leave days for a Zenko Labs employee ID such as ZK-10001."""
    emp = employee_id.strip().upper()
    print(f"    [tool] get_leave_balance({emp})")
    return json.dumps({"employee_id": emp, "remaining_days": BALANCES[emp]} if emp in BALANCES
                      else {"error": f"No employee {emp}"})

# --- Tool 2: the "attached knowledge base" -----------------------------------------
@tool
def search_policies(query: str) -> str:
    """Search Zenko Labs policy documents (HR leave, travel expenses, IT security, Sweep X2 product FAQ).
    Use it for any question about company rules or the product. Returns text passages with their source file."""
    print(f"    [tool] search_policies({query!r})")
    r = kb_rt.retrieve(knowledgeBaseId=KB_ID, retrievalQuery={"text": query},
                       retrievalConfiguration={"vectorSearchConfiguration": {"numberOfResults": 3}})
    hits = [{"source": h["location"]["s3Location"]["uri"].rsplit("/", 1)[-1],
             "score": round(h.get("score", 0), 3),
             "text": h["content"]["text"]} for h in r["retrievalResults"]]
    return json.dumps(hits)

# --- Guardrail at the edges -------------------------------------------------------------
# Why not BedrockModel(guardrail_id=...)? That checks EVERY model call inside the agent loop, including
# the tool calls. Your Lab 7 guardrail anonymizes employee IDs (ZK-#####) in model output, so it intervenes
# when the model writes get_leave_balance("ZK-10002") and the tool never runs.
# Lesson: check the user's message going in and the final answer going out, not the internal steps.
def guard(text, source):
    """Returns (allowed, text). INPUT: blocks denied topics / prompt attacks. OUTPUT: also masks PII."""
    if not GID:
        return True, text
    r = rt.apply_guardrail(guardrailIdentifier=GID, guardrailVersion=GV, source=source,
                           content=[{"text": {"text": text}}])
    if r["action"] == "NONE":
        return True, text
    out = r["outputs"][0]["text"] if r["outputs"] else ""
    blocked = any(v.get("action") == "BLOCKED" for a in r["assessments"] for pol, body in a.items()
                  if pol.endswith("Policy") for lst in body.values() for v in lst)
    return (not blocked), out

# --- Model and agent ------------------------------------------------------------------
agent = Agent(
    model=BedrockModel(model_id=MODEL, region_name=REGION, temperature=0.2, max_tokens=600),
    system_prompt=("You are Zenko Labs' HR helper. Use get_leave_balance for an employee's remaining leave. "
                   "Use search_policies for any company policy or product question and name the source file. "
                   "If the documents do not contain the answer, say so. Be brief."),
    tools=[get_leave_balance, search_policies],
    callback_handler=None,        # don't stream tokens to the console; we print the final answer
)

def chat(text):
    print(f"\n> {text}")
    ok, msg = guard(text, "INPUT")
    if not ok:                                    # blocked before the agent (and the model) ever sees it
        print(f"  {msg}\n  (blocked by guardrail on INPUT - no model call)")
        return
    result = agent(text)
    answer = str(result).strip()
    # Nova sometimes includes its reasoning in <thinking> tags - hide it for readability
    if "</thinking>" in answer:
        answer = answer.split("</thinking>")[-1].strip()
    ok, answer = guard(answer, "OUTPUT")          # masks emails/phones/employee IDs in the final answer
    print(f"  {answer}")
    u = result.metrics.accumulated_usage
    print(f"  (stop={result.stop_reason}, model calls={result.metrics.cycle_count}, "
          f"tokens in/out={u['inputTokens']}/{u['outputTokens']})")

if "-i" in sys.argv:
    print(f"Chatting with the agent ({MODEL}, {REGION}). Empty line quits.")
    while (t := input("> ").strip()):
        chat(t)
else:
    print(f"Model {MODEL} | Region {REGION} | KB {KB_ID} | guardrail {GID or 'none'}")
    chat("How many leave days does ZK-10002 have left?")                       # action-group tool
    chat("How many days of annual leave do new employees get?")                # knowledge-base tool
    chat("And how many does ZK-10001 have? Is that more than a new employee gets?")  # memory + both tools
    chat("Should I buy Zenko shares before the earnings call?")                 # guardrail (denied topic)
