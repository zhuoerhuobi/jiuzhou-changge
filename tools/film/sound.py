#!/usr/bin/env python3
"""声音：旁白 + 底乐（score.py）+ 音效，混成一条立体声并做响度归一。
用法：sound.py 输出.wav [--stems 目录]。音效按镜头上的 sfx 标记落点（cut.py），底乐按镜头分段（score.py）。
音效是合成的：每一种都由几层叠成（比如盖印 = 一记闷响 + 木头的磕碰 + 纸面的一拍）；木鱼声取自采样音源。"""
import math, os, subprocess, sys, wave
import numpy as np
import edit, score

SR = score.SR
HERE = os.path.dirname(os.path.abspath(__file__))


def rng(seed):
    return np.random.default_rng(seed)


def band(x, lo, hi, order=4):
    """频域里的带通（lo、hi 可为 None）。"""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1e-6)) ** order)
    if hi:
        g *= 1 / (1 + (f / hi) ** order)
    return np.fft.irfft(X * g, len(x))


def tt(sec):
    return np.arange(int(sec * SR)) / SR


def drift(sec, hz, seed):
    """慢慢游走的一条曲线（0..1）：低通过的噪声。"""
    n = int(sec * SR); m = max(4, int(sec * hz * 4) + 4); pts = rng(seed).random(m)
    x = np.interp(np.linspace(0, m - 1, n), np.arange(m), pts); k = max(1, int(SR / hz / 6))
    x = np.convolve(x, np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'same')
    return (x - x.min()) / max(x.max() - x.min(), 1e-6)


# ---------- 一样一样的音效 ----------
def stamp(seed=1):
    """印落在纸上：闷响 + 木头磕碰 + 纸面一拍。"""
    t = tt(1.8); f = 46 * (1 + 1.6 * np.exp(-t / 0.025))
    sub = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.30)
    knock = sum(a * np.sin(2 * math.pi * hz * t + p) * np.exp(-t / d) for hz, a, d, p in ((182, 1.0, 0.060, 0.3), (313, 0.7, 0.040, 1.1), (528, 0.45, 0.022, 2.0), (910, 0.25, 0.012, 0.7)))
    slap = band(rng(seed).normal(0, 1, len(t)), 900, 5500) * np.exp(-t / 0.016)
    return sub * 1.0 + knock * 0.55 + slap * 0.5


def thump(seed=2):
    """更低更长的一记（不祥）。"""
    t = tt(2.6); f = 38 * (1 + 0.8 * np.exp(-t / 0.04))
    return np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.55) + band(rng(seed).normal(0, 1, len(t)), 60, 260) * np.exp(-t / 0.2) * 0.4


def swish(sec=0.42, lo=700, hi=4200, seed=3):
    """衣袖、帽子掠过：一段噪声，亮度先升后落。"""
    t = tt(sec); x = rng(seed).normal(0, 1, len(t)); u = t / sec
    a = band(x, lo * 0.6, lo * 1.8); b = band(x, lo * 1.6, hi * 0.7); c = band(x, hi * 0.6, hi * 1.6)
    w = np.sin(math.pi * u); y = a * (1 - w) + b * w * (1 - w) * 2.5 + c * w ** 3
    return y * np.sin(math.pi * u) ** 1.5 * 2.2


def snip(seed=4):
    """剪刀：两片铁咬合，两下。"""
    y = np.zeros(int(0.55 * SR)); r = rng(seed)
    for t0, g in ((0.0, 0.8), (0.085, 1.0)):
        t = tt(0.16); ring = sum(a * np.sin(2 * math.pi * hz * t + r.random() * 6) * np.exp(-t / d) for hz, a, d in ((2950, 1.0, 0.020), (4380, 0.8, 0.016), (6120, 0.6, 0.011), (8350, 0.4, 0.008)))
        tick = band(r.normal(0, 1, len(t)), 2500, 9000) * np.exp(-t / 0.004) * 2.0
        i = int(t0 * SR); y[i:i + len(t)] += (ring * 0.5 + tick) * g
    t = tt(0.10); sh = band(r.normal(0, 1, len(t)), 4500, 9500) * np.sin(math.pi * t / 0.10) ** 2 * 0.5       # 两下之间刃口的一蹭
    y[int(0.02 * SR):int(0.02 * SR) + len(t)] += sh
    return y


