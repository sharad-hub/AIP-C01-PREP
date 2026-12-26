"""12b_add_ltm_v2.py - turn on LONG-TERM memory for the Lab 12 agent.

The toolkit created the agent's memory as STM-only (raw conversation events). This adds two
built-in extraction strategies; AgentCore then reads new events in the background and writes
memory RECORDS into namespaces the agent searches (see retrieval_config in agentcore/agent.py):
    userPreferenceMemoryStrategy -> /preferences/{actorId}/   ("prefers aisle seats", "vegetarian")
    semanticMemoryStrategy       -> /facts/{actorId}/         ("employee ID is ZK-10001", "works in Pune")
(Other built-ins: summaryMemoryStrategy per session, episodic; or custom strategies with your own prompt/model.)
Run:  python 12b_add_ltm_v2.py      (takes ~1-3 minutes)
"""
import os, pathlib, re
import boto3
from bedrock_agentcore.memory import MemoryClient

REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# The memory ID is in the toolkit's config file (agentcore/.bedrock_agentcore.yaml -> memory: memory_id:)
yaml_text = pathlib.Path(__file__).with_name("agentcore").joinpath(".bedrock_agentcore.yaml").read_text()
MEMORY_ID = re.search(r"memory_id:\s*(\S+)", yaml_text).group(1)

mc = MemoryClient(region_name=REGION)
existing = [s.get("type") or s.get("strategyType") for s in mc.get_memory_strategies(MEMORY_ID)]
print("Memory", MEMORY_ID, "strategies now:", existing or "none (STM only)")

if "USER_PREFERENCE" not in existing:
    mc.add_user_preference_strategy_and_wait(MEMORY_ID, name="Preferences",
                                             namespace_templates=["/preferences/{actorId}/"])
    print("added userPreference strategy")
if "SEMANTIC" not in existing:
    mc.add_semantic_strategy_and_wait(MEMORY_ID, name="Facts", namespace_templates=["/facts/{actorId}/"])
    print("added semantic strategy")
print("strategies:", [(s.get("name"), s.get("type") or s.get("strategyType"), s.get("status"))
                      for s in mc.get_memory_strategies(MEMORY_ID)])
print("Done. Only events created FROM NOW ON are extracted into long-term records.")
