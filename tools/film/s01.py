"""第 1 场 · 垂衣裳：剪刀把素帛裁成衣、裳两片，两片立起穿到他身上；祭坛前，他与众人一齐下拜。"""
import math
from stage import *
from puppets import *
from cast import puppet
import s00

A = {}
GROUND = 905.0
MAN_X = 1090.0


def load():
    if A:
        return
    s00.load()
    A['back'] = Sprite.load('s01-back.webp'); A['altar'] = Sprite.load('s01-altar.webp'); A['fg'] = Sprite.load('s01-fg.webp')
    A['man'] = puppet('m-zhou'); A['gui'] = split_sheet('p-hand-a.webp')[0]


def holding(p, t, bowed=0.0):
    """执圭肃立：两手合在胸前。"""
    pose = stand(p, t, breathe=0.6)
    for side, d in (('n', 0), ('f', 6)):
        pose['upper_' + side] = -30 + d; pose['fore_' + side] = -100
    return bow(pose, bowed, deep=42) if bowed > 0 else pose


def gui(fr, p, cam, pos, pose, k=None, depth=1.0, opacity=1.0, flip=False):
    q = p if k is None else resized(p, k)
    hx, hy = q.point('fore_n', 0.5, 0.93, pos, pose, flip)
    put(fr, A['gui'], cam, hx + (-4 if flip else 4), hy + 8, scale=0.36 * q.k / 0.58, anchor=(0.5, 0.82), depth=depth, rot=pose.get('torso', 0) * (-0.9 if flip else 0.9), opacity=opacity, shadow=(3, 4, 3, 0.3))


def altar_set(fr, cam, t, rise=1.0, smoke=0.0):
    cover(fr, A['back'], cam, depth=0.3)
    mist(fr, t, amount=0.28, y=0.56, h=0.16)
    e = back(rise, c=1.1) if rise < 1 else 1.0
    put(fr, A['altar'], cam, 420, 930 + 520 * (1 - e), scale=0.74, depth=0.85, shadow=(12, 14, 14, 0.4))
    if smoke > 0:                                # 鼎上的烟，直直地升
        ctx = fr.ctx; ov = np.zeros((ctx.H, ctx.W), np.float32); m = cam.m(ctx, 0.85)
        for j in range(60):
            s = j / 59.0; x = 330 + 10 * math.sin(5 * s + 0.6 * t) * s; y = 560 - 430 * s * smoke
            v = m @ np.array([x, y, 1.0]); cv2.circle(ov, (int(v[0]), int(v[1])), max(1, int((5 + 16 * s) * ctx.s)), float(0.5 * (1 - s)), -1, cv2.LINE_AA)
        ov = cv2.GaussianBlur(ov, (0, 0), 9 * ctx.s) * 0.5 * smoke
        fr.rgb *= (1 - ov)[..., None]; fr.rgb += ov[..., None] * np.array((0.80, 0.84, 0.86), np.float32)


def crowd(fr, cam, t, bowed, show=1.0):
    """身后一排同样装束的人影。"""
    p = A['man']
    for i in range(5):
        x = 1360 + i * 122; k = 0.46 - 0.012 * i; d = 0.12 * (i + 1)
        b = float(ss(bowed - d, 0, 1)) if bowed > 0 else 0.0
        pose = holding(p, t + i * 0.7, b); pos = hip(p, x, GROUND - 26 - 5 * i, k=k)
        lay = actor(fr, p, cam, x, GROUND - 26 - 5 * i, pose, depth=0.93, k=k, opacity=0, part_shadow=(2, 3, 2, 0.25), flip=True)
        lay.rgb *= 0.62; fr.over(lay, opacity=show, shadow=(8, 10, 9, 0.3))


