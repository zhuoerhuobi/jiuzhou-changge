"""马的骨架与步态；骑在马上的人。"""
import math
from engine import Puppet, split_sheet
from puppets import seat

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
    """走（四拍，对角的腿先后落地）到跑（前后腿各成一对）。返回姿势与身体起伏（部件图像素）。"""
    A = (11 + 17 * run) * amt; K = (16 + 26 * run) * amt
    def leg(a, fore):
        s = math.sin(a); lift = max(0.0, math.cos(a))            # 腿向前摆的半程里抬起、屈膝
        return -A * s, (K * lift if fore else -K * lift * 0.9)
    lag = math.pi * (1 - 0.85 * run)                            # 跑起来时同侧前后腿不再错开半拍
    fu_n, fl_n = leg(ph, True); fu_f, fl_f = leg(ph + lag, True)
    hoff = math.pi * (1.5 - 0.45 * run)                         # 跑起来时前腿一对、后腿一对，一伸一收正相反（不是四条腿同进同退）
    hu_n, hl_n = leg(ph + hoff, False); hu_f, hl_f = leg(ph + hoff + lag, False)
    pose = {'fu_n': fu_n, 'fl_n': fl_n, 'fu_f': fu_f, 'fl_f': fl_f, 'hu_n': hu_n, 'hl_n': hl_n, 'hu_f': hu_f, 'hl_f': hl_f,
            'head': 2.5 * amt * math.sin(2 * ph) - 5 * run * amt, 'tail': 12 + 6 * amt * math.sin(ph + 1) + 30 * run * amt,
            'body': 3.5 * run * amt * math.sin(ph + 0.6)}
    return pose, -(5 + 10 * run) * amt * abs(math.sin(ph + 0.4))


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
    order = ['upper_f', 'fore_f', 'seat', 'head', 'torso', 'upper_n', 'fore_n']
    for n in names:
        if n.startswith('hat'):
            parts[n] = dict(spr=spr[n], parent='head', **(spec or {}).get(n, dict(piv=(0.5, 0.8), at=(0.45, 0.2)))); order.append(n)
    for n, d in (spec or {}).items():
        if n in parts:
            parts[n].update(d)
    p = Puppet(parts, order, k); p.sprites = spr; seat(p)
    return p


def reins(r, pose, pos, target, ph=0.0, far=None):
    """握缰：两手都够到马颈根部的同一处。"""
    from puppets import reach, seat
    pose['torso'] = pose.get('torso', 0) + 1.5 * math.sin(2 * ph + 0.5); pose['head'] = pose.get('head', 0) - 1.2 * math.sin(2 * ph)
    reach(r, pose, 'n', target, pos)
    reach(r, pose, 'f', far or target, pos)
    return pose
