"""10b_invoke_agent_v2.py - standalone version of 10b_invoke_agent.py (no common.py needed).
Run:  python 10b_invoke_agent_v2.py <args>
"""
import json, os, pathlib
import boto3
from botocore.config import Config
import sys, uuid

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- SDK client configuration -----------------------------------------------
# retries "adaptive" = exponential backoff with jitter + client-side rate limiting (handles ThrottlingException)
# read_timeout 300 s so long generations are not cut off by the SDK
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

ar = boto3.client("bedrock-agent-runtime", config=CFG)    # RUN: Retrieve, RetrieveAndGenerate, InvokeAgent, InvokeFlow

# --- Lab code ------------------------------------------------------------------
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
