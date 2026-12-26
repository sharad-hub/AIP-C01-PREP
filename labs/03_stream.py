import time
from common import *

msgs = [{"role": "user", "content": [{"text": "Explain vector embeddings to a new developer in about 150 words."}]}]

t0 = time.time(); first = None; meta = {}
resp = rt.converse_stream(modelId=MODEL, messages=msgs, inferenceConfig={"maxTokens": 400})
for ev in resp["stream"]:
    if "contentBlockDelta" in ev:
        if first is None:
            first = time.time() - t0
        print(ev["contentBlockDelta"]["delta"].get("text", ""), end="", flush=True)
    elif "metadata" in ev:
        meta = ev["metadata"]
total = time.time() - t0
print(f"\n\nTime to first token: {first:.2f}s | total: {total:.2f}s")
print("usage:", meta.get("usage"), "| output tokens/s:", round(meta["usage"]["outputTokens"] / total, 1))

# compare: non-streaming - the user sees nothing until 'total'
t0 = time.time(); ask(msgs[0]["content"][0]["text"], inferenceConfig={"maxTokens": 400})
print(f"Non-streaming wait before ANY text: {time.time()-t0:.2f}s")
