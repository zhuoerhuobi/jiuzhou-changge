"""第 5 场 · 北风：雪里骑手南下；她提篮走过洛阳的街；第二方印，殿上改了衣冠，街上的小袖照旧。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 945.0


def load():
    if A:
        return
    for k in ('back', 'rider', 'street', 'palace', 'emperor', 'xianbei', 'hanguan'):
        A[k] = Sprite.load(f's05-{k}.webp')
    A['seal'] = Sprite.load('t-seal-taihe.png'); A['woman'] = puppet('w-beichao'); A['basket'] = split_sheet('p-hand-a.webp')[2]
    A['court'] = Sprite.load('s03-court.webp')


def snow(fr, t, amount=1.0, seed=5):
    flakes(fr, t, amount=amount, seed=seed, n=190, vx=150, vy=170, size=(1.6, 5.5), alpha=0.85)


def south(ctx, t):
    """5-1：大雪，骑手成群南下。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2 - 110 + 220 * ease(t, 0, 6), WH / 2, 1.06)
    cover(fr, A['back'], cam, depth=0.3)
    for i in range(6):                                        # 远处雪原上的一队
        ph = 2 * math.pi * 1.9 * t + i * 1.7
        put(fr, A['rider'], cam, -250 - 300 * i + 330 * t, 640 + 10 * (i % 2) - 5 * abs(math.sin(ph)), scale=0.27, depth=0.6, rot=1.4 * math.sin(ph), shadow=(6, 8, 8, 0.3), shade=(0.62, 0.62, 0.62), blur=0.8)
    snow(fr, t, 1.0); wind(fr, t, strength=0.9, seed=12, color=(0.92, 0.94, 0.95), alpha=0.2)
    return fr


def carrying(p, ph, amt, look=0.0, brush=0.0):
    """提篮走：近手垂着提篮，另一只手随步子摆。"""
    pose, dy = walk(p, ph, amt, stride=40, swing=14, hem=9)
    pose['upper_n'] = 4; pose['fore_n'] = -10
    pose['head'] = pose.get('head', 0) + 16 * look; pose['torso'] = pose.get('torso', 0) + 4 * look
    pose['upper_f'] = lerp(pose['upper_f'], 46, brush); pose['fore_f'] = lerp(pose['fore_f'], 52 + 14 * math.sin(26 * brush), brush)   # 掸一掸袖子
    return pose, dy


def lady(fr, cam, x, pose, dy, k=None, depth=1.0, shade=None, opacity=1.0, who=None, flip=False, ground=None):
    p = who or A['woman']; g = GROUND if ground is None else ground; lay = actor(fr, p, cam, x, g, pose, dy=dy, k=k, depth=depth, opacity=0, flip=flip)
    q = p if k is None else resized(p, k)
    hx, hy = q.point('fore_n', 0.5, 0.95, hip(p, x, g, dy, k=k), pose, flip)
    put(lay, A['basket'], cam, hx + 6, hy - 6, scale=0.42 * q.k / 0.56, anchor=(0.5, 0.08), depth=depth, rot=4 * math.sin(pose.get('upper_f', 0) / 8.0), shadow=(3, 4, 3, 0.3))
    if shade is not None:
        lay.rgb *= np.array(shade, np.float32)
    fr.over(lay, opacity=opacity, shadow=(14, 16, 14, 0.4))


def street(ctx, t):
    """5-2：洛阳的街市，她提着篮子走过。"""
    fr = Canvas(ctx, opaque=DARK); x = 560 + 96 * t
    cam = Cam(x + 190, WH / 2 + 30, 1.16)
    cover(fr, A['street'], cam, depth=0.35)
    pose, dy = carrying(A['woman'], 2 * math.pi * t / 1.05, 1.0)
    lady(fr, cam, x, pose, dy)
    snow(fr, t, 0.6, seed=6)
    return fr


def edict(ctx, t):
    """5-3：殿上，孝文帝戴冕旒；第二方印。5-4：殿下的鲜卑官员一件件翻成宽袖。"""
    fr = Canvas(ctx, opaque=DARK)
    cam = Cam(WW / 2, WH / 2 + 30, 1.04 + 0.08 * ease(t, 0, 8))
    cover(fr, A['court'], cam, depth=0.35, shade=(1.0, 0.82, 0.70))
    put(fr, A['emperor'], cam, WW / 2, 905, scale=0.62, depth=0.9, shadow=(12, 14, 12, 0.4))
    for i in range(4):                                         # 皇帝两侧，各站两人
        x = (330, 600, 1320, 1590)[i]; u = ease(t, 4.6 + 0.45 * i, 5.3 + 0.45 * i)
        flip_card(fr, A['xianbei'], A['hanguan'], cam, x, 985, u, scale=0.6)
    off, dt = stamp(fr, A['seal'], t, 1.7, WW / 2 + 520, 300, size=250, opacity=1 - ease(t, 3.4, 4.2))
    shake(fr, off)
    return fr


