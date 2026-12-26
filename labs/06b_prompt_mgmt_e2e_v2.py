"""06b_prompt_mgmt_e2e_v2.py - Lab 6b: Prompt Management end to end (standalone, no common.py).

Concept being proven
--------------------
  Call Converse with  modelId = the PROMPT VERSION ARN  and pass values in  promptVariables.
  The model, system prompt and inference settings come FROM THE PROMPT VERSION, so the app
  carries no prompt text. A chat app can still append extra `messages`.
  -> "The prompt ARN goes where the model ID usually goes."

Steps (press Enter between steps; add --auto to run straight through)
  1  Create a managed prompt (CHAT template, 3 variables, 2 variants)     -> DRAFT
  2  Look at what Bedrock stored (model, settings, variables, variants)
  3  Create version 1 (immutable)                                          -> ...:prompt/ID:1
  4  App call #1: Converse(modelId=<version ARN>, promptVariables=...)    -> no system / model / settings in code
  5  Same version, different values (another plant, German)               -> one prompt, many requests
  6  Chat app: append extra messages after the prompt's own messages
  7  The rules: system / inferenceConfig are REJECTED with a prompt ARN
  8  Edit the draft -> version 2; call v1 and v2 side by side              -> v1 never changes (rollback = use v1 ARN)
  9  Variants: what they are for (compare in the console, then version the winner)
 10  Clean up (delete the prompt)

Run:   python 06b_prompt_mgmt_e2e_v2.py            (interactive)
       python 06b_prompt_mgmt_e2e_v2.py --auto     (no pauses)
       python 06b_prompt_mgmt_e2e_v2.py --cleanup  (only delete the prompt this lab created)
Cost:  a few Nova Lite calls (well under 1 cent). Prompt Management itself has no charge.
"""
import json, os, pathlib, sys, textwrap
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

# --- Region + model -----------------------------------------------------------------------
REGION = (os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION")
          or boto3.session.Session().region_name or "us-west-2")
GEO = "us" if REGION.startswith("us-") else "eu" if REGION.startswith("eu-") else "apac" if REGION.startswith("ap-") else "us"
MODEL = os.environ.get("LAB_MODEL", f"{GEO}.amazon.nova-lite-v1:0")   # cross-Region inference profile ID

CFG = Config(region_name=REGION, retries={"max_attempts": 8, "mode": "adaptive"}, read_timeout=300)
rt = boto3.client("bedrock-runtime", config=CFG)   # RUN:   Converse
ag = boto3.client("bedrock-agent", config=CFG)     # BUILD: create/update/version prompts

AUTO = "--auto" in sys.argv
STATE = pathlib.Path(__file__).with_name("lab_state.json")
PROMPT_NAME = "plant-status-e2e"


# --- helpers ------------------------------------------------------------------------------
def load(key):
    return json.loads(STATE.read_text()).get(key) if STATE.exists() else None

def save(key, value):
    data = json.loads(STATE.read_text()) if STATE.exists() else {}
    if value is None:
        data.pop(key, None)
    else:
        data[key] = value
    STATE.write_text(json.dumps(data, indent=2))

def step(n, title, why):
    print("\n" + "=" * 78)
    print(f" STEP {n}. {title}")
    print("=" * 78)
    print(textwrap.fill(why, 78))
    if not AUTO:
        input("\n  [Enter] to run this step... ")

def show(label, obj):
    print(f"\n--- {label} ---")
    print(json.dumps(obj, indent=2, default=str))

def text_of(resp):
    return "".join(b.get("text", "") for b in resp["output"]["message"]["content"])

def mask(arn):
    """Hide the 12-digit account number when printing ARNs."""
    parts = arn.split(":")
    if len(parts) > 4 and parts[4].isdigit():
        parts[4] = "<account>"
    return ":".join(parts)

