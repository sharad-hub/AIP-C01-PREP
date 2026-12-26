cd agentcore
python agent.py            # leave running, open a second terminal:
curl -s -X POST http://localhost:8080/invocations -H "Content-Type: application/json" \
  -d '{"prompt": "I am ZK-10002. How many leave days do I have, and how many days until 2027-03-31?"}'
