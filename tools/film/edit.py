"""剪辑：把 cut.py 的剪辑表铺成全片时间线。画面、旁白、字幕、声音都从这一张表出。
每一条：shot='s03:3-1'（场:镜）、dur 新时长、zoom 缓推、warp 把新时间映回镜头原来的时间（[(新, 旧), ...]，缺省不变）、
into 进入方式（'cut' 硬切、('x', 秒) 叠化、('dip', 秒) 暗转）、say 旁白 [(镜内秒, 句号)]、sfx 音效 [(镜内秒, 名字, 音量)]。"""
import importlib, os, re
import numpy as np
from engine import ease, light, finish

FPS = 24
_mods = {}


def mod(name):
    if name not in _mods:
        m = importlib.import_module(name); m.load(); _mods[name] = m
    return _mods[name]


def entries():
    """剪辑表铺成时间线。表里的落点按 cut.REF 那组句长写的；实际配音的句长不同，就把时间线在每句话的位置上推开或收拢：
    镜头长短、句子与音效的落点、镜头里的动作时刻都跟着走，句与句之间的空当不变。"""
    import cut
    from voice import dur
    raw = []; t0 = 0.0
    for e in cut.CUT:
        e = dict(e); e.setdefault('into', 'cut'); e.setdefault('say', []); e.setdefault('sfx', []); e.setdefault('warp', None)
        e['start'] = t0; t0 += e['dur']; raw.append(e)
    ref = getattr(cut, 'REF', {}); lines = [(e['start'] + off, ref.get(k, 0.0), dur(k) - ref[k]) for e in raw for off, k in e['say'] if k in ref and abs(dur(k) - ref[k]) > 0.02]

    def G(x):                                      # 旧时间线上的时刻 → 新时间线上的时刻
        return x + sum(d * min(max((x - a) / max(r, 1e-6), 0.0), 1.0) for a, r, d in lines)

    out = []
    for e in raw:
        if lines:
            s0, s1 = e['start'], e['start'] + e['dur']; n0 = G(s0); old = dict(e)
            pts = sorted({0.0, e['dur']} | {round(i * 0.5, 2) for i in range(int(e['dur'] / 0.5) + 1)} | {w[0] for w in (e['warp'] or []) if 0 <= w[0] <= e['dur']})
            e['warp'] = [(G(s0 + p) - n0, warped(old, p)) for p in pts]
            e['say'] = [(G(s0 + off) - n0, k) for off, k in e['say']]
            e['sfx'] = [(G(s0 + it[0]) - n0,) + tuple(it[1:]) for it in e['sfx']]
            if 'mus_at' in e:
                e['mus_at'] = G(s0 + e['mus_at']) - n0
            e['start'] = n0; e['dur'] = G(s1) - n0
        out.append(e)
    for e in out:                                  # 对到整帧，免得镜头之间漏帧
        e['f0'] = int(round(e['start'] * FPS))
    return out


def total():
    es = entries(); return es[-1]['start'] + es[-1]['dur']


def warped(e, t):
    w = e['warp']
    if not w:
        return t
    if t <= w[0][0]:
        return w[0][1] + (t - w[0][0])
    for (a, x), (b, y) in zip(w, w[1:]):
        if t <= b:
            return x + (y - x) * (t - a) / (b - a)
    return w[-1][1] + (t - w[-1][0])               # 表外：照原速往下走


def shot_frame(ctx, e, t):
    scene, name = e['shot'].split(':'); m = mod(scene)
    _, _, fn, opts = next(s for s in m.SHOTS if s[0] == name)
    c = fn(ctx, warped(e, t)); lo = e.get('light', opts.get('light', {}))
    if lo is not False:
        light(ctx, c, **lo)
    if e.get('zoom'):                              # 缓推：在成像上再推近一点（cx, cy 按 1920×1080 写，倍数从 z0 到 z1）
        import cv2, numpy as np
        cx, cy, z0, z1 = e['zoom']; z = z0 + (z1 - z0) * ease(t / e['dur']); k = ctx.W / 1920.0
        M = np.float32([[z, 0, ctx.W / 2 - z * cx * k], [0, z, ctx.H / 2 - z * cy * k]])
        M[0, 2] = min(0.0, max(M[0, 2], ctx.W - z * ctx.W)); M[1, 2] = min(0.0, max(M[1, 2], ctx.H - z * ctx.H))
        c.rgb = cv2.warpAffine(c.rgb, M, (ctx.W, ctx.H), flags=cv2.INTER_LINEAR)
    return c, opts


