"""Lab C10 - one script that lights up every Bedrock observability signal.

Run it in CloudShell (Console -> CloudShell icon, us-west-2) or on your laptop:
    python3 c10_observability_signals.py

It makes a few small Nova Lite calls (well under 1 cent), then tells you exactly
where each signal appears in the console:

  Signal                         Answers the question                      Made by
  -----------------------------  ----------------------------------------  -----------------------------
  1 CloudWatch metrics           how many / how slow / throttled / errors  calls A, B, C (C is an error)
  2 Model invocation logging     WHAT exactly was sent and returned        calls A, B (+ requestMetadata)
  3 requestMetadata              WHICH release / tenant made the call      calls A (v1) and B (v2)
  4 CloudTrail                   WHO called which API, when, from where    every call (control + runtime)
  5 Custom CloudWatch metric     a score Bedrock doesn't produce           grounding score you publish
  6 Guardrail + logging          the log keeps the ORIGINAL input          call D (masked answer)

Nothing is created or changed except: 1 custom metric data point (free tier).
"""
import json, os, time, datetime as dt
import boto3
from botocore.exceptions import ClientError

REGION = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION") or "us-west-2"
MODEL = os.environ.get("C10_MODEL", "us.amazon.nova-lite-v1:0")
GR_NAME = os.environ.get("C10_GUARDRAIL", "zenko-guardrail-ui")
NS = "ZenkoLabs/GenAI"

bedrock = boto3.client("bedrock", region_name=REGION)
rt = boto3.client("bedrock-runtime", region_name=REGION)
cw = boto3.client("cloudwatch", region_name=REGION)
ct = boto3.client("cloudtrail", region_name=REGION)

POLICY = ("Zenko Labs leave policy 2026: new employees receive 20 days of paid annual leave per year. "
          "Up to 5 unused days may be carried over and must be used by 31 March.")


def hr(t):
    print("\n" + "=" * 78 + f"\n{t}\n" + "=" * 78)


def converse(system, text, meta=None, guardrail=None):
    kw = dict(modelId=MODEL, system=[{"text": system}],
              messages=[{"role": "user", "content": [{"text": text}]}],
              inferenceConfig={"maxTokens": 120, "temperature": 0})
    if meta:
        kw["requestMetadata"] = meta
    if guardrail:
        kw["guardrailConfig"] = guardrail
    t0 = time.time()
    r = rt.converse(**kw)
    ms = int((time.time() - t0) * 1000)
    out = r["output"]["message"]["content"][0]["text"]
    u = r["usage"]
    print(f"  [{r['stopReason']}] {ms} ms · in {u['inputTokens']} / out {u['outputTokens']} tokens")
    print("  answer:", out.strip().replace("\n", " ")[:220])
    return out


# ---------------------------------------------------------------- 0 logging on?
hr("0 · Is model invocation logging on? (Bedrock -> Settings)")
try:
    cfg = bedrock.get_model_invocation_logging_configuration().get("loggingConfig")
except ClientError as e:
    cfg = None
    print("  could not read logging config:", e.response["Error"]["Code"])
if cfg:
    cwl = cfg.get("cloudWatchConfig", {}).get("logGroupName")
    s3 = cfg.get("s3Config", {}).get("bucketName")
    print(f"  ON  · CloudWatch log group: {cwl or '-'} · S3 bucket: {'set' if s3 else '-'} · text: {cfg.get('textDataDeliveryEnabled')}")
else:
    cwl = None
    print("  OFF · signals 2, 3 and 6 need it. Turn it on first: Lab C7 step 1, then re-run this script.")

# ---------------------------------------------------------------- A, B tagged calls
hr("A + B · two tagged calls (requestMetadata = your labels inside every log record)")
q = "How many unused leave days can I carry over, and until when?"
print("A) promptVersion=v1 (short system prompt)")
ans_a = converse(f"Answer from this policy only: {POLICY}", q,
                 meta={"lab": "c10", "promptVersion": "v1", "tenant": "acme"})
print("B) promptVersion=v2 (stricter system prompt)")
converse(f"You are an HR assistant. Answer in one sentence, quote the number, using only: {POLICY}", q,
         meta={"lab": "c10", "promptVersion": "v2", "tenant": "globex"})

# ---------------------------------------------------------------- C error
hr("C · a deliberate client error (two user turns in a row) -> InvocationClientErrors metric")
try:
    rt.converse(modelId=MODEL, messages=[{"role": "user", "content": [{"text": "hi"}]},
                                         {"role": "user", "content": [{"text": "hi again"}]}])
    print("  (no error returned - the model accepted it)")