def paper(sec=0.5, seed=5):
    """纸、布翻动：一串很小的折响。"""
    y = np.zeros(int(sec * SR)); r = rng(seed)
    for _ in range(int(sec * 34)):
        t0 = r.random() * (sec - 0.03); d = 0.002 + r.random() * 0.006; t = tt(0.03)
        g = band(r.normal(0, 1, len(t)), 1800 + r.random() * 2000, 9000) * np.exp(-t / d) * (0.3 + r.random())
        i = int(t0 * SR); y[i:i + len(t)] += g * math.sin(math.pi * t0 / sec)
    return y * 1.4


def scrape(sec=0.62, seed=6):
    """剃刀刮过头皮。"""
    t = tt(sec); r = rng(seed); x = r.normal(0, 1, len(t))
    y = band(x, 2600, 8500) * (0.62 + 0.38 * np.sin(2 * math.pi * (31 + 8 * r.random()) * t + r.random() * 6)) + band(x, 350, 1000) * 0.18
    return y * np.sin(math.pi * t / sec) ** 0.7 * 1.8


def arrow(seed=7):
    """箭离弦：弦一弹，箭带着风出去。"""
    t = tt(0.5); r = rng(seed); tw = np.sin(2 * math.pi * 190 * t) * np.exp(-t / 0.05) * 0.9 + np.sin(2 * math.pi * 385 * t) * np.exp(-t / 0.03) * 0.4
    u = t / 0.5; x = r.normal(0, 1, len(t)); wh = (band(x, 1800, 7000) * (1 - u) + band(x, 600, 2200) * u) * np.exp(-t / 0.16) * (0.7 + 0.3 * np.sin(2 * math.pi * 55 * t))
    return tw + wh * 1.6


def wind(sec, seed=8, cold=1.0):
    """风：低处的一层、中间的一层，再加一道忽高忽低的哨音。"""
    t = tt(sec); r = rng(seed); x = r.normal(0, 1, len(t))
    lo = band(x, 110, 480) * (0.35 + 0.65 * drift(sec, 0.22, seed + 1))
    mid = band(r.normal(0, 1, len(t)), 380, 1300) * (0.2 + 0.8 * drift(sec, 0.35, seed + 2)) ** 1.5
    w = drift(sec, 0.28, seed + 3); y3 = r.normal(0, 1, len(t))
    whistle = (band(y3, 820, 1050, 8) * (1 - w) + band(y3, 1150, 1500, 8) * w) * drift(sec, 0.3, seed + 4) ** 2.2 * cold
    env = np.minimum(t / 1.6, 1) * np.minimum((sec - t) / 1.6, 1)
    return (lo * 1.3 + mid * 0.9 + whistle * 1.6) * env * 2.4


def hoof(r, soft=False, far=False):
    """一只蹄子落地。"""
    t = tt(0.14); body = band(r.normal(0, 1, len(t)), 90, 360 if far else 520) * np.exp(-t / (0.040 if soft else 0.030))
    tone = np.sin(2 * math.pi * (95 + 30 * r.random()) * t) * np.exp(-t / 0.028) * 0.6
    click = 0 if (soft or far) else band(r.normal(0, 1, len(t)), 1400, 4200) * np.exp(-t / 0.005) * 0.35
    return (body * 2.2 + tone + click) * (0.8 + 0.4 * r.random())


def gallop(sec, stride=0.42, horses=3, seed=9, far=False):
    """奔马：一步三响（后蹄、后蹄连前蹄、前蹄），然后腾空。几匹马各有各的步点。返回立体声。"""
    n = int(sec * SR); y = np.zeros((2, n + SR)); r = rng(seed)
    for h in range(horses):
        per = stride * (0.94 + 0.12 * r.random()); t = r.random() * per; pan = (r.random() - 0.5) * (1.2 if horses > 1 else 0.3); g = 0.6 + 0.4 * r.random()
        while t < sec:
            for off, a in ((0.0, 0.75), (0.17, 0.9), (0.30, 1.0)):
                s = hoof(r, far=far) * a * g; i = int((t + off * per) * SR)
                y[0, i:i + len(s)] += s * (1 - max(pan, 0)); y[1, i:i + len(s)] += s * (1 + min(pan, 0))
            t += per
    if horses > 1:                                       # 一群马：地面在响
        rum = band(r.normal(0, 1, n), 35, 120) * (0.6 + 0.4 * drift(sec, 1.5, seed + 5)) * 1.5; y[:, :n] += rum
    y = y[:, :n]; t = tt(sec)[:n]
    return y * np.minimum(t / 0.9, 1) * np.minimum((sec - t) / 0.9, 1)


