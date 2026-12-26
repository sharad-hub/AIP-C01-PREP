import time
from common import *

# ~2,500 tokens of "policy handbook" (caching needs a minimum prefix size, ~1K tokens for Nova)
handbook = "\n".join(f"Rule {i}: Employees must follow procedure {i} for case type {i % 17}." for i in range(1, 260))
system = [{"text": "You answer questions using only this handbook:\n" + handbook},
          {"cachePoint": {"type": "default"}}]           # everything before this point is cached

for q in ["Which procedure applies to rule 42?", "What does rule 100 say?", "Summarise rule 7."]:
    t = time.time()
    r = rt.converse(modelId=MODEL, system=system, inferenceConfig={"maxTokens": 60},
                    messages=[{"role": "user", "content": [{"text": q}]}])
    u = r["usage"]
    print(f"{time.time()-t:.2f}s input={u['inputTokens']} cacheWrite={u.get('cacheWriteInputTokens', 0)} "
          f"cacheRead={u.get('cacheReadInputTokens', 0)}")
# 1st call writes the cache, later calls (within ~5 min) read it: cheaper and faster.
