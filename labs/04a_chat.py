from common import *

history = []
def chat(user_text):
    history.append({"role": "user", "content": [{"text": user_text}]})
    r = rt.converse(modelId=MODEL, messages=history, system=[{"text": "You are Zenko Labs' helpful assistant."}],
                    inferenceConfig={"maxTokens": 200})
    history.append(r["output"]["message"])          # keep the assistant turn too
    print(f"You: {user_text}\nBot: {text_of(r)}\n  (input tokens now {r['usage']['inputTokens']})\n")

chat("My name is Priya and I work in the robotics team.")
chat("What is my name and team?")
chat("Suggest a short Slack status for me.")
# Watch inputTokens grow every turn -> long chats cost more and can hit the context window.
# Fixes: keep last N turns, summarise older turns, or use managed memory (AgentCore Memory, Lab 12).
