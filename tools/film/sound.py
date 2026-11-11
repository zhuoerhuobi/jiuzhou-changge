#!/usr/bin/env python3
"""声音：按剪辑表合成音效与底乐，叠上旁白，出一条立体声 wav。全是程序合成的临时声音，用来定节奏。
用法：sound.py 输出.wav。底乐按镜头上的 mus 标记换情绪；音效按镜头上的 sfx 标记落点。"""
import math, os, subprocess, sys, wave
import numpy as np
import edit

SR = 48000
RNG = np.random.default_rng(11)
SCALE = [146.83, 174.61, 196.00, 220.00, 261.63]            # D F G A C：羽调式的五个音


def note(i):
    """五声音阶上的第 i 个音（0 为 D3，可为负）。"""
    return SCALE[i % 5] * 2.0 ** (i // 5)


def lp(x, hz):
    a = math.exp(-2 * math.pi * hz / SR); y = np.empty_like(x); s = 0.0
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / hz) ** 2), len(x))


def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4)) * (1 / (1 + (f / hi) ** 4)), len(x))


def noise(sec):
    return RNG.normal(0, 1, int(sec * SR))


def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(t / max(a, 1e-4), 1.0) * np.exp(-t / d)


def pluck(hz, sec=3.5, bright=0.5, damp=0.996):
    """拨弦：延迟线里一圈一圈地磨圆。"""
    n = int(SR / hz); buf = lp(RNG.uniform(-1, 1, n), 800 + 5000 * bright); out = []
    for _ in range(int(sec * hz) + 1):
        out.append(buf); buf = damp * 0.5 * (buf + np.roll(buf, 1))
    y = np.concatenate(out)[:int(sec * SR)]; return y * env(len(y), 0.002, sec / 2.2)


def bell(hz, sec=5.0):
    """编钟似的一声：几个不成倍数的分音。"""
    t = np.arange(int(sec * SR)) / SR; y = 0
    for m, a, d in ((1.0, 1.0, 1.6), (2.0, 0.45, 1.0), (2.76, 0.35, 0.7), (5.4, 0.18, 0.3), (0.5, 0.3, 2.0)):
        y = y + a * np.sin(2 * math.pi * hz * m * t) * np.exp(-t / d)
    return y * np.minimum(t / 0.004, 1)


def thud(hz=52, sec=1.6, click=0.5):
    """印落下：一记闷响。"""
    t = np.arange(int(sec * SR)) / SR; f = hz * (1 + 1.2 * np.exp(-t / 0.03))
    y = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.32)
    k = lp(noise(sec), 900) * np.exp(-t / 0.035) * click * 3
    return y + k


def drum(hz=92, sec=0.9):
    t = np.arange(int(sec * SR)) / SR; f = hz * (1 + 0.6 * np.exp(-t / 0.02))
    return np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16) + lp(noise(sec), 2500) * np.exp(-t / 0.012) * 0.6


def tick(sec=0.12, hz=2400):
    n = int(sec * SR); return bp(noise(sec), hz * 0.6, hz * 1.6) * env(n, 0.001, 0.02) * 4


def snip():
    y = np.zeros(int(0.5 * SR)); a = tick(0.1, 5200); b = tick(0.14, 3400)
    y[:len(a)] += a; y[int(0.09 * SR):int(0.09 * SR) + len(b)] += b * 1.3; return y


def swish(sec=0.8, lo=600, hi=5000):
    n = int(sec * SR); t = np.arange(n) / SR; return bp(noise(sec), lo, hi) * np.sin(math.pi * t / sec) ** 2 * 2


def scrape(sec=0.7):
    """剃刀刮过。"""
    n = int(sec * SR); t = np.arange(n) / SR; return bp(noise(sec), 2500, 9000) * np.sin(math.pi * t / sec) ** 0.6 * (0.7 + 0.3 * np.sin(2 * math.pi * 37 * t)) * 2


def wind(sec, lo=250, hi=1100):
    n = int(sec * SR); t = np.arange(n) / SR
    g = 0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * t + 1.0) * np.sin(2 * math.pi * 0.047 * t)
    return bp(noise(sec), lo, hi) * g * np.minimum(t / 1.5, 1) * np.minimum((sec - t) / 1.5, 1) * 3


def hooves(sec, bpm=150, soft=False):
    """马蹄：三连一组。"""
    y = np.zeros(int(sec * SR) + SR); step = 60.0 / bpm; t = 0.0
    while t < sec:
        for off, g in ((0.0, 1.0), (0.14, 0.7), (0.26, 0.85)):
            h = lp(noise(0.12), 500 if soft else 900) * env(int(0.12 * SR), 0.002, 0.03) * g * 5; i = int((t + off * step * 2) * SR); y[i:i + len(h)] += h
        t += step
    n = int(sec * SR); tt = np.arange(n) / SR; return y[:n] * np.minimum(tt / 0.8, 1) * np.minimum((sec - tt) / 0.8, 1)


