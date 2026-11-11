"""第 3 场 · 第一道令：衣襟的方向成了界线；北风里胡骑掠过；第一方印落下；赵王胡服上殿，群臣不肯。"""
import math
import cv2
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 940.0


def load():
    if A:
        return
    A['head_a'], A['bust'], A['head_b'] = split_sheet('s03-busts.webp')
    rgb, al = A['bust'].straight()                             # 半身像自带一小截脖子，和头像的脖子叠出一道缝：抹掉，只留头像的那一截
    skin = (rgb[..., 2] > 0.62) & (rgb[..., 0] > 0.42 * rgb[..., 2]) & (rgb[..., 2] - rgb[..., 0] > 0.10) & (rgb[..., 1] > 0.55 * rgb[..., 2]) & (rgb[..., 1] < 0.9 * rgb[..., 2])
    skin &= np.arange(al.shape[0])[:, None] < 0.30 * al.shape[0]
    A['bust'] = Sprite(rgb, al * ~cv2.dilate(skin.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool))
    A['back'] = Sprite.load('s03-back.webp'); A['rider'] = Sprite.load('s03-rider.webp'); A['chariot'] = Sprite.load('s03-chariot.webp')
    A['court'] = Sprite.load('s03-court.webp'); A['minister'] = Sprite.load('s03-minister.webp'); A['king'] = Sprite.load('s03-king.webp')
    A['seal'] = Sprite.load('t-seal-zhao.png'); A['paper'] = Sprite.load('p-cloth.webp'); A['man'] = puppet('m-shenyi')


def bust(fr, cam, x, y, head, flip, t, op=1.0):
    """半身像：朝右的是束发右衽；镜像过去的是被发左衽。"""
    lay = Canvas(fr.ctx); sc = 0.98; b = A['bust']; nod = 1.2 * math.sin(0.9 * t + (2 if flip else 0))
    f = -1 if flip else 1
    put(lay, head, cam, x + f * 6, y - b.h * sc * 0.74, scale=sc * 0.86, anchor=(0.50, 0.78) if head is A['head_b'] else (0.44, 0.97), rot=f * nod * 0.5, flip=flip, shadow=(3, 5, 4, 0.3))
    put(lay, b, cam, x, y, scale=sc, flip=flip, shadow=None)
    fr.over(lay, opacity=op, shadow=(14, 18, 16, 0.45))


def line(ctx, t):
    """3-1：一边束发右衽，一边被发左衽，中间落下一道线。"""
    fr = Canvas(ctx, opaque=(0.11, 0.12, 0.15)); cam = Cam(WW / 2, WH / 2, 1.0 + 0.05 * ease(t, 0, 6))
    cover(fr, A['paper'], cam, depth=0.5, scale=2.6, shade=(0.30, 0.31, 0.34))
    bust(fr, cam, 600, 1060, A['head_a'], False, t, ease(t, 0.2, 1.2))
    bust(fr, cam, WW - 600, 1060, A['head_b'], True, t, ease(t, 1.4, 2.4))
    drop = ease(t, 2.8, 4.0)                                 # 朱线自上垂下
    if drop > 0:
        m = cam.m(ctx, 1.0); a = m @ np.array([WW / 2, -40, 1.0]); b = m @ np.array([WW / 2, -40 + (WH + 80) * drop, 1.0])
        cv2.line(fr.rgb, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), ZHU, max(2, int(round(7 * ctx.s))), cv2.LINE_AA)
    return fr


def gallop(fr, cam, x, y, t, sc, depth, phase=0.0, shade=None, blur=0.0):
    ph = 2 * math.pi * 2.6 * t + phase
    put(fr, A['rider'], cam, x, y - 14 * abs(math.sin(ph)) * sc / 0.5, scale=sc, depth=depth, rot=3.5 * math.sin(ph), shadow=(10, 14 + 10 * abs(math.sin(ph)), 12, 0.34), shade=shade, blur=blur)


