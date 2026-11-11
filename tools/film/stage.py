"""舞台上的通用动作：铺布景、摆道具、上人偶、风雪尘、钤印。各场的脚本只写调度。"""
import math
import cv2, numpy as np
from engine import *

DARK = (0.075, 0.085, 0.105)   # 暗场的底色（BGR）
PAPER = (0.82, 0.90, 0.945)    # 纸色
ZHU = (0.165, 0.227, 0.718)    # 朱


def cover(fr, spr, cam, depth=0.3, scale=None, dx=0, dy=0, opacity=1.0, blur=0.0, shade=None):
    """铺满画面的底幅，四周留出镜头移动的余量。"""
    sc = scale or max(WW / spr.w, WH / spr.h) * 1.14
    fr.blit(spr, cam.m(fr.ctx, depth) @ T(WW / 2 + dx, WH / 2 + dy) @ S(sc) @ T(-spr.w / 2, -spr.h / 2), opacity=opacity, blur=blur, shade=shade)


def put(fr, spr, cam, x, y, scale=1.0, anchor=(0.5, 1.0), depth=1.0, rot=0.0, opacity=1.0, shadow=(10, 12, 12, 0.38), blur=0.0, shade=None, flip=False, sx=1.0, sy=1.0):
    """摆一件剪纸：anchor 是它自身的定位点（默认底边中点）。sx 用于翻牌时压扁。"""
    m = cam.m(fr.ctx, depth) @ T(x, y) @ R(rot) @ S((-scale if flip else scale) * sx, scale * sy) @ T(-spr.w * anchor[0], -spr.h * anchor[1])
    fr.blit(spr, m, opacity=opacity, shadow=shadow, blur=blur, shade=shade)


def resized(p, k):
    q = Puppet(p.parts, p.order, k); q.drop, q.sprites, q.boots = p.drop, p.sprites, getattr(p, 'boots', False)
    if hasattr(p, 'front'):
        q.front = p.front
    return q


def actor(fr, p, cam, x, ground, pose, dy=0.0, flip=False, depth=1.0, shadow=(14, 16, 14, 0.42), opacity=1.0, k=None, mask=None, part_shadow=(3, 4, 3, 0.28), only=None, hide=()):
    """上一个人偶：先画进离屏层（部件之间有细影），再整个落到台上（落一道大影）。返回离屏层。"""
    q = p if k is None else resized(p, k)
    lay = Canvas(fr.ctx)
    q.draw(lay, cam.m(fr.ctx, depth), (x, ground - q.drop * q.k + dy), pose, flip, shadow=part_shadow, only=only, hide=hide)
    if opacity > 0:
        fr.over(lay, opacity=opacity, shadow=shadow, mask=mask)
    return lay


def hip(p, x, ground, dy=0.0, k=None):
    return (x, ground - p.drop * (k or p.k) + dy)


# ---------- 风、雪、沙、尘 ----------
def wind(fr, t, strength=1.0, seed=3, color=PAPER, n=26, angle=14.0, speed=900.0, alpha=0.22):
    """北风：自左上向右下掠过的细长纸条。"""
    if strength <= 0:
        return
    ctx = fr.ctx; ov = np.zeros((ctx.H, ctx.W), np.float32); rng = np.random.default_rng(seed)
    ca, sa = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    for i in range(n):
        x0, y0, ln, sp, ph = rng.random() * (WW + 800) - 400, rng.random() * WH, 120 + rng.random() * 260, 0.6 + rng.random() * 0.8, rng.random() * 9
        u = (t * speed * sp + x0) % (WW + 900) - 450
        x, y = u, (y0 + u * sa / ca * 0.6 + 40 * math.sin(0.004 * u + ph)) % WH
        pts = []
        for j in range(9):
            s = j / 8.0; px = x - ln * s * ca; py = y - ln * s * sa + 10 * math.sin(6 * s + ph + 3 * t)
            pts.append([px * ctx.s, py * ctx.s])
        cv2.polylines(ov, [np.int32(pts)], False, float(0.5 + 0.5 * rng.random()), max(1, int(round(2.2 * ctx.s))), cv2.LINE_AA)
    ov = cv2.GaussianBlur(ov, (0, 0), 1.2 * ctx.s + 0.3) * alpha * strength
    fr.rgb *= (1 - ov)[..., None]; fr.rgb += ov[..., None] * np.array(color, np.float32)


