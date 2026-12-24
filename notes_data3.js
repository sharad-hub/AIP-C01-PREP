/* AIP-C01 service notes — part 3 (SageMaker, responsible AI, AI services, security, governance). Original wording. */
window.CH = window.CH || [];
CH.push(
/* ================================================================== 16 */
{id:"sm", t:"SageMaker AI for GenAI & MLOps", d:[1,3,5],
 intro:"SageMaker covers the full ML lifecycle. For this exam, know the tools for data prep, features, bias, monitoring, governance and pipelines.",
 dia:{h:"ML lifecycle mapped to SageMaker tools", W:760, H:200, n:[
  ["d",10,20,140,56,"Prepare data\nData Wrangler\nProcessing","o"],["f",165,20,130,56,"Features\nFeature Store","y"],["t",310,20,130,56,"Train / tune\nTraining jobs","b"],
  ["r",455,20,140,56,"Register\nModel Registry\nModel Cards","p"],["dp",610,20,140,56,"Deploy\nendpoints","t"],["mo",450,130,300,56,"Monitor: Model Monitor (drift) · Clarify (bias)\nA2I (human review)","r"],["pl",10,130,400,56,"SageMaker Pipelines automates every step (CI/CD for ML)","g"]],
  e:[["d","f"],["f","t"],["t","r"],["r","dp"],["dp","mo"]]},
 cards:[
 {k:"svc", h:"SageMaker Data Wrangler & Processing", one:"Prepare and transform data with little code; run scripts at scale.",
  what:"Data Wrangler: import from S3, Athena, Redshift; profile data quality; apply 300+ transforms; export to a pipeline or Feature Store. Processing jobs run your own scripts (e.g. chunking, cleaning, embedding) on managed instances.",
  facts:["Data quality and insights report finds missing values, outliers, leakage.","Processing jobs scale out for large batch transforms."],
  cue:["'Visual data preparation'","'Run a batch Python job to clean and chunk documents without managing servers' → Processing"],
  not:"Glue is the general ETL service outside SageMaker."},
 {k:"svc", h:"SageMaker Feature Store", one:"Shared, versioned store of features for training and inference.",
  what:"Online store (low-latency reads at inference) and offline store (S3, history for training). Same feature definitions for both, avoiding training/serving skew.",
  facts:["Point-in-time queries prevent data leakage.","Features shared across teams."],
  cue:["'Reuse features across teams with consistent online and offline values'"], not:"Not a vector store for RAG."},
 {k:"svc", h:"SageMaker Clarify", one:"Detects bias and explains predictions; evaluates FMs.",
  what:"Bias metrics before training (data) and after training (predictions); feature attribution with SHAP. FM evaluations measure accuracy, toxicity, robustness and stereotyping.",
  facts:["Integrates with Model Monitor for bias drift in production."],
  cue:["'Detect bias in training data or predictions'","'Explain which features drove a decision'"], not:"Model Monitor watches drift over time; Clarify computes bias and explanations."},
 {k:"svc", h:"SageMaker Model Monitor", one:"Watches deployed models for drift.",
  what:"Captures endpoint traffic and compares it with a baseline on a schedule: data quality, model quality, bias drift, feature attribution drift. Alerts through CloudWatch.",
  facts:["Needs data capture enabled on the endpoint.","Model quality needs ground-truth labels merged later."],
  cue:["'Detect when production data drifts from training data'"], not:"CloudWatch alone sees latency and errors, not data drift."},
 {k:"svc", h:"Model Registry, Model Cards, ML Governance", one:"Track, approve and document models.",
  what:"Model Registry stores versions with approval status (CI/CD gate). Model Cards document intended use, risk and evaluation. Role Manager creates least-privilege personas; Model Dashboard shows all models in one view.",
  facts:["Approval status can trigger deployment pipelines.","Model Cards support audits and responsible-AI documentation."],
  cue:["'Document intended use and risk rating for auditors' → Model Cards","'Only approved model versions deploy' → Model Registry"], not:"Audit Manager collects evidence across AWS; Model Cards describe one model."},
 {k:"svc", h:"Amazon Augmented AI (A2I)", one:"Human review loops for low-confidence ML output.",
  what:"Send predictions below a confidence threshold (or a random sample) to human reviewers: your team, vendors or Mechanical Turk. Built-in for Textract and Rekognition; custom for anything else.",
  facts:["Review results stored in S3.","Useful for regulated decisions and for collecting labels."],
  cue:["'Route low-confidence extractions to a human reviewer'"], not:"Ground Truth labels training data; A2I reviews live predictions."},
 {k:"svc", h:"SageMaker Pipelines & MLflow", one:"Automate and track ML workflows.",
  what:"Pipelines: DAG of processing, training, evaluation, condition, registration steps. Managed MLflow tracks experiments and metrics.",
  facts:["Condition step = evaluation gate before registration."], cue:["'Repeatable, automated retraining with an accuracy gate'"], not:"Step Functions orchestrates any AWS services; Pipelines is ML-specific."}
 ]},
/* ================================================================== 17 */
{id:"rai", t:"Responsible AI", d:[3],
 intro:"AWS describes responsible AI as eight dimensions. Map each concern in a question to its dimension, then to the AWS tool that supports it.",
 dia:{h:"Eight dimensions of responsible AI", W:760, H:170, n:[
  ["a",10,10,175,46,"Fairness","b"],["b",195,10,175,46,"Explainability","b"],["c",380,10,175,46,"Privacy & security","r"],["d",565,10,185,46,"Safety","r"],
  ["e",10,100,175,46,"Controllability","p"],["f",195,100,175,46,"Veracity & robustness","t"],["g",380,100,175,46,"Governance","g"],["h",565,100,185,46,"Transparency","g"]], e:[]},
 cards:[
 {k:"cmp", h:"Dimension → meaning → AWS support", b:`<table><tr><th>Dimension</th><th>Meaning</th><th>AWS tools</th></tr>
<tr><td>Fairness</td><td>Similar outcomes across groups</td><td>SageMaker Clarify bias metrics</td></tr>
<tr><td>Explainability</td><td>Understand why an output happened</td><td>Clarify (SHAP), agent traces, citations</td></tr>
<tr><td>Privacy &amp; security</td><td>Protect data and models</td><td>IAM, KMS, PrivateLink, Macie, Guardrails PII filter</td></tr>
<tr><td>Safety</td><td>Avoid harmful output and misuse</td><td>Guardrails content filters, denied topics</td></tr>
<tr><td>Controllability</td><td>Humans can steer and monitor</td><td>A2I, approval steps, Guardrails</td></tr>
<tr><td>Veracity &amp; robustness</td><td>Correct even with unexpected input</td><td>Grounding checks, Automated Reasoning, evaluations</td></tr>
<tr><td>Governance</td><td>Processes, accountability, risk management</td><td>Model Cards, Audit Manager, Config, CloudTrail</td></tr>
<tr><td>Transparency</td><td>Tell people how AI is used</td><td>AWS AI Service Cards, Model Cards, disclosures</td></tr></table>`},
 {k:"concept", h:"Hallucination & bias: typical mitigations", b:`<ul><li>Ground with RAG and ask for citations; instruct "say I don't know".</li><li>Contextual grounding check and Automated Reasoning in Guardrails.</li>
<li>Low temperature for factual tasks.</li><li>Balanced, representative training data; measure bias with Clarify.</li><li>Human review for high-impact decisions.</li></ul>`}
 ]},
/* ================================================================== 18 */
{id:"aisvc", t:"Other AWS AI services", d:[1],
 intro:"Purpose-built AI services are often the simplest answer for a single, well-defined task.",
 dia:{h:"AI services by input type", W:760, H:170, n:[
  ["img",10,10,170,60,"Images / video\nRekognition","o"],["doc",195,10,170,60,"Documents\nTextract","s"],["txt",380,10,170,60,"Text\nComprehend · Translate","b"],["sp",565,10,185,60,"Speech\nTranscribe · Polly","p"],
  ["bot",10,100,355,56,"Conversation: Lex (intents, slots, voice and text bots)","t"],["srch",380,100,370,56,"Search: Kendra · Personalisation: Personalize","g"]], e:[]},
 cards:[
 {k:"cmp", h:"Service → task", b:`<table><tr><th>Service</th><th>Does</th><th>Exam cue</th></tr>
<tr><td><b>Rekognition</b></td><td>Objects, faces, text in images, content moderation, video analysis</td><td>"Detect unsafe images", "identify labels in photos"</td></tr>
<tr><td><b>Lex</b></td><td>Chatbots with intents and slots, voice or text; Amazon Connect integration</td><td>"Call-centre bot that collects order details"</td></tr>
<tr><td><b>Transcribe</b></td><td>Speech to text, speaker labels, custom vocabulary, PII redaction</td><td>"Transcribe calls, then summarise with an FM"</td></tr>
<tr><td><b>Polly</b></td><td>Text to lifelike speech; SSML; neural voices</td><td>"Read answers aloud"</td></tr>
<tr><td><b>Translate</b></td><td>Neural translation, custom terminology</td><td>"Translate support tickets"</td></tr>
<tr><td><b>Comprehend</b></td><td>Entities, sentiment, key phrases, language, PII detection, custom classification</td><td>"Detect PII before sending text to a model"</td></tr>
<tr><td><b>Textract</b></td><td>OCR, forms, tables</td><td>"Scanned forms"</td></tr>
<tr><td><b>Personalize</b></td><td>Recommendations</td><td>"Product recommendations from clicks"</td></tr></table>
<div class="mn">A narrow task (sentiment, OCR, transcription) is cheaper and more predictable with the dedicated service than with an FM prompt.</div>`}
 ]},
/* ================================================================== 19 */
{id:"sec", t:"Security for GenAI workloads", d:[3],
 intro:"Security questions combine least-privilege IAM, encryption, private networking and data discovery.",
 dia:{h:"Private access to Bedrock from a VPC", W:760, H:200, n:[
  ["app",10,75,140,50,"App in private\nsubnet","s"],["ep",200,75,170,50,"Interface endpoint\n(PrivateLink) for Bedrock","b"],["br",420,75,130,50,"Amazon\nBedrock","t"],
  ["gw",200,150,170,40,"Gateway endpoint → S3","g"],["kms",420,10,130,46,"KMS keys\n(CMK)","r"],["iam",600,75,150,50,"IAM policy +\nendpoint policy","p"]],
  e:[["app","ep"],["ep","br"],["app","gw"],["kms","br","",1],["iam","br","",1]]},
 cards:[
 {k:"svc", h:"IAM for Bedrock", one:"Least-privilege access to models, KBs, agents and guardrails.",
  what:"Grant only the actions and resources needed: e.g. <code>bedrock:InvokeModel</code> on specific model ARNs. Service roles let Bedrock read S3 or call Lambda for you.",
  facts:["Condition key <code>bedrock:GuardrailIdentifier</code> can force a guardrail on every call.","SCPs in Organizations deny models or Regions organisation-wide.","Resource-based policies on Lambda allow Bedrock Agents to invoke them.","Cross-Region profiles need permissions for every destination Region."],
  cue:["'Ensure every call uses the approved guardrail'","'Prevent all accounts using a specific model' → SCP"],
  not:"Guardrails filter content; IAM controls who can call what."},
 {k:"svc", h:"VPC endpoints (PrivateLink)", one:"Reach Bedrock and other services without the internet.",
  what:"Interface endpoints put private IPs for <code>bedrock-runtime</code>, <code>bedrock-agent-runtime</code> and others in your subnets. Gateway endpoints exist only for S3 and DynamoDB.",
  facts:["Endpoint policies restrict which actions and principals use the endpoint.","No NAT gateway or internet gateway needed."],
  cue:["'Traffic must not traverse the public internet'"], not:"Gateway endpoints don't support Bedrock; use interface endpoints."},
 {k:"svc", h:"AWS KMS", one:"Encryption keys for data at rest.",
  what:"Customer managed keys encrypt custom models, KBs, agent sessions, logs and S3 data. Key policies and grants control who can decrypt.",
  facts:["Use a CMK when you need key rotation control, audit of key use, or the ability to revoke access."], cue:["'Customer-controlled encryption keys'"], not:"Secrets Manager stores secrets; KMS stores keys."},
 {k:"svc", h:"Amazon Macie", one:"Finds sensitive data (PII) in S3.",
  what:"Uses ML and pattern matching to discover and classify sensitive data in buckets, and reports findings to Security Hub / EventBridge.",
  facts:["Scan RAG source buckets and training data before use."], cue:["'Find PII in S3 before building a knowledge base'"], not:"It doesn't redact live prompts; use Comprehend or Guardrails for that."},
 {k:"cmp", h:"Other security services", b:`<table><tr><th>Service</th><th>GenAI use</th></tr>
<tr><td>Secrets Manager</td><td>API keys for third-party models and tools, with rotation</td></tr>
<tr><td>Cognito</td><td>Sign-in for chat app users; JWTs for API Gateway</td></tr>
<tr><td>WAF</td><td>Rate limits and rules in front of API Gateway / ALB / CloudFront</td></tr>
<tr><td>Shield</td><td>DDoS protection</td></tr><tr><td>GuardDuty</td><td>Threat detection, including suspicious Bedrock API use</td></tr>
<tr><td>Security Hub</td><td>One view of security findings</td></tr><tr><td>IAM Identity Center</td><td>Workforce SSO; user identity for Q Business</td></tr></table>`}
 ]},
/* ================================================================== 20 */
{id:"gov", t:"Governance, compliance & the security scoping matrix", d:[3],
 intro:"Governance questions ask how to assess, enforce or prove compliance. Each verb maps to a different service.",
 dia:{h:"Config vs CloudTrail vs CloudWatch", W:760, H:170, n:[
  ["c",10,40,230,90,"AWS Config\nWhat is my resource\nconfiguration and does it\ncomply with rules?","b"],["t",265,40,230,90,"AWS CloudTrail\nWho did what, when,\nfrom where?","p"],["w",520,40,230,90,"Amazon CloudWatch\nHow is it performing\nright now? Alarms.","y"]], e:[]},
 cards:[
 {k:"cmp", h:"Assess vs enforce vs prove", b:`<table><tr><th>Verb in the question</th><th>Service</th></tr>
<tr><td>Continuously <b>assess</b> resource settings against rules</td><td>AWS Config (rules, conformance packs)</td></tr>
<tr><td>Collect <b>audit evidence</b> mapped to a framework</td><td>AWS Audit Manager (includes a generative AI best-practices framework)</td></tr>
<tr><td>Download AWS <b>compliance reports</b> (SOC, ISO)</td><td>AWS Artifact</td></tr>
<tr><td><b>Enforce</b> guardrails across accounts</td><td>Organizations SCPs, Control Tower controls</td></tr>
<tr><td><b>Standardise</b> deployments</td><td>CloudFormation / CDK templates, Service Catalog</td></tr>
<tr><td>Review architecture against best practice</td><td>Well-Architected Tool + Generative AI Lens</td></tr></table>`},
 {k:"concept", h:"Generative AI Security Scoping Matrix", b:`<p>Classifies a workload by how much of the model you own. Responsibility grows from scope 1 to 5.</p>
<table><tr><th>Scope</th><th>Example</th><th>You control</th></tr>
<tr><td>1 Consumer app</td><td>Public chat app</td><td>Usage policy only</td></tr><tr><td>2 Enterprise app</td><td>SaaS with GenAI features</td><td>Contract, data sharing settings</td></tr>
<tr><td>3 Pre-trained model</td><td>Your app on Bedrock</td><td>App, prompts, data, access</td></tr><tr><td>4 Fine-tuned model</td><td>Bedrock fine-tune with your data</td><td>+ training data, model access</td></tr>
<tr><td>5 Self-trained model</td><td>Model trained from scratch</td><td>Everything</td></tr></table>`},
 {k:"concept", h:"Regulations to recognise", b:`<ul><li><b>GDPR</b>: EU personal data; residency, right to erasure, purpose limits.</li><li><b>HIPAA</b>: US health data; use HIPAA-eligible services under a BAA.</li>
<li><b>EU AI Act</b>: risk-based obligations for AI systems.</li><li><b>ISO/IEC 42001</b>: AI management system standard.</li><li><b>NIST AI RMF</b>: govern, map, measure, manage.</li></ul>
<div class="mn">Residency → Region choice + geographic cross-Region profile + SCPs on Regions.</div>`}
 ]}
);