def ridge(ctx, t):
    """3-2：风从北来，山脊上胡骑掠过，回身开弓。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2 - 90 + 180 * ease(t, 0, 5), WH / 2, 1.06)
    cover(fr, A['back'], cam, depth=0.3)
    for i in range(5):                                         # 远处山脊上的一队，只见剪影
        gallop(fr, cam, -400 - 330 * i + 520 * t, 566 + 6 * (i % 2), t, 0.20, 0.55, 1.3 * i, shade=(0.5, 0.5, 0.5), blur=1.0)
    flakes(fr, t, amount=0.9, seed=8, color=(0.45, 0.62, 0.74), n=140, vx=520, vy=60, size=(1.5, 4.0), alpha=0.6)
    wind(fr, t, strength=0.9, seed=6, color=(0.62, 0.76, 0.86))
    return fr


def arrow(fr, cam, x0, y0, vx, vy, t, g=900.0, wob=0.0):
    """一支箭：按抛物线飞，wob 让它打着晃。"""
    x, y = x0 + vx * t, y0 + vy * t + 0.5 * g * t * t
    ang = math.atan2(vy + g * t, vx) + wob * math.sin(22 * t)
    ctx = fr.ctx; m = cam.m(ctx, 1.0); L = 120
    a = m @ np.array([x - L * math.cos(ang), y - L * math.sin(ang), 1.0]); b = m @ np.array([x, y, 1.0])
    cv2.line(fr.rgb, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), (0.13, 0.18, 0.27), max(1, int(round(4 * ctx.s))), cv2.LINE_AA)
    cv2.circle(fr.rgb, (int(b[0]), int(b[1])), max(1, int(round(6 * ctx.s))), (0.10, 0.11, 0.13), -1, cv2.LINE_AA)


def chariot(ctx, t):
    """3-3：战车上宽袖的射手，袖子兜住了风，箭偏了。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2 + 60, WH / 2 - 20, 1.12)
    cover(fr, A['back'], cam, depth=0.3)
    c = A['chariot']; gx, gy = np.meshgrid(np.arange(c.w, dtype=np.float32), np.arange(c.h, dtype=np.float32))
    wgt = np.clip(1 - gy / (c.h * 0.55), 0, 1) * np.clip((gx - c.w * 0.25) / (c.w * 0.4), 0, 1)       # 只扰动上半身的袖子
    gust = 0.5 + 0.5 * math.sin(3.1 * t)
    blown = c.remap(gx - 26 * wgt * gust * np.sin(gy / 60.0 - 9 * t) - 18 * wgt, gy + 10 * wgt * np.sin(gx / 50.0 - 7 * t))
    put(fr, blown, cam, 860, 940, scale=0.78, rot=-1.0 + 0.8 * math.sin(5 * t), shadow=(14, 16, 16, 0.4))
    if t > 1.7:
        arrow(fr, cam, 1150, 430, 700, -300, t - 1.7, g=1500, wob=0.5)
    flakes(fr, t, amount=0.7, seed=8, color=(0.45, 0.62, 0.74), n=140, vx=560, vy=60, size=(1.5, 4.0), alpha=0.55)
    wind(fr, t, strength=1.0, seed=7, color=(0.62, 0.76, 0.86), n=34)
    return fr


def decree(ctx, t, seal='seal'):
    """3-4：第一方印。"""
    return seal_card(ctx, t, A[seal], A['paper'])


def court(ctx, t):
    """3-5：赵王胡服上殿，把一件短衣递向群臣；群臣一个个向后避开。3-6：他站在末尾，伸手在身前挡着——不穿。"""
    fr = Canvas(ctx, opaque=DARK)
    close = ease(t, 6.6, 7.6)
    cam = Cam(lerp(WW / 2 + 40 - 60 * ease(t, 0, 7), 520, close), lerp(WH / 2, WH / 2 + 60, close), lerp(1.0 + 0.06 * ease(t, 0, 7), 1.4, close))
    cover(fr, A['court'], cam, depth=0.35)
    kx = lerp(WW + 320, 1460, ease(t, 0.4, 3.0)); step = 1 - ease(t, 2.6, 3.0)
    for i in range(5):                                        # 群臣
        x = 640 + i * 150; rec = ease(t, 3.2 + 0.28 * (4 - i), 4.3 + 0.28 * (4 - i))
        put(fr, A['minister'], cam, x - 44 * rec, GROUND, scale=0.60, rot=-5.5 * rec, shadow=(10, 12, 12, 0.36), shade=(0.9, 0.9, 0.9))
    put(fr, A['king'], cam, kx, GROUND + 6 - 9 * abs(math.sin(7 * t)) * step, scale=0.66, rot=1.5 * math.sin(7 * t) * step, shadow=(12, 14, 13, 0.4))
    p = A['man']; refuse = ease(t, 4.4, 5.3)                    # 他站在末尾：伸手在身前挡着，不穿
    q = resized(p, 0.56); pos = hip(q, 330, GROUND); pose = stand(q, t, breathe=0.7)
    sleeves(q, pose, 6 * t, 7)
    pose['torso'] = pose.get('torso', 0) - 3.5 * refuse; pose['head'] = pose.get('head', 0) - 5 * refuse   # 身子往后让，头偏开
    sx, sy = q.point('torso', 0.5, 0.20, pos, pose); wave = math.sin(5.2 * t) * ease(t, 5.3, 5.9)
    reach(q, pose, 'n', (sx + 128 + 9 * wave, sy + 6 - 5 * abs(wave)), pos, amount=refuse)
    actor(fr, q, cam, 330, GROUND, pose)
    wind(fr, t, strength=0.35 + 0.4 * close, seed=5, alpha=0.16)
    return fr


SHOTS = [('3-1', 6.0, line, {'fade_in': 0.5}),
         ('3-2', 5.0, ridge, {'x': 0.6}),
         ('3-3', 4.0, chariot, {}),
         ('3-4', 3.0, decree, {}),
         ('3-5', 7.0, court, {}),
         ('3-6', 5.0, lambda ctx, t: court(ctx, 7.0 + t), {'fade_out': 0.4})]
