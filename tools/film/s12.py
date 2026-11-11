"""第 12 场 · 尾：1912 年，他自己拿起剪刀；回到裁衣案，衣服的纸样排开，印和剪刀并排放着；灯灭。"""
import math
from stage import *
from puppets import *
from cast import puppet, CAST
import s00

A = {}
GROUND = 955.0


def load():
    if A:
        return
    s00.load()
    A['street'] = Sprite.load('s11-street.webp'); A['qing'] = puppet('m-qing'); A['scissors'] = split_sheet('p-hand-b.webp')[4]
    A['ask'] = Sprite.load('t-ask.png')
    A['rows'] = [[puppet(n) for n in ('m-zhou', 'm-shenyi', 'm-han', 'm-tang', 'm-song', 'm-ming', 'm-qing')], [puppet(n) for n in ('w-beichao', 'w-song', 'w-ming', 'w-qi')]]


def grey(fr, amount):
    g = fr.rgb.mean(2, keepdims=True); fr.rgb = fr.rgb * (1 - amount) + g * amount * np.array((0.94, 1.0, 1.05), np.float32)


def cut(ctx, t):
    """12-1：颜色褪去，像一张旧照片。他自己拿起剪刀，手停了一下，辫子落下。"""
    fr = Canvas(ctx, opaque=DARK); p = A['qing']; x = WW / 2 + 40
    cam = Cam(x - 40, 520, 1.7 + 0.08 * ease(t, 0, 6))
    cover(fr, A['street'], cam, depth=0.35, blur=2.0)
    raise_ = ease(t, 0.6, 2.2); snip = 3.9; fall = max(0.0, t - snip)
    pose = stand(p, t, breathe=0.4)
    pose['upper_n'] = lerp(pose['upper_n'], 140, raise_) + (5 * math.sin(40 * (t - snip)) * math.exp(-8 * fall) if fall > 0 else 0)   # 手抬到脑后
    pose['fore_n'] = lerp(pose['fore_n'], -200, raise_)
    pose['head'] = pose.get('head', 0) + 6 * raise_ - 10 * ease(t, snip + 0.3, snip + 1.4)
    if fall > 0:                                               # 辫子落下
        pose['off:queue'] = (-10 * fall, 760 * fall * fall); pose['queue'] = -40 * fall; pose['op:queue'] = 1 - ease(fall, 0.7, 1.1)
    lay = actor(fr, p, cam, x, GROUND, pose, opacity=0, hide=('cap',))
    hx, hy = p.point('fore_n', 0.5, 0.96, hip(p, x, GROUND), pose)
    put(lay, A['scissors'], cam, hx - 4, hy + 2, scale=0.30, anchor=(0.2, 0.5), rot=8 + 10 * math.sin(30 * t) * (1 if abs(t - snip) < 0.25 else 0), opacity=raise_, shadow=(3, 4, 3, 0.3))
    fr.over(lay, shadow=(14, 16, 14, 0.42))
    grey(fr, 0.82 * ease(t, 0.0, 1.2))
    return fr


def garments(fr, cam, t, show=1.0):
    """案上排开的衣服：只画衣与裳，不画人。"""
    for r, row in enumerate(A['rows']):
        n = len(row)
        for i, p in enumerate(row):
            k = 0.40; x = WW / 2 - 110 + (i - (n - 1) / 2) * 226; y = 250 + r * 470
            u = ease(show, 0.08 * (i + 3 * r), 0.08 * (i + 3 * r) + 0.4)
            if u <= 0:
                continue
            q = resized(p, k); lay = Canvas(fr.ctx)
            q.draw(lay, cam.m(fr.ctx, 1.0), (x, y - 30 * (1 - u)), {}, shadow=(2, 3, 2, 0.25), only=('skirt', 'torso', 'apron', 'badge'))
            fr.over(lay, opacity=u, shadow=(7, 10, 8, 0.5))


def table(ctx, t):
    """12-2：回到黑漆案。12-3：灯灭，黑底上留下那句问话。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 10, 1.28 - 0.28 * ease(t, 0, 7))
    s00.table(fr, cam, tools=0.0)
    garments(fr, cam, t, show=t / 3.2)
    put(fr, s00.A['seal'], cam, 1650, 700, scale=0.55, anchor=(0.5, 0.5), rot=-8, shadow=(8, 10, 8, 0.5), opacity=ease(t, 3.0, 3.8))
    put(fr, A['scissors'], cam, 1690, 900, scale=0.62, anchor=(0.5, 0.5), rot=64, shadow=(8, 10, 8, 0.5), opacity=ease(t, 3.4, 4.2))
    gx, gy = ctx.grid(); out_ = ease(t, 7.6, 9.4)               # 灯灭
    lx, ly = 0.34 * ctx.W, 0.30 * ctx.H; rad = (1.05 - 0.9 * out_) * ctx.W
    pool = np.exp(-(((gx - lx) ** 2 + (gy - ly) ** 2) / (rad * rad)) * 1.2)
    fr.rgb *= (0.04 * (1 - out_) + (1.0 - out_) * pool * (1 + 0.03 * math.sin(9 * t) * math.sin(2.3 * t)))[..., None] * np.array([0.9, 1.0, 1.06], np.float32)
    motes(fr, t, 0.8 * (1 - out_))
    q = ease(t, 9.4, 10.4) * (1 - ease(t, 11.4, 12.0))
    if q > 0:
        put(fr, A['ask'], Cam(), WW / 2, WH / 2, scale=1.0, anchor=(0.5, 0.5), opacity=q, shadow=None)
    return fr


WITH_1912 = True   # 1912 年剪辫一镜；库里有记载（clothing-queue-1912.json，转引待核）才保留
SHOTS = ([('12-1', 6.0, cut, {'fade_in': 0.6, 'light': {'floor': 0.5}})] if WITH_1912 else []) + [
    ('12-2', 8.0, table, {'light': False, 'x': 0.9 if WITH_1912 else 0.0, 'fade_in': 0.0 if WITH_1912 else 0.6}),
    ('12-3', 4.0, lambda ctx, t: table(ctx, 8.0 + t), {'light': False, 'vignette': 0.2})]