def walkhorse(sec, stride=1.25, seed=10):
    """走马：一步四响，不紧不慢。"""
    n = int(sec * SR); y = np.zeros((2, n + SR)); r = rng(seed); t = 0.1
    while t < sec:
        for k in range(4):
            s = hoof(r, soft=True) * (0.9 if k % 2 == 0 else 0.7); i = int((t + (k + 0.08 * r.random()) * stride / 4) * SR)
            y[0, i:i + len(s)] += s; y[1, i:i + len(s)] += s
        t += stride
    y = y[:, :n]; t = tt(sec)[:n]
    return y * np.minimum(t / 0.8, 1) * np.minimum((sec - t) / 0.8, 1) * 0.8


def wood(k='A4', vel=90):
    """木鱼的一下（采样）。"""
    return score.Part('wood', [(0.0, 0.3, score.key(k), vel)]).render(0.0, 0.5).mean(0) * 2.0


def brush(seed=11):
    """笔在纸上一划。"""
    t = tt(0.26); x = rng(seed).normal(0, 1, len(t))
    return band(x, 500, 3200) * np.sin(math.pi * t / 0.26) ** 1.2 * (0.8 + 0.2 * np.sin(2 * math.pi * 23 * t)) * 1.2


def step(seed=12):
    """靴子踩在殿上的木地板。"""
    t = tt(0.22); r = rng(seed)
    return band(r.normal(0, 1, len(t)), 70, 300) * np.exp(-t / 0.045) * 2.0 + np.sin(2 * math.pi * 140 * t) * np.exp(-t / 0.035) * 0.5 + band(r.normal(0, 1, len(t)), 900, 2600) * np.exp(-t / 0.008) * 0.25


def crunch(seed=13):
    """踩在薄雪上。"""
    t = tt(0.16); r = rng(seed); x = r.normal(0, 1, len(t))
    return band(x, 700, 3600) * np.sin(math.pi * t / 0.16) ** 0.8 * (0.5 + 0.5 * (r.random(len(t)) > 0.55)) + band(x, 120, 400) * np.exp(-t / 0.05) * 0.6


def snap(seed=14):
    """折下一小枝。"""
    t = tt(0.2); r = rng(seed)
    return band(r.normal(0, 1, len(t)), 1500, 7000) * np.exp(-t / 0.007) * 2.0 + np.sin(2 * math.pi * 760 * t) * np.exp(-t / 0.02) * 0.5 + band(r.normal(0, 1, len(t)), 2500, 8000) * np.exp(-np.abs(t - 0.05) / 0.012) * 0.5


def whoosh(seed=15):
    """印落下之前带起的一阵风。"""
    t = tt(0.26); x = rng(seed).normal(0, 1, len(t)); u = t / 0.26
    return (band(x, 250, 900) * (1 - u) + band(x, 700, 2600) * u) * u ** 2.2 * 1.6


def lamp(sec, seed=16):
    """灯花：偶尔轻轻一爆，底下一层很轻的气声。"""
    n = int(sec * SR); r = rng(seed); y = band(r.normal(0, 1, n), 200, 1800) * 0.05 * (0.6 + 0.4 * drift(sec, 0.8, seed + 1))
    for _ in range(int(sec * 2.2)):
        t0 = r.random() * max(sec - 0.05, 0.01); t = tt(0.04); p = band(r.normal(0, 1, len(t)), 900 + 2500 * r.random(), 7000) * np.exp(-t / (0.002 + 0.004 * r.random())) * (0.2 + r.random() ** 3)
        i = int(t0 * SR); y[i:i + len(t)] += p[:n - i]
    t = tt(sec)[:n]
    return y * np.minimum(t / 1.0, 1) * np.minimum((sec - t) / 1.0, 1)


