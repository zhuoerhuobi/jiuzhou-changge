/**
 * 人物画像：艺术层的再创作，按王朝各定一套风格（见 DESIGN.md“人物画像”）。
 * 画像是 AI 生成示意，不是史料；生成提示词存档在 docs/art/。
 * 没有画像的人物用默认头像。
 */

/** 明朝（晚明木刻绣像）已有画像的人物 id。 */
const MING = new Set<string>([
  'm10-person-gao-gong',
  'm10-person-gu-xiancheng',
  'm10-person-hai-rui',
  'm10-person-li-zicheng',
  'm10-person-qi-jiguang',
  'm10-person-wang-shouren',
  'm10-person-xie-jin',
  'm10-person-xu-guangqi',
  'm10-person-xu-jie',
  'm10-person-yang-shiqi',
  'm10-person-yao-guangxiao',
  'm10-person-yu-qian',
  'm10-person-yuan-chonghuan',
  'm10-person-zhang-juzheng',
  'm10-person-zhang-xianzhong',
  'm10-person-zheng-he',
  'm10-person-zhu-changluo',
  'm10-person-zhu-di',
  'm10-person-zhu-gaochi',
  'm10-person-zhu-houcong',
  'm10-person-zhu-houzhao',
  'm10-person-zhu-jianshen',
  'm10-person-zhu-qiyu',
  'm10-person-zhu-qizhen',
  'm10-person-zhu-yihai',
  'm10-person-zhu-yijun',
  'm10-person-zhu-youjian',
  'm10-person-zhu-youlang',
  'm10-person-zhu-yousong',
  'm10-person-zhu-youtang',
  'm10-person-zhu-youxiao',
  'm10-person-zhu-yujian',
  'm10-person-zhu-yuyue',
  'm10-person-zhu-zaiji',
  'm10-person-zhu-zhanji',
  'ym-person-chang-yuchun',
  'ym-person-chen-li',
  'ym-person-chen-youliang',
  'ym-person-fang-guozhen',
  'ym-person-fu-youde',
  'ym-person-guo-zixing',
  'ym-person-han-liner',
  'ym-person-han-shantong',
  'ym-person-hu-weiyong',
  'ym-person-koke-temur',
  'ym-person-lan-yu',
  'ym-person-li-shanchang',
  'ym-person-liu-futong',
  'ym-person-liu-ji',
  'ym-person-ming-yuzhen',
  'ym-person-mu-ying',
  'ym-person-tang-he',
  'ym-person-toghon-temur',
  'ym-person-toghto',
  'ym-person-xu-da',
  'ym-person-xu-shouhui',
  'ym-person-zhang-shicheng',
  'ym-person-zhu-biao',
  'ym-person-zhu-yuanzhang',
  'ym-person-zhu-yunwen',
]);

export function portraitUrl(id: string): string {
  return `/portraits/${MING.has(id) ? id : 'default'}.webp`;
}

export function hasPortrait(id: string): boolean {
  return MING.has(id);
}