def cut(ctx, t):
    """1-1：剪刀走过，素帛分成上下两片，各自染色、成形。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 20, 1.07 + 0.38 * ease(t, 0, 1.2))
    s00.table(fr, cam, tools=(1.0, 0.0, 1.0), t=t)
    cloth = A_cloth(); sc = 1180 / cloth.w; cx, cy = s00.CLOTH
    go = ease(t, 0.4, 1.9); gap = 40 * ease(t, 1.5, 2.3); fold = ease(t, 2.2, 2.9); open_ = ease(t, 2.85, 3.6)
    half = cloth.h // 2
    top, bot = cloth.crop(0, 0, cloth.w, half), cloth.crop(0, half, cloth.w, cloth.h - half)
    tor, skt = A['man'].parts['torso']['spr'], A['man'].parts['skirt']['spr']
    for piece, target, y0, home in ((top, tor, cy - half * sc / 2 - gap, (cx - 190, cy - 20)), (bot, skt, cy + half * sc / 2 + gap, (cx + 190, cy + 10))):
        x, y = lerp(cx, home[0], fold), lerp(y0, home[1], fold)
        if fold < 1:                                       # 布片向中间收窄
            put(fr, piece, cam, x, y, scale=sc, sx=1 - 0.86 * fold, anchor=(0.5, 0.5), shadow=(8, 12, 10, 0.5))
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
    """1-2：两片立起，镜头由俯转平；1-3：布景竖起。"""
    fr = Canvas(ctx, opaque=DARK)
    tilt = ease(t, 0.0, 1.6)                               # 案面沉下去，天地升起来
    cam = Cam(WW / 2, WH / 2, 1.45 - 0.45 * ease(t, 0.2, 2.4))
    if tilt < 1:
        tc = Cam(WW / 2, WH / 2 + 20 - 1100 * tilt, 1.45)
        s00.table(fr, tc, tools=(1.0, 0.0, 1.0)); dim(fr, 0.5 * tilt)
    if tilt > 0:
        lay = Canvas(ctx, opaque=DARK); altar_set(lay, cam, t, rise=ease(t, 2.6, 4.2) if t < 5 else 1.0)
        w = ease(t, 0.3, 1.8); fr.rgb = fr.rgb * (1 - w) + lay.rgb * w
    p = A['man']; pose = dressing(p, t)
    actor(fr, p, cam, MAN_X, GROUND, pose, flip=True)
    return fr


def rite(ctx, t, zoom_to=1.0):
    """1-3、1-4：他执圭肃立，众人随他下拜。t 从 1-3 起算。"""
    fr = Canvas(ctx, opaque=DARK)
    z = keys(t, [(0, 1.0), (6.0, 1.06), (7.4, 1.36), (13, 1.42)])
    cam = Cam(keys(t, [(0, WW / 2), (6.0, WW / 2 - 20), (7.4, MAN_X - 60)]), keys(t, [(0, WH / 2), (6.0, WH / 2), (7.4, WH / 2 + 70)]), z)
    altar_set(fr, cam, t, smoke=ease(t, 1.0, 5.0))
    b = keys(t, [(0, 0.0), (8.0, 0.0), (9.8, 1.0), (10.8, 1.0), (12.4, 0.0)])
    crowd(fr, cam, t, b, show=ease(t, 0.6, 2.2))
    p = A['man']; raise_ = ease(t, 0.2, 1.6)
    pose = stand(p, t, breathe=0.6); hp = holding(p, t, b)
    pose = {k: (lerp(pose.get(k, 0), hp[k], raise_) if isinstance(hp[k], (int, float)) else hp[k]) for k in hp}
    turn = ease(t, 0.0, 0.5)
    actor(fr, p, cam, MAN_X, GROUND, pose, flip=True)
    gui(fr, p, cam, hip(p, MAN_X, GROUND), pose, opacity=ease(t, 0.9, 1.7), flip=True)
    put(fr, A['fg'], cam, WW / 2, WH + 60 + 500 * (1 - ease(t, 0.0, 1.4)) + 420 * (z - 1), scale=1.5, depth=1.7, shadow=(14, 16, 18, 0.4), blur=3.0)
    return fr


SHOTS = [('1-1', 4.0, cut, {'light': False}),
         ('1-2', 5.0, rise, {'x': 0.0}),
         ('1-3', 6.0, lambda ctx, t: rite(ctx, t), {'x': 0.8}),
         ('1-4', 7.0, lambda ctx, t: rite(ctx, 6.0 + t), {'fade_out': 0.5})]
