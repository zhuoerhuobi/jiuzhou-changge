"""第 3 场 · 第一道令：衣襟的方向成了界线；北风里胡骑掠过；第一方印落下；赵王胡服上殿，群臣不肯。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 940.0


def load():
    if A:
        return
    A['head_a'], A['bust'], A['head_b'] = split_sheet('s03-busts.webp')
    A['back'] = Sprite.load('s03-back.webp'); A['rider'] = Sprite.load('s03-rider.webp'); A['chariot'] = Sprite.load('s03-chariot.webp')
    A['court'] = Sprite.load('s03-court.webp'); A['minister'] = Sprite.load('s03-minister.webp'); A['king'] = Sprite.load('s03-king.webp')
    A['seal'] = Sprite.load('t-seal-zhao.png'); A['paper'] = Sprite.load('p-cloth.webp'); A['man'] = puppet('m-shenyi')


def bust(fr, cam, x, y, head, flip, t, op=1.0):
    """半身像：朝右的是束发右衽；镜像过去的是被发左衽。"""
    lay = Canvas(fr.ctx); sc = 0.98; b = A['bust']; nod = 1.2 * math.sin(0.9 * t + (2 if flip else 0))
    f = -1 if flip else 1
    put(lay, b, cam, x, y, scale=sc, flip=flip, shadow=None)
    put(lay, head, cam, x + f * 4, y - b.h * sc * 0.90, scale=sc * 0.92, anchor=(0.42, 0.93), rot=f * nod, flip=flip, shadow=(3, 5, 4, 0.3))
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
    gallop(fr, cam, -900 + 760 * t, 560, t, 0.24, 0.55, 1.0, shade=(0.55, 0.55, 0.55), blur=1.2)
    gallop(fr, cam, -1500 + 760 * t, 575, t, 0.22, 0.55, 2.4, shade=(0.5, 0.5, 0.5), blur=1.2)
    gallop(fr, cam, -520 + 720 * t, 820, t, 0.52, 1.0, 0.0)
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
    fr = Canvas(ctx, opaque=(0.11, 0.12, 0.15)); cam = Cam(WW / 2, WH / 2, 1.0)
    cover(fr, A['paper'], cam, depth=1.0, scale=2.2, shade=(0.62, 0.66, 0.70))
    (dx, dy), dt = stamp(fr, A[seal], t, 0.9, WW / 2, WH / 2 + 10, size=430)
    if dt >= 0:                                               # 落印的一震
        M = np.float32([[1, 0, dx * ctx.s], [0, 1, dy * ctx.s]]); fr.rgb = cv2.warpAffine(fr.rgb, M, (ctx.W, ctx.H), borderMode=cv2.BORDER_REPLICATE)
    return fr


def court(ctx, t):
    """3-5：赵王胡服上殿，把一件短衣递向群臣；群臣一个个向后避开。3-6：他站在末尾，按住被风掀起的宽袖。"""
    fr = Canvas(ctx, opaque=DARK)
    close = ease(t, 6.6, 7.6)
    cam = Cam(lerp(WW / 2 + 40 - 60 * ease(t, 0, 7), 360, close), lerp(WH / 2, WH / 2 + 90, close), lerp(1.0 + 0.06 * ease(t, 0, 7), 1.55, close))
    cover(fr, A['court'], cam, depth=0.35)
    kx = lerp(WW + 320, 1380, ease(t, 0.4, 3.0)); step = 1 - ease(t, 2.6, 3.0)
    for i in range(5):                                        # 群臣
        x = 560 + i * 150; rec = ease(t, 3.2 + 0.28 * (4 - i), 4.3 + 0.28 * (4 - i))
        put(fr, A['minister'], cam, x - 44 * rec, GROUND - 8 - 4 * (4 - i), scale=0.60, depth=0.97, rot=-5.5 * rec, shadow=(10, 12, 12, 0.36), shade=(0.9, 0.9, 0.9))
    put(fr, A['king'], cam, kx, GROUND + 6 - 9 * abs(math.sin(7 * t)) * step, scale=0.66, rot=1.5 * math.sin(7 * t) * step, shadow=(12, 14, 13, 0.4))
    p = A['man']; lift = 0.5 + 0.5 * math.sin(2.2 * t); press = ease(t, 8.2, 9.2) * close
    pose = stand(p, t, breathe=0.7)
    pose['fore_n'] = lerp(-6 - 46 * lift * (0.3 + 0.7 * close), -18, press); pose['upper_n'] = lerp(2 - 16 * lift * close, -4, press)
    pose['upper_f'] = lerp(pose['upper_f'], 52, press); pose['fore_f'] = lerp(pose['fore_f'], 40, press)
    sleeves(p, pose, 6 * t, 9 * (1 - 0.7 * press))
    actor(fr, p, cam, 330, GROUND + 4, pose, k=0.5)
    wind(fr, t, strength=0.35 + 0.4 * close, seed=5, alpha=0.16)
    return fr


SHOTS = [('3-1', 6.0, line, {'fade_in': 0.5}),
         ('3-2', 5.0, ridge, {'x': 0.6}),
         ('3-3', 4.0, chariot, {}),
         ('3-4', 3.0, decree, {}),
         ('3-5', 7.0, court, {}),
         ('3-6', 5.0, lambda ctx, t: court(ctx, 7.0 + t), {'fade_out': 0.4})]
