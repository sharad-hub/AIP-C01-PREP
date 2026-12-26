from common import *

print("Account:", ACCOUNT, "Region:", REGION)
r = ask("Say hello to a new Bedrock learner in one sentence.")
print(text_of(r))
print("usage:", r["usage"], "| stopReason:", r["stopReason"], "| latencyMs:", r["metrics"]["latencyMs"])
