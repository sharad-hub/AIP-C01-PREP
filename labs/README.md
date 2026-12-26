# AIP-C01 Bedrock hands-on code

Companion files for `../AIP-C01_Bedrock_HandsOn_Guide.html`. Run the labs in order (Lab 0 first).

```bash
python -m venv .venv && source .venv/Scripts/activate   # PowerShell: .venv\Scripts\Activate.ps1
pip install --upgrade boto3 botocore
export AWS_REGION=us-west-2
python 00_check.py
```

- `common.py` – shared clients, model IDs, `save()/load()` of IDs into `lab_state.json`
- `data/kb/` – fictional Zenko Labs documents + metadata for the Knowledge Base labs
- `data/eval/eval_dataset.jsonl` – evaluation dataset for Lab 16
- `agentcore/` – Strands agent for AgentCore Runtime (Lab 12)
- `99_cleanup.py` – deletes resources created by scripts; console-created ones are listed in the guide

## Standalone `_v2` scripts
Every script that imports `common.py` also has a `*_v2.py` twin that contains its own setup
(Region, model IDs, AWS clients, helper functions) with comments - read these to see the full picture
in one file. Both versions do exactly the same thing and share `lab_state.json`.
Lambda code (`10_lambda_leave_tool.py`, `13_lambda_chat.py`) and `agentcore/agent.py` never used
`common.py`, so they are already standalone.
