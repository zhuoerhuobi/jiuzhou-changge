"""底乐：跟着剪辑表写的一份谱子，用采样音源渲染。

音源：SCAMP 自带的 Merlin.sf2（pip install --no-deps tinysoundfont scamp，不入库）。用到的音色——
筝（Koto，当琴用）、尺八（当箫用）、三味线（当琵琶用）、管钟（当编钟用）、太鼓、定音鼓、木鱼、弦乐长音垫底。
调：全片一个五声音阶 D F G A C，沉的地方落在 D（羽），亮的地方落在 F（宫）。主题在案上、祭坛、洪武、片尾各出现一次。
写法：每一段是一个函数，拿到这一段在片中的起止时刻，往总谱里放音符；段与段各自渲染、各自收尾。
诏令的印落下时，所有声部停住，只留一记重击。"""
import importlib.util, math, os
import numpy as np

SR = 48000
PROG = dict(koto=107, xiao=77, pipa=106, bell=14, taiko=116, timp=47, wood=115, pad=49, harp=46, tom=117)
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def soundfont():
    spec = importlib.util.find_spec('scamp')
    if spec is None:
        raise SystemExit('缺音源：pip install --no-deps tinysoundfont scamp')
    return os.path.join(os.path.dirname(spec.origin), 'soundfonts', 'Merlin.sf2')


def key(name):
    """'D4' → 62；'F#3' 也认。"""
    n = NOTE[name[0]] + (1 if '#' in name else 0) - (1 if 'b' in name[1:] else 0)
    return 12 * (int(name[-1]) + 1) + n


def ph(text, bpm, t0, vel=80, oct=0):
    """一句谱：'D4:2 A4:1 r:1 D3+A3:2'（音名:拍数，r 是休止，+ 是同时）。返回 [(起, 长, 键, 力度)] 和这一句的终点时刻。"""
    beat = 60.0 / bpm; t = t0; out = []
    for tok in text.replace('|', ' ').split():
        bits = tok.split(':'); n = float(bits[1]) * beat; v = int(bits[2]) if len(bits) > 2 else vel
        if bits[0] != 'r':
            for nm in bits[0].split('+'):
                out.append((t, n, key(nm) + 12 * oct, v))
        t += n
    return out, t


class Part:
    """一个声部：一件乐器的一条线。notes 是 [(起, 长, 键, 力度)]。"""

    def __init__(self, inst, notes, gain=1.0, pan=0.0, wet=0.25, style=None, hold=1.0):
        self.inst, self.notes, self.gain, self.pan, self.wet, self.style, self.hold = inst, sorted(notes), gain, pan, wet, style or inst, hold

    def events(self):
        ev = []; st = self.style
        for i, (t, d, k, v) in enumerate(self.notes):
            ch = i % 2 if st == 'koto' else 0                       # 筝的余音要留着：两条弦轮着弹，推弦时不牵连前一个音
            ev.append((t, 0, 'on', ch, k, v))
            if st == 'koto':
                ev.append((t + max(d * self.hold, 0.25) + 1.6, 1, 'off', ch, k, 0))
                if d >= 0.9 and i % 3 == 1:                         # 上滑音：从低半个音推上来
                    for j in range(8):
                        ev.append((t + 0.012 * j, 2, 'bend', ch, 8192 - int(1400 * (1 - j / 7.0) ** 2), 0))
                if d >= 1.6:                                        # 吟：长音上轻轻一揉，越来越浅
                    for j in range(int(min(d, 2.4) / 0.02)):
                        u = j * 0.02
                        if u > 0.25:
                            ev.append((t + u, 2, 'bend', ch, 8192 + int(260 * math.exp(-u / 1.1) * math.sin(2 * math.pi * 5.2 * u)), 0))
                    ev.append((t + min(d, 2.4) + 0.02, 2, 'bend', ch, 8192, 0))
            elif st == 'xiao':                                      # 箫：气由弱到强再收，长音带颤
                ev.append((t + d * self.hold - 0.03, 1, 'off', ch, k, 0))
                for j in range(int(d / 0.03)):
                    u = j * 0.03; x = u / max(d, 1e-3)
                    ev.append((t + u, 2, 'cc', ch, 11, int(58 + 62 * math.sin(math.pi * min(1.0, x * 1.25) ** 0.7))))
                    if u > 0.32 and d > 0.7:
                        ev.append((t + u, 2, 'bend', ch, 8192 + int(330 * min(1.0, (u - 0.32) / 0.5) * math.sin(2 * math.pi * 4.8 * u)), 0))
                ev.append((t + d, 2, 'bend', ch, 8192, 0))
            else:
                ev.append((t + d * self.hold, 1, 'off', ch, k, 0))
        return sorted(ev)

    def render(self, t0, t1):
        """渲染 [t0, t1) 这一段，返回立体声。"""
        import tinysoundfont
        s = tinysoundfont.Synth(samplerate=SR, gain=0); sid = s.sfload(soundfont())
        for ch in (0, 1):
            s.program_select(ch, sid, 0, PROG[self.inst]); s.pitchbend_range(ch, 2.0)
        n = int((t1 - t0) * SR); out = np.zeros((n, 2), np.float32); pos = 0
        for t, _, kind, ch, a, b in self.events():
            i = min(max(int((t - t0) * SR), 0), n)
            if i > pos:
                out[pos:i] = np.frombuffer(s.generate(i - pos), np.float32).reshape(-1, 2); pos = i
            if kind == 'on':
                s.noteon(ch, a, b)
            elif kind == 'off':
                s.noteoff(ch, a)
            elif kind == 'bend':
                s.pitchbend(ch, a)
            else:
                s.control_change(ch, a, b)
        if pos < n:
            out[pos:] = np.frombuffer(s.generate(n - pos), np.float32).reshape(-1, 2)
        l = self.gain * (1 - max(self.pan, 0)); r = self.gain * (1 + min(self.pan, 0))
        return out.T.astype(np.float64) * np.array([[l], [r]])


