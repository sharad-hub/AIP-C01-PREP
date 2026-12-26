cd LAB/bedrock-handson
python -m venv .venv
source .venv/Scripts/activate      # Git Bash on Windows  (PowerShell: .venv\Scripts\Activate.ps1 ; Linux/CloudShell: source .venv/bin/activate)
pip install --upgrade boto3 botocore
pip install strands-agents bedrock-agentcore bedrock-agentcore-starter-toolkit   # needed in Lab 12
export AWS_REGION=us-west-2         # PowerShell: $env:AWS_REGION="us-west-2"
