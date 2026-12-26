"""04a_chat_v2.py - standalone version of 04a_chat.py (no common.py needed).
Run:  python 04a_chat_v2.py
"""
import json, os, pathlib
import boto3
from botocore.config import Config

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- Model IDs ----------------------------------------------------------------
# Many models are called through a *cross-Region inference profile*.
# Its ID starts with the geography of your Region: us. / eu. / apac.
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"

MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")   # default model for the labs

# --- SDK client configuration -----------------------------------------------
# retries "adaptive" = exponential backoff with jitter + client-side rate limiting (handles ThrottlingException)
# read_timeout 300 s so long generations are not cut off by the SDK
CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)

rt = boto3.client("bedrock-runtime", config=CFG)          # INFERENCE: Converse, ConverseStream, InvokeModel, ApplyGuardrail

def text_of(resp):
    """The answer text is in resp["output"]["message"]["content"] - a list of blocks; join the text ones."""
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])

# --- Lab code ------------------------------------------------------------------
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
