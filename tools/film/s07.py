"""第 7 场 · 她的开元：马上的遮蔽一层层变短，直到露出脸；她换上男装打马球；天边暗下来，史官落笔。"""
import math
from stage import *
from horse import *

A = {}
GROUND = 975.0
HK = 0.56


def load():
    if A:
        return
    A['back'] = Sprite.load('s07-back.webp'); A['willow'] = Sprite.load('s07-willow.webp'); A['cavalry'] = Sprite.load('s07-cavalry.webp'); A['hand'] = Sprite.load('s07-hand.webp')
    props = split_sheet('p-hand-a.webp'); A['mallet'], A['ball'] = props[3], props[4]
    A['horse'] = horse(HK); A['paper'] = Sprite.load('p-cloth.webp')
    A['ra'] = rider('w-tang-a.webp', ['head', 'torso', 'upper', 'fore', 'seat', 'hat_mili', 'hat_wei', 'hat_hu'], k=HK * 0.84,
                    spec={'hat_mili': dict(piv=(0.5, 0.13), at=(0.50, 0.22)), 'hat_wei': dict(piv=(0.5, 0.30), at=(0.50, 0.20)), 'hat_hu': dict(piv=(0.5, 0.85), at=(0.48, 0.22))})
    A['rb'] = rider('w-tang-b.webp', ['head', 'torso', 'upper', 'fore', 'seat'], k=HK * 0.56)
    others = {'red': (0.20, 0.22, 0.62), 'blue': (0.55, 0.42, 0.24)}
    GREEN = lambda r, g, b: (g > r + 0.03) & (g > b + 0.06)
    A['rb2'] = {k: variant(A['rb'], lambda s, c=c: recolor(s, c, pick=GREEN), names=('torso', 'seat', 'upper_n', 'upper_f', 'fore_n', 'fore_f')) for k, c in others.items()}


def mounted(fr, cam, x, ph, run, r, rpose=None, hide=(), depth=1.0, k=1.0, shade=None, extra=None, ground=None, free=()):
    """一人一马画进同一个离屏层。骑者远侧的手臂先画，再画马，再画人，所以那只手在马的后面。
    free 里的手臂不握缰（挥杆用）。extra(lay, 骑者, 髋部位置, 姿势) 用来加手里的东西。"""
    h = A['horse'] if k == 1.0 else Puppet(A['horse'].parts, A['horse'].order, HK * k)
    g = GROUND if ground is None else ground
    pose, dy = gait(ph, 1.0, run); pos = (x, g - A['horse'].stand * h.k + dy * h.k)
    sx, sy = h.point('body', 0.50, 0.10, pos, pose); rein = h.point('body', 0.86, 0.14, pos, pose)
    rr = r if k == 1.0 else Puppet(r.parts, r.order, r.k * k)
    rp = dict(rpose or {}); rp['torso'] = rp.get('torso', 0) + pose.get('body', 0)
    keep = {n: rp[n] for n in rp if n.split('_')[0] in ('upper', 'fore') and n[-1] in free}
    reins(rr, rp, (sx, sy), rein, ph, far=h.point('body', 0.93, 0.06, pos, pose)); rp.update(keep)   # 远侧的手握得靠前、靠上，从马颈上方露出来
    m = cam.m(fr.ctx, depth); lay = Canvas(fr.ctx)
    h.draw(lay, m, pos, pose)
    rr.draw(lay, m, (sx, sy), rp, only=('upper_f', 'fore_f'))       # 远侧的手越过马颈握缰，画在马身之上、人身之下
    rr.draw(lay, m, (sx, sy), rp, hide=tuple(hide) + ('upper_f', 'fore_f'))
    if extra:
        extra(lay, rr, (sx, sy), rp)
    if shade is not None:
        lay.rgb *= np.array(shade, np.float32)
    fr.over(lay, shadow=(14, 16, 14, 0.4))
    return (sx, sy)


def field(fr, cam, t, depth=0.22, tint=None):
    cover(fr, A['back'], cam, depth=depth, shade=tint)


VEIL = (10.9, 17.6, 22.4)