def flakes(fr, t, amount=1.0, seed=5, color=(0.93, 0.95, 0.96), n=160, vx=120.0, vy=150.0, size=(2.0, 6.0), alpha=0.8):
    """雪或沙：一片片小纸屑。"""
    if amount <= 0:
        return
    ctx = fr.ctx; ov = np.zeros((ctx.H, ctx.W), np.float32); rng = np.random.default_rng(seed)
    for i in range(int(n * amount)):
        x0, y0, d, ph = rng.random() * WW, rng.random() * WH, rng.random(), rng.random() * 6.28
        x = (x0 + vx * (0.5 + d) * t + 30 * math.sin(0.9 * t + ph)) % WW; y = (y0 + vy * (0.5 + d) * t) % WH
        r = (size[0] + (size[1] - size[0]) * d * d) * ctx.s
        cv2.circle(ov, (int(x * ctx.s), int(y * ctx.s)), max(1, int(round(r))), float(0.35 + 0.65 * d), -1, cv2.LINE_AA)
    ov = cv2.GaussianBlur(ov, (0, 0), 0.8 * ctx.s + 0.3) * alpha
    fr.rgb *= (1 - ov)[..., None]; fr.rgb += ov[..., None] * np.array(color, np.float32)


def motes(fr, t, amount=1.0, seed=9, n=70):
    """光里的浮尘。"""
    ctx = fr.ctx; rng = np.random.default_rng(seed); ov = np.zeros((ctx.H, ctx.W), np.float32)
    for i in range(n):
        x0, y0, d, ph = rng.random() * WW, rng.random() * WH, rng.random(), rng.random() * 6.28
        x = (x0 + 14 * t * (0.3 + d) + 12 * math.sin(0.4 * t + ph)) % WW; y = (y0 - 9 * t * (0.3 + d) + 8 * math.sin(0.3 * t + 2 * ph)) % WH
        tw = 0.5 + 0.5 * math.sin(1.3 * t + 3 * ph)
        cv2.circle(ov, (int(x * ctx.s), int(y * ctx.s)), max(1, int(round((1.2 + 2.6 * d) * ctx.s))), float(tw * (0.3 + 0.7 * d)), -1, cv2.LINE_AA)
    ov = cv2.GaussianBlur(ov, (0, 0), 1.6 * ctx.s + 0.3) * 0.5 * amount
    fr.rgb += ov[..., None] * np.array((0.75, 0.88, 1.0), np.float32)


