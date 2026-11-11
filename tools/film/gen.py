#!/usr/bin/env python3
"""出图：经 Responses 后台任务调用图像模型，不受连接时限影响。
用法：gen.py OUT PROMPT [--ref f ...] [--size WxH] [--quality q] [--model m] [--transparent]
提示词存档在 specs.py，批量出图用 mk.py。"""
import argparse, base64, json, mimetypes, os, sys, time, urllib.request, urllib.error
p = argparse.ArgumentParser(); p.add_argument('out'); p.add_argument('prompt'); p.add_argument('--ref', action='append', default=[])
p.add_argument('--size', default='1536x1024'); p.add_argument('--quality', default='medium'); p.add_argument('--model', default='gpt-image-2')
p.add_argument('--driver', default='gpt-5.4-mini'); p.add_argument('--transparent', action='store_true')
a = p.parse_args()
H = {'Authorization': 'Bearer sk-dummy', 'Content-Type': 'application/json'}
def call(url, body=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=H)
    for i in range(6):
        try: return json.load(urllib.request.urlopen(req, timeout=90))
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:600]
            if e.code < 500 and e.code != 429: print('HTTP', e.code, msg); sys.exit(1)
        except Exception as e: msg = str(e)
        time.sleep(6 * (i + 1))
    print('failed', msg); sys.exit(1)
tool = {'type': 'image_generation', 'model': a.model, 'size': a.size, 'quality': a.quality, 'output_format': 'png'}
if a.transparent: tool['background'] = 'transparent'
content = [{'type': 'input_text', 'text': 'Generate exactly this with the image tool, passing the description unchanged:\n\n' + a.prompt}]
for f in a.ref:
    content.append({'type': 'input_image', 'image_url': f'data:{mimetypes.guess_type(f)[0] or "image/png"};base64,' + base64.b64encode(open(f, 'rb').read()).decode()})
r = call('https://api.openai.com/v1/responses', {'model': a.driver, 'background': True, 'tools': [tool], 'tool_choice': {'type': 'image_generation'}, 'input': [{'role': 'user', 'content': content}]})
rid = r['id']; t0 = time.time()
while r.get('status') in ('queued', 'in_progress'):
    time.sleep(5); r = call('https://api.openai.com/v1/responses/' + rid)
if r.get('status') != 'completed': print(r.get('status'), json.dumps(r.get('error') or r.get('incomplete_details') or '')[:600]); sys.exit(1)
for item in r['output']:
    if item.get('type') == 'image_generation_call' and item.get('result'):
        open(a.out, 'wb').write(base64.b64decode(item['result']))
        print(a.out, round(time.time() - t0), 's'); sys.exit(0)
print('no image', json.dumps(r['output'])[:600]); sys.exit(1)
