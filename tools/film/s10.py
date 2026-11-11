"""第 10 场 · 复衣冠：第四方印；袖子重新放宽，乌纱帽、团领、补子；宴上有人穿曳撒；庭院里她折梅。"""
import math
from stage import *
from puppets import *
from cast import puppet

A = {}
GROUND = 950.0


def load():
    if A:
        return
    A['back'] = Sprite.load('s10-back.webp'); A['feast'] = Sprite.load('s10-feast.webp'); A['yesa'] = Sprite.load('s10-yesa.webp')
    A['garden'] = Sprite.load('s10-garden.webp'); A['plum'] = Sprite.load('s10-plum.webp'); A['badges'] = split_sheet('p-badges.webp')
    A['seal'] = Sprite.load('t-seal-hongwu.png'); A['paper'] = Sprite.load('p-cloth.webp')
    A['song'] = puppet('m-song'); A['ming'] = puppet('m-ming'); A['woman'] = puppet('w-ming'); A['twig'] = split_sheet('p-hand-b.webp')[2]


def restore(ctx, t):
    """10-2：硬切——乌纱帽、团领、宽袖；胸前落下一块补子，翻过几种禽鸟，停住。"""
    fr = Canvas(ctx, opaque=DARK); cam = Cam(WW / 2, WH / 2 + 20, 1.34 + 0.08 * ease(t, 0, 6)); x = WW / 2
    cover(fr, A['back'], cam, depth=0.35)
    CUT = 0.7
    if t < CUT:
        p = A['song']; actor(fr, p, cam, x, GROUND, stand(p, t))
    else:
        p = A['ming']; u = t - CUT; settle = math.exp(-u * 3.2)
        pose = sleeves(p, stand(p, t), 7 * u, 16 * settle + 3)
        pose['upper_n'] = pose['upper_n'] + 16 * settle; pose['upper_f'] = pose['upper_f'] - 16 * settle
        d = ease(t, 1.7, 2.3)                                  # 补子落到胸前
        pose['op:badge'] = d; pose['off:badge'] = (0, -420 * (1 - back(d, c=1.2)))
        seq = A['badges'][:3]; step = (t - 2.5) / 0.34         # 翻过锦鸡、孔雀、云雁，停在仙鹤
        if 0 <= step < 3:
            pose['spr:badge'] = seq[int(step)]; pose['scale:badge'] = 0.86 + 0.14 * abs(math.sin(math.pi * (step % 1)))
        actor(fr, p, cam, x, GROUND, pose)
    flash(fr, t, CUT)
    return fr


def banquet(ctx, t):
    """10-3：宴席。宾客里有人穿着下摆打褶的曳撒举杯，镜头在那圈褶子上停了一下。"""
    fr = Canvas(ctx, opaque=DARK)
    near = ease(t, 2.8, 4.2) * (1 - ease(t, 5.4, 6.0) * 0.0)
    cam = Cam(lerp(760, 1460, ease(t, 0.4, 3.4)), lerp(WH / 2 + 40, 800, near), lerp(1.1, 1.75, near))
    cover(fr, A['back'], cam, depth=0.3, shade=(0.55, 0.5, 0.6), blur=1.5)
    put(fr, A['feast'], cam, 760, 1010, scale=0.86, shadow=(14, 16, 14, 0.42))
    toast = math.sin(math.pi * ease(t, 0.8, 2.6))
    put(fr, A['yesa'], cam, 1470, 1000 - 4 * toast, scale=0.68, rot=-2.5 * toast, shadow=(14, 16, 14, 0.42))
    motes(fr, t, 0.6)
    return fr


def plum(ctx, t):
    """10-4：庭院，梅树。她上身是袄，下身是马面裙，转身折梅时，裙侧的褶子展开又合上。"""
    fr = Canvas(ctx, opaque=DARK); p = A['woman']; x = 1010
    cam = Cam(WW / 2 - 40 + 50 * ease(t, 0, 7), WH / 2 + 30, 1.12 + 0.08 * ease(t, 0, 7))
    cover(fr, A['garden'], cam, depth=0.35)
    reach = ease(t, 1.0, 2.6) * (1 - ease(t, 3.4, 4.6)); got = ease(t, 3.0, 3.3); turn = math.sin(math.pi * ease(t, 3.4, 5.2))
    pose = stand(p, t, breathe=0.8)
    pose['upper_f'] = lerp(pose['upper_f'], 152, reach); pose['fore_f'] = lerp(pose['fore_f'], 18, reach)       # 远侧的手伸向枝头
    pose['torso'] = pose.get('torso', 0) - 5 * reach + 3 * turn; pose['head'] = pose.get('head', 0) - 12 * reach + 8 * ease(t, 5.0, 6.2)
    pose['spr:skirt'] = sway(p.parts['skirt']['spr'], 6 * t, 3 + 22 * turn, top=0.05, waves=1.4)
    hold = ease(t, 4.4, 5.4); pose['upper_n'] = lerp(pose['upper_n'], -22, hold); pose['fore_n'] = lerp(pose['fore_n'], -84, hold)
    lay = actor(fr, p, cam, x, GROUND, pose, opacity=0, flip=True)
    if got > 0:                                                # 折下的一枝，先在远侧的手里，再换到近侧的手里看
        fx, fy = p.point('fore_f', 0.5, 0.95, hip(p, x, GROUND), pose, True); nx, ny = p.point('fore_n', 0.5, 0.95, hip(p, x, GROUND), pose, True)
        put(lay, A['twig'], cam, lerp(fx, nx, hold), lerp(fy, ny, hold) - 6, scale=0.36, anchor=(0.12, 0.9), rot=lerp(-30, 12, hold), flip=True, shadow=(3, 4, 3, 0.3))
    fr.over(lay, shadow=(14, 16, 14, 0.42))
    put(fr, A['plum'], cam, 470, 1030, scale=1.04, depth=1.12, rot=0.6 * math.sin(0.8 * t), shadow=(16, 18, 18, 0.4))
    flakes(fr, t, amount=0.12, seed=21, color=(0.82, 0.80, 0.95), n=160, vx=40, vy=70, size=(2.5, 5.0), alpha=0.9)
    return fr


SHOTS = [('10-1', 3.0, lambda ctx, t: seal_card(ctx, t, A['seal'], A['paper'], tone=(0.56, 0.60, 0.74)), {'fade_in': 0.4}),
         ('10-2', 6.0, restore, {}),
         ('10-3', 6.0, banquet, {'x': 0.6}),
         ('10-4', 7.0, plum, {'x': 0.8, 'fade_out': 0.5})]
