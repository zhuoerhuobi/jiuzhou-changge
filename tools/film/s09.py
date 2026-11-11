"""第 9 场 · 各从其便：辽的朝堂上南北两班各穿各的；元的大宴上君臣一色，换个季节又换一色。"""
import math
from stage import *

A = {}
GOLD = lambda r, g, b: (r > 0.55) & (g > 0.40) & (b < 0.42) & (r - b > 0.25) & (b < 0.33 * r)   # 最后一条把肤色挡在外面（袍子的金色 b/r 不到 0.3，肤色在 0.4 以上）


def load():
    if A:
        return
    for k in ('court', 'north', 'south', 'feast'):
        A[k] = Sprite.load(f's09-{k}.webp')
    A['feast2'] = recolor(A['feast'], (0.56, 0.36, 0.17), pick=GOLD)


def liao(ctx, t):
    """9-1：北面一班穿本族的衣服，南面一班穿汉式衣冠，各自行礼。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 30, 1.04 + 0.06 * ease(t, 0, 6))
    cover(fr, A['court'], cam, depth=0.35)
    b1 = math.sin(math.pi * ease(t, 1.2, 3.0)); b2 = math.sin(math.pi * ease(t, 2.8, 4.8))
    put(fr, A['north'], cam, 520, 1010, scale=0.78, rot=7 * b1, shadow=(14, 16, 14, 0.42), opacity=ease(t, 0.0, 0.7))
    put(fr, A['south'], cam, 1400, 1010, scale=0.78, rot=-7 * b2, shadow=(14, 16, 14, 0.42), opacity=ease(t, 0.3, 1.0))
    motes(fr, t, 0.5)
    return fr


def feast(ctx, t):
    """9-2：一色的质孙；换一个季节，全场又换成另一色。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(lerp(820, 1100, ease(t, 0, 6)), WH / 2 + 40, 1.12)
    cover(fr, A['court'], cam, depth=0.35, shade=(0.8, 0.9, 1.05))
    a = Canvas(ctx); put(a, A['feast'], cam, WW / 2, 1030, scale=0.84, shadow=None)
    b = Canvas(ctx); put(b, A['feast2'], cam, WW / 2, 1030, scale=0.84, shadow=None)
    gx, gy = ctx.grid(); n = cv2.resize(tile_noise(ctx.H // 4, ctx.W // 4, 6, 23), (ctx.W, ctx.H))
    w = ss(ease(t, 2.6, 4.4) * 1.5 - (0.8 * gx / ctx.W + 0.2 * n), 0, 0.1)
    lay = mix(a, b, w); sh = 0.04 * math.sin(2.2 * t)
    fr.over(lay, shadow=(14, 16, 14, 0.42))
    glint = np.exp(-((gx / ctx.W - ((0.5 * t) % 1.6 - 0.3)) / 0.06) ** 2) * lay.a * 0.16       # 金锦在灯下一闪
    fr.rgb += glint[..., None] * np.array((0.6, 0.85, 1.0), np.float32)
    motes(fr, t, 0.7)
    return fr


SHOTS = [('9-1', 6.0, liao, {'fade_in': 0.5}),
         ('9-2', 6.0, feast, {'x': 0.7, 'fade_out': 0.5})]
