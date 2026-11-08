/**
 * 基础动效的时长（见 DESIGN.md“动效”）。数值只写在 tokens.css 的 --dur-*，脚本从这里读，
 * 系统开启“减少动态效果”时一律为 0。
 */
export type MotionToken = '--dur-dissolve' | '--dur-camera';

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function motionMs(token: MotionToken): number {
  if (reducedMotion()) return 0;
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const ms = value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
  return Number.isFinite(ms) ? ms : 0;
}

/** 缓入缓出，用于疆域溶解。 */
export function easeInOut(progress: number): number {
  return progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
}