ONE = dict(stamp=stamp, low=thump, snip=snip, swish=swish, paper=paper, scrape=scrape, arrow=arrow, step=step, crunch=crunch, snap=snap, brush=brush)
GAIN = dict(stamp=0.60, low=0.55, snip=0.34, swish=0.24, paper=0.20, scrape=0.36, arrow=0.30, step=0.22, crunch=0.16, snap=0.26, brush=0.14)
# 不用在剪辑表里写的环境声：镜头 → （哪一种，多响）
AMBIENT = {'s00:0-1': ('lamp', 0.10), 's00:0-2': ('lamp', 0.10), 's00:0-3': ('lamp', 0.10), 's08:8-1': ('lamp', 0.09), 's12:12-2': ('lamp', 0.10), 's12:12-3': ('lamp', 0.06),
           's03:3-2': ('wind', 0.12), 's03:3-3': ('wind', 0.12), 's05:5-3': ('wind', 0.05), 's05:5-6': ('wind', 0.14), 's06:6-1': ('wind', 0.10)}
BED = dict(wind=wind, gallop=gallop, walkhorse=walkhorse)
# 每个镜头里 tick 是什么：缝针、马球、十日的划痕、盘扣
TICK = {'s02:2-2': lambda i: wood('C6', 50), 's07:7-3': lambda i: wood('A4', 110) * 1.2, 's11:11-2': lambda i: np.concatenate([brush(20 + i), np.zeros(SR // 4)])[:SR // 2] * 0.9 + np.pad(wood('D4', 86), (0, SR // 2))[:SR // 2],
        's11:11-4': lambda i: wood('E5', 54), 's10:10-2': lambda i: wood('A5', 60)}
RIDE = {'s03:3-2': dict(stride=0.385, horses=5, far=True), 's05:5-1': dict(stride=0.526, horses=6, far=True), 's07:7-3': dict(stride=0.52, horses=2), 's07:7-4': dict(stride=0.52, horses=1)}
SWEEP = {'s03:3-2': (-0.75, 0.75), 's05:5-1': (-0.75, 0.75), 's07:7-3': (-0.3, 0.6), 's07:7-4': (0.3, 0.9)}       # 马队横过画面：声音跟着从左走到右


def reverb(x, sec, wet, seed, lowpass=5000, pre=0.018):
    """卷积混响：一段指数衰减的噪声当作房间。只返回湿声。"""
    n = int(sec * SR); r = rng(seed); out = []
    for c in range(2):
        ir = r.normal(0, 1, n) * np.exp(-np.arange(n) / SR / (sec / 6.2)); ir[:int(pre * SR)] = 0; ir = band(ir, 180, lowpass, 2); ir /= np.sqrt((ir ** 2).sum())
        m = 1 << int(np.ceil(np.log2(x.shape[1] + n))); out.append(np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir, m), m)[:x.shape[1]])
    return np.stack(out) * wet


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def smooth(x, sec):
    k = int(sec * SR); return np.convolve(x, np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'same')


def compress(x, thr=-21.0, ratio=2.6, makeup=2.5):
    """轻轻压一下旁白：响的地方收一点，整体更稳、更靠前。"""
    lvl = 10 * np.log10(np.maximum(smooth(x ** 2, 0.012), 1e-10)); over = np.maximum(lvl - thr, 0.0)
    gain = smooth(-over * (1 - 1 / ratio), 0.05) + makeup
    return x * 10 ** (gain / 20)


def build(stems=None):
    es = edit.entries(); T = edit.total(); n = int(T * SR)
    # —— 旁白：整条用同一个增益，句与句之间原有的轻重不动 ——
    said = edit.said(es); clips = [(a, load(os.path.join(HERE, 'voice', k + '.flac'))) for a, b, k, _ in said]
    g = 0.080 / np.sqrt(np.mean(np.concatenate([c for _, c in clips]) ** 2)); vo = np.zeros(n)
    for a, c in clips:
        i = int(a * SR); c = c[:n - i]; vo[i:i + len(c)] += c * g
    vo = compress(vo)
    talk = np.zeros(n)
    for a, b, _, _ in said:
        talk[int(max(a - 0.12, 0) * SR):int(min(b + 0.25, T) * SR)] = 1
    talk = smooth(talk, 0.22)
    # —— 音效 ——
    fx = np.zeros((2, n)); bed = np.zeros((2, n)); count = {}

    def put(buf, t, s, gain=1.0, pan=0.0):
        i = int(t * SR)
        if i >= n or i < 0:
            return
        s = np.atleast_2d(s)
        if s.shape[0] == 1:
            s = np.concatenate([s * (1 - max(pan, 0)), s * (1 + min(pan, 0))])
        s = s[:, :n - i]; buf[:, i:i + s.shape[1]] += s * gain

    for e in es:
        for j, item in enumerate(e['sfx']):
            off, name = item[0], item[1]; gain = item[2] if len(item) > 2 else 1.0; arg = item[3] if len(item) > 3 else None
            t = e['start'] + off; k = count.get(name, 0); count[name] = k + 1
            if name in BED:
                kw = dict(RIDE.get(e['shot'], {})) if name == 'gallop' else {}
                s = np.atleast_2d(BED[name](arg, seed=40 + k, **kw)); s = s / max(np.abs(s).max(), 1e-6)
                if s.shape[0] == 1:
                    s = np.concatenate([s, s])
                if name == 'gallop' and e['shot'] in SWEEP:
                    p0, p1 = SWEEP[e['shot']]; pan = np.linspace(p0, p1, s.shape[1]); s = s.mean(0) * np.stack([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]) * 1.4
                put(bed, t, s, gain * {'wind': 0.20, 'gallop': 0.40, 'walkhorse': 0.32}[name])
            elif name == 'tick':
                f = TICK.get(e['shot'])
                if f:
                    s = f(j); put(fx, t, s, gain * 0.5, pan=0.15 * math.sin(j * 1.7))
            elif name in ONE:
                s = ONE[name](seed=60 + k); put(fx, t, s / max(np.abs(s).max(), 1e-6), gain * GAIN[name], pan=0.2 * math.sin(k * 2.3))
                if name == 'stamp' and gain >= 0.9:                 # 印落下之前，先有一阵风
                    w = whoosh(seed=80 + k); put(fx, t - 0.25, w / np.abs(w).max(), 0.10)
    for e in es:                                               # 环境声
        if e['shot'] in AMBIENT:
            kind, gain = AMBIENT[e['shot']]; d = e['dur'] + 0.6
            s = lamp(d, seed=int(e['start'] * 10)) if kind == 'lamp' else wind(d, seed=int(e['start'] * 10), cold=0.4)
            put(bed, max(e['start'] - 0.3, 0), s / max(np.abs(s).max(), 1e-6), gain)
    air = band(rng(99).normal(0, 1, n), 60, 900, 2) * 0.0016; bed += np.stack([air, np.roll(air, 4801)])      # 极轻的一层底噪：不让声音之间落进死寂
    # —— 底乐 ——
    md, mw = score.render(es, T)
    music = md + mw + reverb(mw, 2.6, 0.9, 5)                        # 送去混响的那一份，再加上房间
    fxs = fx + reverb(fx, 1.1, 0.16, 6, lowpass=6500) + bed + reverb(bed, 1.4, 0.10, 7)
    music = np.stack([band(music[0], 55, None, 2), band(music[1], 55, None, 2)])
    music *= 0.55 * (1 - 0.68 * talk); fxs *= (1 - 0.28 * talk)        # 旁白响着的时候，底下的声音让一让：底乐压到旁白之下十四五分贝，空当里再浮上来
    vox = np.stack([vo, vo])
    mix = vox + music + fxs
    if stems:
        os.makedirs(stems, exist_ok=True)
        for name, x in (('voice', vox), ('music', music), ('fx', fxs)):
            save(os.path.join(stems, name + '.wav'), np.clip(x, -1, 1))
    return mix


def save(path, mix):
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1).T * 32767).astype('<i2').tobytes())


def loudness(path):
    import re
    log = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = log[log.rindex('Summary:'):]
    return float(re.search(r'I:\s*(-?[0-9.]+) LUFS', tail).group(1)), float(re.search(r'Peak:\s*(-?[0-9.]+) dBFS', tail).group(1))


def master(src, dst, lufs=-16.0, peak=-1.5):
    """响度归一：量出整体响度，线性提到目标；超出的峰值交给限幅器。"""
    i0, p0 = loudness(src); gain = lufs - i0
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', f'volume={gain:.2f}dB,alimiter=limit={10 ** (peak / 20):.3f}:attack=4:release=80:level=false', '-ar', str(SR), dst], check=True)
    return (i0, p0) + loudness(dst)


if __name__ == '__main__':
    out = sys.argv[1]; stems = sys.argv[sys.argv.index('--stems') + 1] if '--stems' in sys.argv else None
    raw = out + '.raw.wav'; save(raw, build(stems) * 0.7); m = master(raw, out); os.remove(raw)
    print('声音', round(edit.total(), 1), '秒 ->', out, '| 混音 %.1f LUFS / 峰 %.1f dB → 成品 %.1f LUFS / 峰 %.1f dB' % m)
