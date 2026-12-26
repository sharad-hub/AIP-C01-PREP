import pathlib, boto3
from common import *

s3 = boto3.client("s3", region_name=REGION)
bucket = f"zenko-kb-{ACCOUNT}-{REGION}"
try:
    s3.create_bucket(Bucket=bucket, CreateBucketConfiguration={"LocationConstraint": REGION})
except s3.exceptions.BucketAlreadyOwnedByYou:
    pass
for f in pathlib.Path(__file__).parent.joinpath("data", "kb").iterdir():
    s3.upload_file(str(f), bucket, f"docs/{f.name}")
    print("uploaded", f.name)
save("kb_bucket", bucket)
print("Bucket:", bucket)
