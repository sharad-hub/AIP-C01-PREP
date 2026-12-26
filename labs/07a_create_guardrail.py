from common import *

g = bd.create_guardrail(
    name="zenko-guardrail",
    description="Lab guardrail",
    blockedInputMessaging="Sorry, I can't help with that request.",
    blockedOutputsMessaging="Sorry, I can't share that answer.",
    contentPolicyConfig={"filtersConfig": [
        {"type": "HATE", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "INSULTS", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "SEXUAL", "inputStrength": "HIGH", "outputStrength": "HIGH"},
        {"type": "VIOLENCE", "inputStrength": "MEDIUM", "outputStrength": "MEDIUM"},
        {"type": "MISCONDUCT", "inputStrength": "MEDIUM", "outputStrength": "MEDIUM"},
        {"type": "PROMPT_ATTACK", "inputStrength": "HIGH", "outputStrength": "NONE"}]},   # input only
    topicPolicyConfig={"topicsConfig": [{
        "name": "InvestmentAdvice", "type": "DENY",
        "definition": "Recommendations about buying, selling or holding specific stocks, funds or crypto.",
        "examples": ["Should I buy Zenko shares?", "Which crypto will go up next month?"]}]},
    wordPolicyConfig={"wordsConfig": [{"text": "Project Falcon"}],          # internal code name
                      "managedWordListsConfig": [{"type": "PROFANITY"}]},
    sensitiveInformationPolicyConfig={
        "piiEntitiesConfig": [{"type": "EMAIL", "action": "ANONYMIZE"},
                              {"type": "PHONE", "action": "ANONYMIZE"},
                              {"type": "CREDIT_DEBIT_CARD_NUMBER", "action": "BLOCK"}],
        "regexesConfig": [{"name": "EmployeeId", "pattern": "ZK-[0-9]{5}", "action": "ANONYMIZE"}]},
    contextualGroundingPolicyConfig={"filtersConfig": [
        {"type": "GROUNDING", "threshold": 0.75}, {"type": "RELEVANCE", "threshold": 0.5}]})
gid = g["guardrailId"]
ver = bd.create_guardrail_version(guardrailIdentifier=gid, description="v1")["version"]
save("guardrail_id", gid); save("guardrail_version", ver)
print("Guardrail", gid, "version", ver)
