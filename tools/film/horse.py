"""马的骨架与步态；骑在马上的人。"""
import math
from engine import Puppet, split_sheet

_h = {}


def horse(k=0.62):
    if 'h' not in _h:
        head, body, fu, fl, hu, hl, tail = split_sheet('h-horse.webp')
        far = (0.70, 0.70, 0.70)
        parts = {
            'body': dict(spr=body, piv=(0.5, 0.5), parent=None, at=(0, 0)),
            'head': dict(spr=head, piv=(0.22, 0.86), parent='body', at=(0.86, 0.26)),
            'tail': dict(spr=tail, piv=(0.5, 0.06), parent='body', at=(0.04, 0.30)),
            'fu_n': dict(spr=fu, piv=(0.5, 0.10), parent='body', at=(0.78, 0.70)), 'fl_n': dict(spr=fl, piv=(0.5, 0.06), parent='fu_n', at=(0.42, 0.92)),
            'hu_n': dict(spr=hu, piv=(0.45, 0.12), parent='body', at=(0.20, 0.62)), 'hl_n': dict(spr=hl, piv=(0.5, 0.06), parent='hu_n', at=(0.60, 0.92)),
            'fu_f': dict(spr=fu, piv=(0.5, 0.10), parent='body', at=(0.84, 0.70), shade=far), 'fl_f': dict(spr=fl, piv=(0.5, 0.06), parent='fu_f', at=(0.42, 0.92), shade=far),
            'hu_f': dict(spr=hu, piv=(0.45, 0.12), parent='body', at=(0.27, 0.62), shade=far), 'hl_f': dict(spr=hl, piv=(0.5, 0.06), parent='hu_f', at=(0.60, 0.92), shade=far),
        }
        _h['h'] = (parts, ['hu_f', 'hl_f', 'fu_f', 'fl_f', 'tail', 'body', 'head', 'hu_n', 'hl_n', 'fu_n', 'fl_n'])
    parts, order = _h['h']
    p = Puppet(parts, order, k); p.stand = (parts['body']['spr'].h * 0.5 + parts['fu_n']['spr'].h * 0.80 + parts['fl_n']['spr'].h * 0.90)   # 背脊中线到地面
    return p


def gait(ph, amt=1.0, run=0.0):
    """走（四拍）到跑（前后腿各成一对）。返回姿势与身体起伏（部件图像素）。"""
    def leg(a, lift_gain):
        s = math.sin(a); return (18 + 16 * run) * amt * s, (26 + 30 * run) * amt * max(0.0, math.cos(a)) * lift_gain
    off = math.pi * (1 - 0.82 * run)                            # 跑起来时两条前腿几乎同步
    fn, fnl = leg(ph, 1.0); ff, ffl = leg(ph + off, 1.0)
    hn, hnl = leg(ph + math.pi * (0.5 + 0.5 * run), 1.0); hf, hfl = leg(ph + math.pi * (0.5 + 0.5 * run) + off, 1.0)
    pose = {'fu_n': -fn, 'fl_n': fnl, 'fu_f': -ff, 'fl_f': ffl, 'hu_n': -hn, 'hl_n': -hnl * 0.8, 'hu_f': -hf, 'hl_f': -hfl * 0.8,
            'head': 3 * amt * math.sin(2 * ph) - 6 * run * amt, 'tail': 14 + 8 * amt * math.sin(ph + 1) + 34 * run * amt,
            'body': 4.5 * run * amt * math.sin(ph + 0.6)}
    return pose, -(6 + 12 * run) * amt * abs(math.sin(ph + 0.4))


def rider(sheet, names, k=0.62, spec=None):
    """骑者：坐着的下身、上身、头、两臂，另加可换的首服。"""
    spr = dict(zip(names, split_sheet(sheet))); far = (0.74, 0.74, 0.74)
    parts = {
        'seat': dict(spr=spr['seat'], piv=(0.42, 0.14), parent=None, at=(0, 0)),
        'torso': dict(spr=spr['torso'], piv=(0.5, 0.86), parent=None, at=(0, 8)),
        'head': dict(spr=spr['head'], piv=(0.45, 0.93), parent='torso', at=(0.50, 0.08), scale=0.9),
        'upper_n': dict(spr=spr['upper'], piv=(0.5, 0.10), parent='torso', at=(0.20, 0.22)), 'fore_n': dict(spr=spr['fore'], piv=(0.5, 0.06), parent='upper_n', at=(0.5, 0.90)),
        'upper_f': dict(spr=spr['upper'], piv=(0.5, 0.10), parent='torso', at=(0.80, 0.22), shade=far), 'fore_f': dict(spr=spr['fore'], piv=(0.5, 0.06), parent='upper_f', at=(0.5, 0.90), shade=far),
    }
    order = ['upper_f', 'fore_f', 'seat', 'torso', 'head', 'upper_n', 'fore_n']
    for n in names:
        if n.startswith('hat'):
            parts[n] = dict(spr=spr[n], parent='head', **(spec or {}).get(n, dict(piv=(0.5, 0.8), at=(0.45, 0.2)))); order.append(n)
    for n, d in (spec or {}).items():
        if n in parts:
            parts[n].update(d)
    p = Puppet(parts, order, k); p.sprites = spr
    return p


def reins(pose, ph, amt=1.0):
    """握缰：两臂略前伸，随马步起伏。"""
    b = 4 * amt * math.sin(2 * ph)
    pose.update({'upper_n': -34 + b, 'fore_n': -36 - b, 'upper_f': -30 + b, 'fore_f': -34 - b, 'torso': 2 * amt * math.sin(2 * ph + 0.5), 'head': -1.5 * amt * math.sin(2 * ph)})
    return pose
