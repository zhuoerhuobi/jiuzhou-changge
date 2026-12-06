import type { AudioTrack, SceneAudioCue } from '@/lib/knowledge';

const STORAGE_KEY = 'jzcg.exhibition.audio';

export type AudioStatus = 'idle' | 'playing' | 'muted' | 'unavailable';

/**
 * 双槽交叉淡化音频引擎：
 * - 合规默认待启，用户手势点击「配乐启幕」或「乐」小印后解锁；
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
    if (!this.tracks.size || !this.available) {
      this.listener?.('unavailable');
      return;
    }
    if (this.muted) this.listener?.('muted');
    else if (this.unlocked && this.activeTrackId) this.listener?.('playing');
    else this.listener?.('idle');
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
    if (this.unlocked && this.activeTrackId) return 'playing';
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
      } else {
        const track = this.tracks.get(this.activeTrackId);
        current.volume = track?.defaultVolume ?? 0.35;
        void current.play().catch(() => { this.available = false; this.emit(); });
      }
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
    const nextId = cue?.mode === 'play' ? cue.trackId || '' : this.activeTrackId || fallbackTrackId || '';
    if (!nextId || !this.tracks.has(nextId)) { this.emit(); return; }
    if (nextId === this.activeTrackId && this.slots[this.activeSlot]) {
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
    this.slots[newSlot]?.pause();
    const audio = new Audio(`/${track.file}`);
    audio.loop = track.loop;
    audio.volume = 0;
    audio.preload = 'auto';
    audio.onerror = () => {
      this.available = false;
      this.slots[newSlot] = null;
      this.emit();
    };
    this.slots[newSlot] = audio;
    this.activeSlot = newSlot;
    void audio.play().then(() => {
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
          if (oldAudio) { oldAudio.pause(); oldAudio.src = ''; this.slots[oldSlot] = null; }
        }
      }, 40);
    }).catch(() => {
      this.slots[newSlot] = null;
      this.emit();
    });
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
        [0, 1].forEach(idx => {
          const el = this.slots[idx as 0 | 1];
          if (el) { el.pause(); el.src = ''; this.slots[idx as 0 | 1] = null; }
        });
      }
    }, 40);
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.fadeOutAll(500);
  }
}
