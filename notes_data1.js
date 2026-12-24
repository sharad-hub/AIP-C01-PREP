/* AIP-C01 service notes — part 1. Original wording.
   Chapter: {id, t, d:[domains], intro, dia:{h, W, H, n:[[id,x,y,w,h,label,color]], e:[[from,to,label,dashed]]}, cards:[...]}
   Card kinds: svc (service) {h, one, what, facts[], cue[], not} | concept/cmp/mm {h, b(html)} */
window.CH = window.CH || [];
CH.push(
/* ================================================================== 1 */
{id:"arch", t:"Architecture map & the GenAI trilemma", d:[1],
 intro:"Every exam scenario is a slice of the same stack. Identify which layer the question is about, then pick the service for that layer.",
 dia:{h:"Reference stack for a production GenAI app", W:760, H:330, n:[
  ["u",20,20,130,46,"Users / apps","s"],["api",180,20,190,46,"API layer\nAPI GW · AppSync · ALB","b"],
  ["cmp",400,20,170,46,"Compute\nLambda · ECS · EC2","o"],["orch",400,100,170,46,"Orchestration\nStep Fn · Flows · Agents","p"],
  ["br",180,180,390,56,"Amazon Bedrock\nmodels · Guardrails · Prompt Mgmt · Knowledge Bases","t"],
  ["data",180,268,150,56,"Source data\nS3 · DBs · SaaS","s"],["vec",410,262,160,62,"Vector store\nOpenSearch · Aurora\nS3 Vectors","g"],
  ["obs",600,20,140,130,"Observe\nCloudWatch\nX-Ray / ADOT\nCloudTrail","y"],["sec",600,170,140,146,"Secure\nIAM · KMS\nVPC endpoints\nMacie · WAF","r"]],
  e:[["u","api"],["api","cmp"],["cmp","orch"],["orch","br"],["data","vec","ingest"],["br","vec","retrieve"]]},
 cards:[
 {k:"concept", h:"The trilemma: quality vs latency vs cost", b:`<p>Every design choice moves you along three axes. A bigger model raises quality but adds latency and cost. Caching and smaller models cut cost and latency but can lower quality.</p>
<table><tr><th>Lever</th><th>Quality</th><th>Latency</th><th>Cost</th></tr>
<tr><td>Larger / reasoning model</td><td>↑</td><td>↑ worse</td><td>↑ worse</td></tr>
<tr><td>Smaller or distilled model</td><td>↓ a little</td><td>↓ better</td><td>↓ better</td></tr>
<tr><td>RAG instead of a long prompt</td><td>↑ grounded</td><td>+ retrieval hop</td><td>↓ fewer tokens</td></tr>
<tr><td>Prompt caching</td><td>=</td><td>↓ better</td><td>↓ better</td></tr>
<tr><td>Streaming</td><td>=</td><td>↓ perceived</td><td>=</td></tr></table>
<div class="mn">Read the requirement adjective: "most accurate", "lowest latency", "most cost-effective". It names the axis to optimise; the other two are constraints.</div>`},
 {k:"mm", h:"Decision points you will meet in questions", b:`<ol>
<li>Managed API (Bedrock) or self-hosted model (SageMaker / EC2)?</li><li>Which foundation model and which inference parameters?</li>
<li>Safety: Guardrails, Automated Reasoning, prompt-attack defence.</li><li>Prompt design and versioning.</li>
<li>Inference optimisation: tiers, cross-Region, caching, routing.</li><li>Pricing model: on-demand, batch, provisioned.</li>
<li>Compute layer.</li><li>API layer.</li><li>Observability.</li><li>Evaluation.</li><li>Adaptation: prompt, RAG, fine-tune, distil.</li>
<li>Data and RAG design.</li><li>Agents and tools.</li><li>Orchestration.</li><li>Security and governance.</li></ol>`},
 {k:"mm", h:"Least-effort ladder (applies to almost every question)", b:`<div class="flow"><span>Native setting / parameter</span><i>→</i><span>Managed feature</span><i>→</i><span>Managed service + small glue (Lambda)</span><i>→</i><span>Custom code / self-hosted</span></div>
<p>Words like "least operational overhead", "minimal code" or "fully managed" push the answer as far left as possible.</p>`}
 ]},
/* ================================================================== 2 */
{id:"bedrock", t:"Amazon Bedrock & choosing a model", d:[1],
 intro:"Bedrock is the default answer for 'use a foundation model through an API'. SageMaker appears when you need control of the model, the hardware or the serving stack.",
 dia:{h:"How one Bedrock call flows", W:760, H:200, n:[
  ["app",10,70,120,50,"Your app\n(SDK / IAM role)","s"],["rt",160,70,150,50,"bedrock-runtime\nConverse / Invoke","b"],
  ["gin",340,10,140,46,"Guardrail\n(input check)","r"],["fm",340,80,140,46,"Foundation\nmodel","t"],["gout",340,145,140,46,"Guardrail\n(output check)","r"],
  ["resp",520,70,110,50,"Response\n(+ usage)","g"],["log",650,70,100,50,"Logs /\nmetrics","y"]],
  e:[["app","rt"],["rt","gin"],["gin","fm"],["fm","gout"],["gout","resp"],["resp","log","",1]]},
 cards:[
 {k:"svc", h:"Amazon Bedrock", one:"Serverless API to many foundation models, plus the tools around them.",
  what:"A fully managed service: you call models from Amazon, Anthropic, Meta, Mistral, Cohere, AI21 and others through one API. There are no servers or GPUs to manage. Around the models it adds Guardrails, Knowledge Bases, Agents, Flows, Prompt Management, Evaluations, customisation and Data Automation.",
  facts:["Two planes: <code>bedrock</code> (control: guardrails, KBs, jobs) and <code>bedrock-runtime</code> (inference).",
   "<b>Converse / ConverseStream</b>: one message format for every model, with tool use and guardrail config. <b>InvokeModel</b>: model-specific JSON body.",
   "Your data is not used to train the base models; traffic can stay private through VPC interface endpoints (PrivateLink).",
   "Access is controlled with IAM actions such as <code>bedrock:InvokeModel</code> on model or inference-profile ARNs."],
  cue:["'Access several FMs without managing infrastructure'","'Switch models with minimal code changes' → Converse API","'Serverless generative AI'"],
  not:"SageMaker JumpStart deploys a model to an endpoint <i>you</i> run and pay for per instance-hour."},
 {k:"svc", h:"Amazon SageMaker JumpStart", one:"Model hub that deploys open / proprietary models onto SageMaker endpoints.",
  what:"A catalogue of pre-trained models, including FMs, that you deploy with one click or a few SDK lines onto SageMaker instances in your account. You can fine-tune them with your data using SageMaker training jobs.",
  facts:["You choose the instance type (GPU, Inferentia) and scaling; billing is per instance-hour.","Full control: custom containers, VPC isolation, any model weights.","Good when a model is not offered on Bedrock or you need a specific hardware or serving configuration."],
  cue:["'Model not available in Bedrock'","'Need control over instance type / inference container'","'Fine-tune an open-source model with full control'"],
  not:"Bedrock is the lower-ops answer whenever the model you need is on Bedrock."},
 {k:"cmp", h:"Bedrock vs SageMaker JumpStart", b:`<table><tr><th></th><th>Bedrock</th><th>SageMaker JumpStart</th></tr>
<tr><td>Ops</td><td>Serverless, no infrastructure</td><td>You size and scale endpoints</td></tr>
<tr><td>Pricing</td><td>Per token (or provisioned units)</td><td>Per instance-hour</td></tr>
<tr><td>Models</td><td>Curated catalogue + Custom Model Import</td><td>Large hub incl. many open models</td></tr>
<tr><td>Customise</td><td>Managed fine-tune, continued pre-training, distillation</td><td>Any training script, full control</td></tr>
<tr><td>Pick when</td><td>Speed, low ops, built-in safety and RAG</td><td>Control, unusual models, specific hardware</td></tr></table>`},
 {k:"concept", h:"Choosing a foundation model", b:`<ul>
<li><b>Task and modality</b>: text, image, embeddings, multimodal input, code.</li>
<li><b>Quality vs size</b>: more parameters usually means better reasoning but higher latency and cost.</li>
<li><b>Context window</b>: long documents need a long window, or RAG.</li>
<li><b>Language support</b>, <b>Region availability</b>, <b>tool-use support</b>, <b>customisation support</b>.</li>
<li><b>Latency and price per 1K tokens</b>.</li></ul>
<div class="mn">Start with the smallest model that passes your evaluation. Move up only when the evaluation says so.</div>`},
 {k:"concept", h:"Inference parameters", b:`<table><tr><th>Parameter</th><th>Effect</th><th>Use</th></tr>
<tr><td><b>temperature</b></td><td>Flattens or sharpens the probability distribution. Low = predictable.</td><td>0–0.3 for extraction, classification, factual Q&amp;A; higher for brainstorming</td></tr>
<tr><td><b>top_p</b></td><td>Samples only from the smallest set of tokens whose probabilities add up to p</td><td>Lower = safer word choice</td></tr>
<tr><td><b>top_k</b></td><td>Samples only from the k most likely tokens</td><td>Lower = less diverse</td></tr>
<tr><td><b>maxTokens</b></td><td>Caps output length (and cost)</td><td>Truncated answers → raise it</td></tr>
<tr><td><b>stopSequences</b></td><td>Stops generation when the string appears</td><td>End structured output cleanly</td></tr></table>
<div class="mn">"Answers vary run to run" → lower temperature. "Answers cut off" → raise maxTokens (check stopReason = max_tokens).</div>`}
 ]},
/* ================================================================== 3 */
{id:"prompt", t:"Prompt engineering & Prompt Management", d:[1,2],
 intro:"The prompt is the cheapest lever. Questions test good prompt structure, which technique fits, and how to version and reuse prompts safely.",
 dia:{h:"Prompt Management lifecycle", W:760, H:170, n:[
  ["draft",10,60,120,50,"Draft prompt\n{{variables}}","s"],["test",160,60,130,50,"Test variants\n(compare models)","b"],
  ["ver",320,60,130,50,"Create version\n(immutable)","p"],["arn",480,60,130,50,"Call by ARN\nas modelId","t"],["flow",640,20,110,46,"Flows\nprompt node","g"],["app",640,95,110,46,"Converse\nin app","g"]],
  e:[["draft","test"],["test","ver"],["ver","arn"],["arn","flow"],["arn","app"]]},
 cards:[
 {k:"concept", h:"Elements of a good prompt", b:`<ol><li><b>Role / persona</b>: who the model is.</li><li><b>Instruction</b>: the task, stated plainly.</li><li><b>Context</b>: documents, retrieved chunks, data.</li>
<li><b>Examples</b>: input → output pairs.</li><li><b>Output format</b>: JSON schema, bullet list, length.</li><li><b>Constraints</b>: "If the answer is not in the context, say you don't know."</li></ol>
<p>Use clear delimiters (XML-style tags) to separate instructions from data. This also limits prompt injection from documents.</p>`},
 {k:"cmp", h:"Prompting techniques", b:`<table><tr><th>Technique</th><th>What</th><th>When</th></tr>
<tr><td>Zero-shot</td><td>Instruction only</td><td>Simple, well-known tasks</td></tr>
<tr><td>One-shot / few-shot</td><td>1 or several worked examples</td><td>Enforce a format or style; tricky labels</td></tr>
<tr><td>Chain-of-thought</td><td>Ask for step-by-step reasoning</td><td>Maths, logic, multi-step decisions</td></tr>
<tr><td>Prompt chaining</td><td>Output of one prompt feeds the next</td><td>Long tasks split into stages</td></tr>
<tr><td>Self-consistency</td><td>Several reasoning paths, majority answer</td><td>Higher accuracy at more cost</td></tr>
<tr><td>Prefill / format anchors</td><td>Start the answer (e.g. with <code>{</code>)</td><td>Force JSON output</td></tr></table>`},
 {k:"svc", h:"Bedrock Prompt Management", one:"Store, version and reuse prompts as managed resources.",
  what:"Create a prompt with variables (<code>{{topic}}</code>), model and inference settings. Try variants side by side, then save an immutable <b>version</b>. Apps call the version directly by ARN.",
  facts:["Versions are immutable snapshots; the DRAFT is editable.","Invoke by passing the prompt version ARN as <code>modelId</code> in Converse, with <code>promptVariables</code>.","Prompts can be used as nodes in Bedrock Flows.","Supports tool configuration and caching settings in the prompt."],
  cue:["'Centrally manage and version prompts'","'Change a prompt without redeploying the app'","'Compare prompt variants across models'"],
  not:"Storing prompts in Parameter Store or S3 works but is custom; Prompt Management is the native answer."},
 {k:"mm", h:"Prompt hygiene for production", b:`<ul><li>Keep prompts out of code; version them; record the version in <code>requestMetadata</code> so logs show which version produced an answer.</li>
<li>Regression-test a new version with an evaluation job before switching traffic.</li><li>Put stable content first (system prompt, examples) so prompt caching can reuse it.</li></ul>`}
 ]},
/* ================================================================== 4 */
{id:"guard", t:"Guardrails, Automated Reasoning & prompt attacks", d:[3],
 intro:"Guardrails is the configurable safety layer. Know each policy type, where it applies (input, output, or both) and what it cannot do.",
 dia:{h:"Guardrail policy types around a model call", W:760, H:230, n:[
  ["in",10,90,110,50,"User\nprompt","s"],["g1",150,90,140,50,"Input\nassessment","r"],["m",320,90,120,50,"Model","t"],["g2",470,90,140,50,"Output\nassessment","r"],["out",640,90,110,50,"Answer\nor blocked msg","g"],
  ["p1",150,10,460,44,"Content filters · Denied topics · Word filters · Sensitive info (PII / regex) · Prompt attack","y"],
  ["p2",150,175,460,44,"Contextual grounding & relevance (output) · Automated Reasoning checks (output)","p"]],
  e:[["in","g1"],["g1","m"],["m","g2"],["g2","out"],["p1","g1","",1],["p2","g2","",1]]},
 cards:[
 {k:"svc", h:"Amazon Bedrock Guardrails", one:"Policies that screen prompts and responses, independent of the model.",
  what:"You define a guardrail once and attach it to Converse/InvokeModel calls, Agents, Knowledge Bases or Flows. You can also call it on any text with the <b>ApplyGuardrail</b> API, even for models outside Bedrock.",
  facts:["<b>Content filters</b>: hate, insults, sexual, violence, misconduct, prompt attack, with strength levels; can cover text and images.",
   "<b>Denied topics</b>: describe a topic in natural language (e.g. 'investment advice').",
   "<b>Word filters</b>: custom words / phrases and a managed profanity list.",
   "<b>Sensitive information</b>: built-in PII types and custom regex; action BLOCK or ANONYMIZE (mask).",
   "<b>Contextual grounding</b>: scores whether the answer is supported by the source and relevant to the query; blocks below a threshold.",
   "<b>Automated Reasoning checks</b>: validate answers against formal rules extracted from your policy document.",
   "Versioned; regional; metrics in CloudWatch; trace in the response shows which policy fired."],
  cue:["'Block a topic across all models'","'Mask PII in responses'","'Detect hallucination against retrieved source' → contextual grounding","'Same safety policy for a model hosted outside Bedrock' → ApplyGuardrail"],
  not:"Guardrails does not change what invocation logging stores: the logged request is the original input."},
 {k:"svc", h:"Automated Reasoning checks", one:"Mathematically checks an answer against rules from your policy.",
  what:"Upload a policy document (e.g. HR leave rules); Bedrock turns it into formal logic variables and rules. At runtime, answers are checked and marked valid, invalid or satisfiable, with explanations.",
  facts:["Deterministic verification, not another LLM opinion.","Best for rule-heavy domains: eligibility, compliance, pricing rules.","Part of a guardrail configuration."],
  cue:["'Provably verify answers follow company policy'","'Explain why an answer violates a rule'"],
  not:"Contextual grounding checks support from retrieved text; Automated Reasoning checks logical consistency with defined rules."},
 {k:"concept", h:"Prompt attacks: injection, jailbreak, leakage", b:`<ul><li><b>Direct injection</b>: "Ignore previous instructions…".</li><li><b>Indirect injection</b>: malicious instructions hidden in a retrieved document or web page.</li>
<li><b>Jailbreak</b>: role-play tricks to bypass safety.</li><li><b>Prompt leakage</b>: getting the model to reveal its system prompt.</li></ul>
<p><b>Defences:</b> the Guardrails prompt-attack filter (tag user input with input tags so only that part is screened), delimiters between instructions and data, least-privilege tools, output validation, and never putting secrets in prompts.</p>`},
 {k:"mm", h:"Guardrails quick hooks", b:`<div class="mn">Topics = "what not to talk about". Content filters = "how harmful". Sensitive info = "who / what ID". Grounding = "is it true to the source". Automated Reasoning = "does it obey the rules".</div>`}
 ]},
/* ================================================================== 5 */
{id:"infer", t:"Inference options, pricing & optimisation", d:[4],
 intro:"Most D4 questions are 'which inference option fits this traffic pattern and budget'. Match the traffic shape to the option.",
 dia:{h:"Traffic shape → inference option", W:760, H:250, n:[
  ["t1",10,10,220,44,"Spiky, unpredictable, real-time","s"],["t2",10,70,220,44,"Large offline job, not urgent","s"],["t3",10,130,220,44,"Steady high volume / custom model","s"],["t4",10,190,220,44,"Throttled in one Region","s"],
  ["o1",300,10,200,44,"On-demand\n(+ Priority / Flex tier)","b"],["o2",300,70,200,44,"Batch inference\n(~50% cheaper, async)","g"],["o3",300,130,200,44,"Provisioned Throughput\n(model units)","p"],["o4",300,190,200,44,"Cross-Region inference\nprofile","t"],
  ["c",560,70,190,104,"Cost savers\nprompt caching\nintelligent prompt routing\nsmaller / distilled model","y"]],
  e:[["t1","o1"],["t2","o2"],["t3","o3"],["t4","o4"]]},
 cards:[
 {k:"cmp", h:"Pricing models", b:`<table><tr><th>Option</th><th>How you pay</th><th>Best for</th></tr>
<tr><td><b>On-demand</b></td><td>Per input/output token</td><td>Variable or unknown traffic, prototypes</td></tr>
<tr><td><b>Batch</b></td><td>Per token, about half the on-demand price</td><td>Large jobs from S3 (JSONL in, JSONL out), hours of latency OK</td></tr>
<tr><td><b>Provisioned Throughput</b></td><td>Per model unit per hour, optional 1- or 6-month term</td><td>Guaranteed throughput; <b>required to serve most custom (fine-tuned) models</b></td></tr>
<tr><td><b>Service tiers</b> (on-demand)</td><td>Priority costs more, Flex costs less</td><td>Priority = latency-critical; Flex = tolerant background work</td></tr></table>`},
 {k:"svc", h:"Cross-Region inference (inference profiles)", one:"Spread requests across Regions to absorb bursts.",
  what:"Instead of a model ID you call an <b>inference profile</b> ID. A geographic profile (e.g. <code>us.</code>, <code>eu.</code>, <code>apac.</code>) routes within that geography; a global profile routes worldwide.",
  facts:["No extra charge; price of the source Region.","Data stays within the geography for geographic profiles (residency requirement).","IAM and SCPs must allow the profile <b>and</b> the model in every destination Region.","Application inference profiles add cost-allocation tags per team or app."],
  cue:["'ThrottlingException during peaks, no code rewrite'","'Data must stay in the EU but needs burst capacity' → EU geographic profile","'Track Bedrock cost per department' → application inference profile + tags"],
  not:"Provisioned Throughput buys fixed capacity; cross-Region handles bursts without a commitment."},
 {k:"svc", h:"Prompt caching", one:"Reuse a repeated prompt prefix to cut cost and time to first token.",
  what:"Mark cache checkpoints after stable content (system prompt, long document, tool definitions). Later calls with the same prefix read it from cache at a much lower token price.",
  facts:["Cache lives for a few minutes after the last use (time-to-live resets on hit).","Put stable content first and the changing question last.","Usage fields report cache read and write tokens."],
  cue:["'Many questions about the same long document'","'Large shared system prompt in every call'"],
  not:"Semantic caching of whole answers (e.g. in ElastiCache) is a separate, app-level pattern."},
 {k:"svc", h:"Intelligent prompt routing", one:"One endpoint that picks a cheaper or stronger model per request.",
  what:"A prompt router covers models in one family (e.g. a small and a large model). It predicts which model can answer each prompt well and routes easy prompts to the cheaper model.",
  facts:["Set a response-quality difference threshold.","The response says which model answered.","No custom classifier needed."],
  cue:["'Mix of simple and complex questions, reduce cost without hurting quality'"],
  not:"Model distillation creates a new smaller model; routing chooses between existing ones at request time."},
 {k:"concept", h:"Latency levers", b:`<ul><li><b>Streaming</b> (ConverseStream) for faster first tokens in chat.</li><li><b>Latency-optimised inference</b> option on supported models.</li>
<li>Smaller model, shorter prompts, lower maxTokens.</li><li>Prompt caching for repeated prefixes.</li><li>Deploy in the Region closest to users; cross-Region profiles for capacity.</li>
<li>Parallelise independent calls (Step Functions Map, async Lambda).</li></ul>`}
 ]},
/* ================================================================== 6 */
{id:"compute", t:"Compute layer: Lambda, containers, EC2, accelerators", d:[2,4],
 intro:"The compute layer runs your app code that calls the model, or hosts the model itself. Choose by run time, control needed and traffic shape.",
 dia:{h:"Mental model: where to run GenAI code", W:760, H:220, n:[
  ["q",10,85,150,50,"What runs?","s"],["l",210,10,180,50,"Short glue code\n< 15 min, event-driven","b"],["c",210,85,180,50,"Long-running service\ncontainers, streaming","o"],["e",210,160,180,50,"Self-host model\nGPU / custom stack","p"],
  ["L",440,10,300,50,"AWS Lambda (+ response streaming)","b"],["C",440,85,300,50,"ECS / EKS on Fargate or EC2 · App Runner","o"],["E",440,160,300,50,"EC2 (GPU, Inferentia, Trainium) · SageMaker endpoints","p"]],
  e:[["q","l"],["q","c"],["q","e"],["l","L"],["c","C"],["e","E"]]},
 cards:[
 {k:"svc", h:"AWS Lambda", one:"Serverless functions: default glue between API and Bedrock.",
  what:"Runs code on events (API Gateway, S3, EventBridge, SQS). Pay per request and duration; scales automatically.",
  facts:["Maximum 15 minutes per invocation.","Invocation types: synchronous (API Gateway), asynchronous (S3, EventBridge, with retries and destinations), poll-based (SQS, Kinesis, DynamoDB Streams).","<b>Response streaming</b> through function URLs sends tokens as they arrive.","Concurrency limits can throttle; reserved/provisioned concurrency controls it."],
  cue:["'Serverless, minimal ops, event-driven'","'Pre/post-process around a Bedrock call'"],
  not:"Jobs longer than 15 minutes → Step Functions, ECS/Fargate or Batch."},
 {k:"svc", h:"Amazon ECS / EKS / Fargate", one:"Containers for long-running or custom GenAI services.",
  what:"Run containerised APIs, agent servers and streaming backends. Fargate removes server management; EC2 launch type gives GPUs.",
  facts:["No time limit; good for WebSocket / SSE streaming servers.","EKS when the team already standardises on Kubernetes.","AgentCore Runtime hosts agent containers serverlessly if you don't want to manage this."],
  cue:["'Existing containerised app'","'Long-running agent process'","'Kubernetes skills in the team' → EKS"],
  not:"For simple per-request glue, Lambda is cheaper and simpler."},
 {k:"svc", h:"EC2 with Inferentia / Trainium / GPUs", one:"Full control of hardware for hosting or training models.",
  what:"Inferentia (Inf2) instances are built for low-cost inference; Trainium (Trn1/Trn2) for training. GPU instances (G/P families) run any framework. The Neuron SDK compiles models for Inferentia and Trainium.",
  facts:["Highest ops effort: patching, scaling, model servers.","Best price-performance for steady, large self-hosted workloads.","SageMaker endpoints wrap the same hardware with managed hosting."],
  cue:["'Lowest cost per inference for a self-hosted model' → Inferentia","'Train a large model cost-effectively' → Trainium"],
  not:"If the model is on Bedrock and no hardware control is required, Bedrock wins on ops."},
 {k:"cmp", h:"SageMaker endpoint types", b:`<table><tr><th>Type</th><th>Use when</th></tr>
<tr><td>Real-time</td><td>Low latency, steady traffic, always-on instances</td></tr>
<tr><td>Serverless</td><td>Intermittent traffic, tolerate cold starts, no GPU</td></tr>
<tr><td>Asynchronous</td><td>Large payloads (up to 1 GB) or long processing (up to 1 hour); can scale to zero</td></tr>
<tr><td>Batch transform</td><td>Score a whole dataset offline, no endpoint kept</td></tr></table>`}
 ]},
/* ================================================================== 7 */
{id:"apil", t:"API layer: API Gateway, AppSync, ALB", d:[2],
 intro:"The API layer exposes your GenAI backend. The exam tests timeouts, streaming and real-time patterns.",
 dia:{h:"Chatbot with WebSocket + Lambda + Bedrock + DynamoDB", W:760, H:180, n:[
  ["cl",10,65,110,50,"Browser /\nmobile","s"],["ws",150,65,150,50,"API Gateway\nWebSocket API","b"],["fn",330,65,120,50,"Lambda\n(handler)","o"],
  ["br",490,15,120,46,"Bedrock\nConverseStream","t"],["db",490,115,120,46,"DynamoDB\nconnections + history","g"],["back",640,65,110,50,"Push chunks\nto client","y"]],
  e:[["cl","ws","connect"],["ws","fn"],["fn","br"],["fn","db"],["br","back"],["back","ws","",1]]},
 cards:[
 {k:"cmp", h:"API Gateway: REST vs HTTP vs WebSocket", b:`<table><tr><th>Type</th><th>Strengths</th><th>GenAI fit</th></tr>
<tr><td><b>REST API</b></td><td>API keys, usage plans, request validation, WAF, caching, private APIs</td><td>Public API with quotas per customer; now supports response streaming</td></tr>
<tr><td><b>HTTP API</b></td><td>Cheaper, faster, JWT authorisers</td><td>Simple, low-cost proxies to Lambda</td></tr>
<tr><td><b>WebSocket API</b></td><td>Two-way persistent connection</td><td>Chat that pushes tokens or status to the client</td></tr></table>
<div class="mn">Default integration timeout is 29 s. Long generations → stream the response, or go asynchronous (return a job ID, push or poll the result).</div>`},
 {k:"svc", h:"AWS AppSync", one:"Managed GraphQL with real-time subscriptions.",
  what:"GraphQL APIs over many data sources. Subscriptions push updates to clients; it can call Bedrock directly through data-source resolvers.",
  facts:["Real-time subscriptions over WebSockets without managing connections.","Good when the front end already uses GraphQL.","Supports async Lambda resolvers for long jobs with results pushed by subscription."],
  cue:["'GraphQL front end'","'Real-time updates to many subscribed clients'"],
  not:"API Gateway WebSocket API is the choice when no GraphQL is involved."},
 {k:"svc", h:"Application Load Balancer", one:"Layer-7 load balancing for containers and instances.",
  what:"Routes HTTP(S) to ECS tasks, EC2 or Lambda targets by path or host. Long idle timeout (configurable) suits streaming responses from containers.",
  facts:["Integrates with WAF and Cognito authentication.","Common in front of a containerised chat UI or self-hosted model servers."],
  cue:["'Containerised GenAI service behind a load balancer'","'Path-based routing to several model servers'"],
  not:"Per-customer API keys and quotas → API Gateway usage plans, not ALB."},
 {k:"mm", h:"Async pattern for long generations", b:`<div class="flow"><span>POST /jobs</span><i>→</i><span>SQS or Step Functions</span><i>→</i><span>worker calls Bedrock</span><i>→</i><span>result in S3 / DynamoDB</span><i>→</i><span>client polls or gets a WebSocket push</span></div>`}
 ]}
);
