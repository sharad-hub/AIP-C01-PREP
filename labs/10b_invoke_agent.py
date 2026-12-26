import sys, uuid
from common import *

AGENT_ID, ALIAS_ID = sys.argv[1], sys.argv[2]          # python 10b_invoke_agent.py AGENTID ALIASID
session = str(uuid.uuid4())
for q in ["What is the leave policy for new joiners?", "I'm ZK-10001 - how many days do I have left?"]:
    r = ar.invoke_agent(agentId=AGENT_ID, agentAliasId=ALIAS_ID, sessionId=session, inputText=q, enableTrace=True)
    answer = ""
    for ev in r["completion"]:
        if "chunk" in ev:
            answer += ev["chunk"]["bytes"].decode()
        elif "trace" in ev:
            orch = ev["trace"]["trace"].get("orchestrationTrace", {})
            if "rationale" in orch:
                print("  [reasoning]", orch["rationale"]["text"][:140])
            if "invocationInput" in orch:
                print("  [calls]", orch["invocationInput"].get("invocationType"))
    print(f"\nQ: {q}\nA: {answer}\n")
