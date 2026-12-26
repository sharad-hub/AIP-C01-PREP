"""15_make_batch_input_v2.py - standalone version of 15_make_batch_input.py (no common.py needed).
Run:  python 15_make_batch_input_v2.py
"""
import json, os, pathlib
import boto3

# --- Lab code ------------------------------------------------------------------
with open("batch_input.jsonl", "w") as f:
    for i in range(100):                              # most models need >= 100 records per job
        body = {"schemaVersion": "messages-v1",
                "messages": [{"role": "user", "content": [{"text": f"Write a one-line product tip #{i} for a robot vacuum."}]}],
                "inferenceConfig": {"maxTokens": 40}}
        f.write(json.dumps({"recordId": f"r{i:04d}", "modelInput": body}) + "\n")
print("Upload batch_input.jsonl to S3, then Bedrock -> Batch inference -> Create job (Nova Micro, output S3 prefix).")
