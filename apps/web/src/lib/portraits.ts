/**
 * 人物画像：艺术层的再创作，按王朝各定一套风格（见 DESIGN.md“人物画像”）。
 * 画像是 AI 生成示意，不是史料；生成提示词存档在 docs/art/。
 * 没有画像的人物用默认头像。
 */

/** 明朝（晚明木刻绣像）已有画像的人物 id。 */
const MING = new Set<string>([
]);

export function portraitUrl(id: string): string {
  return `/portraits/${MING.has(id) ? id : 'default'}.webp`;
}

export function hasPortrait(id: string): boolean {
  return MING.has(id);
}