class Section:
    """一段底乐：若干声部，在 [t0, t1) 里响，t1 之后留 tail 秒的余音。"""

    def __init__(self, name, t0, t1, parts, tail=2.5, fade_in=0.0, fade_out=1.2, level=1.0):
        self.name, self.t0, self.t1, self.parts, self.tail, self.fade_in, self.fade_out, self.level = name, t0, t1, parts, tail, fade_in, fade_out, level


# ---------- 时间线上的锚点 ----------
class Line:
    def __init__(self, es):
        self.es = es; self.count = {}
        self.at = {}
        for e in es:
            n = self.count.get(e['shot'], 0); self.count[e['shot']] = n + 1
            self.at[(e['shot'], n)] = e

    def e(self, shot, n=0):
        return self.at[(shot, n)]

    def t(self, shot, n=0, off=0.0):
        return self.at[(shot, n)]['start'] + off

    def end(self, shot, n=0):
        x = self.at[(shot, n)]; return x['start'] + x['dur']

    def sfx(self, shot, name, n=0):
        x = self.at[(shot, n)]; return [x['start'] + it[0] for it in x['sfx'] if it[1] == name]


THEME = 'D4:2 A4:1 G4:1 | F4:1.5 G4:.5 A4:2 | C5:1 A4:1 G4:1 F4:1 | D4:4'      # 主题：四小节，十六拍
ANSWER = 'A4:1 G4:1 F4:1 D4:1 | C4:1 D4:1 F4:2 | G4:1 F4:1 D4:1 C4:1 | D4:4'