def variants(extra_line=""):
    """Two variants of the same prompt. The DEFAULT variant is the one a version runs."""
    system = ("You are the plant-operations assistant for a manufacturing company. "
              "Be factual. Never invent numbers that are not in the facts.")
    user_formal = ("Write a status update for plant {{plant_id}} in {{language}}. "
                   "Use at most 4 short bullet points. Facts: {{facts}}" + extra_line)
    user_casual = ("Give the shift team a friendly, 2-sentence update about plant {{plant_id}} "
                   "in {{language}}. Facts: {{facts}}" + extra_line)
    vars_ = [{"name": "plant_id"}, {"name": "language"}, {"name": "facts"}]

    def chat(user_text):
        return {"chat": {
            "system": [{"text": system}],
            "messages": [{"role": "user", "content": [{"text": user_text}]}],
            "inputVariables": vars_}}

    return [
        {"name": "formal", "templateType": "CHAT", "modelId": MODEL,
         "inferenceConfiguration": {"text": {"maxTokens": 300, "temperature": 0.2}},
         "templateConfiguration": chat(user_formal)},
        {"name": "casual", "templateType": "CHAT", "modelId": MODEL,
         "inferenceConfiguration": {"text": {"maxTokens": 200, "temperature": 0.7}},
         "templateConfiguration": chat(user_casual)},
    ]

def cleanup():
    pid = load("prompt_e2e_id")
    if not pid:
        print("Nothing to delete (no prompt_e2e_id in lab_state.json).")
        return
    try:
        ag.delete_prompt(promptIdentifier=pid)
        print(f"Deleted prompt {pid} (the draft and every version).")
    except ClientError as e:
        print("Delete failed:", e.response["Error"]["Message"])
    for k in ("prompt_e2e_id", "prompt_e2e_v1_arn", "prompt_e2e_v2_arn"):
        save(k, None)


if "--cleanup" in sys.argv:
    cleanup()
    sys.exit(0)

print(f"Region: {REGION}   Model for the prompt: {MODEL}")

# =========================================================================================
step(1, "Create a managed prompt (DRAFT)",
     "We store the instructions ONCE in Prompt Management: a system prompt, a user message "
     "template with three {{variables}}, the model and the inference settings. Two variants "
     "(formal, casual) let us compare wording/settings while testing. The result is a DRAFT: "
     "a working copy you can still edit.")

old = load("prompt_e2e_id")
if old:                                   # re-running the lab: start clean
    try:
        ag.delete_prompt(promptIdentifier=old)
        print(f"(deleted the prompt from a previous run: {old})")
    except ClientError:
        pass

p = ag.create_prompt(
    name=PROMPT_NAME,
    description="Lab 6b - plant status update (Prompt Management end to end)",
    defaultVariant="formal",
    variants=variants())
PID, PROMPT_ARN = p["id"], p["arn"]
save("prompt_e2e_id", PID)
print("Prompt ID :", PID)
print("Prompt ARN:", mask(PROMPT_ARN), "  <- no ':<number>' at the end = the DRAFT")

# =========================================================================================
step(2, "Look at what Bedrock stored",
     "Everything the model needs now lives in the prompt resource, not in your app.")

g = ag.get_prompt(promptIdentifier=PID)
for v in g["variants"]:
    chat = v["templateConfiguration"]["chat"]
    print(f"\n variant '{v['name']}'{'  (DEFAULT)' if v['name'] == g['defaultVariant'] else ''}")
    print("   model      :", v["modelId"])
    print("   settings   :", v.get("inferenceConfiguration", {}).get("text"))
    print("   variables  :", [x["name"] for x in chat.get("inputVariables", [])])
    print("   system     :", chat["system"][0]["text"][:70] + "...")
    print("   user msg   :", chat["messages"][0]["content"][0]["text"][:70] + "...")

# =========================================================================================
step(3, "Create version 1 (immutable)",
     "A version is a numbered, read-only snapshot of the draft. Production code points at a "
     "version ARN, so later edits to the draft can never change what production runs.")

v1 = ag.create_prompt_version(promptIdentifier=PID, description="v1 - first release")
V1 = v1["arn"]
save("prompt_e2e_v1_arn", V1)
print("Version 1 ARN:", mask(V1), "  <- ':1' at the end = version 1")

# =========================================================================================
step(4, "App call #1: the prompt ARN goes where the model ID usually goes",
     "Look at the request: no system prompt, no model ID, no temperature, no prompt text. "
     "Only the version ARN and the variable values. Bedrock fills the template and uses the "
     "model and settings from version 1 (default variant 'formal').")

req = {
    "modelId": V1,
    "promptVariables": {
        "plant_id": {"text": "P-17"},
        "language": {"text": "English"},
        "facts":    {"text": "Line 2 stopped 40 min for a conveyor belt fault; fixed at 10:20. "
                             "Output today 92% of plan. No injuries."},
    },
}
show("request the app sends", {**req, "modelId": mask(V1)})
r1 = rt.converse(**req)
print("\n--- answer ---\n" + text_of(r1))
print("\nusage:", r1["usage"], "| stopReason:", r1["stopReason"])

