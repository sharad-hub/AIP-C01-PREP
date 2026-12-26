cd LAB/bedrock-handson
python -m venv .venv
source .venv/Scripts/activate      # Git Bash   | PowerShell: .venv\Scripts\Activate.ps1 | Linux/Mac/CloudShell: source .venv/bin/activate
python -m pip install --upgrade pip
pip install --upgrade boto3 botocore
pip install strands-agents bedrock-agentcore bedrock-agentcore-starter-toolkit   # Lab 12
python -c "import boto3; print('boto3', boto3.__version__)"
