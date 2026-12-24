/* AIP-C01 service notes — part 2 (RAG, agents, orchestration, customisation, evaluation, observability). Original wording. */
window.CH = window.CH || [];
CH.push(
/* ================================================================== 8 */
{id:"rag", t:"RAG fundamentals: chunks, embeddings, vector search", d:[1],
 intro:"RAG gives the model fresh or private facts at question time, without retraining. Know each stage of the pipeline and what can go wrong there.",
 dia:{h:"RAG: ingestion (top) and query time (bottom)", W:760, H:250, n:[
  ["d",10,20,110,46,"Documents\n(S3, web, DB)","s"],["ch",145,20,110,46,"Chunk\n(split text)","o"],["em",280,20,120,46,"Embedding\nmodel","p"],["vs",430,20,130,46,"Vector store\n(index)","g"],
  ["q",10,170,110,46,"User\nquestion","s"],["qe",145,170,110,46,"Embed\nquestion","p"],["ss",280,170,120,46,"Similarity search\n(k-NN / ANN)","g"],["au",430,170,130,46,"Prompt =\nquestion + top chunks","b"],["fm",590,170,160,46,"FM answers\nwith citations","t"]],
  e:[["d","ch"],["ch","em"],["em","vs"],["q","qe"],["qe","ss"],["ss","au"],["au","fm"],["vs","ss","top-k",1]]},
 cards:[
 {k:"concept", h:"Why RAG?", b:`<ul><li>FMs have a training cut-off and no access to private data.</li><li>Fine-tuning is slow and expensive to refresh, and still doesn't cite sources.</li>
<li>RAG retrieves relevant passages at query time and puts them in the prompt, which grounds the answer and enables citations.</li></ul>
<div class="mn">Facts change often → RAG. Style, format or skill must change → fine-tune.</div>`},
 {k:"concept", h:"Vectors & embeddings", b:`<p>An embedding model turns text (or images) into a list of numbers, a <b>vector</b>, where similar meanings sit close together. Typical sizes are 256–3,072 dimensions.</p>
<ul><li>The same embedding model must embed both documents and queries.</li><li>Changing the embedding model means re-embedding everything.</li><li>Similarity is measured by cosine similarity, dot product or Euclidean distance.</li></ul>`},
 {k:"concept", h:"k-NN vs ANN search", b:`<table><tr><th></th><th>Exact k-NN</th><th>Approximate (ANN: HNSW, IVF)</th></tr>
<tr><td>How</td><td>Compares the query with every vector</td><td>Searches a graph or clusters</td></tr><tr><td>Accuracy</td><td>Perfect recall</td><td>Slightly lower recall</td></tr>
<tr><td>Speed at scale</td><td>Slow for millions of vectors</td><td>Milliseconds at large scale</td></tr></table>`},
 {k:"mm", h:"Where RAG quality breaks", b:`<table><tr><th>Symptom</th><th>Stage</th><th>Fix</th></tr>
<tr><td>Right document exists but isn't retrieved</td><td>Retrieval</td><td>Hybrid search, better chunking, reranking, metadata filters, query rewriting</td></tr>
<tr><td>Retrieved text cut mid-table or mid-idea</td><td>Chunking</td><td>Hierarchical / semantic chunking, bigger overlap, layout-aware parsing</td></tr>
<tr><td>Good chunks, wrong answer</td><td>Generation</td><td>Better prompt, stronger model, grounding check</td></tr>
<tr><td>Stale answers</td><td>Ingestion</td><td>Sync the data source on change (event-driven sync)</td></tr></table>`}
 ]},
/* ================================================================== 9 */
{id:"kb", t:"Bedrock Knowledge Bases & vector stores", d:[1],
 intro:"Knowledge Bases is managed RAG. Most questions are about which setting to change rather than which service to build.",
 dia:{h:"Knowledge Base building blocks", W:760, H:240, n:[
  ["src",10,20,160,70,"Data sources\nS3 · web crawler\nConfluence · SharePoint\nSalesforce · custom","s"],["parse",200,20,150,70,"Parse + chunk\ndefault / BDA / FM\nparser","o"],
  ["emb",380,20,140,70,"Embedding model\nTitan · Cohere","p"],["vs",550,20,200,70,"Vector store\nOpenSearch Serverless\nAurora · S3 Vectors\nNeptune · Pinecone…","g"],
  ["api1",120,160,240,60,"Retrieve\n(chunks + scores + metadata)","b"],["api2",400,160,280,60,"RetrieveAndGenerate\n(answer + citations, sessions)","t"]],
  e:[["src","parse","sync"],["parse","emb"],["emb","vs"],["vs","api1","",1],["vs","api2","",1]]},
 cards:[
 {k:"svc", h:"Amazon Bedrock Knowledge Bases", one:"Fully managed RAG: ingest, chunk, embed, store, retrieve, cite.",
  what:"Connect a data source, choose an embedding model and a vector store, and run a sync (ingestion job). At query time call <b>Retrieve</b> for chunks or <b>RetrieveAndGenerate</b> for a cited answer.",
  facts:["Ingestion is incremental: only changed files are re-processed on sync.","Retrieval options: numberOfResults, <code>overrideSearchType</code> HYBRID or SEMANTIC, metadata <code>filter</code>, reranking model, query decomposition.","Metadata: a <code>&lt;file&gt;.metadata.json</code> sidecar next to each S3 object.","Structured data: natural language to SQL over Amazon Redshift (and Glue Data Catalog tables).","Multimodal parsing: Bedrock Data Automation or an FM as parser for tables and images.","Can attach a guardrail; works with Agents and Flows."],
  cue:["'Managed RAG with citations, least code'","'Ask questions about tables in Redshift in plain English' → structured KB","'Restrict results to a department / year' → metadata filter"],
  not:"Amazon Q Business is a ready-made assistant app; Knowledge Bases is a building block for your own app."},
 {k:"cmp", h:"Chunking strategies", b:`<table><tr><th>Strategy</th><th>How</th><th>Best when</th></tr>
<tr><td>Fixed-size</td><td>N tokens with overlap %</td><td>Uniform text, simple default</td></tr>
<tr><td>Default</td><td>About 300 tokens, respects sentences</td><td>Quick start</td></tr>
<tr><td>Hierarchical</td><td>Small child chunks for search, large parent chunk returned</td><td>Long structured docs (manuals, contracts) needing precise hits and wide context</td></tr>
<tr><td>Semantic</td><td>Splits where meaning changes, using embeddings</td><td>Mixed topics; costs more at ingestion</td></tr>
<tr><td>None</td><td>Each file is one chunk</td><td>Already pre-split files (FAQ entries)</td></tr>
<tr><td>Custom (Lambda)</td><td>Your own transformation</td><td>Special formats or logic</td></tr></table>`},
 {k:"cmp", h:"Vector store options", b:`<table><tr><th>Store</th><th>Pick when</th></tr>
<tr><td><b>OpenSearch Serverless</b></td><td>Default quick-create; hybrid (keyword + vector) search; scale without servers</td></tr>
<tr><td><b>OpenSearch Service (managed cluster)</b></td><td>Existing cluster; full control of shards and plugins</td></tr>
<tr><td><b>Aurora PostgreSQL (pgvector)</b></td><td>Team knows SQL; vectors next to relational data; joins</td></tr>
<tr><td><b>Amazon S3 Vectors</b></td><td>Very large, cost-sensitive, infrequent queries; sub-second (not ms) latency is fine</td></tr>
<tr><td><b>Neptune Analytics</b></td><td>GraphRAG: relationships between entities matter</td></tr>
<tr><td><b>MemoryDB / ElastiCache (Valkey)</b></td><td>Single-digit-ms vector search, semantic caching</td></tr>
<tr><td><b>DocumentDB / MongoDB Atlas, Pinecone, Redis</b></td><td>Already using that platform</td></tr></table>`},
 {k:"concept", h:"Retrieval optimisations", b:`<ul><li><b>Hybrid search</b>: keyword + semantic. Helps with product codes, IDs and exact terms.</li>
<li><b>Reranking</b>: a reranker model re-scores the top results so the best chunks come first.</li>
<li><b>Metadata filtering</b>: narrow by attributes (department, date, access level) before or during search. Also used for per-tenant isolation.</li>
<li><b>Query decomposition</b>: splits a complex question into sub-queries.</li>
<li><b>Number of results</b>: more chunks gives more recall but a longer prompt.</li></ul>`},
 {k:"svc", h:"Amazon Kendra", one:"Managed enterprise search with connectors and access control.",
  what:"Intelligent search over documents from many connectors with document-level permissions. Its <b>Retrieve</b> API returns passages that can feed a RAG prompt.",
  facts:["Many native connectors (SharePoint, Confluence, Salesforce, S3…).","Respects user/group ACLs at query time.","GenAI Enterprise Edition index can back Bedrock Knowledge Bases and Q Business."],
  cue:["'Enterprise search with existing connectors and user permissions'"],
  not:"Kendra is search; it doesn't generate answers by itself."},
 {k:"mm", h:"Monitoring a Knowledge Base", b:`<ul><li>Ingestion job statistics: scanned, indexed, failed, deleted documents.</li><li>Ingestion log delivery to CloudWatch Logs / S3 / Firehose shows per-file errors.</li>
<li>Runtime: Bedrock invocation metrics and logs; vector store metrics.</li><li>Quality: Bedrock RAG evaluation jobs (retrieve-only or retrieve-and-generate).</li></ul>`}
 ]},
/* ================================================================== 10 */
{id:"docs", t:"Managed assistants & document AI", d:[1,2],
 intro:"Sometimes the answer is a finished product rather than a pipeline you build.",
 dia:{h:"Unstructured content → structured output with Bedrock Data Automation", W:760, H:170, n:[
  ["in",10,60,150,56,"Documents · images\naudio · video","s"],["bp",200,10,170,46,"Standard output\n(summary, text, layout)","o"],["bp2",200,110,170,46,"Custom blueprint\n(your fields)","p"],
  ["bda",410,60,150,56,"Data Automation\nproject","t"],["out",600,60,150,56,"JSON to S3 →\nKB / app / DB","g"]],
  e:[["in","bda"],["bp","bda","",1],["bp2","bda","",1],["bda","out"]]},
 cards:[
 {k:"svc", h:"Amazon Bedrock Data Automation (BDA)", one:"GenAI-powered extraction from documents, images, audio and video.",
  what:"Send files to a project; get structured JSON back. Standard output gives summaries, transcripts and layout; <b>blueprints</b> define the exact fields you want (e.g. invoice number, total).",
  facts:["Asynchronous: start a job, read results from S3 (EventBridge notification on completion).","Can act as the parser for Knowledge Bases for multimodal content.","Confidence scores and bounding boxes for documents."],
  cue:["'Extract fields from many document types with minimal code'","'Index charts and images for RAG'"],
  not:"Textract is OCR and forms/tables only; BDA covers more modalities with GenAI."},
 {k:"svc", h:"Amazon Q Business", one:"Ready-made enterprise assistant over company data.",
  what:"Connects to 40+ sources, respects each user's permissions through IAM Identity Center, answers questions, summarises and runs plugins and simple apps (Q Apps).",
  facts:["Admin guardrails: blocked topics, allowed sources, global controls.","Identity-aware answers: users see only what they could open.","No model selection or prompt engineering needed."],
  cue:["'Employees ask questions over SharePoint, Confluence, S3 with permissions, least development'"],
  not:"Building with Knowledge Bases gives control; Q Business gives a finished product."},
 {k:"svc", h:"Amazon Textract", one:"OCR plus forms, tables, queries and ID/expense analysis.",
  what:"Extracts printed and handwritten text, key-value pairs and tables from scans and PDFs.",
  facts:["Sync API for single pages; async for multi-page PDFs from S3.","AnalyzeExpense, AnalyzeID, Queries feature.","Often a pre-processing step before chunking."],
  cue:["'Scanned forms to structured data'"], not:"Comprehend analyses text meaning; Textract gets the text out."}
 ]},
/* ================================================================== 11 */
{id:"agents", t:"AI agents, MCP & Bedrock AgentCore", d:[2],
 intro:"An agent is an LLM in a loop: plan, call a tool, observe, repeat. Know the concepts, the AWS options, and the newer AgentCore building blocks.",
 dia:{h:"The agent loop (ReAct)", W:760, H:230, n:[
  ["u",10,90,120,50,"User goal","s"],["mem",165,8,150,46,"Memory\nshort / long term","p"],["llm",165,90,150,50,"LLM: reason\n+ choose action","t"],
  ["tool",380,8,180,50,"Tool call\nAPI · Lambda · KB · MCP","o"],["obs",380,170,180,50,"Observation\n(tool result)","g"],["ans",610,90,140,50,"Final answer\n(when done)","b"]],
  e:[["u","llm"],["mem","llm","",1],["llm","tool","act"],["tool","obs"],["obs","llm","think again"],["llm","ans","",1]]},
 cards:[
 {k:"concept", h:"What makes it an agent", b:`<ul><li><b>Planning</b>: break the goal into steps. Without feedback: chain-of-thought or tree-of-thought. With feedback: <b>ReAct</b> (reason → act → observe → repeat).</li>
<li><b>Tool use</b>: the model returns a structured tool request; your code runs it and returns the result.</li>
<li><b>Memory</b>: short-term (this conversation) and long-term (facts and preferences across sessions).</li>
<li><b>Autonomy</b>: decides the next step itself within limits.</li></ul>`},
 {k:"cmp", h:"Agent frameworks", b:`<table><tr><th>Framework</th><th>Style</th></tr>
<tr><td><b>Strands Agents</b> (AWS, open source)</td><td>Model-driven: give a model, a prompt and tools; the model plans. Native Bedrock and MCP support.</td></tr>
<tr><td><b>LangGraph</b></td><td>Explicit graph of states and edges; fine control of flow.</td></tr>
<tr><td><b>CrewAI</b></td><td>Role-based teams of agents with tasks.</td></tr>
<tr><td><b>Agent Squad</b> (AWS Labs)</td><td>Routes each request to the right specialist agent.</td></tr>
<tr><td><b>Bedrock Agents</b></td><td>Fully managed, configured in the console (closed to new customers from mid-2026).</td></tr></table>`},
 {k:"svc", h:"Amazon Bedrock Agents (classic)", one:"Managed agent: instructions + action groups + knowledge bases.",
  what:"You configure an agent with a model, instructions, <b>action groups</b> (an OpenAPI schema or function definitions backed by Lambda, or <b>return of control</b> to your app) and knowledge bases. Bedrock runs the ReAct loop.",
  facts:["Aliases point to immutable versions for safe deployment.","<code>enableTrace</code> shows rationale, tool inputs and observations.","Multi-agent collaboration: a supervisor routes to sub-agents.","Session attributes pass context; user confirmation can be required before an action.","Not open to new customers from 30 July 2026; new builds use Strands + AgentCore."],
  cue:["'Agent must call internal APIs defined by OpenAPI'","'Debug why the agent chose a tool' → trace","'App, not Lambda, must execute the action' → return of control"],
  not:"Bedrock Flows is a fixed, designed workflow; an agent decides its own steps."},
 {k:"svc", h:"Model Context Protocol (MCP)", one:"Open standard for connecting models to tools and data.",
  what:"An MCP <b>server</b> exposes tools, resources and prompts. An MCP <b>client</b> inside a host app (IDE, chat app, agent) discovers and calls them. Write a tool once and use it from any MCP-capable agent.",
  facts:["Solves the N×M integration problem between apps and tools.","AWS publishes MCP servers (e.g. documentation, CloudFormation, pricing).","AgentCore Gateway can turn APIs and Lambda functions into MCP tools."],
  cue:["'Reuse the same tools across many agents and frameworks'","'Standard way to expose internal APIs to agents'"],
  not:"Action groups are specific to Bedrock Agents; MCP is framework-neutral."},
 {k:"svc", h:"Amazon Bedrock AgentCore", one:"Services to run any agent framework securely in production.",
  what:"Modular, framework- and model-agnostic services. Use any subset.",
  facts:["<b>Runtime</b>: serverless host for agent containers; session isolation in microVMs; long runs (up to 8 hours).",
   "<b>Memory</b>: short-term events plus long-term strategies (summaries, user preferences, semantic facts).",
   "<b>Gateway</b>: turns APIs, Lambda functions and OpenAPI specs into MCP tools, with auth and semantic tool search.",
   "<b>Identity</b>: agent identities, inbound auth and outbound OAuth / API-key vault for calling third-party services on behalf of users.",
   "<b>Code Interpreter</b> and <b>Browser</b>: sandboxed tools.",
   "<b>Observability</b>: OpenTelemetry traces, spans and dashboards in CloudWatch.",
   "<b>Policy</b> and <b>Evaluations</b>: rules on tool calls and quality scoring of agent behaviour."],
  cue:["'Move an agent prototype (Strands / LangGraph / CrewAI) to production with session isolation'","'Agent needs to remember user preferences across sessions' → AgentCore Memory","'Expose existing APIs as tools with auth' → Gateway"],
  not:"AgentCore doesn't replace the framework; it hosts and supports it."},
 {k:"mm", h:"Agent pick-list", b:`<div class="mn">Fixed steps known in advance → Flows / Step Functions. Model decides steps → agent. Prototype → Strands locally. Production → AgentCore Runtime + Memory + Gateway + Observability.</div>`}
 ]},
/* ================================================================== 12 */
{id:"orch", t:"Orchestration: Step Functions, Flows, events", d:[2],
 intro:"Orchestration coordinates several steps, models and services, with retries, branching and human approval.",
 dia:{h:"Step Functions document pipeline with human review", W:760, H:200, n:[
  ["s3",10,75,100,50,"S3 upload","s"],["eb",135,75,110,50,"EventBridge\nrule","y"],["sf",270,75,130,50,"Step Functions\n(Standard)","p"],
  ["ex",430,10,150,46,"Lambda / BDA\nextract","o"],["bd",430,75,150,46,"Bedrock\nsummarise","t"],["hr",430,140,150,46,"Human approval\n(task token)","r"],["db",620,75,130,50,"DynamoDB /\nnotify (SNS)","g"]],
  e:[["s3","eb"],["eb","sf"],["sf","ex"],["sf","bd"],["sf","hr"],["bd","db"]]},
 cards:[
 {k:"svc", h:"AWS Step Functions", one:"Visual state machines that coordinate AWS services.",
  what:"Define steps (tasks, choices, parallel, map, wait) in Amazon States Language. Built-in retry, catch and timeouts. Direct SDK integrations, including <code>bedrock:InvokeModel</code>.",
  facts:["<b>Standard</b>: up to 1 year, exactly-once, full history, priced per state transition. Supports human approval through <code>.waitForTaskToken</code>.",
   "<b>Express</b>: up to 5 minutes, high volume, at-least-once, priced per request and duration.",
   "<b>Map</b> state fans out over items (Distributed Map for very large sets from S3).",
   "<code>TimeoutSeconds</code> = maximum wait for a task; <code>HeartbeatSeconds</code> = worker must report it is still alive."],
  cue:["'Multi-step workflow with retries and a human approval step' → Standard","'High-volume short event processing' → Express","'Process thousands of documents in parallel' → Distributed Map"],
  not:"Express can't wait days for a human; Standard can."},
 {k:"svc", h:"Amazon Bedrock Flows", one:"Low-code builder that links prompts, KBs, agents and logic.",
  what:"Drag nodes (input, prompt, knowledge base, agent, condition, Lambda, iterator, collector, S3, output) and connect them. Publish versions and aliases; invoke with <code>InvokeFlow</code>.",
  facts:["Condition nodes route by expression; iterator/collector loop over lists.","Versions and aliases like Agents.","Good for GenAI-centric pipelines built by less code-heavy teams."],
  cue:["'Chain prompts and a knowledge base without writing orchestration code'"],
  not:"For broad AWS service orchestration with long waits and approvals, Step Functions is stronger."},
 {k:"cmp", h:"Event & messaging services in GenAI apps", b:`<table><tr><th>Service</th><th>Role</th></tr>
<tr><td><b>EventBridge</b></td><td>Route events by rules (S3 object created, job finished); schedules. <code>PutEvents</code> can partly fail: check <code>FailedEntryCount</code> and retry only failed entries.</td></tr>
<tr><td><b>SQS</b></td><td>Buffer requests to smooth spikes and avoid throttling; dead-letter queue for failures.</td></tr>
<tr><td><b>SNS</b></td><td>Fan-out notifications.</td></tr>
<tr><td><b>Kinesis</b></td><td>Ordered real-time streams for continuous data.</td></tr></table>`},
 {k:"mm", h:"Choosing the orchestration layer", b:`<table><tr><th>Need</th><th>Pick</th></tr>
<tr><td>GenAI-only chain, low code</td><td>Bedrock Flows</td></tr><tr><td>Many AWS services, retries, long waits, human steps</td><td>Step Functions Standard</td></tr>
<tr><td>Bursty, short, very high volume</td><td>Step Functions Express</td></tr><tr><td>Model decides the path</td><td>Agent (Strands / AgentCore)</td></tr>
<tr><td>Simple trigger → one action</td><td>EventBridge → Lambda</td></tr></table>`}
 ]},
/* ================================================================== 13 */
{id:"custom", t:"Adapting a model: prompt, RAG, fine-tune, distil", d:[1],
 intro:"Climb the ladder only as far as needed: each step costs more time and money than the one before.",
 dia:{h:"Adaptation ladder (effort and cost rise left to right)", W:760, H:150, n:[
  ["p",10,50,135,56,"Prompt\nengineering","g"],["r",160,50,135,56,"RAG\n(fresh facts)","t"],["f",310,50,135,56,"Fine-tuning\n(labelled pairs)","b"],["c",460,50,135,56,"Continued\npre-training","p"],["x",610,50,140,56,"Train from\nscratch (rare)","r"]],
  e:[["p","r"],["r","f"],["f","c"],["c","x"]]},
 cards:[
 {k:"cmp", h:"Customisation options in Bedrock", b:`<table><tr><th>Method</th><th>Data</th><th>Changes</th></tr>
<tr><td><b>Fine-tuning</b></td><td>Labelled prompt → completion pairs (JSONL in S3)</td><td>Task behaviour, format, tone</td></tr>
<tr><td><b>Continued pre-training</b></td><td>Large unlabelled domain text</td><td>Domain vocabulary and knowledge</td></tr>
<tr><td><b>Distillation</b></td><td>Prompts only; a large teacher generates answers</td><td>Small student model copies a big model's quality on your task, faster and cheaper</td></tr>
<tr><td><b>Reinforcement fine-tuning</b></td><td>Prompts + reward function / grader</td><td>Improves behaviour by feedback instead of fixed labels</td></tr>
<tr><td><b>Custom Model Import</b></td><td>Weights trained elsewhere (supported architectures)</td><td>Serve your own model serverlessly in Bedrock</td></tr></table>
<p>Customised models generally need <b>Provisioned Throughput</b> (some support on-demand). Training data and outputs stay in your account; use KMS and a VPC for the job.</p>`},
 {k:"concept", h:"Parameter-efficient fine-tuning (LoRA)", b:`<p>LoRA freezes the original weights and trains small low-rank adapter matrices. You train a tiny fraction of parameters, so it needs less memory and time, and several adapters can share one base model.</p>
<div class="mn">"Fine-tune cheaply / many task variants on one base model" → LoRA / adapters.</div>`},
 {k:"mm", h:"Choosing the right adaptation", b:`<table><tr><th>Problem</th><th>Answer</th></tr>
<tr><td>Needs current or private facts, with sources</td><td>RAG</td></tr><tr><td>Wrong format or tone despite good prompts</td><td>Fine-tuning</td></tr>
<tr><td>Doesn't understand domain jargon</td><td>Continued pre-training</td></tr><tr><td>Big model is good but too slow or expensive</td><td>Distillation</td></tr>
<tr><td>Hasn't been tried yet</td><td>Prompt engineering first</td></tr></table>`}
 ]},
/* ================================================================== 14 */
{id:"eval", t:"Evaluating models, RAG & agents", d:[5],
 intro:"Evaluation is a release gate: run it before switching a model, prompt or retrieval setting.",
 dia:{h:"Bedrock Evaluations: three ways to judge", W:760, H:180, n:[
  ["ds",10,65,130,50,"Prompt dataset\n(JSONL in S3)","s"],["a",190,5,190,46,"Programmatic\n(accuracy, BERTScore…)","b"],["j",190,65,190,46,"LLM-as-a-judge\n(correctness, helpfulness…)","t"],["h",190,125,190,46,"Human workers\n(own team or AWS)","o"],
  ["rep",430,65,150,50,"Scores +\nreport in S3","g"],["gate",620,65,130,50,"Release gate\n(promote or not)","p"]],
  e:[["ds","a"],["ds","j"],["ds","h"],["a","rep"],["j","rep"],["h","rep"],["rep","gate"]]},
 cards:[
 {k:"svc", h:"Amazon Bedrock Evaluations", one:"Managed jobs that score models, RAG and prompts.",
  what:"Create an evaluation job with a dataset and metrics. Results go to S3 and the console report.",
  facts:["<b>Automatic</b>: built-in task metrics (accuracy, robustness, toxicity) and curated datasets.",
   "<b>LLM-as-a-judge</b>: an evaluator model scores quality (correctness, completeness, faithfulness, harmfulness) with explanations.",
   "<b>Human</b>: your workforce rates outputs (subjective quality, brand voice).",
   "<b>RAG evaluation</b>: retrieve-only (context relevance, coverage) or retrieve-and-generate (faithfulness, citation quality). Works with your own RAG output too (bring your own inference responses).",
   "Compare two models or two prompt versions on the same dataset."],
  cue:["'Choose between models before production'","'Measure if retrieval returns the right passages' → retrieve-only RAG evaluation","'Subjective judgement by experts' → human evaluation"],
  not:"Guardrail grounding checks run on live traffic; evaluation jobs score a fixed dataset offline."},
 {k:"concept", h:"Metrics vocabulary", b:`<table><tr><th>Metric</th><th>Means</th></tr>
<tr><td>Faithfulness / groundedness</td><td>Answer is supported by the retrieved context</td></tr><tr><td>Context relevance</td><td>Retrieved chunks relate to the question</td></tr>
<tr><td>Context coverage / recall</td><td>Retrieval found everything needed for the reference answer</td></tr><tr><td>ROUGE</td><td>Word overlap with a reference (summaries)</td></tr>
<tr><td>BLEU</td><td>N-gram precision (translation)</td></tr><tr><td>BERTScore</td><td>Semantic similarity using embeddings</td></tr>
<tr><td>Perplexity</td><td>How surprised a model is by text; lower is better (language modelling)</td></tr></table>`},
 {k:"mm", h:"Evaluation pick-list", b:`<div class="mn">Isolate the stage you suspect: retrieval alone (Retrieve + retrieve-only evaluation), generation alone (fixed context + judge), or end-to-end. Use A/B or canary in production only after the offline gate passes.</div>`}
 ]},
/* ================================================================== 15 */
{id:"obs", t:"Observability & monitoring", d:[4,5],
 intro:"Know which signal answers which question, and which signals are not allowed when prompts contain sensitive data.",
 dia:{h:"Where each Bedrock signal goes", W:760, H:220, n:[
  ["app",10,85,130,50,"App calling\nBedrock","s"],["m",200,10,220,46,"CloudWatch metrics\nAWS/Bedrock (numbers)","b"],["l",200,85,220,46,"Invocation logging\nS3 / CloudWatch Logs (bodies)","o"],["t",200,160,220,46,"CloudTrail\n(who called which API)","p"],
  ["al",480,10,130,46,"Alarms ·\ndashboards","y"],["li",480,85,130,46,"Logs Insights ·\nAthena","y"],["x",640,85,110,46,"X-Ray / ADOT\ntraces","g"]],
  e:[["app","m"],["app","l"],["app","t"],["m","al"],["l","li"]]},
 cards:[
 {k:"svc", h:"Amazon CloudWatch (for GenAI)", one:"Metrics, logs, alarms, dashboards for Bedrock apps.",
  what:"Bedrock publishes runtime metrics automatically; you add custom metrics and alarms; Logs Insights queries invocation logs.",
  facts:["Metrics: Invocations, InvocationLatency, InputTokenCount, OutputTokenCount, InvocationThrottles, client and server errors, guardrail intervention metrics.","Logs Insights: query JSON logs (e.g. top callers by token count).","Custom metrics for things Bedrock can't know (user ratings, grounding score).","Application Signals / GenAI observability dashboards for agents (with ADOT)."],
  cue:["'Alert when latency or throttling rises'","'Dashboard of token usage per model'"],
  not:"Metrics never contain prompt text."},
 {k:"svc", h:"Model invocation logging", one:"Captures full requests and responses for Bedrock calls.",
  what:"Off by default. Turn on per Region; choose S3 and/or CloudWatch Logs; choose text, image and embedding data types.",
  facts:["Records input, output, model ID, identity, token counts and <code>requestMetadata</code>.","Destination in the same account and Region.","Stores the original input even when a guardrail masked it."],
  cue:["'Audit exactly what users asked and what the model answered'"],
  not:"If policy forbids storing prompts or PII, don't enable it (or redact before calling)."},
 {k:"svc", h:"AWS CloudTrail", one:"API audit trail: who did what, when, from where.",
  what:"Records control-plane calls by default (create guardrail, delete KB); data events (InvokeModel) can be enabled.",
  facts:["No prompt or response bodies.","CloudTrail Lake for SQL queries over events.","Evidence for audits and investigations."],
  cue:["'Which user deleted the knowledge base?'"], not:"For content, use invocation logging."},
 {k:"svc", h:"AWS X-Ray / OpenTelemetry (ADOT)", one:"Distributed traces across services and agent steps.",
  what:"Traces show the path of one request through API Gateway, Lambda, Bedrock and tools, with timing per step. AgentCore Observability uses OpenTelemetry.",
  facts:["Find the slow hop in a multi-service request.","Requires CloudWatch Transaction Search for AgentCore spans."],
  cue:["'Which step in the chain adds latency?'"], not:"Metrics give totals; traces give per-request breakdowns."}
 ]}
);
