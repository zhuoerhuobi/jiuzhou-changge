"""人偶装配与动作。部件图的排列次序是约定好的，各身衣服只写与默认值不同的地方。"""
import math
from engine import Puppet, split_sheet, sway

# 长衣人物的默认骨架：枢轴与挂点都用部件自身宽高的比例
ROBE = {
    'skirt': dict(piv=(0.50, 0.04), parent=None, at=(0, 0), scale=1.12),
    'torso': dict(piv=(0.50, 0.62), parent=None, at=(0, 0)),
    'head': dict(piv=(0.42, 0.90), parent='torso', at=(0.50, 0.04), scale=0.88),
    'upper_n': dict(spr='upper', piv=(0.50, 0.12), parent='torso', at=(0.48, 0.24)),
    'fore_n': dict(spr='fore', piv=(0.50, 0.06), parent='upper_n', at=(0.50, 0.90)),
    'upper_f': dict(spr='upper', piv=(0.50, 0.12), parent='torso', at=(0.58, 0.24), shade=(0.72, 0.72, 0.72)),
    'fore_f': dict(spr='fore', piv=(0.50, 0.06), parent='upper_f', at=(0.50, 0.90), shade=(0.72, 0.72, 0.72)),
    'shoe_n': dict(spr='shoe', piv=(0.45, 0.60), parent=None, at=(14, 0)),
    'shoe_f': dict(spr='shoe', piv=(0.45, 0.60), parent=None, at=(-10, 0), shade=(0.78, 0.78, 0.78)),
}
ORDER = ['upper_f', 'fore_f', 'shoe_f', 'shoe_n', 'skirt', 'head', 'torso', 'upper_n', 'fore_n']


def build(sheet, names, k=0.58, spec=None, extra=None, order=None, foot=None):
    """sheet：部件图；names：自左向右各块的名字；spec：对默认骨架的修改；extra：追加的部件。"""
    sprites = dict(zip(names, split_sheet(sheet)))
    assert len(sprites) == len(names), (sheet, len(sprites), names)
    parts = {}
    for name, d in {**ROBE, **(extra or {})}.items():
        d = {**d, **((spec or {}).get(name, {}))}
        key = d.pop('spr', name)
        if key not in sprites:
            continue
        parts[name] = {**d, 'spr': sprites[key]}
    sk = parts['skirt']['spr']
    drop = (sk.h * (1 - parts['skirt']['piv'][1]) * parts['skirt'].get('scale', 1.0)) if foot is None else foot  # 髋到地面的距离（部件图像素）
    for n in ('shoe_n', 'shoe_f'):
        if n in parts:
            parts[n]['at'] = (parts[n]['at'][0], drop - 6)
    p = Puppet(parts, [n for n in (order or ORDER) if n in parts], k)
    p.drop = drop; p.sprites = sprites
    return p


