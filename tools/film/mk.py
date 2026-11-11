#!/usr/bin/env python3
"""按 specs.py 批量出图，存成 assets/<名>.webp；已有的跳过。用法：mk.py 名字... | --all [--force]"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import specs
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'assets')

def one(name):
    sp = specs.SPEC[name]; dst = os.path.join(OUT, name + '.webp')
    if os.path.exists(dst) and '--force' not in sys.argv:
        return name + ' (已有)'
    tmp = os.path.join(tempfile.gettempdir(), f'film-{name}.png')
    cmd = [sys.executable, os.path.join(HERE, 'gen.py'), tmp, sp['prompt'], '--size', sp.get('size', '1536x1024'), '--quality', sp.get('quality', 'medium')]
    if sp.get('transparent', True):
        cmd += ['--transparent', '--model', sp.get('model', 'gpt-image-2.6-sunburst')]
    else:
        cmd += ['--model', sp.get('model', 'gpt-image-2')]
    for r in sp.get('ref', []):
        cmd += ['--ref', os.path.join(OUT, r + '.webp')]
    for attempt in range(3):
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(tmp):
            Image.open(tmp).save(dst, 'WEBP', quality=95, method=6); os.remove(tmp)
            return name + ' ok'
    return name + ' 失败: ' + (r.stdout + r.stderr)[-300:]

names = list(specs.SPEC) if '--all' in sys.argv else [a for a in sys.argv[1:] if not a.startswith('--')]
with ThreadPoolExecutor(4) as ex:
    for msg in ex.map(one, names):
        print(msg, flush=True)