def veils(ctx, t):
    """7-1：羃䍦、帷帽、胡帽，一层层变短。7-2：摘下帽子，换上翻领的窄袖袍。"""
    fr = Canvas(ctx, opaque=DARK); x = 640 + 840.0 / (VEIL[2] + 5.0) * t; ph = 2 * math.pi * t / 1.25   # 走得再久，也不走出这张底幅
    T1, T2, NEAR = VEIL                                            # 两次换帽、推近的时刻（跟着旁白走）
    T3 = NEAR + 1.2; SW = NEAR + 2.0
    near = ease(t, NEAR, NEAR + 0.8)
    cam = Cam(x + lerp(230, 40, near), lerp(WH / 2 + 40, 560, near), lerp(1.12, 1.9, near))
    season = ease(t, 0, NEAR)
    field(fr, cam, t, tint=(lerp(1.05, 0.94, season), lerp(0.96, 1.02, season), lerp(0.90, 1.04, season)))
    stage_ = 0 if t < T1 else 1 if t < T2 else 2 if t < T3 else 3
    hats = ['hat_mili', 'hat_wei', 'hat_hu']
    rp = {}
    for i, t0 in enumerate((T1, T2, T3)):                    # 旧的一顶飞走，新的一顶落下
        if i < 3:
            u = (t - t0) / 0.5
            if 0 <= u < 1:
                rp['off:' + hats[i]] = (-220 * u, -260 * u); rp[hats[i]] = -50 * u; rp['op:' + hats[i]] = 1 - u
        if i + 1 < 3:
            v = (t - t0 - 0.25) / 0.5
            if 0 <= v < 1:
                rp['off:' + hats[i + 1]] = (0, -240 * (1 - back(v))); rp['op:' + hats[i + 1]] = min(1.0, 2 * v)
    def vis(i):
        t_in = (-1, T1 + 0.25, T2 + 0.25)[i]; t_out = (T1, T2, T3)[i] + 0.5
        return t_in <= t < t_out
    hide = [h for i, h in enumerate(hats) if not vis(i)]
    rp['op:hat_mili'] = rp.get('op:hat_mili', 1.0) * 0.93
    swap = ease(t, SW, SW + 0.9)                                  # 换装：一转身，已是男装
    if swap <= 0:
        mounted(fr, cam, x, ph, 0.0, A['ra'], rp, hide=hide)
    else:
        sxf = abs(math.cos(math.pi * swap)); who = A['ra'] if swap < 0.5 else A['rb']
        rp2 = {'head': -8 * ease(t, SW + 1.0, SW + 1.6)}
        mounted(fr, cam, x, ph, 0.0, who, rp2, hide=hats)
        if 0.02 < swap < 0.98:
            flash(fr, t, SW + 0.45 * 0.9, dur=0.25, strength=0.35)
    put(fr, A['willow'], cam, x + 900 - 150 * t * 8.0 / NEAR, -330, scale=1.25, anchor=(0.5, 0.0), depth=1.7, shadow=None, blur=3.0, opacity=1 - near)
    motes(fr, t, 0.6)
    return fr