def sections(es):
    L = Line(es); S = []

    def loop(text, bpm, a, b, vel=70, oct=0):
        """把一句谱从 a 重复铺到 b。"""
        out = []; t = a
        while t < b - 0.2:
            ns, t2 = ph(text, bpm, t, vel, oct); out += [x for x in ns if x[0] < b - 0.05]; t = t2
        return out

    # —— 序 · 案：一张琴，一句主题，很慢 ——
    a, b = L.t('s00:0-1'), L.end('s00:0-3')
    th, e1 = ph('D3:2 A3:1 G3:1 | F3:1.5 G3:.5 A3:3', 50, a + 1.0, 74)
    tt = L.t('s00:0-3', 0, 0.15)                                      # 片名
    S.append(Section('案', a, b, [
        Part('pad', [(a + 0.4, b - a, key('D2'), 44), (a + 0.4, b - a, key('A2'), 36)], gain=0.55, wet=0.4),
        Part('koto', th + [(tt + 1.3, 3.0, key('A4'), 62), (tt + 2.5, 4.0, key('D5'), 58)], gain=0.9, pan=-0.1),
        Part('bell', [(tt, 5.0, key('D4'), 78), (tt, 5.0, key('D3'), 64)], gain=0.7, wet=0.45),
    ], fade_in=0.8, tail=3.0))

    # —— 一 · 礼：钟与琴，主题完整地走一遍 ——
    a, b = L.t('s01:1-1'), L.end('s01:1-4'); r = L.t('s01:1-2', 0, 0.3); m = L.t('s01:1-3', 0, 0.4)
    th, e1 = ph(THEME, 54, m, 80); bar = 4 * 60 / 54.0
    bells = [(r, 6.0, key('D3'), 70), (r, 6.0, key('A3'), 60)] + [(m + i * bar, 5.0, key(n), 66) for i, n in enumerate(('D3', 'F3', 'C4', 'D3'))]
    S.append(Section('礼', a, b, [
        Part('koto', [(a + 0.9, 2.0, key('D3'), 60), (a + 2.9, 2.0, key('A3'), 56)] + th, gain=0.95, pan=-0.12),
        Part('bell', bells, gain=0.62, wet=0.5, pan=0.15),
        Part('pad', [(r, b - r, key('D2'), 46), (r, b - r, key('A2'), 40), (m + 2 * bar, 2 * bar, key('F3'), 34)], gain=0.55, wet=0.4),
    ], tail=3.0))

    # —— 我们 / 他们：琴在低处来回两个音；说到“他们”，换一支箫 ——
    a, b = L.t('s03:3-1'), L.end('s03:3-1', 1); them = L.t('s03:3-1', 0, 0.62 * L.e('s03:3-1')['dur'])
    xi, _ = ph('A4:2 C5:1 A4:1 | G4:3 r:1 | A4:1 C5:1 D5:2 | C5:1 A4:3', 60, them, 74)
    S.append(Section('界线', a, b, [
        Part('koto', loop('D3:1 A3:1 D3:1 C3:1', 60, a + 0.5, b - 1.0, 58), gain=0.8, pan=-0.15),
        Part('xiao', [x for x in xi if x[0] < b - 1.5], gain=1.5, pan=0.2, wet=0.35),
        Part('pad', [(a, b - a, key('D2'), 40)], gain=0.5, wet=0.4),
        Part('timp', [(t, 2.0, key('D2'), 84) for t in L.sfx('s03:3-1', 'low', 1)], gain=0.5, wet=0.3),
    ]))

    # —— 北风：鼓点像马蹄，高处一支箫；印落下，全停 ——
    a = L.t('s03:3-2'); hit = L.sfx('s03:3-4', 'stamp')[0]
    xi, _ = ph('A5:3 G5:1 | A5:2 C6:2 | A5:3 G5:1 | F5:2 D5:2', 132, a + 0.6, 82)
    S.append(Section('胡骑', a, hit, [
        Part('taiko', loop('D2:1 r:.5 D2:.5 A2:1 r:1', 132, a, hit - 0.1, 86), gain=0.7, wet=0.2),
        Part('xiao', [x for x in xi if x[0] < hit - 0.6], gain=1.5, pan=0.2, wet=0.35),
        Part('pad', [(a, hit - a, key('D2'), 50), (a, hit - a, key('A1'), 44)], gain=0.6, wet=0.4),
    ], tail=0.15, fade_out=0.12, fade_in=0.5))

    # —— 殿上：木鱼一下一下，群臣不肯 ——
    a, b = L.t('s03:3-5', 0, 0.8), L.end('s03:3-5')
    S.append(Section('殿上', a, b, [
        Part('wood', loop('A4:2 A4:2', 66, a + 1.0, b - 0.3, 58), gain=0.5, wet=0.3, pan=0.2),
        Part('koto', loop('D3:2 C3:2 A2:2 C3:2', 66, a + 2.0, b - 0.5, 60), gain=0.8, pan=-0.15),
        Part('pad', [(a, b - a, key('D2'), 46), (a + (b - a) * 0.5, (b - a) * 0.5, key('C2'), 40)], gain=0.55, wet=0.4),
    ], fade_in=1.0, fade_out=0.5, tail=0.8))

    # —— 赵国的骑兵：鼓点放开，箫声转亮 ——
    a, b = L.t('s03:3-2', 1), L.end('s03:3-2', 1)
    xi, _ = ph('D5:1 F5:1 G5:1 A5:1 | A5:2 G5:1 A5:1 | C6:2 A5:2 | A5:4', 132, a + 0.3, 86)
    S.append(Section('骑射', a, b, [
        Part('taiko', loop('D2:1 D2:.5 D2:.5 A2:1 D2:.5 A2:.5', 132, a, b, 96), gain=0.8, wet=0.2),
        Part('xiao', xi, gain=1.5, pan=0.2, wet=0.35),
        Part('koto', loop('D3:1 A3:1 D4:1 A3:1', 132, a, b, 70), gain=0.8, pan=-0.2),
    ], fade_in=0.1, fade_out=0.8, tail=1.5))

    # —— 照旧的宽袍；汉：琴回到主题的后半句，落一声钟 ——
    a, b = L.t('s03:3-6'), L.end('s04:4-1')
    an, e1 = ph('A4:1 G4:1 F4:1 D4:1 | C4:1 D4:1 F4:2 | D4:4', 58, a + 0.8, 72)
    S.append(Section('宽袍', a, b, [
        Part('koto', an, gain=0.95, pan=-0.12),
        Part('bell', [(L.t('s04:4-1', 0, 1.2), 5.0, key('D3'), 62)], gain=0.6, wet=0.5),
        Part('pad', [(a, b - a, key('D2'), 42), (a, b - a, key('A2'), 36)], gain=0.5, wet=0.4),
    ], fade_in=0.8))

    # —— 北魏：雪，慢鼓，一支低回的箫；印落下，全停 ——
    a = L.t('s05:5-1'); hit = L.sfx('s05:5-3', 'stamp')[0]
    xi, _ = ph('D4:3 F4:1 | G4:2 A4:2 | G4:3 F4:1 | D4:4', 76, a + 0.8, 76)
    S.append(Section('北魏', a, hit, [
        Part('taiko', loop('D2:2 r:1 D2:1', 76, a, hit - 0.2, 70), gain=0.6, wet=0.25),
        Part('xiao', [x for x in xi if x[0] < hit - 0.8], gain=1.5, pan=0.18, wet=0.4),
        Part('pad', [(a, hit - a, key('D2'), 48), (a, hit - a, key('A2'), 40)], gain=0.6, wet=0.4),
        Part('koto', loop('D3:2 A2:2', 76, L.t('s05:5-3', 0, 0.5), hit - 0.3, 56), gain=0.7, pan=-0.15),
    ], tail=0.15, fade_out=0.12, fade_in=0.8))

    # —— 朝堂换装：每翻一个，琴往上一个音 ——
    fl = L.sfx('s05:5-4', 'swish'); a, b = L.t('s05:5-4', 0, 0.5), L.end('s05:5-4')
    S.append(Section('换装', a, b, [
        Part('koto', [(t + 0.05, 1.5, key(n), 78) for t, n in zip(fl, ('D3', 'A3', 'D4', 'A4'))], gain=0.95),
        Part('pad', [(a, b - a, key('D2'), 40), (a, b - a, key('A2'), 34)], gain=0.5, wet=0.4),
    ], fade_in=0.4))

    # —— 街上：走路的步子，琴与箫一问一答；最后落到主题的头一句 ——
    a, b = L.t('s05:5-5'), L.end('s05:5-6'); c = L.t('s05:5-6')
    xi, _ = ph('r:4 | A4:2 G4:1 F4:1 | r:4 | G4:2 A4:1 C5:1 | A4:4', 72, a + 0.5, 70)
    th, _ = ph('D4:2 A4:1 G4:1 | F4:1.5 G4:.5 A4:3', 54, c + 0.6, 76)
    S.append(Section('街上', a, b, [
        Part('koto', loop('D3:1 A3:1 F3:1 A3:1', 72, a + 0.5, c - 0.3, 58) + th, gain=0.9, pan=-0.15),
        Part('xiao', [x for x in xi if x[0] < c - 1.0], gain=1.4, pan=0.2, wet=0.35),
        Part('pad', [(a, b - a, key('D2'), 42), (c, b - c, key('F2'), 38), (c, b - c, key('A2'), 34)], gain=0.5, wet=0.4),
    ], fade_in=0.8, tail=2.5))

    # —— 没人下令的变化：从低处的 D 一路走到明亮的 F，琵琶进来；印落下，全停 ——
    a = L.t('s06:6-1'); hit = L.sfx('s06:6-4', 'stamp')[0]; m = L.t('s06:6-1', 0, 0.38 * L.e('s06:6-1')['dur']); pal = L.t('s06:6-2')
    arp1 = loop('D3:1 A3:1 D4:1 A3:1', 80, a + 0.6, m, 60)
    arp2 = loop('F3:.5 C4:.5 F4:.5 A4:.5 C5:.5 A4:.5 F4:.5 C4:.5', 92, m, hit - 0.2, 66)
    mel, e1 = ph('r:4 | F5:1 G5:1 A5:2 | C6:1 A5:1 G5:2 | A5:1 G5:1 F5:2 | D5:1 F5:1 G5:2 | A5:4 | C6:2 A5:2 | G5:1 A5:1 F5:2', 92, m, 80)
    S.append(Section('圆领', a, hit, [
        Part('koto', arp1 + arp2, gain=0.85, pan=-0.2),
        Part('pipa', [x for x in mel if x[0] < hit - 0.4], gain=0.9, pan=0.2, wet=0.3),
        Part('bell', [(t, 4.0, key(n), 62) for t, n in zip((pal + 0.2, pal + 0.2 + 8 * 60 / 92.0), ('F3', 'C4')) if t < hit - 1.0], gain=0.55, wet=0.5),
        Part('taiko', loop('F2:2 C3:2', 92, pal + 0.2, hit - 0.2, 64), gain=0.5, wet=0.25),
        Part('pad', [(a, m - a + 2, key('D2'), 44), (m, hit - m, key('F2'), 44), (m, hit - m, key('C3'), 38)], gain=0.55, wet=0.4),
    ], tail=0.15, fade_out=0.12, fade_in=0.8))

    # —— 品色：染一件，落一声钟 ——
    dye = L.sfx('s06:6-5', 'swish'); a, b = L.t('s06:6-5'), L.end('s06:6-5')
    S.append(Section('品色', a, b, [
        Part('bell', [(t + 0.05, 3.0, key(n), 70) for t, n in zip(dye, ('C5', 'A4', 'G4', 'F4', 'D4'))], gain=0.6, wet=0.5),
        Part('pad', [(a + 0.5, b - a, key('F2'), 40), (a + 0.5, b - a, key('C3'), 34)], gain=0.5, wet=0.4),
    ], fade_in=0.5, tail=2.0))

    # —— 她：遮着的时候只有一支箫；帽子一顶顶摘掉，琵琶和鼓一层层加进来 ——
    a = L.t('s07:7-1'); b1 = L.t('s07:7-1', 1); c = L.t('s07:7-2'); polo = L.t('s07:7-3'); end = L.t('s07:7-4', 0, 1.0)
    off = L.sfx('s07:7-1', 'swish', 1); swap = L.sfx('s07:7-2', 'swish')[0]
    xi, _ = ph('A4:2 G4:1 F4:1 | D4:4 | F4:2 G4:1 A4:1 | G4:4', 60, a + 1.0, 70)
    p1 = loop('F4:1 A4:1 C5:1 A4:1', 96, off[0] + 0.3, c, 66)
    p2, _ = ph('F5:1 G5:1 A5:2 | C6:1 A5:1 G5:2', 96, off[1] + 0.4, 78) if len(off) > 1 else ([], 0)
    roll = [(swap + 0.1 + i * 0.11, 0.11, key('A5'), 60 + 3 * i) for i in range(int((polo - swap - 0.1) / 0.11))]      # 轮指，越来越响
    ride = loop('F5:.5 G5:.5 A5:1 C6:.5 A5:.5 G5:1 | F5:.5 D5:.5 F5:.5 G5:.5 A5:2 | C6:.5 D6:.5 C6:.5 A5:.5 G5:1 A5:1 | F5:.5 G5:.5 A5:.5 C6:.5 A5:2', 138, polo, end, 100)
    S.append(Section('她', a, polo, [
        Part('xiao', [x for x in xi if x[0] < b1 + 2.0], gain=1.4, pan=0.18, wet=0.4),
        Part('pad', [(a, polo - a, key('F2'), 40), (a, polo - a, key('C3'), 34)], gain=0.5, wet=0.4),
        Part('pipa', p1 + p2 + roll, gain=0.9, pan=0.15, wet=0.3),
        Part('wood', loop('r:1 A4:1', 96, (off[1] if len(off) > 1 else c) + 0.3, polo, 52), gain=0.45, pan=-0.25, wet=0.25),
    ], fade_in=0.8, tail=0.6, fade_out=0.1))
    S.append(Section('马球', polo, end, [                              # 全片最放开的一段：不放旁白，底乐顶上来
        Part('pipa', ride, gain=0.95, pan=0.15, wet=0.3),
        Part('xiao', loop('A5:2 C6:2 | A5:1 G5:1 F5:2', 138, polo, end, 84, oct=0), gain=1.2, pan=-0.1, wet=0.35),
        Part('wood', loop('r:.5 A4:.5', 138, polo, end, 64), gain=0.45, pan=-0.25, wet=0.25),
        Part('tom', loop('F3:1 r:.5 F3:.5 C3:1 r:1', 138, polo, end, 98), gain=0.65, wet=0.2),
        Part('taiko', loop('F2:2 r:2', 138, polo, end, 88), gain=0.55, wet=0.2),
        Part('koto', loop('F3:1 C4:1', 138, polo, end, 82), gain=0.85, pan=-0.2),
    ], tail=0.3, fade_out=0.25, level=1.9))

    # —— 史官的一笔：定音鼓滚起来，墨洇开，沉下去 ——
    a, b = L.t('s07:7-4', 0, 1.0), L.end('s07:7-4')
    S.append(Section('服妖', a, b, [
        Part('timp', [(a, 3.0, key('D2'), 100)] + [(a + 1.2 + i * 0.14, 0.2, key('D2'), 40 + i) for i in range(18)], gain=0.34, wet=0.35),
        Part('pad', [(a + 0.5, b - a, key('D1'), 60), (a + 2.0, b - a - 2.0, key('A1'), 50), (a + 4.0, b - a - 4.0, key('C2'), 44)], gain=0.7, wet=0.4),
    ], fade_in=0.05, fade_out=2.5, tail=1.0))

    # —— 沈括的灯下：独一张琴；上了街，箫把主题的头一句接过去 ——
    a, b = L.t('s08:8-1'), L.end('s08:8-2', 1); st = L.t('s08:8-2'); mv = L.t('s08:8-2', 1)
    q, e1 = ph('D4:2 F4:1 G4:1 | A4:3 G4:1 | F4:2 D4:2 | C4:1 D4:3', 52, a + 1.2, 74)
    xi, _ = ph('D4:2 A4:1 G4:1 | F4:1.5 G4:.5 A4:3', 54, mv + 0.3, 76)
    S.append(Section('灯下', a, b, [
        Part('koto', [x for x in q if x[0] < st - 0.5] + loop('D3:1 A3:1 F3:1 A3:1', 76, st + 0.5, mv - 0.2, 56), gain=0.95, pan=-0.12),
        Part('xiao', xi, gain=1.4, pan=0.2, wet=0.4),
        Part('pad', [(st, b - st, key('D2'), 40), (st, b - st, key('A2'), 34)], gain=0.5, wet=0.4),
    ], fade_in=0.8, tail=2.5))

    # —— 元的大宴：鼓和低弦；印落下，全停 ——
    a = L.t('s09:9-2'); hit = L.sfx('s10:10-1', 'stamp')[0]
    S.append(Section('大宴', a, hit, [
        Part('taiko', loop('D2:1 r:.5 A2:.5 D2:.5 A2:.5 r:1', 100, a + 0.4, hit - 0.2, 84), gain=0.7, wet=0.25),
        Part('koto', loop('D3:1 D3:1 A2:1 C3:1', 100, a + 0.4, hit - 0.3, 64), gain=0.8, pan=-0.15),
        Part('pad', [(a, hit - a, key('D2'), 50), (a, hit - a, key('A2'), 44)], gain=0.6, wet=0.4),
    ], tail=0.15, fade_out=0.12, fade_in=0.8))

    # —— 洪武：祭坛上的那段钟与琴回来了（想把旧秩序请回来）；到她折梅，换成高处的琴和箫 ——
    a, b = L.t('s10:10-2', 0, 0.8), L.end('s10:10-4'); pl = L.t('s10:10-4'); bar = 4 * 60 / 54.0
    th, _ = ph('D4:2 A4:1 G4:1 | F4:1.5 G4:.5 A4:2', 54, a + 0.2, 80)
    hi, _ = ph('A5:2 G5:1 F5:1 | D5:2 F5:2 | G5:1 A5:1 G5:1 F5:1 | D5:4', 58, pl + 0.8, 68)
    xi, _ = ph('r:4 | r:2 A4:2 | D5:3 C5:1 | A4:4', 58, pl + 0.8, 66)
    S.append(Section('洪武', a, b, [
        Part('koto', th + [x for x in hi if x[0] < b - 0.6], gain=0.95, pan=-0.12),
        Part('bell', [(a + 0.2 + i * bar, 5.0, key(n), 66) for i, n in enumerate(('D3', 'F3'))], gain=0.6, wet=0.5, pan=0.15),
        Part('xiao', [x for x in xi if x[0] < b - 1.0], gain=1.3, pan=0.2, wet=0.4),
        Part('pad', [(a, b - a, key('D2'), 42), (a, b - a, key('A2'), 36)], gain=0.5, wet=0.4),
    ], fade_in=0.3, tail=0.2, fade_out=0.15))

    # —— 十日：极低的一个长音，越来越近 ——
    a, b = L.t('s11:11-2'), L.end('s11:11-2')
    S.append(Section('十日', a, b, [
        Part('pad', [(a, b - a, key('D1'), 64), (a + (b - a) * 0.4, (b - a) * 0.6, key('A1'), 54), (a + (b - a) * 0.7, (b - a) * 0.3, key('D2'), 50)], gain=0.75, wet=0.35),
        Part('timp', [(t, 2.5, key('D2'), 110) for t in [L.end('s11:11-2') - 1.3]], gain=0.5, wet=0.35),
    ], fade_in=3.0, fade_out=0.6, tail=0.6))

    # —— 换了一身：一支箫，很慢；说到“丢了性命”，一记低鼓；说到她，折梅的那句琴回来 ——
    a, b = L.t('s11:11-4'), L.end('s11:11-5', 1); die = L.t('s11:11-3', 1); she = L.t('s11:11-5', 1)
    xi, _ = ph('D4:3 F4:1 | G4:2 A4:2 | G4:3 F4:1 | D4:4', 50, a + 0.8, 72)
    hi, _ = ph('A5:2 G5:1 F5:1 | D5:4', 56, she + 1.2, 62)
    S.append(Section('易服', a, b, [
        Part('xiao', [x for x in xi if x[0] < die - 0.3], gain=1.4, pan=0.15, wet=0.45),
        Part('pad', [(a, b - a, key('D2'), 46), (a, b - a, key('A1'), 40)], gain=0.6, wet=0.4),
        Part('timp', [(t, 3.0, key('D2'), 96) for t in L.sfx('s11:11-3', 'low', 1)], gain=0.5, wet=0.35),
        Part('koto', hi, gain=0.9, pan=-0.12),
    ], fade_in=1.0, tail=2.5))

    # —— 尾：剪刀之前箫还在；回到案上，主题最后走一遍，钟收住 ——
    a = L.t('s12:12-1'); snip = L.sfx('s12:12-1', 'snip')[0]; tb = L.t('s12:12-2'); b = L.end('s12:12-3')
    xi, _ = ph('A3:2 C4:2 | D4:4 | F4:2 D4:2', 50, a + 0.8, 68)
    th, e1 = ph(THEME, 50, tb + 0.8, 78); bar = 4 * 60 / 50.0
    S.append(Section('剪辫', a, snip, [
        Part('xiao', [x for x in xi if x[0] < snip - 1.0], gain=1.3, pan=0.15, wet=0.45),
        Part('pad', [(a, snip - a, key('D2'), 44)], gain=0.55, wet=0.4),
    ], fade_in=1.0, tail=0.1, fade_out=0.3))
    S.append(Section('尾', tb, b, [
        Part('koto', th[:-1] + [(th[-1][0], th[-1][1], th[-1][2], 112), (th[-1][0] + 0.05, 6.0, key('D3'), 104), (th[-1][0] + 1.3, 5.0, key('A4'), 92), (th[-1][0] + 2.5, 5.0, key('D5'), 88)], gain=0.95, pan=-0.1),       # 最后一个音落重，再往上点两下泛音
        Part('bell', [(tb + 0.8 + i * bar, 6.0, key(n), 64) for i, n in enumerate(('D3', 'F3', 'C4'))] + [(e1 - bar + 0.1, 8.0, key('D3'), 112), (e1 - bar + 0.1, 8.0, key('D4'), 100)], gain=0.62, wet=0.5, pan=0.12),
        Part('pad', [(tb, b - tb - 2, key('D2'), 46), (tb, b - tb - 2, key('A2'), 40)], gain=0.55, wet=0.4),
    ], fade_in=1.0, tail=0.0, fade_out=2.0, level=1.45))

    # —— 五道令：印落下的一记（一次比一次重） ——
    hits = []
    for i, (shot, w) in enumerate((('s03:3-4', 0.80), ('s05:5-3', 0.85), ('s06:6-4', 0.85), ('s10:10-1', 0.90), ('s11:11-1', 1.0))):
        for t in L.sfx(shot, 'stamp'):
            hits.append((t, w))
    S.append(Section('令', 0.0, es[-1]['start'] + es[-1]['dur'], [
        Part('timp', [(t - 0.01, 3.0, key('D2'), int(127 * w)) for t, w in hits], gain=0.9, wet=0.4),
        Part('taiko', [(t, 2.0, key('D2'), int(120 * w)) for t, w in hits] + [(t, 2.0, key('A1'), int(110 * w)) for t, w in hits], gain=0.9, wet=0.3),
        Part('bell', [(t + 0.02, 6.0, key('D2'), int(80 * w)) for t, w in hits], gain=0.5, wet=0.5),
    ], tail=0.0, fade_out=0.0))
    return S


def render(es, total):
    """整条底乐：返回 (干声, 送混响的声) 两条立体声。"""
    n = int(total * SR); dry = np.zeros((2, n)); wet = np.zeros((2, n))
    for sec in sections(es):
        t0 = max(sec.t0 - 0.05, 0.0); t1 = min(sec.t1 + sec.tail, total); m = int((t1 - t0) * SR)
        tt = t0 + np.arange(m) / SR
        env = np.ones(m)
        if sec.fade_in > 0:
            env *= np.clip((tt - sec.t0) / sec.fade_in, 0, 1)
        if sec.fade_out > 0 or sec.tail > 0:
            env *= np.clip((sec.t1 + sec.tail - tt) / max(sec.fade_out + sec.tail, 1e-3), 0, 1) ** 1.5
        i = int(t0 * SR)
        for p in sec.parts:
            if not p.notes:
                continue
            x = p.render(t0, t1)[:, :m] * env * sec.level; k = min(m, n - i)
            dry[:, i:i + k] += x[:, :k] * (1 - p.wet) * 1.6; wet[:, i:i + k] += x[:, :k] * p.wet * 1.6
    return dry, wet
