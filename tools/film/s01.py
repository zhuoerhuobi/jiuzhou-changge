"""第 1 场 · 垂衣裳：剪刀把素帛裁成衣、裳两片，两片立起穿到他身上；祭坛前，他与众人一齐下拜。"""
import math
from stage import *
from puppets import *
from cast import puppet
import s00

A = {}
import os
FAR_BEND = float(os.environ.get('FAR_BEND', '1'))
GROUND = 905.0
MAN_X = 1090.0


def load():
    if A:
        return
    s00.load()
    A['back'] = Sprite.load('s01-back.webp'); A['altar'] = Sprite.load('s01-altar.webp'); A['fg'] = Sprite.load('s01-fg.webp')
    A['flat'] = puppet('m-zhou'); A['man'] = A['flat'].left; A['gui'] = split_sheet('p-hand-a.webp')[0]


def holding(p, t, pos, bowed=0.0, flip=True, amount=1.0):
    """执圭肃立：两手合在胸前同一处，圭就握在那里。返回姿势与两手所在的位置。"""
    pose = stand(p, t, breathe=0.6)
    if bowed > 0:
        pose['torso'] = pose.get('torso', 0) + 40 * bowed; pose['head'] = pose.get('head', 0) + 10 * bowed
    cx, cy = p.point('torso', 0.5, 0.50, pos, pose, flip)        # 胸腹之间
    f = -1 if flip else 1; tor = math.radians(pose.get('torso', 0)) * f
    tg = (cx + 215 * p.k / 0.58 * math.cos(tor) * f, cy + 215 * p.k / 0.58 * math.sin(tor) * f)
    for side in ('f', 'n'):
        reach(p, pose, side, tg, pos, flip, amount=amount, bend=FAR_BEND if side == 'f' else 1.0)
    return pose, tg


def gui(fr, p, cam, tg, pose, depth=1.0, opacity=1.0, flip=True):
    put(fr, A['gui'], cam, tg[0], tg[1] + 14 * p.k / 0.58, scale=0.34 * p.k / 0.58, anchor=(0.5, 0.80), depth=depth, rot=pose.get('torso', 0) * (-0.9 if flip else 0.9), opacity=opacity, shadow=(3, 4, 3, 0.3))


def altar_set(fr, cam, t, smoke=0.0):
    cover(fr, A['back'], cam, depth=0.3)
    mist(fr, t, amount=0.28, y=0.56, h=0.16)
    put(fr, A['altar'], cam, 420, 930, scale=0.74, depth=0.85, shadow=(12, 14, 14, 0.4))
    if smoke > 0:                                # 鼎上的烟，直直地升
        ctx = fr.ctx; ov = np.zeros((ctx.H, ctx.W), np.float32); m = cam.m(ctx, 0.85)
        for j in range(60):
            s = j / 59.0; x = 330 + 10 * math.sin(5 * s + 0.6 * t) * s; y = 560 - 430 * s * smoke
            v = m @ np.array([x, y, 1.0]); cv2.circle(ov, (int(v[0]), int(v[1])), max(1, int((5 + 16 * s) * ctx.s)), float(0.5 * (1 - s)), -1, cv2.LINE_AA)
        ov = cv2.GaussianBlur(ov, (0, 0), 9 * ctx.s) * 0.5 * smoke
        fr.rgb *= (1 - ov)[..., None]; fr.rgb += ov[..., None] * np.array((0.80, 0.84, 0.86), np.float32)


def crowd(fr, cam, t, bowed, show=1.0):
    """身后三个同样装束的人，离他远一些、小一些，各站各的位置。"""
    p0 = A['man']
    for i in range(3):
        x = 1420 + i * 170; k = 0.50 - 0.02 * i; g = GROUND - 14 - 10 * i
        q = resized(p0, k); pos = hip(q, x, g)
        b = float(ss(bowed - 0.12 * (i + 1), 0, 1)) if bowed > 0 else 0.0
        pose, tg = holding(q, t + i * 0.7, pos, b, flip=True)
        lay = actor(fr, q, cam, x, g, pose, depth=0.96, opacity=0, part_shadow=(2, 3, 2, 0.25), flip=True)
        gui(lay, q, cam, tg, pose, depth=0.96, flip=True)
        lay.rgb *= 0.72; fr.over(lay, opacity=show, shadow=(8, 10, 9, 0.3))


