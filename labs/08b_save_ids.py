from common import *
kbs = ag.list_knowledge_bases()["knowledgeBaseSummaries"]
kb = next(k for k in kbs if k["name"] == "zenko-kb")
ds = ag.list_data_sources(knowledgeBaseId=kb["knowledgeBaseId"])["dataSourceSummaries"][0]
save("kb_id", kb["knowledgeBaseId"]); save("ds_id", ds["dataSourceId"])
print("KB", kb["knowledgeBaseId"], "DS", ds["dataSourceId"])
