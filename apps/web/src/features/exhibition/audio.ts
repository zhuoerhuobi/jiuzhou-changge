import type { AudioTrack, SceneAudioCue } from '@/lib/knowledge';

const STORAGE_KEY = 'jzcg.exhibition.audio';
const probes = new Map<string, Promise<boolean>>();

/** 开发服务器可能给缺失的静态文件返回 HTML 扉页。只把可用的媒体响应交给播放器。 */
export function probeAudioAvailable(file: string): Promise<boolean> {
  const path = '/' + file.replace(/^\/+/, '');
  let probe = probes.get(path);
  if (!probe) {
    probe = fetch(path, { method: 'HEAD' })
      .then(response => response.ok && !response.headers.get('content-type')?.includes('text/html'))
      .catch(() => false);
    probes.set(path, probe);
  }
  return probe;
}

export type AudioStatus = 'idle' | 'playing' | 'muted' | 'unavailable';

/**
 * 双槽交叉淡化音频引擎：
 * - 读者点击「乐」小印后解锁；
 * - 切卷或换曲时双槽交叉淡入淡出，退展 600ms 柔和停止；
 * - 音频文件缺失（404）或浏览器阻止播放时静默降级，不阻断观展。
 */
export class ExhibitionAudioEngine {
  private tracks = new Map<string, AudioTrack>();
  private slots: [HTMLAudioElement | null, HTMLAudioElement | null] = [null, null];
  private activeSlot: 0 | 1 = 0;
  private activeTrackId = '';
  private unlocked = false;
  private muted = false;
  private available = true;
  private fadeTimer = 0;
  private listener: ((status: AudioStatus) => void) | null = null;

