"""第 8 场 · 沈括的一句话：书斋里他停笔看窗外；街上的他，窄袖、短衣、长靴、腰带；茶肆里她罩着褙子点茶。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 950.0


def load():
    if A:
        return
    for k in ('study', 'shenkuo', 'street', 'stall'):
        A[k] = Sprite.load(f's08-{k}.webp')
    A['man'] = puppet('m-song'); A['woman'] = puppet('w-song'); A['bowl'] = split_sheet('p-hand-b.webp')[1]


def study(ctx, t):
    """8-1：沈括伏案写字，停笔，镜头移向窗外。"""
    fr = Canvas(ctx, opaque=DARK)
    cam = Cam(lerp(760, 1240, ease(t, 2.6, 5.2)), WH / 2 + 30, lerp(1.34, 1.2, ease(t, 2.6, 5.2)))
    cover(fr, A['study'], cam, depth=0.4)
    wr = 1 - ease(t, 1.6, 2.2)
    put(fr, A['shenkuo'], cam, 760 + 2.5 * math.sin(9 * t) * wr, 990, scale=0.92, rot=0.5 * math.sin(4.5 * t) * wr, shadow=(14, 16, 16, 0.42))
    gx, gy = ctx.grid(); v = cam.m(ctx, 1.0) @ np.array([1000, 640, 1.0])        # 案上的灯
    glow = np.exp(-(((gx - v[0]) ** 2 + (gy - v[1]) ** 2) / (150 * ctx.s * cam.zoom) ** 2)) * (0.16 + 0.03 * math.sin(11 * t) * math.sin(3 * t))
    fr.rgb += glow[..., None] * np.array((0.45, 0.75, 1.0), np.float32)
    motes(fr, t, 0.6)
    return fr


def street(ctx, t):
    """8-2：窗外街上，他走过；窄袖、短衣、长靴、腰间的带依次一亮；他低头看了看袖子。"""
    fr = Canvas(ctx, opaque=DARK); p = A['man']
    slow = 1 - 0.75 * ease(t, 5.8, 6.6); dist = 108 * (min(t, 6.2) + 0.25 * max(0.0, t - 6.2)); x = 420 + dist
    cam = Cam(x + 190, WH / 2 + 40, 1.2 + 0.1 * ease(t, 5.6, 7.5))
    cover(fr, A['street'], cam, depth=0.35)
    pose, dy = walk(p, 2 * math.pi * dist / 108.0, slow, stride=42, swing=20, hem=5)
    amt = lambda t0: 1 + 0.55 * math.exp(-((t - t0) / 0.38) ** 2)
    for names, t0 in ((('upper_n', 'fore_n'), 1.6), (('skirt', 'torso'), 2.8), (('shoe_n', 'shoe_f'), 4.0)):
        for n in names:
            base = p.parts[n].get('shade', (1, 1, 1)); pose['shade:' + n] = tuple(c * amt(t0) for c in base)
    if p.boots:                                                 # 长靴随步子前后摆
        s = math.sin(2 * math.pi * dist / 108.0)
        pose['shoe_n'] = pose.get('shoe_n', 0) * 0.3 - 14 * slow * s; pose['shoe_f'] = pose.get('shoe_f', 0) * 0.3 + 14 * slow * s
    lk = ease(t, 6.2, 7.0); pos = hip(p, x, GROUND, dy)
    if lk > 0:                                                  # 抬起袖子看一眼
        cx, cy = p.point('torso', 0.5, 0.5, pos, pose); reach(p, pose, 'n', (cx + 150, cy - 10), pos, amount=lk)
    pose['head'] = pose.get('head', 0) + 14 * lk
    actor(fr, p, cam, x, GROUND, pose, dy=dy)
    return fr


def tea(ctx, t):
    """8-3：茶肆里，她罩着直领对襟的褙子，点好一盏茶，递出画外。"""
    fr = Canvas(ctx, opaque=DARK); p = A['woman']
    cam = Cam(1110 + 40 * ease(t, 0, 7), WH / 2 + 50, 1.16 + 0.08 * ease(t, 0, 7))
    cover(fr, A['street'], cam, depth=0.35, blur=1.2)
    put(fr, A['stall'], cam, 760, 985, scale=0.95, depth=0.95, shadow=(14, 16, 16, 0.42))
    x = 1400; give = ease(t, 2.6, 4.2)
    pose = stand(p, t, breathe=0.8)
    pose['torso'] = pose.get('torso', 0) + 5 * give; pose['head'] = pose.get('head', 0) + 6 * give
    pos = hip(p, x, GROUND); cx, cy = p.point('torso', 0.5, 0.45, pos, pose)
    tg = (cx + lerp(120, 205, give), cy + lerp(30, -6, give))           # 两手捧着茶盏，先在身前，再递出去
    for side in ('f', 'n'):
        reach(p, pose, side, tg, pos)
    actor(fr, p, cam, x, GROUND, pose)
    hx, hy = tg[0] - 14, tg[1] - 4
    put(fr, A['bowl'], cam, hx + 14, hy + 8, scale=0.34, anchor=(0.5, 0.75), shadow=(3, 4, 3, 0.3))
    ov = np.zeros((ctx.H, ctx.W), np.float32); m = cam.m(ctx, 1.0)                 # 茶上的热气
    for j in range(40):
        s = j / 39.0; px = hx + 14 + 16 * math.sin(7 * s + 1.4 * t) * s; py = hy - 26 - 150 * s
        v = m @ np.array([px, py, 1.0]); cv2.circle(ov, (int(v[0]), int(v[1])), max(1, int((3 + 8 * s) * ctx.s * cam.zoom)), float(0.5 * (1 - s)), -1, cv2.LINE_AA)
    ov = cv2.GaussianBlur(ov, (0, 0), 6 * ctx.s) * 0.4
    fr.rgb *= (1 - ov)[..., None]; fr.rgb += ov[..., None] * np.array(PAPER, np.float32)
    return fr


SHOTS = [('8-1', 5.0, study, {'fade_in': 0.8}),
         ('8-2', 8.0, street, {'x': 0.8}),
         ('8-3', 7.0, tea, {'x': 0.7, 'fade_out': 0.5})]
