"""第 11 场 · 剃刀：第五方印，印旁多了一把剃刀；十日；他的头发落下；换上袍褂；她照旧穿袄裙。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 955.0
INK = (0.07, 0.07, 0.08)


def load():
    if A:
        return
    A['room'] = Sprite.load('s11-room.webp'); A['street'] = Sprite.load('s11-street.webp'); A['barber'] = Sprite.load('s11-barber.webp')
    A['body'], A['h_top'], A['h_loose'], A['h_queue'], A['cap'] = split_sheet('s11-seated.webp')
    A['seal'] = Sprite.load('t-seal-shunzhi.png'); A['paper'] = Sprite.load('p-cloth.webp'); A['razor'] = split_sheet('p-hand-b.webp')[3]
    A['ming'] = puppet('m-ming'); A['qing'] = puppet('m-qing'); A['woman'] = puppet('w-ming'); A['qi'] = puppet('w-qi')


def decree(ctx, t):
    """11-1：第五方印，印旁一把剃刀。"""
    fr = seal_card(ctx, t, A['seal'], A['paper'], t0=1.0, tone=(0.36, 0.38, 0.42))
    u = ease(t, 2.0, 2.9)
    if u > 0:
        put(fr, A['razor'], Cam(), WW / 2 + 430 + 500 * (1 - back(u, c=1.0)), WH / 2 + 60, scale=0.95, anchor=(0.5, 0.5), rot=-18 + 30 * (1 - u), shadow=(12 + 20 * (1 - u), 16 + 20 * (1 - u), 12, 0.5))
    return fr


def tally(ctx, t):
    """11-2：十道刻痕，一道一道被划去。"""
    fr = Canvas(ctx, opaque=(0.11, 0.12, 0.15)); cam = Cam(WW / 2, WH / 2, 1.0 + 0.08 * ease(t, 0, 5))
    cover(fr, A['paper'], cam, depth=1.0, scale=2.2, shade=(0.36, 0.38, 0.42))
    m = cam.m(ctx, 1.0); th = max(2, int(round(9 * ctx.s * cam.zoom)))
    for i in range(10):
        x = WW / 2 - 540 + i * 120; a = m @ np.array([x + 4 * math.sin(i * 2.1), WH / 2 - 120, 1.0]); b = m @ np.array([x - 5 * math.sin(i * 1.3), WH / 2 + 120, 1.0])
        cv2.line(fr.rgb, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), INK, th, cv2.LINE_AA)
        u = ease(t, 0.5 + 0.4 * i, 0.72 + 0.4 * i)
        if u > 0:
            c = m @ np.array([x - 50, WH / 2 + 60, 1.0]); d = m @ np.array([x - 50 + 100 * u, WH / 2 + 60 - 120 * u, 1.0])
            cv2.line(fr.rgb, (int(c[0]), int(c[1])), (int(d[0]), int(d[1])), ZHU, max(2, int(th * 0.7)), cv2.LINE_AA)
    return fr


def shave(ctx, t):
    """11-3：他坐着，背对镜头。乌纱帽被取下，头发一绺绺落下；再看时，辫子垂在背后。镜头不动。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2, 1.0)
    cover(fr, A['room'], cam, depth=1.0, scale=max(WW / A['room'].w, WH / A['room'].h) * 1.02)
    x, base = WW / 2 + 60, 985; sc = 1.08
    lay = Canvas(ctx); put(lay, A['body'], cam, x, base, scale=sc, shadow=None)
    ny = base - A['body'].h * sc + 10                         # 领口上沿往下一点：三个头都以脖根对在这里
    loose = ease(t, 2.6, 3.4); bald = ease(t, 5.6, 6.6)
    for spr, op in ((A['h_top'], (1 - loose)), (A['h_loose'], loose * (1 - bald)), (A['h_queue'], bald)):
        if op > 0.003:
            put(lay, spr, cam, x, ny, scale=sc * 0.92, anchor=(0.5, 0.495) if spr is A['h_queue'] else (0.5, 0.90 if spr is A['h_top'] else 0.50), opacity=op, shadow=None)
    fr.over(lay, shadow=(18, 20, 18, 0.5))
    lift = ease(t, 0.8, 2.0)                                   # 乌纱帽被取下
    if lift < 1:
        put(fr, A['cap'], cam, x - 30 * lift, ny - 150 * sc - 520 * lift, scale=sc * 0.92, anchor=(0.5, 0.5), rot=-10 * lift, opacity=1 - ease(t, 1.6, 2.0), shadow=(10, 14 + 40 * lift, 10, 0.4))
    m = cam.m(ctx, 1.0)                                        # 一绺一绺落下的头发
    for i in range(14):
        t0 = 3.4 + 0.16 * i; u = t - t0
        if 0 < u < 1.6:
            sx_ = x - 120 + 17.5 * i + 14 * math.sin(i * 2.3); fall = 420 * u * u
            y0 = ny - 40 + fall; ang = 0.5 * math.sin(i * 1.7 + 4 * u)
            a = m @ np.array([sx_ + 30 * math.sin(3 * u + i), min(y0, base - 10), 1.0]); b = m @ np.array([sx_ + 30 * math.sin(3 * u + i) + 46 * math.sin(ang), min(y0 + 46 * math.cos(ang), base - 6), 1.0])
            ov = np.zeros((ctx.H, ctx.W), np.float32); cv2.line(ov, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), 1.0, max(2, int(6 * ctx.s)), cv2.LINE_AA)
            fr.rgb *= (1 - 0.9 * ov * (1 - ease(u, 1.2, 1.6)))[..., None]
    return fr