# =========================================================================================
step(5, "Same version, different values",
     "Per-request data goes in variables, not in new versions. One prompt serves every plant "
     "and every language.")

r2 = rt.converse(modelId=V1, promptVariables={
    "plant_id": {"text": "P-03"},
    "language": {"text": "German"},
    "facts":    {"text": "Planned maintenance on press 5 finished early. Output 101% of plan."}})
print(text_of(r2))

# =========================================================================================
step(6, "Chat app: append extra messages",
     "The prompt's own messages come first; anything you pass in `messages` is APPENDED after "
     "them. Here the app replays the first answer as the assistant turn and adds the user's "
     "follow-up question - the instructions still come from the prompt version.")

history = [
    {"role": "assistant", "content": [{"text": text_of(r1)}]},
    {"role": "user", "content": [{"text": "What should the night shift check first? One sentence."}]},
]
r3 = rt.converse(modelId=V1, promptVariables=req["promptVariables"], messages=history)
print(text_of(r3))

# =========================================================================================
step(7, "The rules: these fields are rejected with a prompt ARN",
     "With a prompt version as modelId you may NOT send system, inferenceConfig, toolConfig or "
     "additionalModelRequestFields - they must be defined in Prompt Management. We try two of "
     "them on purpose and expect a ValidationException.")

for label, extra in [("inferenceConfig", {"inferenceConfig": {"temperature": 0.9}}),
                     ("system", {"system": [{"text": "Answer like a pirate."}]})]:
    try:
        rt.converse(modelId=V1, promptVariables=req["promptVariables"], **extra)
        print(f"  {label:16s} -> accepted (unexpected - note it and move on)")
    except ClientError as e:
        print(f"  {label:16s} -> {e.response['Error']['Code']}: {e.response['Error']['Message'][:110]}")

# =========================================================================================
step(8, "Edit the draft -> version 2, and prove version 1 is frozen",
     "We change the wording in the DRAFT (add a safety reminder) and create version 2. Then we "
     "call v1 and v2 with the same values. v1 behaves exactly as before. Rolling back is just "
     "pointing the app at the v1 ARN again - no redeploy of prompt text.")

ag.update_prompt(promptIdentifier=PID, name=PROMPT_NAME,
                 description="Lab 6b - plant status update (now with a safety reminder)",
                 defaultVariant="formal",
                 variants=variants(" End with one short safety reminder for the next shift."))
v2 = ag.create_prompt_version(promptIdentifier=PID, description="v2 - adds a safety reminder")
V2 = v2["arn"]
save("prompt_e2e_v2_arn", V2)
print("Version 2 ARN:", mask(V2))
for name, arn in (("v1", V1), ("v2", V2)):
    out = text_of(rt.converse(modelId=arn, promptVariables=req["promptVariables"]))
    print(f"\n--- {name} ---\n{out}")
print("\nNotice: only v2 ends with a safety reminder. v1 did not change.")

# =========================================================================================
step(9, "Variants: test alternatives before you release",
     "Variants are alternative versions of the prompt (wording, model or settings) inside the "
     "same prompt. You compare them while testing; a version then runs the DEFAULT variant. "
     "Do this part in the console.")
print("""  Console -> Amazon Bedrock -> Prompt management -> plant-status-e2e -> Edit in prompt builder
   1. Fill the test variables: plant_id = P-17, language = English, facts = (any facts)
   2. Click "Compare variants" -> run 'formal' and 'casual' side by side
   3. Pick the winner -> set it as the default variant -> "Create version"
   4. The app switches to the winner only when you give it the new version ARN""")

# =========================================================================================
step(10, "Clean up",
     "Deleting the prompt removes the draft and every version.")
if AUTO or input("  Delete the prompt now? [y/N] ").strip().lower() == "y":
    cleanup()
else:
    print("  Kept. Delete later with:  python 06b_prompt_mgmt_e2e_v2.py --cleanup")

print("""
WHAT YOU PROVED
  * The app sent ONLY: modelId = prompt VERSION ARN + promptVariables (+ optional messages)
  * Model, system prompt and settings came from the version -> no prompt text in the app
  * Variables = per-request data;  versions = releases (immutable, rollback by ARN)
  * system / inferenceConfig / toolConfig are rejected with a prompt ARN
  * Variants = compare alternatives while testing, then version the winner
""")
