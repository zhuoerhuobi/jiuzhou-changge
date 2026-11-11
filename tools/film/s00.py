"""第 0 场 · 案：黑暗里一盏灯亮起，照出裁衣案；尺、剪、印入画；片名显在素帛上，被风吹去。"""
import math
from stage import *

A = {}


def load():
    if A:
        return
    A['table'] = Sprite.load('s00-table.webp'); A['cloth'] = Sprite.load('p-cloth.webp')
    A['ruler'], A['shears'], A['seal'], A['needle'] = split_sheet('p-tools.webp')
    title = Sprite.load('t-title.png'); A['title'] = title.tinted(lambda rgb: rgb * 0 + np.array((0.16, 0.13, 0.12), np.float32))


CLOTH = (WW / 2, WH / 2 + 30)   # 素帛在案上的位置


def ripple(spr, t, amp):
    """素帛被风吹皱。"""
    if amp <= 0:
        return spr
    gx, gy = np.meshgrid(np.arange(spr.w, dtype=np.float32), np.arange(spr.h, dtype=np.float32))
    dy = amp * np.sin(gx / 90.0 - 7 * t) * (0.4 + 0.6 * gx / spr.w) + 0.5 * amp * np.sin(gx / 37.0 - 11 * t + 1.0)
    return spr.remap(gx + 0.3 * dy, gy + dy)


def table(fr, cam, tools=1.0, t=0.0):
    """案面与案上的工具。tools：尺、剪、印各自入画的进度（0—1 的三元组或一个数）。"""
    cover(fr, A['table'], cam, depth=1.0, scale=max(WW / A['table'].w, WH / A['table'].h) * 1.22)
    tr, ts, tz = (tools, tools, tools) if not isinstance(tools, tuple) else tools
    for spr, u, home, start, rot, sc in ((A['ruler'], tr, (WW / 2 - 40, 250), (-900, 0), -4, 0.95), (A['shears'], ts, (1560, 830), (800, 120), 18, 0.62), (A['seal'], tz, (300, 800), (-300, 500), -8, 0.5)):
        if u <= 0:
            continue
        e = back(u, c=1.2); lift = (1 - min(1.0, u)) * 26
        put(fr, spr, cam, home[0] + start[0] * (1 - e), home[1] + start[1] * (1 - e), scale=sc, anchor=(0.5, 0.5), rot=rot + 14 * (1 - e), shadow=(8 + lift, 10 + lift, 8 + lift * 0.5, 0.5))


def scene(ctx, t):
    fr = Canvas(ctx, opaque=DARK)
    zoom = keys(t, [(0, 2.3), (3.6, 2.1), (6.2, 1.0), (14, 1.07)])
    cam = Cam(keys(t, [(0, 560), (3.6, 600), (6.2, WW / 2)]), keys(t, [(0, 420), (3.6, 440), (6.2, WH / 2)]), zoom)
    table(fr, cam, tools=(ease(t, 6.4, 7.5), ease(t, 7.3, 8.4), ease(t, 8.2, 9.3)), t=t)
    gust = ease(t, 11.6, 12.6) * (1 - ease(t, 13.6, 14.4))
    cloth = ripple(A['cloth'], t, 16 * gust)
    sc = 1180 / A['cloth'].w
    put(fr, cloth, cam, CLOTH[0], CLOTH[1], scale=sc, anchor=(0.5, 0.5), shadow=(10, 14, 12, 0.5))
    reveal = ease(t, 9.8, 11.0) * (1 - ease(t, 11.9, 12.9))
    if reveal > 0:
        ti = ripple(A['title'], t, 16 * gust * A['title'].w / A['cloth'].w)
        put(fr, ti, cam, CLOTH[0], CLOTH[1] - 6, scale=560 / A['title'].w, anchor=(0.5, 0.5), opacity=0.92 * reveal, shadow=None)
    wind(fr, t, strength=gust, seed=4, alpha=0.3)
    # 灯：先只有一点光，再慢慢照开
    gx, gy = ctx.grid(); grow = keys(t, [(0, 0.0), (0.6, 0.0), (4.2, 0.55), (6.4, 1.0)])
    lx, ly = 0.34 * ctx.W, 0.30 * ctx.H; rad = (0.10 + 0.95 * grow) * ctx.W
    pool = np.exp(-(((gx - lx) ** 2 + (gy - ly) ** 2) / (rad * rad)) * 1.2)
    flick = 1 + 0.03 * math.sin(9 * t) * math.sin(2.3 * t)
    fr.rgb *= (0.04 + (0.5 + 0.5 * grow) * pool * flick)[..., None] * np.array([0.9, 1.0, 1.06], np.float32)
    motes(fr, t, amount=0.9 * grow)
    return fr


SHOTS = [('0-1', 5.0, lambda ctx, t: scene(ctx, t), {'light': False, 'fade_in': 1.2}),
         ('0-2', 5.0, lambda ctx, t: scene(ctx, 5.0 + t), {'light': False}),
         ('0-3', 4.0, lambda ctx, t: scene(ctx, 10.0 + t), {'light': False})]