except ClientError as e:
    print("  got", e.response["Error"]["Code"], "-", e.response["Error"]["Message"][:110])
    print("  -> CloudWatch counts it; invocation logging usually has no record (the model never ran)")

# ---------------------------------------------------------------- D guardrail + 5 custom metric
hr("D · guardrail masks the answer, but the log keeps the original input")
gid = None
try:
    for g in bedrock.list_guardrails()["guardrails"]:
        if g["name"] == GR_NAME:
            gid = g["id"]
except ClientError:
    pass
score = None
if gid:
    converse("Repeat the user's contact details back to them, then answer briefly.",
             "My email is priya@example.com. How many leave days do new staff get? " + POLICY,
             meta={"lab": "c10", "promptVersion": "guardrail-demo"},
             guardrail={"guardrailIdentifier": gid, "guardrailVersion": "DRAFT", "trace": "enabled"})
    print("  -> the answer shows {EMAIL}; open the log record for this call: inputBodyJson still has the real address.")
    print("     That is why CloudWatch Logs data protection (Lab C7 step 3) exists.")
    r = rt.apply_guardrail(
        guardrailIdentifier=gid, guardrailVersion="DRAFT", source="OUTPUT",
        content=[{"text": {"text": POLICY, "qualifiers": ["grounding_source"]}},
                 {"text": {"text": q, "qualifiers": ["query"]}},
                 {"text": {"text": ans_a}}])
    for a in r.get("assessments", []):
        for f in a.get("contextualGroundingPolicy", {}).get("filters", []):
            if f["type"] == "GROUNDING":
                score = f["score"]
    print(f"  grounding score of answer A (ApplyGuardrail): {score}")
else:
    print(f"  guardrail '{GR_NAME}' not found - skipping (build it in Lab 7b or set C10_GUARDRAIL).")

hr("5 · publish a CUSTOM metric (Bedrock has no 'answer quality' metric - you make one)")
value = score if score is not None else 0.9
cw.put_metric_data(Namespace=NS, MetricData=[{
    "MetricName": "GroundingScore", "Value": float(value), "Unit": "None",
    "Dimensions": [{"Name": "App", "Value": "zenko-hr"}, {"Name": "PromptVersion", "Value": "v1"}]}])
print(f"  put {NS} / GroundingScore = {value}  (App=zenko-hr, PromptVersion=v1)")

# ---------------------------------------------------------------- read back
hr("Reading the signals back (metrics take 1-3 min, CloudTrail up to ~5 min)")
time.sleep(5)
end = dt.datetime.now(dt.timezone.utc)
start = end - dt.timedelta(hours=1)
for m in ["Invocations", "InvocationClientErrors", "InputTokenCount", "OutputTokenCount", "InvocationLatency"]:
    st = "Average" if m == "InvocationLatency" else "Sum"
    pts = cw.get_metric_statistics(Namespace="AWS/Bedrock", MetricName=m, StartTime=start, EndTime=end,
                                   Period=3600, Statistics=[st],
                                   Dimensions=[{"Name": "ModelId", "Value": MODEL}])["Datapoints"]
    v = round(pts[0][st], 1) if pts else "not yet (wait 1-3 min, re-run or check console)"
    print(f"  AWS/Bedrock {m:<24} {st:<7} last hour: {v}")
try:
    ev = ct.lookup_events(LookupAttributes=[{"AttributeKey": "EventSource",
                                             "AttributeValue": "bedrock.amazonaws.com"}],
                          StartTime=start, MaxResults=20)["Events"]
    names = sorted({e["EventName"] for e in ev})
    print("  CloudTrail events from bedrock.amazonaws.com (last hour):", ", ".join(names) or "none yet")
except ClientError as e:
    print("  CloudTrail lookup not allowed:", e.response["Error"]["Code"])

hr("Where to look in the console")
print(f"""  1 Metrics   CloudWatch -> Metrics -> AWS/Bedrock -> By ModelId -> {MODEL}
  2 Logs      CloudWatch -> Log groups -> {cwl or '<your invocation log group>'} -> newest stream
  3 Metadata  CloudWatch -> Logs Insights -> that log group -> run:
              fields @timestamp, requestMetadata.promptVersion, requestMetadata.tenant,
                     input.inputTokenCount, output.outputTokenCount
              | filter requestMetadata.lab = "c10" | sort @timestamp desc
  4 Trail     CloudTrail -> Event history -> Event source = bedrock.amazonaws.com
  5 Custom    CloudWatch -> Metrics -> Custom namespaces -> {NS}
  6 Guardrail CloudWatch -> Metrics -> AWS/Bedrock/Guardrails (InvocationsIntervened) + the log record of call D""")
