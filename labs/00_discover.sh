# foundation models from Amazon in us-west-2
aws bedrock list-foundation-models --region us-west-2 --by-provider amazon \
  --query "modelSummaries[].[modelId,inferenceTypesSupported[0]]" --output table

# cross-Region inference profiles (use these IDs as modelId)
aws bedrock list-inference-profiles --region us-west-2 \
  --query "inferenceProfileSummaries[].inferenceProfileId" --output text