def cut(ctx, t):
    """1-1：剪刀走过，素帛分成上下两片，各自染色、成形。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 20, 1.07 + 0.38 * ease(t, 0, 1.2))
    s00.table(fr, cam, tools=(1.0, 0.0, 1.0), t=t)
    cloth = A_cloth(); sc = 1180 / cloth.w; cx, cy = s00.CLOTH
    go = ease(t, 0.4, 1.9); gap = 12 * ease(t, 1.5, 2.3); fold = ease(t, 2.2, 2.9); open_ = ease(t, 2.85, 3.6)
    half = cloth.h // 2
    top, bot = cloth.crop(0, 0, cloth.w, half), cloth.crop(0, half, cloth.w, cloth.h - half)
    tor, skt = A['flat'].parts['torso']['spr'], A['flat'].parts['skirt']['spr']
    for piece, target, y0, home in ((top, tor, cy - half * sc / 2 - gap, (cx - 190, cy - 20)), (bot, skt, cy + half * sc / 2 + gap, (cx + 190, cy + 10))):
        x, y = lerp(cx, home[0], fold), lerp(y0, home[1], fold)
        if fold < 1:                                       # 布片向中间收窄
            put(fr, piece, cam, x, y, scale=sc, sx=1 - 0.86 * fold, anchor=(0.5, 0.5), shadow=(3, 5, 5, 0.35))
        if open_ > 0:                                      # 翻开来，已是染好、裁成的衣片
            put(fr, target, cam, home[0], home[1], scale=0.66, sx=0.14 + 0.86 * back(open_, c=1.3), anchor=(0.5, 0.5), shadow=(8, 12, 10, 0.5))
    sx = lerp(cx - 760, cx + 780, go)                     # 剪刀自左向右走过
    put(fr, s00.A['shears'], cam, sx, cy + 6 * math.sin(26 * t) * (1 - go), scale=0.62, anchor=(0.2, 0.5), rot=3 * math.sin(30 * t), shadow=(16, 20, 12, 0.5))
    light(ctx, fr, floor=0.3); motes(fr, t, 0.8)
    return fr


def A_cloth():
    return s00.A['cloth']


INTRO = {'skirt': 0.0, 'torso': 0.5, 'apron': 1.0, 'head': 1.3, 'upper_f': 1.6, 'fore_f': 1.6, 'upper_n': 1.8, 'fore_n': 1.8, 'shoe_f': 2.2, 'shoe_n': 2.4}
FROM = {'skirt': (250, 200, 0), 'torso': (-350, -160, 0), 'apron': (0, -700, 0), 'head': (0, -520, 0), 'upper_f': (700, -100, -150), 'fore_f': (0, 0, 0),
        'upper_n': (-700, -100, 150), 'fore_n': (0, 0, 0), 'shoe_f': (-900, 0, 0), 'shoe_n': (-900, 0, 0)}


def dressing(p, t):
    """1-2：部件依次到位。"""
    pose = stand(p, t, breathe=0.4 * ease(t, 3.0, 4.0))
    for name, t0 in INTRO.items():
        u = (t - t0) / 0.8; e = back(u, c=1.5); dx, dy, da = FROM[name]
        pose['off:' + name] = (dx * (1 - e), dy * (1 - e)); pose[name] = pose.get(name, 0) + da * (1 - e); pose['op:' + name] = ease(t, t0, t0 + 0.15)
    return pose


def rise(ctx, t):
    """1-2：案面隐去，天地显出来；衣、裳和其余部件依次到位，拼成一个人。"""
    fr = Canvas(ctx, opaque=DARK)
    cam = Cam(WW / 2, WH / 2, 1.3 - 0.3 * ease(t, 0.2, 2.6))
    altar_set(fr, cam, t)
    w = 1 - ease(t, 0.0, 1.2)
    if w > 0:
        lay = Canvas(ctx, opaque=DARK); s00.table(lay, Cam(WW / 2, WH / 2 + 20, 1.45), tools=0.0); light(ctx, lay, floor=0.3)
        fr.rgb = fr.rgb * (1 - w) + lay.rgb * w
    p = A['man']; pose = dressing(p, t)
    actor(fr, p, cam, MAN_X, GROUND, pose, flip=True)
    return fr


def rite(ctx, t, zoom_to=1.0):
    """1-3、1-4：他执圭肃立，众人随他下拜。t 从 1-3 起算。"""
    fr = Canvas(ctx, opaque=DARK)
    z = keys(t, [(0, 1.0), (6.0, 1.05), (7.6, 1.3), (13, 1.36)])
    cam = Cam(keys(t, [(0, WW / 2), (6.0, WW / 2 - 10), (7.6, MAN_X - 30)]), keys(t, [(0, WH / 2), (6.0, WH / 2), (7.6, WH / 2 + 60)]), z)
    altar_set(fr, cam, t, smoke=ease(t, 1.0, 5.0))
    b = keys(t, [(0, 0.0), (8.0, 0.0), (9.8, 1.0), (10.8, 1.0), (12.4, 0.0)])
    crowd(fr, cam, t, b, show=ease(t, 0.6, 2.2))
    p = A['man']; pos = hip(p, MAN_X, GROUND)
    pose, tg = holding(p, t, pos, b, flip=True, amount=ease(t, 0.2, 1.6))
    actor(fr, p, cam, MAN_X, GROUND, pose, flip=True)
    gui(fr, p, cam, tg, pose, opacity=ease(t, 1.2, 1.8), flip=True)
    put(fr, A['fg'], cam, WW / 2, WH + 90 + 420 * (z - 1), scale=1.5, depth=1.7, shadow=(14, 16, 18, 0.4), blur=3.0, opacity=ease(t, 0, 1.2))
    return fr


SHOTS = [('1-1', 4.0, cut, {'light': False}),
         ('1-2', 5.0, rise, {}),
         ('1-3', 6.0, lambda ctx, t: rite(ctx, t), {'x': 0.8}),
         ('1-4', 7.0, lambda ctx, t: rite(ctx, 6.0 + t), {'fade_out': 0.5})]
