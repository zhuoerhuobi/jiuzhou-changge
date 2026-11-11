"""第 6 场 · 圆领：没有印，是风改的——交领合成圆领，宽袖收窄；他走进长安；第三方印，袍色分出品级。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 940.0
PLAIN = lambda r, g, b: (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < 0.20) & (r > 0.42) & (r < 0.94)
DYES = {'zi': (0.46, 0.22, 0.42), 'fei': (0.19, 0.19, 0.66), 'lv': (0.28, 0.46, 0.26), 'qing': (0.50, 0.40, 0.22)}   # 紫、绯、绿、青


def load():
    if A:
        return
    A['north'] = Sprite.load('s05-back.webp'); A['back'] = Sprite.load('s06-back.webp'); A['gate'] = Sprite.load('s06-gate.webp'); A['court'] = Sprite.load('s06-court.webp')
    A['han'] = puppet('m-han'); A['tang'] = puppet('m-tang'); A['seal'] = Sprite.load('t-seal-zhenguan.png'); A['paper'] = Sprite.load('p-cloth.webp')
    A['cloth'] = Sprite.load('p-cloth.webp').crop(300, 330, 420, 330).tinted(lambda rgb: rgb * np.array((0.13, 0.12, 0.12), np.float32))
    A['dyed'] = {k: variant(A['tang'], lambda s, c=c: recolor(s, c, pick=PLAIN)) for k, c in DYES.items()}


def turning(ctx, t):
    """6-1：他迎着风站着，交领合拢成圆领，宽袖收窄，脚上换成靴。6-2：一块黑巾裹上头。"""
    fr = Canvas(ctx, opaque=DARK); x = 1000
    close = ease(t, 8.0, 8.8)
    a, b = A['han'], A['tang']
    hx, hy = b.point('head', 0.5, 0.45, hip(b, x, GROUND), {})
    cam = Cam(lerp(x - 40, hx + 10, close), lerp(WH / 2 + 60, hy + 40, close), lerp(1.22 + 0.14 * ease(t, 0, 8), 2.7, close))
    warm = ease(t, 2.5, 7.5)
    cover(fr, A['north'], cam, depth=0.3); cover(fr, A['back'], cam, depth=0.3, opacity=warm)
    gust = 0.6 + 0.4 * math.sin(1.7 * t)
    pa = sleeves(a, stand(a, t), 5 * t, 10 + 8 * gust); pa['fore_n'] = -6 - 18 * gust; pa['fore_f'] = -6 - 14 * gust
    pb = stand(b, t); pb['spr:skirt'] = sway(b.parts['skirt']['spr'], 5 * t, 5 + 4 * gust)
    la = actor(fr, a, cam, x, GROUND, pa, opacity=0); lb = actor(fr, b, cam, x, GROUND, pb, opacity=0)
    gx, gy = ctx.grid(); n = cv2.resize(tile_noise(ctx.H // 4, ctx.W // 4, 6, 41), (ctx.W, ctx.H))
    v = cam.m(ctx, 1.0) @ np.array([x, 0, 1.0]); xn = (gx - (float(v[0]) - 170 * ctx.s * cam.zoom)) / (340 * ctx.s * cam.zoom)
    w = ss(ease(t, 1.4, 7.4) * 1.5 - (0.75 * xn + 0.25 * n), 0, 0.14)                      # 顺着风向，自左向右换过去
    # 头留到 6-2：一块黑巾从头上掠过，掠过之后已是幞头
    nk = cam.m(ctx, 1.0) @ np.array([x, hy + 120, 1.0]); sweep = ease(t, 8.9, 10.2)
    cx_ = lerp(hx - 330, hx + 330, sweep); cv = cam.m(ctx, 1.0) @ np.array([cx_, hy, 1.0])
    wh = np.full_like(gx, ease(t, 9.2, 9.9))                  # 头巾在特写里换：一息之间
    w = np.where(gy < nk[1], wh, w)
    fr.over(mix(la, lb, w), shadow=(14, 16, 14, 0.42))
    flakes(fr, t, amount=(1 - warm) * 0.9, seed=5, n=170, vx=260, vy=150, size=(1.6, 5.0), alpha=0.8)
    wind(fr, t, strength=0.95 * (1 - 0.5 * close), seed=14, alpha=0.2)
    return fr


def changan(ctx, t):
    """6-3：长安的城门。他走向城门，走进门洞里去。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, lerp(WH / 2 + 60, WH / 2 - 10, ease(t, 0, 4.5)), 1.06 - 0.04 * ease(t, 0, 6))
    cover(fr, A['back'], cam, depth=0.25, dy=-170)
    put(fr, A['gate'], cam, WW / 2, 990, scale=1.7, depth=0.92, shadow=(16, 18, 20, 0.42))
    far = ease(t, 0.3, 5.4); k = lerp(0.34, 0.25, far); g = lerp(1010, 978, far); x = lerp(380, WW / 2 - 10, far)
    p = resized(A['tang'], k); pose, dy = walk(p, 2 * math.pi * t / 0.9, 1.0, stride=44, hem=8)
    lay = actor(fr, p, cam, x, g, pose, dy=dy, opacity=0)
    lay.rgb *= 1 - 0.75 * ease(t, 4.6, 5.6)                    # 进了门洞，人没入暗处
    fr.over(lay, opacity=1 - ease(t, 5.2, 5.9), shadow=(8, 9, 8, 0.4))
    motes(fr, t, 0.5)
    return fr


