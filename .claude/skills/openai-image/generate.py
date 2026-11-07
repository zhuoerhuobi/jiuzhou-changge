#!/usr/bin/env python3
"""Generate an image with the OpenAI Images API and save it as PNG."""
import argparse, base64, json, os, urllib.error, urllib.request

p = argparse.ArgumentParser()
p.add_argument("prompt")
p.add_argument("-o", "--output", default="image.png")
p.add_argument("--size", default="1024x1024")
p.add_argument("--quality", default="medium")
p.add_argument("--model", default="gpt-image-2")
a = p.parse_args()

req = urllib.request.Request(
    "https://api.openai.com/v1/images/generations",
    data=json.dumps({"model": a.model, "prompt": a.prompt, "size": a.size, "quality": a.quality}).encode(),
    headers={
        "Content-Type": "application/json",
        # The cloud proxy replaces this with the saved key.
        "Authorization": "Bearer " + os.environ.get("OPENAI_API_KEY", "proxy-injected"),
    },
)
try:
    with urllib.request.urlopen(req, timeout=300) as r:
        data = json.load(r)
except urllib.error.HTTPError as e:
    raise SystemExit(f"HTTP {e.code}: {e.read().decode(errors='replace')}")
with open(a.output, "wb") as f:
    f.write(base64.b64decode(data["data"][0]["b64_json"]))
print(a.output)
