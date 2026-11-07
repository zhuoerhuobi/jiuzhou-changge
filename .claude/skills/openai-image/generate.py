#!/usr/bin/env python3
"""Generate an image with the OpenAI Images API and save it as PNG.

With --ref, the reference images go to images/edits so the result keeps
their style. 5xx errors and timeouts are retried with backoff.
"""
import argparse, base64, json, mimetypes, os, time, uuid, urllib.error, urllib.request

p = argparse.ArgumentParser()
p.add_argument("prompt")
p.add_argument("-o", "--output", default="image.png")
p.add_argument("--size", default="1024x1024")
p.add_argument("--quality", default="medium")
p.add_argument("--model", default="gpt-image-2")
p.add_argument("-r", "--ref", action="append", default=[], help="reference image; repeatable")
p.add_argument("--retries", type=int, default=4)
a = p.parse_args()

fields = {"model": a.model, "prompt": a.prompt, "size": a.size, "quality": a.quality}
# The cloud proxy replaces this with the saved key.
auth = "Bearer " + os.environ.get("OPENAI_API_KEY", "proxy-injected")

if a.ref:
    b = uuid.uuid4().hex
    parts = [f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields.items()]
    for path in a.ref:
        mime = mimetypes.guess_type(path)[0] or "image/png"
        name = os.path.basename(path)
        with open(path, "rb") as f:
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="{name}"\r\n'
                         f"Content-Type: {mime}\r\n\r\n".encode() + f.read() + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    url, body, ctype = "https://api.openai.com/v1/images/edits", b"".join(parts), f"multipart/form-data; boundary={b}"
else:
    url, body, ctype = "https://api.openai.com/v1/images/generations", json.dumps(fields).encode(), "application/json"

for attempt in range(a.retries + 1):
    req = urllib.request.Request(url, data=body, headers={"Content-Type": ctype, "Authorization": auth})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            data = json.load(r)
        break
    except urllib.error.HTTPError as e:
        msg = f"HTTP {e.code}: {e.read().decode(errors='replace')[:500]}"
        if e.code < 500 or attempt == a.retries:
            raise SystemExit(msg)
    except (urllib.error.URLError, TimeoutError) as e:
        msg = f"network error: {e}"
        if attempt == a.retries:
            raise SystemExit(msg)
    wait = 5 * 2 ** attempt
    print(f"{msg}; retry in {wait}s", flush=True)
    time.sleep(wait)

with open(a.output, "wb") as f:
    f.write(base64.b64decode(data["data"][0]["b64_json"]))
print(a.output)
