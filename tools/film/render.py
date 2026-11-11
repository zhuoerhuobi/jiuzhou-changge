#!/usr/bin/env python3
"""按场渲染。用法：
  render.py --scale 0.5 --scenes s00 s01 --out DIR        渲染整场，逐场出 mp4
  render.py --still s01:1-3@2.5 s01:1-4@1 --out sheet.jpg   只出几张静帧拼成一页（自查用）"""
import argparse, importlib, math, os, shutil, subprocess, sys
from multiprocessing import Pool
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import Ctx, ease, light, finish

FPS = 24
ALL = ['s%02d' % i for i in range(13)]
_ctx = None; _mods = {}


def mod(name):
    if name not in _mods:
        m = importlib.import_module(name); m.load(); _mods[name] = m
    return _mods[name]


def shots_of(scene):
    out = []; f = 0
    for name, dur, fn, opts in mod(scene).SHOTS:
        n = int(round(dur * FPS)); out.append(dict(name=name, dur=dur, fn=fn, opts=opts, start=f, n=n)); f += n
    return out


def lit(ctx, shot, t):
    c = shot['fn'](ctx, t)
    lo = shot['opts'].get('light', {})
    if lo is not False:
        light(ctx, c, **lo)
    return c


def frame(ctx, scene, f):
    shots = shots_of(scene)
    i = max(k for k, s in enumerate(shots) if s['start'] <= f)
    s = shots[i]; t = (f - s['start']) / FPS; o = s['opts']
    c = lit(ctx, s, t)
    x = o.get('x', 0.0)
    if x > 0 and t < x and i > 0:              # 与上一镜叠化
        p = lit(ctx, shots[i - 1], shots[i - 1]['dur'] + t); w = ease(t / x)
        c.rgb = p.rgb * (1 - w) + c.rgb * w
    if o.get('fade_in', 0) > 0:
        c.rgb *= ease(t / o['fade_in'])
    if o.get('fade_out', 0) > 0:
        c.rgb *= ease((s['dur'] - t) / o['fade_out'])
    return finish(ctx, c, f, grain=o.get('grain', 0.012), vignette=o.get('vignette', 0.38))


def _init(scale):
    global _ctx
    _ctx = Ctx(scale, FPS)


def _work(job):
    scene, f, path = job
    cv2.imwrite(path, frame(_ctx, scene, f), [cv2.IMWRITE_JPEG_QUALITY, 96])
    return f


_es = None


