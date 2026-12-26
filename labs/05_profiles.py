from common import *

src = f"arn:aws:bedrock:{REGION}:{ACCOUNT}:inference-profile/{MODEL}"
p = bd.create_inference_profile(
    inferenceProfileName="zenko-support-app",
    description="Per-application profile for cost tracking",
    modelSource={"copyFrom": src},
    tags=[{"key": "app", "value": "support-assistant"}, {"key": "team", "value": "cx"}])
arn = p["inferenceProfileArn"]; save("app_profile_arn", arn)
print("Application profile:", arn)

r = ask("One tip to reduce LLM cost?", model=arn, inferenceConfig={"maxTokens": 80})
print(text_of(r))
# Activate the 'app' and 'team' tags in Billing -> Cost allocation tags to see Bedrock cost per app in Cost Explorer.
