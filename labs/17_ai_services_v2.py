"""17_ai_services_v2.py - standalone version of 17_ai_services.py (no common.py needed).
Run:  python 17_ai_services_v2.py
"""
import json, os, pathlib
import boto3

# --- Region -----------------------------------------------------------------
# Order: AWS_REGION env var -> AWS_DEFAULT_REGION -> your CLI profile's region -> us-west-2
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")

# --- Lab code ------------------------------------------------------------------
comp = boto3.client("comprehend", region_name=REGION)
text = "Hi, I'm Priya Shah, phone +1 206 555 0100, card 4111 1111 1111 1111. My Sweep X2 shows E104."

pii = comp.detect_pii_entities(Text=text, LanguageCode="en")["Entities"]
print("PII:", [(e["Type"], text[e["BeginOffset"]:e["EndOffset"]], round(e["Score"], 2)) for e in pii])

redacted = text
for e in sorted(pii, key=lambda e: e["BeginOffset"], reverse=True):
    redacted = redacted[:e["BeginOffset"]] + f"[{e['Type']}]" + redacted[e["EndOffset"]:]
print("Redacted before sending to the FM:", redacted)

print("Entities:", [(e["Type"], e["Text"]) for e in comp.detect_entities(Text=text, LanguageCode="en")["Entities"]])
print("Sentiment:", comp.detect_sentiment(Text="This robot is useless, third failure this week!", LanguageCode="en")["Sentiment"])

tox = comp.detect_toxic_content(TextSegments=[{"Text": "You are a stupid machine"}], LanguageCode="en")
print("Toxicity:", tox["ResultList"][0]["Toxicity"])