def _film(job):
    global _es
    import edit
    if _es is None:
        _es = edit.entries()
    f, path = job
    tmp = path + '.part.jpg'; cv2.imwrite(tmp, edit.frame(_ctx, _es, f), [cv2.IMWRITE_JPEG_QUALITY, 95]); os.replace(tmp, path)   # 写完整了才算数
    return f


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--scale', type=float, default=0.5); ap.add_argument('--scenes', nargs='*', default=[])
    ap.add_argument('--out'); ap.add_argument('--still', nargs='*', default=[]); ap.add_argument('--jobs', type=int, default=4); ap.add_argument('--cols', type=int, default=3); ap.add_argument('--strip'); ap.add_argument('--film'); ap.add_argument('--at', nargs='*', default=[]); ap.add_argument('--review', action='store_true'); ap.add_argument('--span', nargs=2, type=float); ap.add_argument('--every', type=float, default=1.0)
    a = ap.parse_args()
    if a.strip:                                    # 整场每隔一段时间抽一帧，拼成一页自查
        _init(a.scale); scene = a.strip; total = sum(s['n'] for s in shots_of(scene)); step = int(round(a.every * FPS)); tiles = []
        for f in range(step // 2, total, step):
            img = cv2.resize(frame(_ctx, scene, f), (400, 225), interpolation=cv2.INTER_AREA)
            cv2.putText(img, '%.1f' % (f / FPS), (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 255), 1, cv2.LINE_AA); tiles.append(img)
        cols = 6; rows = []
        for r in range(0, len(tiles), cols):
            row = tiles[r:r + cols]; row += [np.zeros_like(tiles[0])] * (cols - len(row)); rows.append(np.concatenate(row, 1))
        cv2.imwrite(a.out, np.concatenate(rows, 0), [cv2.IMWRITE_JPEG_QUALITY, 82]); sys.exit(0)
    if a.still:
        _init(a.scale); tiles = []
        for spec in a.still:
            scene, rest = spec.split(':'); name, tt = rest.split('@')
            s = next(x for x in shots_of(scene) if x['name'] == name)
            img = frame(_ctx, scene, s['start'] + int(round(float(tt) * FPS)))
            img = cv2.resize(img, (800, 450), interpolation=cv2.INTER_AREA)
            cv2.putText(img, f'{name} @{tt}', (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA); tiles.append(img)
        rows = []
        for r in range(0, len(tiles), a.cols):
            row = tiles[r:r + a.cols]; row += [np.zeros_like(tiles[0])] * (a.cols - len(row)); rows.append(np.concatenate(row, 1))
        cv2.imwrite(a.out, np.concatenate(rows, 0), [cv2.IMWRITE_JPEG_QUALITY, 86]); sys.exit(0)
    if a.film or a.at or a.review:                 # 按剪辑表（cut.py）出片、出静帧、出逐句对照页
        import edit
        es = edit.entries(); N = int(round(edit.total() * FPS))
        if a.at or a.review:
            _init(a.scale); tiles = []
            pts = [(float(x), '') for x in a.at] if a.at else [(tt, k) for s0, s1, k, _ in edit.said(es) for tt in (s0 + 0.3, s1 - 0.1)]
            if a.review and a.span:
                pts = [p for p in pts if a.span[0] <= p[0] <= a.span[1]]
            for tt, k in pts:
                img = cv2.resize(edit.frame(_ctx, es, int(tt * FPS)), (480, 270), interpolation=cv2.INTER_AREA)
                e = max((x for x in es if x['start'] <= tt), key=lambda x: x['start'])
                cv2.putText(img, '%.1f %s %s' % (tt, e['shot'], k), (6, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1, cv2.LINE_AA); tiles.append(img)
            rows = []
            for r in range(0, len(tiles), a.cols):
                row = tiles[r:r + a.cols]; row += [np.zeros_like(tiles[0])] * (a.cols - len(row)); rows.append(np.concatenate(row, 1))
            cv2.imwrite(a.out, np.concatenate(rows, 0), [cv2.IMWRITE_JPEG_QUALITY, 82]); sys.exit(0)
        f0, f1 = (int(a.span[0] * FPS), min(N, int(a.span[1] * FPS))) if a.span else (0, N)
        # 逐镜缓存：每一镜的帧按“这一镜的写法 + 它所在那场的代码 + 公共代码 + 素材”的指纹存着，没动过的镜头不重渲。
        import hashlib
        here = os.path.dirname(os.path.abspath(__file__)); src = lambda n: open(os.path.join(here, n), 'rb').read()
        common = hashlib.sha1(b''.join(src(n) for n in ('engine.py', 'stage.py', 'puppets.py', 'cast.py', 'horse.py', 'edit.py'))).hexdigest()
        assets = hashlib.sha1(repr(sorted((n, os.path.getmtime(os.path.join(here, 'assets', n))) for n in os.listdir(os.path.join(here, 'assets')))).encode()).hexdigest()
        bit = lambda e: repr((e['shot'], round(e['dur'], 3), [(round(x, 3), round(y, 3)) for x, y in (e['warp'] or [])], e.get('zoom'), e['into'], e.get('light'), e.get('out')))
        jobs = []; plan = []; root = os.path.join(here, '.cache', '%g' % a.scale)
        for i, e in enumerate(es):
            g0 = e['f0']; g1 = es[i + 1]['f0'] if i + 1 < len(es) else N
            key = hashlib.sha1('|'.join([common, assets, hashlib.sha1(src(e['shot'].split(':')[0] + '.py')).hexdigest(), bit(e), bit(es[i - 1]) if i else '', repr(es[i + 1]['into']) if i + 1 < len(es) else '']).encode()).hexdigest()[:16]
            d = os.path.join(root, key); os.makedirs(d, exist_ok=True)
            for g in range(max(g0, f0), min(g1, f1)):
                p = os.path.join(d, '%05d.jpg' % (g - g0)); plan.append(p)
                if not os.path.exists(p):
                    jobs.append((g, p))
        print('要渲染', len(jobs), '帧；缓存命中', len(plan) - len(jobs), '帧', flush=True)
        if jobs:
            with Pool(a.jobs, initializer=_init, initargs=(a.scale,)) as pool:
                for k, _ in enumerate(pool.imap_unordered(_film, jobs, chunksize=24)):
                    if k % 600 == 0:
                        print(k, '/', len(jobs), flush=True)
        lst = a.film + '.txt'; open(lst, 'w').write(''.join(f"file '{p}'\nduration {1 / FPS:.6f}\n" for p in plan))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-r', str(FPS), '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', a.film], check=True)
        os.remove(lst); keep = {os.path.dirname(p) for p in plan}
        if not a.span:                             # 用不上的旧缓存清掉
            for d in os.listdir(root):
                if os.path.join(root, d) not in keep:
                    shutil.rmtree(os.path.join(root, d), ignore_errors=True)
        print('film', len(plan), 'frames ->', a.film); sys.exit(0)
    os.makedirs(a.out, exist_ok=True)
    for scene in (a.scenes or ALL):
        _init(a.scale); total = sum(s['n'] for s in shots_of(scene))
        fdir = os.path.join(a.out, scene + '-frames'); shutil.rmtree(fdir, ignore_errors=True); os.makedirs(fdir)
        jobs = [(scene, f, os.path.join(fdir, '%06d.jpg' % f)) for f in range(total)]
        with Pool(a.jobs, initializer=_init, initargs=(a.scale,)) as pool:
            for k, _ in enumerate(pool.imap_unordered(_work, jobs, chunksize=6)):
                pass
        dst = os.path.join(a.out, scene + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(fdir, '%06d.jpg'), '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', dst], check=True)
        shutil.rmtree(fdir); print(scene, total, 'frames', round(total / FPS, 2), 's ->', dst, flush=True)
