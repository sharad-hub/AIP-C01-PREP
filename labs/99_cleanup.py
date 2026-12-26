from common import *

def attempt(label, fn):
    try:
        fn(); print("deleted", label)
    except Exception as e:
        print("skip", label, "-", type(e).__name__, str(e)[:80])

if load("guardrail_id"):
    attempt("guardrail", lambda: bd.delete_guardrail(guardrailIdentifier=load("guardrail_id")))
if load("prompt_id"):
    attempt("prompt", lambda: ag.delete_prompt(promptIdentifier=load("prompt_id")))
if load("app_profile_arn"):
    attempt("application inference profile", lambda: bd.delete_inference_profile(inferenceProfileIdentifier=load("app_profile_arn")))
print("Now delete the console-created resources listed in the guide.")