  constructor(tracks: AudioTrack[], onStatus?: (status: AudioStatus) => void) {
    for (const track of tracks) this.tracks.set(track.id, track);
    this.listener = onStatus || null;
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved === 'muted') this.muted = true;
    } catch { /* ignore */ }
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private emit() {
    this.listener?.(this.status());
  }

  private onVisibility = () => {
    const current = this.slots[this.activeSlot];
    if (!current) return;
    if (document.hidden) {
      current.volume = 0;
      current.pause();
    } else if (this.unlocked && !this.muted && this.activeTrackId) {
      const track = this.tracks.get(this.activeTrackId);
      current.volume = track?.defaultVolume ?? 0.35;
      void current.play().catch(() => undefined);
    }
  };

  status(): AudioStatus {
    if (!this.tracks.size || !this.available) return 'unavailable';
    if (this.muted) return 'muted';
    const audio = this.slots[this.activeSlot];
    if (this.unlocked && this.activeTrackId && audio && !audio.paused) return 'playing';
    return 'idle';
  }

  unlock(cue?: SceneAudioCue | null, fallbackTrackId?: string | null) {
    this.unlocked = true;
    this.muted = false;
    try { sessionStorage.setItem(STORAGE_KEY, 'on'); } catch { /* ignore */ }
    if (cue || fallbackTrackId) this.applyCue(cue || { mode: 'play', trackId: fallbackTrackId, fadeMs: 1000 }, fallbackTrackId);
    else this.emit();
  }

  toggle(cue?: SceneAudioCue | null, fallbackTrackId?: string | null) {
    if (!this.tracks.size || !this.available) return;
    if (!this.unlocked) {
      this.unlock(cue, fallbackTrackId);
      return;
    }
    this.muted = !this.muted;
    try { sessionStorage.setItem(STORAGE_KEY, this.muted ? 'muted' : 'on'); } catch { /* ignore */ }
    const current = this.slots[this.activeSlot];
    if (current) {
      if (this.muted) {
        current.pause();
      } else if (current.dataset.trackId === this.activeTrackId && this.activeTrackId) {
        const track = this.tracks.get(this.activeTrackId);
        current.volume = track?.defaultVolume ?? 0.35;
        void current.play().catch(() => { this.available = false; this.emit(); });
      } else this.applyCue(cue, fallbackTrackId);
    } else if (!this.muted) {
      this.applyCue(cue || { mode: 'play', trackId: fallbackTrackId, fadeMs: 900 }, fallbackTrackId);
    }
    this.emit();
  }

  applyCue(cue: SceneAudioCue | null | undefined, fallbackTrackId?: string | null) {
    if (!this.tracks.size || !this.available) { this.emit(); return; }
    if (cue?.mode === 'silence') {
      this.fadeOutAll(cue.fadeMs ?? 1000);
      this.activeTrackId = '';
      this.emit();
      return;
    }
    const requested = cue?.mode === 'play' ? cue.trackId : this.activeTrackId;
    const nextId = requested && this.tracks.has(requested) ? requested : fallbackTrackId || '';
    if (!nextId || !this.tracks.has(nextId)) { this.emit(); return; }
    if (this.slots[this.activeSlot]?.dataset.trackId === nextId && nextId === this.activeTrackId) {
      this.emit();
      return;
    }
    this.activeTrackId = nextId;
    if (!this.unlocked || this.muted) { this.emit(); return; }
    this.crossfadeTo(this.tracks.get(nextId)!, cue?.fadeMs ?? 1200);
  }

  private crossfadeTo(track: AudioTrack, fadeMs: number) {
    window.clearInterval(this.fadeTimer);
    const oldSlot = this.activeSlot;
    const newSlot: 0 | 1 = oldSlot === 0 ? 1 : 0;
    const oldAudio = this.slots[oldSlot];
    this.clearSlot(newSlot);
    const audio = new Audio('/' + track.file.replace(/^\/+/, ''));
    audio.dataset.trackId = track.id;
    audio.loop = track.loop;
    audio.volume = 0;
    audio.preload = 'auto';
    audio.onerror = () => {
      if (this.slots[this.activeSlot] !== audio) return;
      this.available = false;
      this.clearSlot(newSlot);
      this.clearSlot(oldSlot);
      this.emit();
    };
    this.slots[newSlot] = audio;
    this.activeSlot = newSlot;
    void audio.play().then(() => {
      if (this.slots[this.activeSlot] !== audio || this.activeTrackId !== track.id || !this.unlocked) return;
      this.emit();
      const targetVol = track.defaultVolume;
      const startVolOld = oldAudio?.volume ?? 0;
      const steps = Math.max(1, Math.round(fadeMs / 40));
      let step = 0;
      this.fadeTimer = window.setInterval(() => {
        step += 1;
        const p = Math.min(1, step / steps);
        audio.volume = Number((targetVol * p).toFixed(3));
        if (oldAudio) oldAudio.volume = Number((startVolOld * (1 - p)).toFixed(3));
        if (p >= 1) {
          window.clearInterval(this.fadeTimer);
          this.clearSlot(oldSlot);
        }
      }, 40);
    }).catch(() => {
      if (this.slots[this.activeSlot] !== audio) return;
      this.clearSlot(newSlot);
      this.unlocked = false;
      this.emit();
    });
  }

  private clearSlot(index: 0 | 1) {
    const audio = this.slots[index];
    if (!audio) return;
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    this.slots[index] = null;
  }

  private fadeOutAll(fadeMs: number) {
    window.clearInterval(this.fadeTimer);
    const a = this.slots[0];
    const b = this.slots[1];
    const startA = a?.volume ?? 0;
    const startB = b?.volume ?? 0;
    const steps = Math.max(1, Math.round(fadeMs / 40));
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const p = Math.min(1, step / steps);
      if (a) a.volume = Number((startA * (1 - p)).toFixed(3));
      if (b) b.volume = Number((startB * (1 - p)).toFixed(3));
      if (p >= 1) {
        window.clearInterval(this.fadeTimer);
        this.clearSlot(0);
        this.clearSlot(1);
      }
    }, 40);
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.listener = null;
    this.unlocked = false;
    if (this.slots.some(Boolean)) this.fadeOutAll(600);
    else window.clearInterval(this.fadeTimer);
  }
}
