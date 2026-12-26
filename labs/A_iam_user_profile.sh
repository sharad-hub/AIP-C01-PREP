aws configure --profile aip-lab          # paste key id + secret, region us-west-2, output json
export AWS_PROFILE=aip-lab               # PowerShell: $env:AWS_PROFILE="aip-lab"
aws sts get-caller-identity              # shows ...:user/aip-lab-admin
