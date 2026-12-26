from common import *

p = ag.create_prompt(
    name="zenko-explainer",
    description="Explains a topic for a given audience",
    defaultVariant="v1",
    variants=[{
        "name": "v1",
        "templateType": "TEXT",
        "modelId": MODEL,
        "inferenceConfiguration": {"text": {"maxTokens": 250, "temperature": 0.2}},
        "templateConfiguration": {"text": {
            "text": "Explain {{topic}} to {{audience}} in at most 5 bullet points. Use plain language.",
            "inputVariables": [{"name": "topic"}, {"name": "audience"}]}}}])
pid = p["id"]; save("prompt_id", pid)
v = ag.create_prompt_version(promptIdentifier=pid, description="first release")
save("prompt_version_arn", v["arn"])
print("Prompt version ARN:", v["arn"])

# The version ARN is used as the modelId; variables are filled at call time
r = rt.converse(modelId=v["arn"],
                promptVariables={"topic": {"text": "guardrails"}, "audience": {"text": "a finance manager"}})
print(text_of(r))
