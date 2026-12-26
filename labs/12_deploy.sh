cd agentcore
agentcore configure --entrypoint agent.py --region ${AWS_REGION:-ap-south-1}   # SAME Region as your KB/guardrail; accept defaults
agentcore launch            # newer toolkit versions may name this 'agentcore deploy' - check 'agentcore --help'
agentcore invoke '{"prompt": "I am ZK-10001. How many leave days do I have?"}'
agentcore status
