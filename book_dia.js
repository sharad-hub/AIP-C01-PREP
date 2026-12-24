/* Original diagrams for the course companion checklist.
   diagram: {h, W, H, n:[[id,x,y,w,h,label,color]], e:[[from,to,label,dashed]], cap}
   colors: b blue, t teal, o orange, p purple, g green, r red, y yellow, s slate */
window.BOOK_DIA = {
m1: [
 {h:"Dynamic model selection with fallback", W:760, H:210, cap:"One API in front; a router picks the model per request from rules in AppConfig, and falls back when a call fails.", n:[
  ["c",10,80,100,50,"Client","s"],["api",130,80,120,50,"API Gateway","b"],["r",275,80,150,50,"Lambda router\n(reads rules)","o"],["cfg",275,5,150,46,"AppConfig\nrouting rules","y"],
  ["sm",470,10,150,46,"Small model\nsimple requests","t"],["lg",470,82,150,46,"Large model\ncomplex requests","t"],["fb",470,154,150,46,"Fallback\ncache / polite reply","r"],["cw",645,82,105,46,"CloudWatch\nmetrics","y"]],
  e:[["c","api"],["api","r"],["cfg","r","",1],["r","sm"],["r","lg"],["r","fb","on failure",1],["lg","cw","",1]]},
 {h:"Circuit breaker: stop calling a failing model", W:760, H:230, cap:"Closed = normal. Too many failures opens the circuit (use the fallback). After a cool-down one test call decides: success closes it, failure re-opens it.", n:[
  ["cl",10,40,180,60,"CLOSED\ncalls go to the model","g"],["op",340,40,200,60,"OPEN\nskip model, use fallback","r"],["hf",460,160,200,56,"HALF-OPEN\nsend one test call","y"]],
  e:[["cl","op","failures ≥ threshold"],["op","hf","cool-down"],["hf","cl","test OK"]]},
 {h:"Canary release of a new model or prompt", W:760, H:190, cap:"Send a small share of traffic to the new version, compare metrics, then promote or roll back.", n:[
  ["u",10,70,110,50,"Users","s"],["sp",150,70,170,50,"Traffic split\n(AppConfig / alias)","o"],["v1",360,10,170,50,"Current version\n95% of traffic","b"],["v2",360,125,170,50,"New version\n5% of traffic","p"],
  ["m",570,65,180,60,"Compare metrics\nquality · latency · cost\n→ promote or roll back","g"]],
  e:[["u","sp"],["sp","v1"],["sp","v2"],["v1","m"],["v2","m"]]}
],
m2: [
 {h:"Data quality pipeline before indexing or training", W:760, H:220, cap:"Validate early: bad records go to quarantine with an alert instead of reaching the model.", n:[
  ["raw",10,60,120,56,"S3 raw\nupload","s"],["lv",150,60,120,56,"Lambda\nformat checks","o"],["dq",290,60,130,56,"Glue Data\nQuality rules","b"],["pii",440,60,140,56,"Comprehend\nredact PII","p"],["ok",600,60,150,56,"S3 clean →\nKB / training","g"],
  ["q",290,160,130,50,"Quarantine\n+ alert","r"]],
  e:[["raw","lv"],["lv","dq"],["dq","pii"],["pii","ok"],["dq","q","fails",1]]},
 {h:"Multimodal processing pipeline", W:760, H:220, cap:"Each modality gets its own extraction step; results are normalised into one JSON record linked by ID.", n:[
  ["a",10,10,140,46,"Audio / video","s"],["i",10,85,140,46,"Images","s"],["d",10,160,140,46,"PDF / scans","s"],
  ["tr",200,10,170,46,"Transcribe\n(text + timestamps)","o"],["im",200,85,170,46,"Resize / describe\n(multimodal FM)","o"],["tx",200,160,170,46,"Textract / Data\nAutomation","o"],
  ["js",420,85,140,46,"Normalise to\nJSON by ID","b"],["fm",600,85,150,46,"Bedrock model\nor Knowledge Base","t"]],
  e:[["a","tr"],["i","im"],["d","tx"],["tr","js"],["im","js"],["tx","js"],["js","fm"]]},
 {h:"Token efficiency: same question, fewer tokens", W:760, H:150, cap:"Cache the stable system prompt, summarise old turns, and send only the best few chunks.", n:[
  ["b0",10,20,70,46,"Before\n6,000","s"],["b1",90,20,88,46,"System\n800","b"],["b2",178,20,330,46,"Full chat history  3,000 tokens","o"],["b3",508,20,242,46,"10 retrieved chunks  2,200","p"],
  ["a0",10,90,70,46,"After\n1,500","g"],["a1",90,90,88,46,"System\n(cached)","b"],["a2",178,90,100,46,"History\nsummary","o"],["a3",278,90,120,46,"3 best\nchunks","p"]], e:[]}
],
m3: [
 {h:"Choosing a vector store", W:760, H:240, cap:"Start from the requirement words in the question.", n:[
  ["c1",10,10,290,46,"Hybrid search, tuning, high query rate","s"],["c2",10,68,290,46,"Team uses SQL, vectors next to tables","s"],["c3",10,126,290,46,"Huge collection, lowest cost, rare queries","s"],["c4",10,184,290,46,"Fastest start, fully managed RAG","s"],
  ["s1",380,10,370,46,"Amazon OpenSearch (Serverless or managed)","g"],["s2",380,68,370,46,"Aurora PostgreSQL with pgvector","g"],["s3",380,126,370,46,"Amazon S3 Vectors","g"],["s4",380,184,370,46,"Bedrock Knowledge Bases (quick-create store)","t"]],
  e:[["c1","s1"],["c2","s2"],["c3","s3"],["c4","s4"]]},
 {h:"Hierarchical chunking: search small, return big", W:760, H:225, cap:"Small child chunks match precisely; the larger parent chunk gives the model enough context.", n:[
  ["doc",10,80,120,60,"Document","s"],["p1",180,28,160,56,"Parent chunk\n~1,500 tokens","b"],["p2",180,135,160,56,"Parent chunk\n~1,500 tokens","b"],
  ["c1",390,5,140,40,"Child 300","o"],["c2",390,58,140,40,"Child 300 ✓ match","g"],["c3",390,120,140,40,"Child 300","o"],["c4",390,175,140,40,"Child 300","o"],
  ["ret",590,50,160,60,"Prompt gets the\nwhole parent chunk","t"]],
  e:[["doc","p1"],["doc","p2"],["p1","c1"],["p1","c2"],["p2","c3"],["p2","c4"],["c2","ret","",1]]},
 {h:"Hybrid retrieval with query rewriting and reranking", W:760, H:210, cap:"Keyword search catches exact terms (IDs, codes); vector search catches meaning; the reranker orders the merged list.", n:[
  ["q",10,82,90,46,"Question","s"],["rw",120,82,110,46,"Rewrite /\ndecompose","o"],["kw",255,22,130,46,"Keyword\nsearch","b"],["vs",255,142,130,46,"Vector\nsearch","p"],
  ["mg",410,82,100,46,"Merge","y"],["rr",530,82,100,46,"Reranker","r"],["fm",650,82,100,46,"Top chunks\n→ model","t"]],
  e:[["q","rw"],["rw","kw"],["rw","vs"],["kw","mg"],["vs","mg"],["mg","rr"],["rr","fm"]]}
],
m4: [
 {h:"Anatomy of a production prompt", W:760, H:275, cap:"Fixed parts first (cacheable), changing parts last; tags separate instructions from data.", n:[
  ["l1",10,10,360,36,"1. Role / persona","b"],["l2",10,54,360,36,"2. Task instructions & rules","b"],["l3",10,98,360,36,"3. Examples (few-shot)","p"],
  ["l4",10,142,360,36,"4. Output format (JSON schema)","p"],["l5",10,186,360,36,"5. Context in <docs> tags","o"],["l6",10,230,360,36,"6. User question","o"],
  ["r1",430,30,320,60,"Stable part → put first\ngood for prompt caching","g"],["r2",430,185,320,60,"Changes every call → put last\ntags block injected instructions","y"]],
  e:[["l2","r1","",1],["l5","r2","",1]]},
 {h:"Prompt chain with branching (Flows-style)", W:760, H:210, cap:"Each step validates its output; a condition picks the next prompt.", n:[
  ["in",10,80,90,50,"Input","s"],["cls",125,80,130,50,"Classify\nprompt","b"],["cond",280,80,110,50,"Condition","y"],
  ["s1",420,15,150,50,"Summarise\nprompt","p"],["s2",420,145,150,50,"Knowledge\nBase answer","t"],["val",600,80,150,50,"Validate format\n→ response","g"]],
  e:[["in","cls"],["cls","cond"],["cond","s1","summary"],["cond","s2","question"],["s1","val"],["s2","val"]]},
 {h:"Prompt lifecycle (managed like code)", W:760, H:195, cap:"No prompt reaches production without tests, review and a version you can roll back to.", n:[
  ["dr",10,10,220,50,"Draft / change","s"],["ts",270,10,220,50,"Test suite +\nevaluation","b"],["ap",530,10,220,50,"Review &\napprove","p"],
  ["mo",10,135,220,50,"Monitor quality\n& usage logs","y"],["dp",270,135,220,50,"Deploy (canary)\nrollback ready","o"],["vr",530,135,220,50,"Immutable\nversion","g"]],
  e:[["dr","ts"],["ts","ap"],["ap","vr"],["vr","dp"],["dp","mo"],["mo","dr"]]}
],
m5: [
 {h:"AgentCore building blocks around your agent", W:760, H:245, cap:"Your agent code (any framework) runs in Runtime; the other services plug in as needed.", n:[
  ["u",10,95,110,50,"User / app","s"],["id",150,95,150,50,"Identity\ninbound auth","r"],["rt",340,95,180,50,"Runtime\nyour agent code","t"],
  ["mem",340,10,180,50,"Memory\nshort + long term","p"],["ob",340,185,180,50,"Observability\ntraces → CloudWatch","y"],
  ["gw",570,40,180,50,"Gateway\nAPIs → MCP tools","o"],["tl",570,150,180,50,"Browser ·\nCode Interpreter","b"]],
  e:[["u","id"],["id","rt"],["mem","rt","",1],["rt","ob","",1],["rt","gw"],["rt","tl"]]},
 {h:"From prototype to production", W:760, H:120, cap:"Add one capability at a time; each removes a production blocker.", n:[
  ["a",10,35,135,56,"Local agent\n(e.g. Strands)","s"],["b",160,35,135,56,"+ Runtime\nisolation, scale","t"],["c",310,35,135,56,"+ Memory\ncontext","p"],
  ["d",460,35,135,56,"+ Gateway &\nIdentity","o"],["e",610,35,140,56,"+ Observability\n& evaluation","y"]],
  e:[["a","b"],["b","c"],["c","d"],["d","e"]]}
],
m6: [
 {h:"Defence in depth around a model call", W:760, H:170, cap:"Several independent layers, so one miss doesn't become an incident.", n:[
  ["l1",10,15,110,56,"WAF +\nsign-in","b"],["l2",135,15,110,56,"Validate +\nredact PII","o"],["l3",260,15,110,56,"Guardrail\n(input)","r"],
  ["l4",385,15,110,56,"Model +\nscoped tools","t"],["l5",510,15,110,56,"Guardrail\n(output)","r"],["l6",635,15,115,56,"Check, log,\naudit","y"],
  ["base",10,105,740,50,"Underneath everything: IAM least privilege · KMS encryption · PrivateLink · CloudTrail","s"]],
  e:[["l1","l2"],["l2","l3"],["l3","l4"],["l4","l5"],["l5","l6"]]},
 {h:"Human-in-the-loop review", W:760, H:210, cap:"Only uncertain or high-risk outputs go to people; their corrections improve the system.", n:[
  ["o",10,80,130,50,"Model output","t"],["cf",170,80,150,50,"Confidence /\nrisk check","y"],["ok",380,10,170,50,"Deliver\nautomatically","g"],
  ["hr",380,150,170,50,"A2I human\nreview","o"],["fb",600,150,150,50,"Corrections →\ntest set / tuning","p"],["dl",600,80,150,50,"Deliver\ncorrected answer","g"]],
  e:[["o","cf"],["cf","ok","high"],["cf","hr","low"],["hr","fb"],["hr","dl"]]}
],
m7: [
 {h:"Multi-layer caching (each arrow = cache miss)", W:760, H:170, cap:"Each layer answers what it can; only true misses reach the model.", n:[
  ["r",10,55,90,56,"Request","s"],["l1",120,55,120,56,"Edge cache\n(CloudFront)","b"],["l2",260,55,110,56,"API\ncache","b"],["l3",390,55,150,56,"Semantic cache\n(ElastiCache /\nMemoryDB)","p"],
  ["l4",560,55,100,56,"Prompt\ncache","o"],["m",680,55,70,56,"Model","t"]],
  e:[["r","l1"],["l1","l2"],["l2","l3"],["l3","l4"],["l4","m"]]},
 {h:"Semantic cache lookup", W:760, H:215, cap:"Similar questions reuse an earlier answer; tune the similarity threshold and expire entries when data changes.", n:[
  ["q",10,82,110,50,"Question","s"],["em",145,82,110,50,"Embed","p"],["lk",280,82,140,50,"Search cache\n(vector)","b"],
  ["hit",480,10,150,50,"Return cached\nanswer","g"],["ms",480,155,130,50,"Call model","t"],["st",630,155,120,50,"Store answer\n+ embedding","y"]],
  e:[["q","em"],["em","lk"],["lk","hit","similarity ≥ 0.9"],["lk","ms","miss"],["ms","st"]]}
],
m8: [
 {h:"Monitoring architecture for a GenAI app", W:760, H:230, cap:"Logs for content, metrics for health, custom metrics for quality and business value.", n:[
  ["br",10,90,130,50,"App +\nBedrock","t"],["lg",190,10,170,50,"Invocation logs\nS3 / CW Logs","o"],["mt",190,90,170,50,"CloudWatch\nmetrics","b"],["cu",190,170,170,50,"Custom metrics\nquality · cost/request","p"],
  ["q",410,10,160,50,"Logs Insights /\nAthena","y"],["al",410,90,160,50,"Alarms + anomaly\ndetection","r"],["db",410,170,160,50,"Dashboards\n(ops + business)","g"],["ar",610,90,140,50,"SNS / Lambda\nauto-response","s"]],
  e:[["br","lg"],["br","mt"],["br","cu"],["lg","q"],["mt","al"],["cu","db"],["al","ar"]]},
 {h:"Hallucination check before delivery", W:760, H:200, cap:"Score the answer against its sources; low scores trigger a retry or a safe fallback.", n:[
  ["a",10,75,140,50,"Answer +\nsources","t"],["g",180,75,160,50,"Grounding check\n(Guardrails)","r"],["ok",400,10,160,50,"Deliver with\ncitations","g"],
  ["fx",400,140,160,50,"Re-retrieve or\nre-prompt","o"],["fb",600,140,150,50,"Fallback reply\n+ metric","y"]],
  e:[["a","g"],["g","ok","pass"],["g","fx","low"],["fx","fb","",1]]}
],
m9: [
 {h:"Quality gate in the release pipeline", W:760, H:200, cap:"Every change to prompt, model or data is evaluated against the baseline before release.", n:[
  ["ch",10,75,120,50,"Change\nprompt/model/data","s"],["pl",150,75,110,50,"Pipeline","b"],["ev",280,75,140,50,"Evaluation job\n(test set)","p"],["gt",440,75,110,50,"Scores ≥\nbaseline?","y"],
  ["dp",590,10,160,50,"Canary deploy\n+ monitor","g"],["bl",590,140,160,50,"Block + report\nregression","r"]],
  e:[["ch","pl"],["pl","ev"],["ev","gt"],["gt","dp","yes"],["gt","bl","no"]]},
 {h:"Where to measure a RAG system", W:760, H:200, cap:"Measure retrieval and generation separately so you know which one to fix.", n:[
  ["q",10,30,110,50,"Question","s"],["rt",160,30,140,50,"Retriever","b"],["cx",340,30,130,50,"Context\nchunks","o"],["gn",510,30,120,50,"Generator\n(model)","t"],["an",660,30,90,50,"Answer","g"],
  ["m1",160,120,310,60,"Context relevance · coverage\n(retrieve-only evaluation)","p"],["m2",510,120,240,60,"Faithfulness · correctness\n(LLM-as-a-judge)","p"]],
  e:[["q","rt"],["rt","cx"],["cx","gn"],["gn","an"],["m1","rt","",1],["m2","gn","",1]]}
],
m10: [
 {h:"Event-driven AI integration", W:760, H:200, cap:"Business systems emit events; AI work runs asynchronously and results flow back.", n:[
  ["sys",10,75,120,50,"Business\nsystem","s"],["eb",150,75,120,50,"EventBridge\nrules","y"],["sf",290,75,130,50,"Step Functions\n/ Lambda","p"],["br",440,75,110,50,"Bedrock","t"],
  ["db",580,10,170,50,"Results → DB / S3","g"],["cb",580,140,170,50,"Callback / SQS\nto source system","b"]],
  e:[["sys","eb"],["eb","sf"],["sf","br"],["br","db"],["br","cb"]]},
 {h:"Identity federation and fine-grained access", W:760, H:200, cap:"Users sign in once with the corporate IdP; tokens carry attributes that drive ABAC decisions.", n:[
  ["u",10,75,100,50,"Employee","s"],["idp",130,75,150,50,"Corporate IdP\nSAML / OIDC","b"],["ic",300,75,150,50,"Identity Center\n/ Cognito","p"],
  ["api",470,75,130,50,"API Gateway\nauthoriser","o"],["be",620,10,130,50,"AI backend\n(IAM role)","t"],["abac",620,140,130,50,"ABAC tags\ndept · project","y"]],
  e:[["u","idp"],["idp","ic"],["ic","api"],["api","be"],["abac","be","",1]]},
 {h:"Cross-Region disaster recovery", W:760, H:220, cap:"A standby Region with replicated data takes over when health checks fail.", n:[
  ["r53",290,5,180,46,"Route 53\nhealth-check failover","y"],["a",30,80,300,56,"Region A (active)\nAPI · Lambda · Bedrock","g"],["b",430,80,300,56,"Region B (standby)\nsame stack via IaC","s"],
  ["d",30,165,700,46,"Replicated data: DynamoDB global tables · S3 replication · vector index rebuilt from S3","b"]],
  e:[["r53","a"],["r53","b","on failure",1],["a","d","",1],["b","d","",1]]}
]
};