def unmoved(ctx, t):
    """5-5：皇帝出巡回来，带着换了宽袖的官员走到街上；提篮的妇女迎面停下行礼，抬起的是一只窄袖。镜头推近：他的大袖，她的小袖。"""
    fr = Canvas(ctx, opaque=DARK); near = ease(t, 4.2, 5.4)
    cam = Cam(lerp(WW / 2 + 10, 1010, near), lerp(WH / 2 + 40, 610, near), lerp(1.10, 1.62, near))
    cover(fr, A['street'], cam, depth=0.35)
    for i, (x0, sp) in enumerate(((60, 30), (250, 26))):       # 远一点的街心，另有两个妇女走着，也是小袖
        pose, dy = carrying(A['woman'], 2 * math.pi * (t / 1.1 + 0.4 * i), 1.0)
        lady(fr, cam, x0 + sp * t, pose, dy * 0.7, k=0.38, depth=0.7, shade=(0.66, 0.70, 0.76), ground=GROUND - 84)
    come = ease(t, 0.0, 2.4); step = (1 - ease(t, 2.0, 2.4)) * abs(math.sin(5.5 * t))
    ex = lerp(1560, 1250, come)                                # 皇帝一行自右边走来，站定
    for i, dx in enumerate((300, 470)):                        # 随行的官员：都换了褒衣博带
        put(fr, A['hanguan'], cam, ex + dx, GROUND + 14 - 6 * step * (1 if i else 0.6), scale=0.52, depth=0.94, shadow=(10, 12, 10, 0.36), shade=(0.80, 0.80, 0.82))
    put(fr, A['emperor'], cam, ex, GROUND + 46 - 7 * step, scale=0.64, shadow=(13, 15, 13, 0.42))
    go = 1 - ease(t, 2.6, 3.3)                                 # 她走到跟前，停下
    dist = 150 * sum((1 - ease(u * 0.02, 2.6, 3.3)) * 0.02 for u in range(int(t / 0.02)))
    x = 330 + dist; rite = ease(t, 3.3, 4.3)
    pose, dy = carrying(A['woman'], 2 * math.pi * dist / 150.0 / 1.05, go)
    pose['torso'] = pose.get('torso', 0) + 9 * rite; pose['head'] = pose.get('head', 0) + 8 * rite        # 欠身行礼
    pos = hip(A['woman'], x, GROUND, dy)
    reach(A['woman'], pose, 'f', (x + 150, pos[1] - 150 + 5 * math.sin(2.0 * t)), pos, amount=rite)     # 抬到身前的一只窄袖
    lady(fr, cam, x, pose, dy)
    if near > 0:                                               # 推近时四周压暗，只留两个人的袖子
        gx, gy = ctx.grid(); d = ((gx / ctx.W - 0.5) / 0.36) ** 2 + ((gy / ctx.H - 0.54) / 0.44) ** 2
        fr.rgb *= (1 - 0.42 * near * (1 - np.exp(-d * 1.2)))[..., None]
    snow(fr, t, 0.6 * (1 - 0.6 * near), seed=6)
    return fr


def watching(ctx, t):
    """5-6：皇帝的剪影在高处，望着街市上来往的小袖。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2 + 30 * ease(t, 0, 5), WH / 2, 1.03 + 0.04 * ease(t, 0, 5))
    cover(fr, A['street'], cam, depth=0.3, scale=1.0, dx=260, dy=250, blur=1.6, shade=(0.8, 0.8, 0.8))
    for i in range(5):                                         # 远处街上的行人，都是小袖
        xx = (300 + i * 300 + (50 + 12 * i) * t) % 1500 + 480; ph = 2 * math.pi * (t / 0.9 + i * 0.37)
        pose, dy = carrying(A['woman'], ph, 1.0)
        lady(fr, Cam(cam.cx, cam.cy, cam.zoom), xx, pose, dy * 0.3, k=0.17, depth=0.45, shade=(0.72 + 0.05 * i, 0.74, 0.78))
    lay = Canvas(ctx); put(lay, A['emperor'], cam, 420, 1560, scale=1.5, depth=1.5, shadow=None)
    lay.rgb *= 0.55; fr.over(lay, shadow=(20, 24, 22, 0.5))
    snow(fr, t, 0.9, seed=8)
    return fr


SHOTS = [('5-1', 6.0, south, {'fade_in': 0.5}),
         ('5-2', 5.0, street, {'x': 0.6}),
         ('5-3', 4.0, edict, {'x': 0.5}),
         ('5-4', 4.0, lambda ctx, t: edict(ctx, 4.0 + t), {}),
         ('5-5', 8.0, unmoved, {'x': 0.5}),
         ('5-6', 5.0, watching, {'x': 0.8, 'fade_out': 0.5})]