def frame(ctx, es, g):
    """全片第 g 帧。"""
    T = g / FPS; i = max(k for k, e in enumerate(es) if e['f0'] <= g); e = es[i]; t = T - e['start']
    c, opts = shot_frame(ctx, e, t); into = e['into']
    if isinstance(into, tuple) and into[0] == 'x' and t < into[1] and i > 0:
        p, _ = shot_frame(ctx, es[i - 1], es[i - 1]['dur'] + t); w = ease(t / into[1]); c.rgb = p.rgb * (1 - w) + c.rgb * w
    if isinstance(into, tuple) and into[0] == 'dip' and t < into[1]:
        c.rgb *= ease(t / into[1])
    nxt = es[i + 1]['into'] if i + 1 < len(es) else ('dip', e.get('out', 1.2))
    if isinstance(nxt, tuple) and nxt[0] == 'dip':
        c.rgb *= ease((e['dur'] - t) / nxt[1])
    return finish(ctx, c, g, grain=opts.get('grain', 0.012), vignette=opts.get('vignette', 0.38))


def said(es=None):
    """全片旁白：[(起, 止, 句号, 文字)]。"""
    from script import TEXT
    from voice import dur
    out = []
    for e in es or entries():
        for off, k in e['say']:
            out.append((e['start'] + off, e['start'] + off + dur(k), k, TEXT[k]))
    return sorted(out)


def cues(es=None, limit=17):
    """字幕：长句在标点处拆开，按字数分配时间；每条多留一小会儿。"""
    out = []
    for a, b, k, text in said(es):
        parts = [text]
        if len(text) > limit:
            bits = [x for x in re.split(r'(?<=[，。：；？])', text) if x]; parts = ['']
            for x in bits:
                if parts[-1] and len(parts[-1]) + len(x) > limit:
                    parts.append('')
                parts[-1] += x
        n = sum(len(p) for p in parts); t = a
        for j, p in enumerate(parts):
            d = (b - a) * len(p) / n; out.append([t, t + d + (0.35 if j == len(parts) - 1 else 0.0), p.rstrip('，')]); t += d
    for x, y in zip(out, out[1:]):
        x[1] = min(x[1], y[0] - 0.04)
    return out


def stamp(x):
    return '%02d:%02d:%06.3f' % (int(x // 3600), int(x % 3600 // 60), x % 60)


def vtt():
    return '\n'.join(['WEBVTT', ''] + [f'{stamp(a)} --> {stamp(b)}\n{t}\n' for a, b, t in cues()])


def report():
    es = entries(); sd = said(es); prev = 0.0
    for e in es:
        print('%6.1f %-9s %4.1fs %s' % (e['start'], e['shot'], e['dur'], e['into'] if e['into'] != 'cut' else ''))
        for a, b, k, text in sd:
            if e['start'] <= a < e['start'] + e['dur']:
                flag = ' !!重叠' if a < prev - 0.01 else (' !!出镜' if b > e['start'] + e['dur'] + 0.6 else '')
                print('         %6.1f–%-6.1f 隔%4.1f %s %s%s' % (a, b, a - prev, k, text, flag)); prev = b
    sp = sum(b - a for a, b, _, _ in sd); print('全片 %.1f 秒；旁白 %.1f 秒（%.0f%%），%d 句' % (total(), sp, 100 * sp / total(), len(sd)))


if __name__ == '__main__':
    report()