KNOTS = 5


def changed(ctx, t):
    """11-4：硬切——圆领袍换成长袍马褂，纽扣一粒一粒扣上。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 10, 1.5 + 0.06 * ease(t, 0, 5)); x = WW / 2
    cover(fr, A['street'], cam, depth=0.35)
    CUT = 0.8
    if t < CUT:
        p = A['ming']; actor(fr, p, cam, x, GROUND, sleeves(p, stand(p, t), 2 * t, 3))
    else:
        p = A['qing']; pose = stand(p, t, breathe=0.5)
        actor(fr, p, cam, x, GROUND, pose)
        m = cam.m(ctx, 1.0); sp = p.parts['torso']['spr']
        for i in range(KNOTS):                                 # 盘扣
            u = ease(t, 1.5 + 0.42 * i, 1.7 + 0.42 * i)
            if u > 0:
                kx, ky = p.point('torso', 0.5, 0.12 + 0.15 * i, hip(p, x, GROUND), pose); v = m @ np.array([kx, ky, 1.0])
                r = (0.6 + 0.4 * back(u)) * ctx.s * cam.zoom
                cv2.line(fr.rgb, (int(v[0] - 13 * r), int(v[1])), (int(v[0] + 13 * r), int(v[1])), (0.42, 0.34, 0.26), max(1, int(3.2 * r)), cv2.LINE_AA)
                cv2.circle(fr.rgb, (int(v[0]), int(v[1])), max(1, int(4.2 * r)), (0.50, 0.42, 0.33), -1, cv2.LINE_AA)
    flash(fr, t, CUT, strength=0.4)
    return fr


def street(ctx, t):
    """11-5：她站在他旁边，还是袄和马面裙；一个旗装女子从他们面前走过。三个人，三身衣服。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2 + 20, WH / 2 + 30, 1.3 - 0.26 * ease(t, 0, 6))
    cover(fr, A['street'], cam, depth=0.35)
    put(fr, A['barber'], cam, 250, 965, scale=0.5, depth=0.95, shadow=(12, 14, 12, 0.4), shade=(0.8, 0.8, 0.8))
    man, woman, qi = A['qing'], A['woman'], A['qi']
    actor(fr, man, cam, 760, GROUND - 30, stand(man, t, breathe=0.5), k=0.54)
    pw = stand(woman, t + 1.0, breathe=0.7); pw['head'] = pw.get('head', 0) + 7 * ease(t, 2.4, 3.6)
    actor(fr, woman, cam, 1010, GROUND - 30, pw, k=0.52, flip=True)
    dist = 150 * t; x = 1900 - dist
    pose, dy = walk(qi, 2 * math.pi * dist / 150.0 / 0.72, 1.0, stride=30, swing=10, hem=6, lean=-1.5)
    actor(fr, qi, cam, x, GROUND + 90, pose, dy=dy, depth=1.1, k=0.64, flip=True)                 # 她走在近处的一条道上，从两人身前经过
    return fr


SHOTS = [('11-1', 4.0, decree, {'fade_in': 0.6, 'vignette': 0.5}),
         ('11-2', 5.0, tally, {'vignette': 0.5}),
         ('11-3', 8.0, shave, {'x': 0.8, 'light': {'floor': 0.5, 'cx': 0.22, 'cy': 0.18}, 'vignette': 0.5}),
         ('11-4', 5.0, changed, {'light': {'floor': 0.5}}),
         ('11-5', 6.0, street, {'x': 0.6, 'light': {'floor': 0.5}, 'fade_out': 0.6})]