def ranks(ctx, t):
    """6-5：朝堂上一排剪裁相同的圆领袍，袍色自前向后染成紫、绯、绿、青。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(lerp(820, 1120, ease(t, 0.3, 6.5)), WH / 2 + 30, 1.08)
    cover(fr, A['court'], cam, depth=0.35)
    order = ['zi', 'zi', 'fei', 'fei', 'lv', 'qing']; gx, gy = ctx.grid(); yn = (gy / ctx.H - 0.30) / 0.62
    for i in reversed(range(6)):
        x = 1560 - i * 250; me = (i == 4); k = 0.52 if me else 0.5
        p = A['tang']; pose = stand(p, t + 1.3 * i, breathe=0.7)
        if me:                                                 # 他低头看了看染成绿色的袖子
            lk = ease(t, 5.0, 5.9); pose['upper_n'] = lerp(pose['upper_n'], -14, lk); pose['fore_n'] = lerp(pose['fore_n'], -62, lk); pose['head'] = pose.get('head', 0) + 13 * lk
        plain = actor(fr, p, cam, x, GROUND + 10, pose, k=k, opacity=0, flip=True)
        u = ease(t, 1.0 + 0.55 * i, 2.0 + 0.55 * i)
        if u > 0:
            dp = dict(pose); dp['spr:skirt'] = sway(A['dyed'][order[i]].parts['skirt']['spr'], 2 * math.pi * 0.3 * (t + 1.3 * i), 2.0 * 0.7)   # 下摆也要用染过的那张
            dyed = actor(fr, A['dyed'][order[i]], cam, x, GROUND + 10, dp, k=k, opacity=0, flip=True)
            plain = mix(plain, dyed, ss(u * 1.35 - yn, 0, 0.16))
        fr.over(plain, shadow=(12, 14, 13, 0.4))
    return fr


SHOTS = [('6-1', 8.0, turning, {'fade_in': 0.5}),
         ('6-2', 4.0, lambda ctx, t: turning(ctx, 8.0 + t), {}),
         ('6-3', 6.0, changan, {'x': 0.7}),
         ('6-4', 3.0, lambda ctx, t: seal_card(ctx, t, A['seal'], A['paper'], tone=(0.60, 0.70, 0.78)), {}),
         ('6-5', 7.0, ranks, {'fade_out': 0.5})]
