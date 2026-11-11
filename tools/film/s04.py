"""第 4 场 · 袍：绕襟垂直成了直裾，袖子鼓到最宽；冠上几道梁就是几等官；他抱着简册走进官署。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 930.0


def load():
    if A:
        return
    A['back'] = Sprite.load('s04-back.webp'); A['hats'] = split_sheet('s04-hats.webp')
    A['que'] = split_sheet('s04-que.webp'); A['court'] = Sprite.load('s03-court.webp')
    A['shenyi'] = puppet('m-shenyi'); A['han'] = puppet('m-han'); A['slips'] = split_sheet('p-hand-a.webp')[1]


def gate(fr, cam, t, rise=1.0):
    cover(fr, A['back'], cam, depth=0.3)
    e = back(rise, c=1.0) if rise < 1 else 1.0
    for spr, x in zip(A['que'], (560, 1360)):
        put(fr, spr, cam, x, 900 + 900 * (1 - e), scale=0.82, depth=0.8, shadow=(14, 16, 18, 0.42))


def change(ctx, t):
    """4-1：深衣换成袍。没有印，是慢慢变的：自上而下换过去，袖子鼓起来。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 20, 1.1 + 0.08 * ease(t, 0, 5))
    gate(fr, cam, t, rise=ease(t, 0.0, 1.4))
    a, b = A['shenyi'], A['han']; x = 960
    la = actor(fr, a, cam, x, GROUND, sleeves(a, stand(a, t), 3 * t, 5), opacity=0)
    puff = math.sin(math.pi * ease(t, 2.2, 3.8))             # 袖子鼓到最宽，再落定
    pb = sleeves(b, stand(b, t), 3 * t, 6 + 10 * puff)
    pb['scale:fore_n'] = 1 + 0.22 * puff; pb['scale:fore_f'] = 1 + 0.22 * puff; pb['upper_n'] = pb['upper_n'] + 14 * puff; pb['upper_f'] = pb['upper_f'] - 14 * puff
    lb = actor(fr, b, cam, x, GROUND, pb, opacity=0)
    gx, gy = ctx.grid(); n = tile_noise(ctx.H // 4, ctx.W // 4, 6, 31); n = cv2.resize(n, (ctx.W, ctx.H))
    w = ss(ease(t, 1.0, 3.0) * 1.5 - (0.8 * gy / ctx.H + 0.2 * n), 0, 0.12)
    fr.over(mix(la, lb, w), shadow=(14, 16, 14, 0.42))
    return fr


def ranks(ctx, t):
    """4-2：镜头扫过一排官吏，冠上的梁一道、两道、三道。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(lerp(640, 1280, ease(t, 0.3, 4.7)), WH / 2 + 10, 1.22)
    cover(fr, A['court'], cam, depth=0.3, blur=4.0, shade=(0.8, 0.8, 0.8))
    for i, spr in enumerate(A['hats']):
        x = 520 + i * 440; near = math.exp(-((cam.cx - x) / 230.0) ** 2)
        put(fr, spr, cam, x, 1010 + 6 * math.sin(1.1 * t + i), scale=1.12, shadow=(14, 18, 16, 0.42), shade=tuple([0.72 + 0.28 * near] * 3))
    return fr


def office(ctx, t):
    """4-3：他抱着简册走进官署，宽袖几乎拖到地。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 20, 1.06)
    gate(fr, cam, t)
    p = A['han']; ph = 2 * math.pi * t / 1.1; x = 520 + 150 * t
    pose, dy = walk(p, ph, 1.0, stride=40, swing=6, hem=8)
    pose['upper_n'] = -26; pose['fore_n'] = -84; pose['upper_f'] = -20; pose['fore_f'] = -80     # 两臂抱着简册
    sleeves(p, pose, ph, 12)
    actor(fr, p, cam, x, GROUND, pose, dy=dy)
    hx, hy = p.point('fore_n', 0.5, 0.9, hip(p, x, GROUND, dy), pose)
    put(fr, A['slips'], cam, hx + 8, hy + 6, scale=0.36, anchor=(0.5, 0.6), rot=-64, shadow=(3, 4, 3, 0.3))
    return fr


SHOTS = [('4-1', 5.0, change, {'fade_in': 0.4}),
         ('4-2', 5.0, ranks, {'x': 0.5}),
         ('4-3', 4.0, office, {'x': 0.5, 'fade_out': 0.5})]
