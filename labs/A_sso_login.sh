aws configure sso
#  SSO session name: aip
#  SSO start URL:   https://d-xxxxxxxxxx.awsapps.com/start   (your portal URL)
#  SSO region:      us-west-2                                (Identity Center home Region)
#  scopes:          (press Enter)
#  -> browser opens, approve, pick the account and AdministratorAccess
#  CLI default region: us-west-2   output: json   profile name: aip-lab

aws sso login --profile aip-lab          # repeat when the session expires (8 h)
export AWS_PROFILE=aip-lab               # PowerShell: $env:AWS_PROFILE="aip-lab"
aws sts get-caller-identity              # shows ...assumed-role/AWSReservedSSO_AdministratorAccess.../aip-admin