def polo(ctx, t):
    """7-3：马球场。她策马挥杆，球飞过画面，同伴追上去。7-4：尘土落定，天边暗下来，史官落笔。"""
    fr = Canvas(ctx, opaque=DARK)
    HIT = 2.3; x = 520 + 90 * min(t, 7.0)
    bt = max(0.0, t - HIT); bx = 520 + 90 * HIT + 190 + 980 * bt; by = GROUND - 150 - 430 * bt + 340 * bt * bt
    follow = ease(t, HIT, HIT + 0.6) * (1 - ease(t, 4.0, 5.4))
    late = ease(t, 7.0, 8.4)
    cam = Cam(lerp(x + 330, min(bx, x + 1150) - 100, follow) + 260 * late, WH / 2 + 30 - 30 * late, 1.06 - 0.06 * late)
    dark = ease(t, 8.0, 11.5)
    field(fr, cam, t, depth=0.08, tint=(1 - 0.35 * dark, 1 - 0.48 * dark, 1 - 0.55 * dark))
    if t > 7.6:                                                 # 天边一线铁骑
        put(fr, A['cavalry'], cam, lerp(4200, 1700, ease(t, 7.8, 14.0)), 632, scale=1.4, anchor=(0.5, 0.5), depth=0.3, shadow=None, opacity=ease(t, 7.8, 9.0))
    ph = 2 * math.pi * t / 0.52
    swing = keys(t, [(0, -150), (HIT - 0.45, -165), (HIT, 35), (HIT + 0.5, 70), (HIT + 1.4, -20)])
    def with_mallet(lay, rr, pos, rp):
        hx, hy = rr.point('fore_n', 0.5, 0.95, pos, rp); ang = rp.get('torso', 0) + rp.get('upper_n', 0) + rp.get('fore_n', 0)
        put(lay, A['mallet'], cam, hx, hy, scale=0.5, anchor=(0.04, 0.5), rot=ang + 90, shadow=(3, 4, 3, 0.3))
    for i, (key, x0r, g, kk) in enumerate((('blue', -900, GROUND - 70, 0.78), ('red', -420, GROUND + 60, 1.12))):   # 同伴在远近两条道上追上来，各不相叠
        xr = x0r + 90 * t + 360 * max(0.0, t - 1.4)
        if kk < 1:
            mounted(fr, cam, xr, ph + 1.3 * (i + 1), 1.0, A['rb2'][key], depth=0.9, k=kk, shade=(0.84, 0.84, 0.84), ground=g)
    rp = {'upper_n': swing, 'fore_n': -18, 'torso': 6 + 8 * ease(t, HIT - 0.3, HIT)}
    mounted(fr, cam, x + 520 * max(0.0, t - 4.6), ph, 1.0, A['rb'], rp, extra=with_mallet, free=('n',))
    xr = -420 + 90 * t + 360 * max(0.0, t - 1.4)
    mounted(fr, cam, xr, ph + 2.6, 1.0, A['rb2']['red'], depth=1.08, k=1.12, shade=(0.9, 0.9, 0.9), ground=GROUND + 60)
    if HIT <= t < 6.0:
        put(fr, A['ball'], cam, bx, min(by, GROUND - 16), scale=0.7, anchor=(0.5, 0.5), rot=600 * t, shadow=(6, 10, 6, 0.4))
    put(fr, A['willow'], cam, 2300 - 620 * t, -360, scale=1.3, anchor=(0.5, 0.0), depth=1.6, shadow=None, blur=3.5)
    put(fr, A['willow'], cam, 5200 - 620 * t, -380, scale=1.3, anchor=(0.5, 0.0), depth=1.6, shadow=None, blur=3.5, flip=True)
    flakes(fr, t, amount=0.9 * (1 - ease(t, 7.0, 10.0)), seed=3, color=(0.50, 0.66, 0.78), n=180, vx=-700, vy=-30, size=(1.5, 5.0), alpha=0.5)
    if t > 9.0:                                                 # 史官的手，一行字，墨迹洇开：先换成一张纸
        pp = Canvas(ctx, opaque=DARK); cover(pp, A['paper'], Cam(), depth=1.0, scale=2.2, shade=(0.62, 0.66, 0.70)); wpp = ease(t, 9.0, 9.7)
        fr.rgb = fr.rgb * (1 - wpp) + pp.rgb * wpp
    if t > 9.6:
        u = t - 9.6; e = back(ease(u, 0, 1.0), c=1.0)
        gx, gy = ctx.grid(); tipx, tipy = 0.47 * ctx.W, 0.56 * ctx.H
        grow = ease(u, 1.2, 4.2)
        if grow > 0:
            n = cv2.resize(tile_noise(ctx.H // 4, ctx.W // 4, 9, 77), (ctx.W, ctx.H))
            d = np.sqrt(((gx - tipx) / ctx.W) ** 2 + ((gy - tipy) / ctx.W) ** 2) / 0.72
            ink = ss(grow * 1.55 - (d + 0.30 * n), 0, 0.05)[..., None]
            fr.rgb = fr.rgb * (1 - ink) + np.array((0.035, 0.035, 0.04), np.float32) * ink
        hand = Canvas(ctx); c0 = Cam()
        put(hand, A['hand'], c0, WW * 0.47 + 900 * (1 - e) + 7 * math.sin(17 * u) * (1 - grow), WH * 0.56 - 700 * (1 - e) + 4 * math.sin(23 * u) * (1 - grow), scale=0.62, anchor=(0.10, 0.94), shadow=None)
        fr.over(hand, opacity=1 - ease(u, 2.4, 3.6), shadow=(18, 22, 16, 0.45))
    return fr


SHOTS = [('7-1', VEIL[2], veils, {'fade_in': 0.5}),
         ('7-2', 4.4, lambda ctx, t: veils(ctx, VEIL[2] + t), {}),
         ('7-3', 7.0, polo, {}),
         ('7-4', 7.0, lambda ctx, t: polo(ctx, 7.0 + t), {'light': {'floor': 0.42}})]
