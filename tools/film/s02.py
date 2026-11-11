"""第 2 场 · 连成一件：十二幅布合拢，针线把衣与裳连上；深衣上身；衣缘的颜色随长辈离去而变。"""
import math
from stage import *
from puppets import *
from cast import puppet
import s00

A = {}
GROUND = 935.0
MAN_X = 1210.0


def load():
    if A:
        return
    s00.load()
    A['back'] = Sprite.load('s02-back.webp'); A['hall'] = Sprite.load('s02-hall.webp'); A['elders'] = split_sheet('s02-elders.webp')
    p = puppet('m-shenyi'); A['man'] = p
    strip = s00.A['cloth'].crop(300, 330, 150, 380); A['strip'] = strip
    # 衣缘三色：彩（朱）、青、素
    A['edge'] = {}
    for key, col in (('qing', (0.52, 0.42, 0.20)), ('su', (0.86, 0.90, 0.92))):
        A['edge'][key] = {n: recolor(p.parts[n]['spr'], col) for n in ('torso', 'skirt', 'fore_n', 'fore_f', 'head')}


def ring(ctx, t):
    """2-1：尺量过，十二幅布排成一圈，合拢成裳。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 10, 1.12 + 0.1 * ease(t, 0, 5))
    s00.table(fr, cam, tools=(0.0, 0.0, 1.0))
    cx, cy = WW / 2, WH / 2 + 20
    spread = ease(t, 0.3, 1.6); close = ease(t, 2.6, 4.2); turn = 40 * ease(t, 0.3, 4.4)
    skirt = A['man'].parts['skirt']['spr']
    for i in range(12):
        ang = i * 30 + turn; rad = 330 * spread * (1 - close) + 20
        x, y = cx + rad * math.sin(math.radians(ang)), cy - rad * math.cos(math.radians(ang))
        put(fr, A['strip'], cam, x, y, scale=0.62, anchor=(0.5, 0.5), rot=ang * (1 - close), opacity=(1 - ease(t, 3.6, 4.4)) * ease(t, 0.2 + 0.05 * i, 0.6 + 0.05 * i), shadow=(6, 8, 7, 0.45))
    if t > 3.4:
        put(fr, skirt, cam, cx, cy + 10, scale=0.72 * (0.9 + 0.1 * back(ease(t, 3.4, 4.4))), anchor=(0.5, 0.5), opacity=ease(t, 3.4, 4.3), shadow=(8, 12, 10, 0.5))
    rx = lerp(-700, WW + 700, ease(t, 0.0, 1.5))            # 尺从布上量过去
    put(fr, s00.A['ruler'], cam, rx, cy - 300, scale=0.95, anchor=(0.5, 0.5), rot=-3, shadow=(14, 18, 12, 0.5))
    light(ctx, fr, floor=0.3); motes(fr, t, 0.8)
    return fr


def stitch(ctx, t):
    """2-2：针线在腰间走过一道，把衣和裳连上。"""
    fr = Canvas(ctx, opaque=DARK); p = A['man']
    cx, cy = WW / 2, WH / 2
    cam = Cam(cx - 120 + 240 * ease(t, 0.6, 3.4), cy + 14, 2.5)
    s00.table(fr, cam, tools=0.0)
    tor, skt = p.parts['torso']['spr'], p.parts['skirt']['spr']
    join = ease(t, 0.0, 0.9)
    put(fr, skt, cam, cx, cy + 6 + 60 * (1 - join), scale=0.9, anchor=(0.5, 0.04), shadow=(8, 12, 10, 0.5))
    put(fr, tor, cam, cx, cy + 6 - 60 * (1 - join), scale=0.9, anchor=(0.5, 0.60), shadow=(6, 9, 7, 0.45))
    go = ease(t, 0.8, 3.4); x0, x1 = cx - 118, cx + 118; nx = lerp(x0, x1, go)
    m = cam.m(ctx, 1.0); ctxs = ctx.s * cam.zoom
    for i in range(16):                                      # 针脚
        sx = x0 + (x1 - x0) * (i + 0.5) / 16
        if sx < nx:
            a = m @ np.array([sx - 4.5, cy + 8, 1.0]); b = m @ np.array([sx + 4.5, cy + 8, 1.0])
            cv2.line(fr.rgb, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), (0.20, 0.24, 0.72), max(1, int(round(1.6 * ctxs))), cv2.LINE_AA)
    bob = 7 * abs(math.sin(math.pi * 16 * go))
    put(fr, s00.A['needle'], cam, nx + 20, cy + 6 - bob, scale=0.34, anchor=(0.05, 0.5), rot=-24, shadow=(6 + bob, 8 + bob, 4, 0.45))
    light(ctx, fr, floor=0.34); motes(fr, t, 0.6)
    return fr


def hall(fr, cam, t):
    cover(fr, A['back'], cam, depth=0.25)
    put(fr, A['hall'], cam, 760, 905, scale=1.04, depth=0.8, shadow=(14, 16, 18, 0.42))


def wearing(p, t, pos, cuff=0.0, look=0.0, key=None):
    pose = stand(p, t, breathe=0.7)
    if key:
        pose['spr:skirt'] = sway(A['edge'][key]['skirt'], 2 * math.pi * 0.3 * t, 2.0)
        for n in ('torso', 'fore_n', 'fore_f'):
            pose['spr:' + n] = A['edge'][key][n]
    if cuff > 0:                                               # 抬臂：手收到肩前，袖口反折过来正到肘
        sx, sy = p.point('torso', 0.30, 0.20, pos, pose)
        reach(p, pose, 'n', (sx + 70, sy + 10), pos, amount=cuff)
    if look > 0:                                               # 抬起袖口来看
        cx, cy = p.point('torso', 0.5, 0.55, pos, pose)
        reach(p, pose, 'n', (cx + 150, cy - 10), pos, amount=look)
        pose['head'] = pose.get('head', 0) + 14 * look; pose['torso'] = pose.get('torso', 0) + 3 * look
    return pose


def dress(ctx, t):
    """2-3：深衣上身，绕襟一周，抬臂。"""
    fr = Canvas(ctx, opaque=DARK); p = A['man']
    cam = Cam(lerp(MAN_X - 260, MAN_X - 120, ease(t, 0, 6)), WH / 2 + 30, 1.22)
    hall(fr, cam, t)
    spin = ease(t, 0.5, 2.3); sx = abs(math.cos(math.pi * spin * 2))        # 转两个半身，衣襟绕过去
    pose = wearing(p, t, hip(p, MAN_X, GROUND), cuff=ease(t, 3.3, 4.4) * (1 - ease(t, 5.3, 6.0)))
    pose['spr:skirt'] = sway(p.parts['skirt']['spr'], 9 * spin, 16 * math.sin(math.pi * spin))
    lay = actor(fr, p, cam, MAN_X, GROUND, pose, opacity=0)
    if sx < 0.999:                                            # 转身：整个人沿竖轴压扁再展开
        v = cam.m(ctx, 1.0) @ np.array([MAN_X, 0, 1.0]); cxp = float(v[0])
        M = np.float32([[sx, 0, cxp * (1 - sx)], [0, 1, 0]])
        lay.rgb = cv2.warpAffine(lay.rgb, M, (ctx.W, ctx.H)); lay.a = cv2.warpAffine(lay.a, M, (ctx.W, ctx.H))
    fr.over(lay, opacity=ease(t, 0.0, 0.5), shadow=(14, 16, 14, 0.42))
    return fr


def family(ctx, t):
    """2-4：三代人。祖父母的影子淡去，衣缘转青；父母的影子淡去，衣缘转素。"""
    fr = Canvas(ctx, opaque=DARK); p = A['man']
    z = 1.22 + 0.16 * ease(t, 0, 11)
    cam = Cam(lerp(MAN_X - 120, MAN_X - 60, ease(t, 0, 11)), WH / 2 + 30 + 30 * ease(t, 8.5, 11), z)
    hall(fr, cam, t)
    gone1, gone2 = ease(t, 2.2, 4.4), ease(t, 6.0, 8.2)
    for i, (spr, x, gone) in enumerate(zip(A['elders'], (430, 590, 770, 930), (gone1, gone1, gone2, gone2))):
        if gone < 1:
            lay = Canvas(ctx)
            put(lay, spr, cam, x, GROUND - 30 - 60 * gone, scale=0.66, depth=0.92, shadow=None)
            lay.rgb *= 0.78 * (1 - 0.4 * gone)
            fr.over(lay, opacity=(1 - gone) * ease(t, 0.0, 0.8), shadow=(10, 12, 12, 0.34 * (1 - gone)))
    look = ease(t, 8.8, 10.2)
    base = actor(fr, p, cam, MAN_X, GROUND, wearing(p, t, hip(p, MAN_X, GROUND), look=look), opacity=0)
    w1, w2 = ease(t, 4.2, 5.6), ease(t, 8.0, 9.4)
    if w1 > 0:
        base = mix(base, actor(fr, p, cam, MAN_X, GROUND, wearing(p, t, hip(p, MAN_X, GROUND), look=look, key='qing'), opacity=0), w1)
    if w2 > 0:
        base = mix(base, actor(fr, p, cam, MAN_X, GROUND, wearing(p, t, hip(p, MAN_X, GROUND), look=look, key='su'), opacity=0), w2)
    fr.over(base, shadow=(14, 16, 14, 0.42))
    return fr


SHOTS = [('2-1', 5.0, ring, {'light': False, 'fade_in': 0.5, 'fade_out': 0.3}),
         ('2-2', 4.0, stitch, {'light': False, 'fade_in': 0.35}),
         ('2-3', 6.0, dress, {'fade_in': 0.5}),
         ('2-4', 11.0, family, {'x': 0.6, 'fade_out': 0.6})]
