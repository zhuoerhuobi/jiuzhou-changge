"""《衣冠》渲染引擎：剪纸分层合成、关节人偶、投影、灯光与收尾。

坐标一律按 1920×1080 的“世界”写，Ctx.s 是输出相对它的缩放（预览 0.5，成片 1.0）。
图像是 float32、BGR、0—1；带透明度的图层存预乘色。
"""
import math, os
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, 'assets')
WW, WH = 1920, 1080


def ss(x, a, b):
    """平滑阶跃：x 从 a 到 b 时由 0 缓升到 1。"""
    t = np.clip((np.asarray(x, np.float32) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ease(t, a=0.0, b=1.0):
    return float(ss(t, a, b))


def back(t, a=0.0, b=1.0, c=1.7):
    """到位时略微冲过头再回来。"""
    u = min(max((t - a) / (b - a), 0.0), 1.0)
    return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2


def lerp(a, b, t):
    return a + (b - a) * t


def keys(t, pts):
    """分段缓动的关键帧：pts 为 [(时刻, 值), ...]。"""
    if t <= pts[0][0]:
        return pts[0][1]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * ease(t, t0, t1)
    return pts[-1][1]


# ---------- 变换 ----------
def T(x, y):
    return np.array([[1, 0, x], [0, 1, y], [0, 0, 1]], np.float64)


def R(deg):
    r = math.radians(deg); c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float64)


def S(sx, sy=None):
    return np.array([[sx, 0, 0], [0, sx if sy is None else sy, 0], [0, 0, 1]], np.float64)


class Cam:
    """多层摄影台：depth 为 1 的层随镜头全量移动，越小越远、动得越少，大于 1 是前景。"""

    def __init__(self, cx=WW / 2, cy=WH / 2, zoom=1.0):
        self.cx, self.cy, self.zoom = cx, cy, zoom

    def m(self, ctx, depth=1.0):
        z = 1 + (self.zoom - 1) * depth
        ox, oy = WW / 2 + (self.cx - WW / 2) * depth, WH / 2 + (self.cy - WH / 2) * depth
        return S(ctx.s) @ T(WW / 2, WH / 2) @ S(z) @ T(-ox, -oy)


class Ctx:
    def __init__(self, scale=1.0, fps=24):
        self.s, self.fps = scale, fps
        self.W, self.H = int(round(WW * scale)), int(round(WH * scale))
        self._grid = None

    def grid(self):
        if self._grid is None:
            self._grid = np.meshgrid(np.arange(self.W, dtype=np.float32), np.arange(self.H, dtype=np.float32))
        return self._grid


# ---------- 图层 ----------
class Sprite:
    """一张带透明度的剪纸。rgb 预乘；mips 供缩小时取用，免得发虚或锯齿。"""

    def __init__(self, rgb, a):
        a = a.astype(np.float32); rgb = rgb.astype(np.float32)
        self.h, self.w = a.shape
        self.mips = [(rgb * a[..., None], a)]
        while min(self.mips[-1][1].shape) > 48 and len(self.mips) < 5:
            p, q = self.mips[-1]
            size = (max(1, p.shape[1] // 2), max(1, p.shape[0] // 2))
            self.mips.append((cv2.resize(p, size, interpolation=cv2.INTER_AREA), cv2.resize(q, size, interpolation=cv2.INTER_AREA)))

    @staticmethod
    def load(path):
        im = np.asarray(Image.open(path if os.path.isabs(path) else os.path.join(ASSETS, path)).convert('RGBA')).astype(np.float32) / 255
        return Sprite(im[..., 2::-1], im[..., 3])

    @staticmethod
    def solid(w, h, bgr):
        return Sprite(np.ones((h, w, 3), np.float32) * np.array(bgr, np.float32), np.ones((h, w), np.float32))

    def mirrored(self):
        rgb, a = self.straight(); return Sprite(rgb[:, ::-1].copy(), a[:, ::-1].copy())

    def crop(self, x, y, w, h):
        p, q = self.mips[0]; q2 = q[y:y + h, x:x + w]
        rgb = np.where(q2[..., None] > 1e-4, p[y:y + h, x:x + w] / np.maximum(q2[..., None], 1e-4), 0)
        return Sprite(rgb, q2)

    def straight(self):
        p, q = self.mips[0]
        return np.where(q[..., None] > 1e-4, p / np.maximum(q[..., None], 1e-4), 0), q

    def remap(self, mx, my):
        """按位移图扭曲（衣料摆动用），返回新的剪纸。"""
        p, q = self.mips[0]
        p2 = cv2.remap(p, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        q2 = cv2.remap(q, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        out = Sprite.__new__(Sprite); out.h, out.w = q2.shape; out.mips = [(p2, q2)]
        return out

    def tinted(self, fn):
        """对非预乘色做一次变换（换色用），返回新的剪纸。"""
        rgb, a = self.straight()
        return Sprite(np.clip(fn(rgb), 0, 1), a)


class Canvas:
    """画布：frame 是不透明的底；layer 是透明的离屏层（预乘）。"""

    def __init__(self, ctx, opaque=None):
        self.ctx = ctx
        self.rgb = np.zeros((ctx.H, ctx.W, 3), np.float32)
        self.a = None
        if opaque is not None:
            self.rgb[:] = np.array(opaque, np.float32)
        else:
            self.a = np.zeros((ctx.H, ctx.W), np.float32)

    def blit(self, spr, M, opacity=1.0, shade=None, shadow=None, blur=0.0, add=False):
        """把剪纸按 3×3 变换 M（世界到屏幕已含在内）贴上来。
        shadow=(dx, dy, sigma, strength)，单位是世界像素；blur 为虚焦半径。"""
        ctx = self.ctx
        sc = math.sqrt(abs(M[0, 0] * M[1, 1] - M[0, 1] * M[1, 0]))
        lvl = 0
        while lvl + 1 < len(spr.mips) and sc * (2 ** (lvl + 1)) <= 1.0:
            lvl += 1
        p, q = spr.mips[lvl]; k = spr.w / q.shape[1]
        Mm = M @ S(k)
        pts = Mm @ np.array([[0, 0, 1], [q.shape[1], 0, 1], [q.shape[1], q.shape[0], 1], [0, q.shape[0], 1]], np.float64).T
        pad = 2 + int(3 * blur * ctx.s)
        if shadow:
            pad += int((abs(shadow[0]) + abs(shadow[1]) + 3 * shadow[2]) * ctx.s) + 1
        x0, y0 = int(math.floor(pts[0].min())) - pad, int(math.floor(pts[1].min())) - pad
        x1, y1 = int(math.ceil(pts[0].max())) + pad, int(math.ceil(pts[1].max())) + pad
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(ctx.W, x1), min(ctx.H, y1)
        if x1 <= x0 or y1 <= y0:
            return
        A = (T(-x0, -y0) @ Mm)[:2].astype(np.float32)
        size = (x1 - x0, y1 - y0)
        a = cv2.warpAffine(q, A, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        if a.max() <= 0.003:
            return
        im = cv2.warpAffine(p, A, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        if blur > 0:
            sg = blur * ctx.s
            a = cv2.GaussianBlur(a, (0, 0), sg); im = cv2.GaussianBlur(im, (0, 0), sg)
        if shade is not None:
            im = im * np.asarray(shade, np.float32)
        dst = self.rgb[y0:y1, x0:x1]
        if shadow:
            dx, dy, sg, st = shadow
            sh = cv2.warpAffine(a, np.float32([[1, 0, dx * ctx.s], [0, 1, dy * ctx.s]]), size)
            sh = cv2.GaussianBlur(sh, (0, 0), max(0.6, sg * ctx.s)) * st * opacity
            if self.a is not None:
                sh = sh * self.a[y0:y1, x0:x1]  # 离屏层里，影子只落在已有的纸上
            dst *= (1 - sh)[..., None]
        ao = (a * opacity)[..., None]
        if add:
            dst += im * opacity
        else:
            dst *= (1 - ao); dst += im * opacity
            if self.a is not None:
                da = self.a[y0:y1, x0:x1]; da *= (1 - ao[..., 0]); da += ao[..., 0]

    def over(self, layer, opacity=1.0, mask=None, shadow=None):
        """把离屏层叠到本画布上。mask 是逐像素的权重；shadow 同 blit。"""
        a = layer.a * opacity if mask is None else layer.a * mask * opacity
        if a.max() <= 0.003:
            return
        ys, xs = np.where(a > 0.003)
        pad = 4
        if shadow:
            pad += int((abs(shadow[0]) + abs(shadow[1]) + 3 * shadow[2]) * self.ctx.s) + 1
        y0, y1, x0, x1 = max(0, ys.min() - pad), min(self.ctx.H, ys.max() + pad + 1), max(0, xs.min() - pad), min(self.ctx.W, xs.max() + pad + 1)
        a = a[y0:y1, x0:x1]; dst = self.rgb[y0:y1, x0:x1]
        w = opacity if mask is None else (mask[y0:y1, x0:x1] * opacity)[..., None]
        if shadow:
            dx, dy, sg, st = shadow
            sh = cv2.warpAffine(a, np.float32([[1, 0, dx * self.ctx.s], [0, 1, dy * self.ctx.s]]), (x1 - x0, y1 - y0))
            sh = cv2.GaussianBlur(sh, (0, 0), max(0.6, sg * self.ctx.s)) * st
            dst *= (1 - sh)[..., None]
        dst *= (1 - a)[..., None]; dst += layer.rgb[y0:y1, x0:x1] * w
        if self.a is not None:
            da = self.a[y0:y1, x0:x1]; da *= (1 - a); da += a


def split_sheet(path, min_area=900, order='row'):
    """把透明底的部件图按连通块切开，自左向右返回 [Sprite]。"""
    im = np.asarray(Image.open(path if os.path.isabs(path) else os.path.join(ASSETS, path)).convert('RGBA')).astype(np.float32) / 255
    a = im[..., 3]; solid = (a > 0.08).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(cv2.dilate(solid, np.ones((7, 7), np.uint8)))
    comps = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > min_area]
    comps.sort(key=(lambda i: st[i, cv2.CC_STAT_LEFT]) if order == 'row' else (lambda i: (round(cen[i][1] / 200), cen[i][0])))
    out = []
    for i in comps:
        x, y, w, h = st[i, :4]
        m = (lab[y:y + h, x:x + w] == i).astype(np.float32)
        out.append(Sprite(im[y:y + h, x:x + w, 2::-1], a[y:y + h, x:x + w] * m))
    return out


# ---------- 人偶 ----------
class Puppet:
    """关节人偶。parts: {名: dict(spr, piv=(fx, fy), parent, at=(fx, fy), scale, shade)}，
    order 是自后向前的绘制顺序。根节点的坐标单位是部件图的像素。"""

    FRONT = ('torso', 'skirt', 'apron', 'badge')   # 正面画的衣片：人转身时不镜像，免得右衽翻成左衽

    def __init__(self, parts, order, k=0.4):
        self.parts, self.order, self.k = parts, order, k

    def matrices(self, pos, pose, flip=False):
        root = T(pos[0], pos[1]) @ S(-self.k if flip else self.k, self.k)
        out = {}

        def world(name):
            if name in out:
                return out[name]
            p = self.parts[name]; spr = pose.get('spr:' + name, p['spr'])
            ang = pose.get(name, 0.0); sc = p.get('scale', 1.0) * pose.get('scale:' + name, 1.0)
            off = pose.get('off:' + name, (0.0, 0.0))
            piv = T(-p['piv'][0] * spr.w, -p['piv'][1] * spr.h)
            if p.get('parent') is None:
                at = p.get('at', (0.0, 0.0))
                m = root @ T(at[0] + off[0], at[1] + off[1]) @ R(ang) @ S(sc)
            else:
                par = self.parts[p['parent']]; ps = pose.get('spr:' + p['parent'], par['spr'])
                m = world(p['parent']) @ T(p['at'][0] * ps.w + off[0], p['at'][1] * ps.h + off[1]) @ R(ang) @ S(sc)
            out[name] = m @ piv
            return out[name]

        for name in self.parts:
            world(name)
        if flip:
            for name in self.parts:
                if name in getattr(self, 'front', self.FRONT):
                    spr = pose.get('spr:' + name, self.parts[name]['spr'])
                    out[name] = out[name] @ T(spr.w, 0) @ S(-1, 1)
        return out

    def draw(self, canvas, cam_m, pos, pose, flip=False, opacity=1.0, shadow=(3, 4, 3, 0.28), only=None, hide=()):
        ms = self.matrices(pos, pose, flip)
        swap = {'upper_n': 'upper_f', 'fore_n': 'fore_f', 'upper_f': 'upper_n', 'fore_f': 'fore_n'} if flip else {}
        for slot in self.order:
            name = swap.get(slot, slot)                      # 转身后，原先在里侧的手臂到了外侧
            if (only and name not in only) or name in hide:
                continue
            p = self.parts[name]; op = opacity * pose.get('op:' + name, 1.0)
            if op <= 0.003:
                continue
            canvas.blit(pose.get('spr:' + name, p['spr']), cam_m @ ms[name], opacity=op, shade=pose.get('shade:' + name, self.parts[slot].get('shade') if slot in self.parts else p.get('shade')), shadow=shadow)

    def point(self, name, fx, fy, pos, pose, flip=False):
        """部件上一点的世界坐标（挂道具、对镜头用）。"""
        m = self.matrices(pos, pose, flip)[name]; spr = pose.get('spr:' + name, self.parts[name]['spr'])
        v = m @ np.array([fx * spr.w, fy * spr.h, 1.0])
        return float(v[0]), float(v[1])


def mix(a, b, w):
    """两个离屏层按权重（数或逐像素）混合，换装的过渡用。"""
    out = Canvas(a.ctx); w3 = w if np.isscalar(w) else w[..., None]
    out.rgb = a.rgb * (1 - w3) + b.rgb * w3; out.a = a.a * (1 - w) + b.a * w
    return out


def recolor(spr, target, pick=lambda r, g, b: (r > 0.45) & (r - g > 0.34) & (r - b > 0.30)):
    """把剪纸里某一种颜色（默认朱红）换成另一种，保留纸的纹理明暗。target 为 BGR。"""
    rgb, a = spr.straight(); b, g, r = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m = cv2.GaussianBlur(pick(r, g, b).astype(np.float32), (0, 0), 1.0)[..., None]
    lum = (rgb.max(2, keepdims=True)); lum = lum / max(1e-4, float(np.median(lum[m[..., 0] > 0.5])) if (m > 0.5).any() else 1.0)
    return Sprite(np.clip(rgb * (1 - m) + np.array(target, np.float32) * lum * m, 0, 1), a)


def sway(spr, phase, amp, top=0.12, waves=2.2, power=1.4):
    """下摆、长袖随动作摆动：上端不动，越往下摆幅越大。"""
    gx, gy = np.meshgrid(np.arange(spr.w, dtype=np.float32), np.arange(spr.h, dtype=np.float32))
    yn = gy / spr.h; wgt = np.clip((yn - top) / (1 - top), 0, 1) ** power
    dx = amp * wgt * np.sin(phase - waves * yn) + 0.4 * amp * wgt * np.sin(2 * phase - 2 * waves * yn + 0.7)
    return spr.remap(gx + dx, gy)


# ---------- 质感与收尾 ----------
_noise_cache = {}


def tile_noise(h, w, sigma, seed):
    key = (h, w, sigma, seed)
    if key not in _noise_cache:
        n = np.random.default_rng(seed).random((h, w)).astype(np.float32)
        n = cv2.GaussianBlur(np.tile(n, (3, 3)), (0, 0), sigma)[h:2 * h, w:2 * w]
        n -= n.min(); _noise_cache[key] = n / n.max()
    return _noise_cache[key]


def roll(a, dx, dy=0):
    return np.roll(np.roll(a, int(dx) % a.shape[1], axis=1), int(dy) % a.shape[0], axis=0)


def light(ctx, frame, cx=0.34, cy=0.30, rx=0.95, ry=1.05, floor=0.42, warm=0.06):
    """一束自左上打下来的暖光：光池之外落进暗里。"""
    gx, gy = ctx.grid()
    d = ((gx / ctx.W - cx) / rx) ** 2 + ((gy / ctx.H - cy) / ry) ** 2
    pool = floor + (1 - floor) * np.exp(-d * 1.6)
    frame.rgb *= pool[..., None]
    frame.rgb *= np.array([1 - warm, 1.0, 1 + warm * 0.6], np.float32)


def finish(ctx, frame, f, grain=0.012, vignette=0.38):
    gx, gy = ctx.grid()
    v = 1 - vignette * np.clip(((gx / ctx.W - 0.5) / 0.62) ** 2 + ((gy / ctx.H - 0.5) / 0.62) ** 2, 0, 1) ** 1.4
    img = frame.rgb * v[..., None]
    g = np.random.default_rng(7000 + f).normal(0, 1, (ctx.H // 2, ctx.W // 2)).astype(np.float32)
    img = img + (cv2.resize(g, (ctx.W, ctx.H), interpolation=cv2.INTER_LINEAR) * grain)[..., None]
    return np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)


def variant(p, fn, names=('torso', 'skirt', 'upper_n', 'upper_f', 'fore_n', 'fore_f')):
    """同一副骨架换一套染过色的衣片（品色、衣缘用）。fn 把一张剪纸变成另一张。"""
    done = {}; parts = {}
    for n, d in p.parts.items():
        if n in names:
            key = id(d['spr'])
            if key not in done:
                done[key] = fn(d['spr'])
            parts[n] = {**d, 'spr': done[key]}
        else:
            parts[n] = d
    q = Puppet(parts, p.order, p.k)
    for attr in ('drop', 'sprites', 'boots', 'front'):
        if hasattr(p, attr):
            setattr(q, attr, getattr(p, attr))
    return q
