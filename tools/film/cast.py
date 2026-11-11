"""全部角色的装配：各身衣冠与默认骨架不同的地方写在这里。"""
from puppets import build

M7 = ['head', 'torso', 'upper', 'fore', 'skirt', 'shoe', 'shoe2']
ARMS = {'upper_n': dict(at=(0.17, 0.20)), 'upper_f': dict(at=(0.83, 0.20))}


def _spec(waist, neck=(0.50, 0.085), head=(0.45, 0.93), arms=ARMS, **more):
    return {'torso': dict(piv=(0.50, waist)), 'head': dict(piv=head, at=neck), **arms, **more}


CAST = {
    'm-zhou': dict(names=['head', 'torso', 'upper', 'fore', 'skirt', 'apron', 'shoe', 'shoe2'], spec=_spec(0.62),
                   extra={'apron': dict(piv=(0.5, 0.02), parent=None, at=(0, 8))},
                   order=['upper_f', 'fore_f', 'shoe_f', 'shoe_n', 'skirt', 'apron', 'head', 'torso', 'upper_n', 'fore_n']),
    'm-shenyi': dict(names=M7, spec=_spec(0.59)),
    'm-han': dict(names=M7, spec=_spec(0.58)),
    'm-tang': dict(names=M7, spec=_spec(0.56)),
    'm-song': dict(names=M7, spec=_spec(0.60, shoe_n=dict(piv=(0.40, 0.95)), shoe_f=dict(piv=(0.40, 0.95))), boots=True, foot=640),
    'm-ming': dict(names=M7 + ['badge'], spec=_spec(0.56),
                   extra={'badge': dict(piv=(0.5, 0.5), parent='torso', at=(0.50, 0.34), scale=0.5)},
                   order=['upper_f', 'fore_f', 'shoe_f', 'shoe_n', 'skirt', 'head', 'torso', 'badge', 'upper_n', 'fore_n']),
    'm-qing': dict(names=['head', 'queue', 'cap', 'torso', 'upper', 'fore', 'skirt', 'shoe', 'shoe2'], spec=_spec(0.60),
                   extra={'queue': dict(piv=(0.5, 0.03), parent='head', at=(0.10, 0.62)), 'cap': dict(piv=(0.5, 0.80), parent='head', at=(0.50, 0.20))},
                   order=['upper_f', 'fore_f', 'shoe_f', 'shoe_n', 'skirt', 'head', 'cap', 'torso', 'queue', 'upper_n', 'fore_n']),
    'w-beichao': dict(names=M7, spec=_spec(0.94), k=0.56),
    'w-song': dict(names=M7, spec=_spec(0.62), k=0.56),
    'w-ming': dict(names=M7, spec=_spec(0.57), k=0.56),
    'w-qi': dict(names=M7, spec=_spec(0.60), k=0.56),
}
_cache = {}


def _seat(q):
    import numpy as np
    h = q.parts['head']; rgb, al = h['spr'].straight(); H, W = al.shape
    skin = (al > 0.5) & (rgb[..., 2] > 0.70) & (rgb[..., 1] > 0.52) & (rgb[..., 2] - rgb[..., 0] > 0.12)     # 肤色（BGR）
    rows = [r for r in range(H) if skin[r].sum() > 2]
    if rows:                                                   # 肤色最靠下的几行就是脖根
        lo = rows[-1]; xs = np.nonzero(skin[max(lo - max(3, H // 40), 0):lo + 1])[1]
        h['piv'] = (float(xs.mean()) / W, min(0.99, (lo + 1) / H - 0.04))


def puppet(name):
    if name not in _cache:
        c = CAST[name]
        p = build(name + '.webp', c['names'], k=c.get('k', 0.58), spec=c.get('spec'), extra=c.get('extra'), order=c.get('order'), foot=c.get('foot'))
        p.boots = c.get('boots', False)
        if name in ('m-tang', 'm-song', 'm-ming', 'm-qing', 'w-song'):   # 圆领、对襟：左右对称，转身时整件镜像
            p.front = ()
        import os
        from engine import ASSETS
        if os.path.exists(os.path.join(ASSETS, name + '-l.webp')):      # 交领的衣服另有朝左的一套，转身时换用它
            q = build(name + '-l.webp', c['names'], k=c.get('k', 0.58), spec=c.get('spec'), extra=c.get('extra'), order=c.get('order'), foot=c.get('foot'), mirror=True)
            q.boots = p.boots; q.front = (); p.left = q
        for q in (p, getattr(p, 'left', None)):                         # 头按脖根对位：脖子落进领口里，不往脸的方向探
            if q is not None:
                _seat(q)
        _cache[name] = p
    return _cache[name]
