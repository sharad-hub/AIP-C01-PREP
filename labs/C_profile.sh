aws sso login --profile aip-lab           # only for Option 1 (Identity Center)
export AWS_PROFILE=aip-lab AWS_REGION=us-west-2
# PowerShell:  $env:AWS_PROFILE="aip-lab"; $env:AWS_REGION="us-west-2"
aws sts get-caller-identity --query Arn --output text