SFX = dict(stamp=lambda: thud(), drum=lambda: drum(), low=lambda: thud(40, 2.2, 0.15), snip=snip, tick=lambda: tick(), swish=lambda: swish(),
           paper=lambda: swish(0.5, 1500, 8000) * 0.6, scrape=lambda: scrape(), bell=lambda: bell(note(5)), bell2=lambda: bell(note(3)),
           pluck=lambda: pluck(note(5)), arrow=lambda: swish(0.35, 2000, 9000))
LONG = dict(wind=wind, hooves=hooves, gallop=lambda s: hooves(s, 190), walkhorse=lambda s: hooves(s, 96, True))

LEVEL = dict(table=0.022, rite=0.026, north=0.034, tang=0.034, ride=0.046, song=0.022, feast=0.032, ming=0.028, plum=0.020, qing=0.030, coda=0.026)   # 各段底乐的响度
THEME = [(0, 5), (1.5, 9), (2.5, 8), (3, 7), (4.5, 5), (6, 4), (7, 5)]          # （拍, 音）：全片反复回来的一句


def music(mood, sec, seed):
    """一段底乐。sec 秒，结尾自己不收——交给外面交叉淡化。"""
    r = np.random.default_rng(seed); n = int(sec * SR); y = np.zeros(n + 8 * SR)

    def add(t, s, g=1.0):
        i = int(t * SR)
        if 0 <= i < n:
            y[i:i + len(s)] += s[:len(y) - i] * g

    def drone(hz, g):
        t = np.arange(n) / SR; d = sum(np.sin(2 * math.pi * hz * m * t + ph) * a for m, a, ph in ((1, 1, 0), (1.5, 0.35, 1), (2.003, 0.5, 2), (3.0, 0.12, 3)))
        y[:n] += d * g * (0.8 + 0.2 * np.sin(2 * math.pi * 0.07 * t))

    def theme(t0, beat, octave=0, g=1.0, upto=99):
        for b, i in THEME[:upto]:
            add(t0 + b * beat, pluck(note(i + 5 * octave), 4.0, 0.45), g)

    if mood == 'table':                      # 案：一句主题，很慢
        drone(note(0) / 2, 0.05); t = 1.0
        while t < sec:
            theme(t, 1.25, 0, 0.8); t += 16
    elif mood == 'rite':                     # 礼：钟，间以弦
        drone(note(0) / 2, 0.06); t = 0.5; k = 0
        while t < sec:
            add(t, bell(note((0, 3, 2, 5)[k % 4])), 0.5); add(t + 2.4, pluck(note((5, 7, 8, 5)[k % 4]), 4.0, 0.4), 0.7); add(t + 3.6, pluck(note((7, 8, 9, 4)[k % 4]), 4.0, 0.4), 0.55); t += 5.4; k += 1
    elif mood == 'north':                    # 北风：低音、鼓、风
        drone(note(0) / 2, 0.11); y[:n] += wind(sec) * 0.10; t = 0.0; k = 0
        while t < sec:
            add(t, drum(70), 0.5); add(t + 1.0, drum(96), 0.22)
            if k % 4 == 2:
                add(t + 0.5, pluck(note((3, 4, 2)[k // 4 % 3]), 4.0, 0.3), 0.7)
            t += 2.0; k += 1
    elif mood in ('tang', 'ride'):           # 唐：主题活起来；骑马：更快
        beat = 0.42 if mood == 'tang' else 0.30; drone(note(0), 0.03); t = 0.0; k = 0
        while t < sec:
            theme(t, beat, 1 if mood == 'ride' else 0, 0.75)
            for j in range(8):
                add(t + j * beat, pluck(note((0, 3, 2, 3)[j % 4]), 1.2, 0.3), 0.32)
                add(t + j * beat, drum(120 if j % 2 else 84), 0.16 if mood == 'tang' else 0.26)
                if mood == 'ride':
                    add(t + (j + 0.5) * beat, drum(150), 0.10)
            t += 8 * beat; k += 1
    elif mood == 'song':                     # 宋：疏朗的几声
        t = 0.6; k = 0
        while t < sec:
            for j, i in enumerate(((10, 9, 7), (8, 7, 5), (9, 10, 12), (7, 5, 4))[k % 4]):
                add(t + j * 0.9, pluck(note(i), 4.0, 0.55), 0.6)
            t += 5.0; k += 1
    elif mood == 'feast':                    # 辽元：鼓点与低弦
        drone(note(0) / 2, 0.07); t = 0.0; k = 0
        while t < sec:
            add(t, drum(78), 0.4); add(t + 0.5, drum(110), 0.18); add(t + 0.75, drum(110), 0.18)
            if k % 2 == 0:
                add(t, pluck(note((0, 2, 3, 2)[k // 2 % 4]), 3.0, 0.35), 0.8)
            t += 1.0; k += 1
    elif mood == 'ming':                     # 明：主题端正地再来一遍
        drone(note(0) / 2, 0.05); t = 0.4
        while t < sec:
            theme(t, 0.8, 0, 0.8); add(t, bell(note(0)), 0.3); t += 9.6
    elif mood == 'plum':                     # 折梅：高处的几声
        t = 0.3; k = 0
        while t < sec:
            add(t, pluck(note((12, 10, 9, 10)[k % 4]), 4.0, 0.6), 0.55); add(t + 0.7, pluck(note((10, 9, 7, 12)[k % 4]), 4.0, 0.6), 0.4); t += 2.6; k += 1
    elif mood == 'qing':                     # 清：只剩低音和很慢的一记一记
        drone(note(0) / 4, 0.16); drone(note(1) / 4, 0.05); t = 0.0
        while t < sec:
            add(t, thud(44, 1.8, 0.1), 0.28); t += 3.0
    elif mood == 'coda':                     # 尾：主题最后一遍，越来越稀
        drone(note(0) / 2, 0.05); theme(0.8, 1.4, 0, 0.8); theme(0.8 + 12, 1.6, 0, 0.6, 4)
    return y[:n + 6 * SR]


def reverb(x, sec=2.2, wet=0.22):
    n = int(sec * SR); ir = RNG.normal(0, 1, (2, n)) * np.exp(-np.arange(n) / SR / (sec / 5)); ir[:, :int(0.012 * SR)] = 0
    out = []
    for c in range(2):
        m = len(x[c]) + n; w = np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(lp(ir[c], 3500), m), m)[:len(x[c])]
        out.append(x[c] + wet * w / 40)
    return np.stack(out)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def build(voice=True):
    es = edit.entries(); T = edit.total(); n = int(T * SR) + SR
    fx = np.zeros((2, n)); mu = np.zeros((2, n)); vo = np.zeros(n)

    def put(buf, t, s, g=1.0, pan=0.0):
        i = int(t * SR)
        if i >= n or i < 0:
            return
        s = s[:n - i]; buf[0, i:i + len(s)] += s * g * (1 - max(pan, 0)); buf[1, i:i + len(s)] += s * g * (1 + min(pan, 0))

    for e in es:
        for item in e['sfx']:
            off, name = item[0], item[1]; g = item[2] if len(item) > 2 else 1.0; arg = item[3] if len(item) > 3 else None
            s = LONG[name](arg) if name in LONG else SFX[name]()
            put(fx, e['start'] + off, s / max(np.abs(s).max(), 1e-6), g * (0.16 if name in LONG else 0.42), pan=(RNG.random() - 0.5) * 0.3)
    # 底乐：按 mus 标记分段，段与段之间交叉淡化
    marks = [(e['start'] + e.get('mus_at', 0.0), e['mus']) for e in es if 'mus' in e] + [(T, None)]
    for k, ((t0, mood), (t1, _)) in enumerate(zip(marks, marks[1:])):
        if not mood:
            continue
        seg = music(mood, t1 - t0, 100 + k); m = len(seg); tt = np.arange(m) / SR
        seg = seg * np.minimum(tt / 0.6, 1) * np.clip(((t1 - t0) + 2.5 - tt) / 2.5, 0, 1)
        body = seg[:int((t1 - t0) * SR)]; level = LEVEL.get(mood, 0.030)
        put(mu, t0, seg / max(np.sqrt((body ** 2).mean()), 1e-6), level)
    if voice:
        for a, b, k, _ in edit.said(es):
            s = load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice', k + '.flac')); i = int(a * SR); s = s[:n - i]
            vo[i:i + len(s)] += s / max(np.sqrt((s ** 2).mean()), 1e-6) * 0.085
    bed = reverb(fx + mu, wet=0.28); duck = np.zeros(n)                # 旁白响着的时候，底下的声音让一让
    for a, b, _, _ in edit.said(es):
        duck[int(max(a - 0.25, 0) * SR):int((b + 0.35) * SR)] = 1
    k = int(0.3 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same') if voice else duck * 0
    quiet = bed[:, duck < 0.01]; bed *= 0.050 / max(np.sqrt((quiet ** 2).mean()), 1e-6)      # 空处的底声定在旁白之下
    bed *= (1 - 0.5 * duck)
    mix = (bed + np.stack([vo, vo]))[:, :int(T * SR)]; return np.tanh(mix * 1.6) / 1.6 * 1.5


def save(path, mix):
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype('<i2').tobytes())


if __name__ == '__main__':
    save(sys.argv[1], build(voice='--novoice' not in sys.argv)); print('声音', round(edit.total(), 1), '秒 ->', sys.argv[1])
