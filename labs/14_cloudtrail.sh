aws cloudtrail lookup-events --region us-west-2 \
  --lookup-attributes AttributeKey=EventSource,AttributeValue=bedrock.amazonaws.com \
  --max-results 10 --query "Events[].[EventTime,EventName,Username]" --output table
