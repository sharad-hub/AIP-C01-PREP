"""12c_memory_inspect_v2.py - look inside AgentCore Memory (what did the agent store?).

  python 12c_memory_inspect_v2.py priya <session-id>   -> short-term events of that conversation
  python 12c_memory_inspect_v2.py priya                -> long-term records for actor 'priya' (all sessions)
"""
import json, os, pathlib, re, sys
import boto3
from bedrock_agentcore.memory import MemoryClient

REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
yaml_text = pathlib.Path(__file__).with_name("agentcore").joinpath(".bedrock_agentcore.yaml").read_text()
MEMORY_ID = re.search(r"memory_id:\s*(\S+)", yaml_text).group(1)
mc = MemoryClient(region_name=REGION)

actor = sys.argv[1] if len(sys.argv) > 1 else "priya"
if len(sys.argv) > 2:                                    # ---- STM: raw events, oldest first
    session = sys.argv[2]
    events = mc.list_events(memory_id=MEMORY_ID, actor_id=actor, session_id=session)
    print(f"{len(events)} events for actor={actor} session={session}")
    for e in sorted(events, key=lambda e: e["eventTimestamp"]):
        for p in e.get("payload", []):
            if "conversational" not in p:
                continue                                 # blobs = Strands' own session/agent state
            role, raw = p["conversational"]["role"], p["conversational"]["content"]["text"]
            try:                                         # Strands stores each message as JSON
                parts = json.loads(raw)["message"]["content"]
            except Exception:
                parts = [{"text": raw}]
            for part in parts:
                if "text" in part:
                    txt = part["text"].split("</thinking>")[-1].strip() or "(thinking only)"
                    print(f"  {role:9} {txt[:110]}")
                elif "toolUse" in part:
                    print(f"  {role:9} [tool call] {part['toolUse']['name']}({json.dumps(part['toolUse']['input'])})")
                elif "toolResult" in part:
                    print(f"  {role:9} [tool result] {json.dumps(part['toolResult']['content'])[:90]}")
else:                                                    # ---- LTM: extracted records
    for ns in [f"/preferences/{actor}/", f"/facts/{actor}/"]:
        recs = mc.retrieve_memories(memory_id=MEMORY_ID, namespace=ns, query="everything about this user", top_k=10)
        print(f"{ns}  ({len(recs)} records)")
        for r in recs:
            print("   -", r["content"]["text"][:140])
    print("(Records appear ~1-2 minutes after the conversation; empty = no LTM strategy yet or not extracted yet.)")