def seat(p, vis=0.15, log=None):
    """头颈对位。头是侧面画的，脖子在后脑勺底下；衣身是正面画的，领口在正中。
    头的枢轴放在脖子正中、下巴底下一点；挂点放在领口上沿正中；先画头再画衣身，脖子的下半截就塞在领子后面。
    塞进去的那一截收窄，免得从领子两边戳出来。"""
    import numpy as np
    from engine import Sprite
    h = p.parts['head']; rgb, al = h['spr'].straight(); H, W = al.shape
    R_, G_, B_ = rgb[..., 2], rgb[..., 1], rgb[..., 0]
    skin = (al > 0.5) & (R_ > 0.70) & (G_ > 0.52) & (R_ - B_ > 0.12) & (B_ > 0.45 * R_)
    rows = np.nonzero(skin.sum(1) > 2)[0]
    if len(rows) < 8:
        return
    front = np.array([np.nonzero(skin[r])[0].max() for r in rows]); back = np.array([np.nonzero(skin[r])[0].min() for r in rows])
    width = front - back + 1; wmax = float(width.max()); face = width >= 0.55 * wmax
    edge = np.percentile(front[face], 80)                       # 脸的前沿
    rn = int(rows[front >= edge - 0.22 * wmax].max()) + 1       # 下巴底：再往下，前沿就退到脖子上去了
    hf = rn - int(rows.min()); neck = rows >= rn
    if neck.sum() < 3:
        return
    x0 = float(np.median(((front + back) / 2)[neck])); wn = float(np.median(width[neck])); yp = rn + vis * hf
    t = p.parts['torso']; ta = t['spr'].straight()[1] > 0.5; Ht, Wt = ta.shape
    mid = ta[:, int(0.30 * Wt):int(0.70 * Wt)]; yt = int(np.nonzero(mid.any(1))[0][0])           # 领口上沿：衣身正中最高的地方
    xs = np.nonzero(mid[yt:yt + max(3, int(0.02 * Ht))])[1]; xc = float(xs.mean()) + int(0.30 * Wt)
    sc = h.get('scale', 1.0); cw = wn                            # 领口有多宽：上沿往下一点，正中连着的那一段
    row = ta[min(yt + max(4, int(0.03 * Ht)), Ht - 1)]; l = r = int(round(xc))
    while l > 0 and row[l - 1]:
        l -= 1
    while r < Wt - 1 and row[r + 1]:
        r += 1
    cw = (r - l + 1) / sc
    yy = np.arange(H, dtype=np.float32)[:, None]; xx = np.arange(W, dtype=np.float32)[None, :]
    lim = np.where(yy >= yp - 2, min(wn, 0.82 * cw) / 2, 1e9)                                       # 塞进领口的一截：不比领口宽
    keep = (np.abs(xx - x0) <= lim) | (yy < rn) | ~((R_ > 0.50) & (B_ > 0.45 * R_) & (R_ - B_ > 0.06))
    h['spr'] = Sprite(rgb, al * keep); h['piv'] = (x0 / W, yp / H); h['at'] = (xc / Wt, (yt + 1.0) / Ht)
    if log is not None:
        log.append(dict(x0=round(x0 / W, 2), rn=rn, H=H, neck=int(neck.sum()), wn=round(wn), collar=round(cw), at=tuple(round(v, 3) for v in h['at'])))


def sleeves(p, pose, phase, amp):
    """宽袖的垂荡。"""
    if amp > 0:
        for i, n in enumerate(('fore_n', 'fore_f')):
            if n in p.parts:
                pose['spr:' + n] = sway(p.parts[n]['spr'], phase + 1.3 * i, amp, top=0.2, waves=1.6)
    return pose


def stand(p, t=0.0, breathe=1.0):
    """站立：轻微的呼吸与衣摆余动。"""
    b = math.sin(2 * math.pi * 0.22 * t)
    return {'torso': 0.6 * b * breathe, 'head': -0.5 * b * breathe, 'upper_n': 2 + 1.0 * b, 'fore_n': -6, 'upper_f': -2 - 1.0 * b, 'fore_f': -6,
            'spr:skirt': sway(p.parts['skirt']['spr'], 2 * math.pi * 0.3 * t, 2.0 * breathe)}


def walk(p, ph, amt=1.0, stride=46, swing=9, lean=-3.0, hem=10):
    """走：ph 为相位，amt 为幅度（0 即站定）。返回姿势与身体的起伏量（世界像素，向上为负）。"""
    s, c = math.sin(ph), math.cos(ph)
    lift_n, lift_f = max(0.0, -s), max(0.0, s)
    pose = {
        'torso': lean * amt + 1.2 * amt * math.sin(2 * ph), 'head': -lean * amt * 0.6 + 1.5 * amt * math.sin(2 * ph + 0.6),
        'upper_n': -swing * amt * s, 'fore_n': -(8 + 10 * amt + 10 * amt * math.sin(ph - 0.7)),
        'upper_f': swing * amt * s, 'fore_f': -(8 + 10 * amt - 10 * amt * math.sin(ph - 0.7)),
        'off:shoe_n': (stride * amt * c, -24 * amt * lift_n), 'shoe_n': -16 * amt * lift_n,
        'off:shoe_f': (-stride * amt * c, -24 * amt * lift_f), 'shoe_f': -16 * amt * lift_f,
        'spr:skirt': sway(p.parts['skirt']['spr'], ph, 3 + hem * amt),
    }
    return pose, -7 * amt * abs(s) * p.k