def mist(fr, t, amount=0.3, y=0.55, h=0.22, seed=11, speed=18.0, color=(0.78, 0.84, 0.88)):
    ctx = fr.ctx; n = tile_noise(ctx.H // 4, ctx.W // 2, 14, seed)
    n = cv2.resize(roll(n, speed * t * ctx.s / 4), (ctx.W, ctx.H), interpolation=cv2.INTER_LINEAR) ** 1.5
    gx, gy = ctx.grid(); band = np.exp(-((gy / ctx.H - y) / h) ** 2)
    m = (n * band * amount)[..., None]
    fr.rgb *= (1 - m); fr.rgb += m * np.array(color, np.float32)


# ---------- 印 ----------
def stamp(fr, spr, t, t0, x, y, size=300.0, cam=None, rot=-3.0, depth=1.0, opacity=1.0, flat=1.0):
    """朱印自上而下钤落。返回 (镜头震动的偏移, 落印后经过的时间)。t0 之前不画。"""
    if t < t0 - 0.28:
        return (0.0, 0.0), -1.0
    cam = cam or Cam(); sc = size / spr.w
    if t < t0:                                   # 悬在上方，带着影子压下来
        u = (t - (t0 - 0.28)) / 0.28
        k = 1.9 - 0.9 * u * u; lift = 60 * (1 - u * u)
        put(fr, spr, cam, x, y - lift * 2 * (flat < 1), scale=sc * k, sy=flat, anchor=(0.5, 0.5), depth=depth, rot=(rot - 6 * (1 - u)) * (flat >= 1), opacity=min(1.0, 3 * u), shadow=(lift * 0.6, lift, 10 + lift * 0.3, 0.45))
        return (0.0, 0.0), -1.0
    dt = t - t0
    k = 1.0 - 0.04 * math.exp(-dt * 26) * math.cos(dt * 60)
    put(fr, spr, cam, x, y, scale=sc * k, sy=flat, anchor=(0.5, 0.5), depth=depth, rot=rot * (flat >= 1), shadow=(2, 3, 2, 0.35), opacity=opacity)
    if dt < 0.5:                                 # 落印时扬起的一圈纸尘
        ctx = fr.ctx; ov = np.zeros((ctx.H, ctx.W), np.float32)
        m = cam.m(ctx, depth) @ np.array([x, y, 1.0]); rr = (size * (0.62 + 1.5 * dt)) * ctx.s * (1 + (cam.zoom - 1) * depth)
        cv2.ellipse(ov, (int(m[0]), int(m[1])), (int(rr), max(1, int(rr * 0.9 * flat))), 0, 0, 360, 1.0, max(1, int(10 * ctx.s * (1 - dt / 0.5))), cv2.LINE_AA)
        ov = cv2.GaussianBlur(ov, (0, 0), 5 * ctx.s) * 0.5 * (1 - dt / 0.5)
        fr.rgb += ov[..., None] * np.array(PAPER, np.float32)
    amp = 16 * math.exp(-dt * 9)
    return (amp * math.sin(dt * 71), amp * math.cos(dt * 53)), dt


def flash(fr, t, t0, dur=0.22, strength=0.55):
    """硬切换装时的一闪。"""
    if t0 <= t < t0 + dur:
        w = strength * (1 - (t - t0) / dur) ** 2
        fr.rgb *= (1 - w); fr.rgb += w * np.array(PAPER, np.float32)


def dim(fr, amount):
    fr.rgb *= (1 - amount)


def shake(fr, off):
    """落印的一震：整幅画面错开一点。"""
    dx, dy = off
    if abs(dx) + abs(dy) > 0.05:
        M = np.float32([[1, 0, dx * fr.ctx.s], [0, 1, dy * fr.ctx.s]])
        fr.rgb = cv2.warpAffine(fr.rgb, M, (fr.ctx.W, fr.ctx.H), borderMode=cv2.BORDER_REPLICATE)


def flip_card(fr, a, b, cam, x, y, u, scale=1.0, depth=1.0, shadow=(10, 12, 12, 0.36), shade=None):
    """翻牌：a 压扁成一条线，再展开成 b。u 为 0—1。"""
    if u <= 0:
        put(fr, a, cam, x, y, scale=scale, depth=depth, shadow=shadow, shade=shade)
    elif u < 0.5:
        put(fr, a, cam, x, y, scale=scale, sx=max(0.04, math.cos(math.pi * u)), depth=depth, shadow=shadow, shade=shade)
    else:
        put(fr, b, cam, x, y, scale=scale, sx=max(0.04, -math.cos(math.pi * min(u, 1.0))), depth=depth, shadow=shadow, shade=shade)


def seal_card(ctx, t, seal, paper, t0=0.9, size=430.0, tone=(0.62, 0.66, 0.70)):
    """印的特写：一张纸，一方印重重钤下。"""
    fr = Canvas(ctx, opaque=(0.11, 0.12, 0.15)); cam = Cam(WW / 2, WH / 2, 1.0 + 0.03 * ease(t, 0, 3))
    cover(fr, paper, cam, depth=1.0, scale=2.2, shade=tone)
    off, dt = stamp(fr, seal, t, t0, WW / 2, WH / 2 + 10, size=size)
    shake(fr, off)
    return fr
