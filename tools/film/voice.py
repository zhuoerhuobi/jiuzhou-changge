#!/usr/bin/env python3
"""按 script.py 生成旁白（临时配音，用来定节奏）：每句一个文件 voice/<编号>.flac，已有且文字未变则跳过。
用法：voice.py [编号 ...] [--force]。读句长用 dur(编号)。"""
import hashlib, json, os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from script import LINES

HERE = os.path.dirname(os.path.abspath(__file__)); DIR = os.path.join(HERE, 'voice'); VOICE = 'onyx'; TEMPO = 1.08; MODEL = 'gpt-4o-mini-tts'


def _key(text, tone):
    return hashlib.sha1((VOICE + MODEL + str(TEMPO) + text + tone).encode()).hexdigest()[:12]


def make(item, force=False):
    k, text, tone = item; dst = os.path.join(DIR, k + '.flac'); tag = os.path.join(DIR, k + '.key')
    if not force and os.path.exists(dst) and os.path.exists(tag) and open(tag).read() == _key(text, tone):
        return k, False
    body = json.dumps(dict(model=MODEL, voice=VOICE, input=text, instructions=tone, response_format='wav')).encode()
    req = urllib.request.Request('https://api.openai.com/v1/audio/speech', body, {'Authorization': 'Bearer ' + os.environ.get('OPENAI_API_KEY', 'sk-proxy'), 'Content-Type': 'application/json'})
    raw = urllib.request.urlopen(req, timeout=120).read(); tmp = dst + '.wav'; open(tmp, 'wb').write(raw)
    trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', trim + ',atempo=' + str(TEMPO), '-ar', '48000', '-ac', '1', dst], check=True); os.remove(tmp); open(tag, 'w').write(_key(text, tone))
    return k, True


def dur(k):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(DIR, k + '.flac')], capture_output=True, text=True)
    return float(out.stdout.strip())


if __name__ == '__main__':
    os.makedirs(DIR, exist_ok=True); force = '--force' in sys.argv; want = [a for a in sys.argv[1:] if not a.startswith('--')]
    items = [x for x in LINES if not want or x[0] in want]
    with ThreadPoolExecutor(4) as ex:
        for k, new in ex.map(lambda it: make(it, force), items):
            pass
    for k, text, _ in items:
        d = dur(k); print(k, '%.2f' % d, '%.1f字/秒' % (len(text) / d), text)
