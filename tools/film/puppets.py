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
ORDER = ['upper_f', 'fore_f', 'shoe_f', 'shoe_n', 'skirt', 'torso', 'head', 'upper_n', 'fore_n']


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


def walk(p, ph, amt=1.0, stride=46, swing=22, lean=-3.0, hem=10):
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