def bow(pose, amt, deep=38):
    """俯身下拜：腰弯下去，头再低一点，两臂前伸合拢。"""
    pose = dict(pose)
    pose['torso'] = pose.get('torso', 0) + deep * amt
    pose['head'] = pose.get('head', 0) + 10 * amt
    for side, d in (('n', 0), ('f', 4)):
        pose['upper_' + side] = pose.get('upper_' + side, 0) * (1 - amt) + (-46 + d) * amt
        pose['fore_' + side] = pose.get('fore_' + side, 0) * (1 - amt) + (-52) * amt
    return pose


def salute(pose, amt):
    """拱手：两臂抬到胸前。"""
    pose = dict(pose)
    for side, d in (('n', 0), ('f', 5)):
        pose['upper_' + side] = pose.get('upper_' + side, 0) * (1 - amt) + (-34 + d) * amt
        pose['fore_' + side] = pose.get('fore_' + side, 0) * (1 - amt) + (-88) * amt
    return pose


def reach(p, pose, side, target, pos, flip=False, bend=1.0, amount=1.0, hand=(0.5, 0.93)):
    """让一只手够到世界坐标 target（两段臂的反解）。side 为 'n' 或 'f'；bend 取 ±1 决定肘朝哪边；
    amount 在原姿势与够到之间过渡。返回手实际到达的位置。"""
    import numpy as np
    up, fo = 'upper_' + side, 'fore_' + side
    base = dict(pose); base[up] = 0.0; base[fo] = 0.0
    ms = p.matrices(pos, base, flip)
    us, fs = base.get('spr:' + up, p.parts[up]['spr']), base.get('spr:' + fo, p.parts[fo]['spr'])
    S = ms[up] @ np.array([p.parts[up]['piv'][0] * us.w, p.parts[up]['piv'][1] * us.h, 1.0])
    E = ms[fo] @ np.array([p.parts[fo]['piv'][0] * fs.w, p.parts[fo]['piv'][1] * fs.h, 1.0])
    Hd = ms[fo] @ np.array([hand[0] * fs.w, hand[1] * fs.h, 1.0])
    l1, l2 = math.hypot(E[0] - S[0], E[1] - S[1]), math.hypot(Hd[0] - E[0], Hd[1] - E[1])
    a0 = math.atan2(E[0] - S[0], E[1] - S[1]); b0 = math.atan2(Hd[0] - E[0], Hd[1] - E[1])       # 两段臂静止时的朝向（自竖直向下量起）
    dx, dy = target[0] - S[0], target[1] - S[1]; d = max(1e-3, min(math.hypot(dx, dy), (l1 + l2) * 0.999)); d = max(d, abs(l1 - l2) * 1.001)
    t = math.atan2(dx, dy)
    ca = max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))); A = math.acos(ca)
    lo, hi = sorted((t + A, t - A), key=lambda a: -math.cos(a))    # 两个解里，肘更低的排在前
    a1 = lo if bend > 0 else hi                                   # 上臂的朝向；bend=1 取肘自然下垂的那一解
    ex, ey = S[0] + l1 * math.sin(a1), S[1] + l1 * math.cos(a1)
    a2 = math.atan2(S[0] + d * math.sin(t) - ex, S[1] + d * math.cos(t) - ey)   # 前臂的朝向
    sgn = -1.0                                                    # 屏幕上朝右为正的夹角，换成部件的转角（y 向下，转角为正是顺时针）
    r1 = math.degrees(sgn * (a1 - a0)); r2 = math.degrees(sgn * (a2 - b0)) - r1
    wrap = lambda v: (v + 180) % 360 - 180
    r1, r2 = wrap(r1), wrap(r2)
    if flip:
        r1, r2 = -r1, -r2
    pose[up] = pose.get(up, 0.0) * (1 - amount) + r1 * amount
    pose[fo] = pose.get(fo, 0.0) * (1 - amount) + r2 * amount
    return (S[0] + d * math.sin(t), S[1] + d * math.cos(t))
