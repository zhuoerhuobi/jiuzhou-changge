import type { ReactNode } from 'react';
import { objectType, type ObjectTypeRegistry } from '../lib/catalog';
import { hasPortrait, portraitUrl } from '../lib/portraits';

/** 人物画像：AI 生成示意；没有画像时显示默认头像。 */
export function Portrait({ id, name, size = 'md' }: { id: string; name: string; size?: 'sm' | 'md' }) {
  const own = hasPortrait(id);
  const label = own ? `${name}画像（AI 生成示意）` : '默认头像';
  return <img className={`portrait portrait-${size}${own ? '' : ' is-default'}`} src={portraitUrl(id)} alt={label} title={label} loading="lazy" decoding="async" />;
}

/** 类型印：用登记表里的单字标出对象类型。 */
export function Seal({ registry, type, size = 'md' }: { registry: ObjectTypeRegistry | null; type: string; size?: 'sm' | 'md' | 'lg' }) {
  const definition = objectType(registry, type);
  if (!definition) return null;
  return <span className={`seal seal-${size}`} title={definition.label} aria-label={definition.label}>{definition.seal}</span>;
}

/** 朱印：品牌与卷宗标题旁的方印，文字从右向左、自上而下排列。 */
export function RedSeal({ chars, label }: { chars: string[]; label?: string }) {
  return <span className={`red-seal red-seal-${chars.length}`} aria-label={label} role={label ? 'img' : undefined}>
    {chars.map((char, index) => <span key={index} aria-hidden="true">{char}</span>)}
  </span>;
}

/** 证：陈述有出处可查。点击打开卷宗的"出处"。 */
export function EvidenceMark({ onClick, label = '查看出处' }: { onClick?: () => void; label?: string }) {
  return <button type="button" className="mark-zheng" onClick={onClick} aria-label={label} title={label}><span>证</span></button>;
}

/** 异：存在不同记载或口径。 */
export function VariantMark({ title }: { title: string }) {
  return <span className="mark-yi" title={title} aria-label={`异说：${title}`}>异</span>;
}

export function Ornament() {
  return <div className="ornament" aria-hidden="true"><i /></div>;
}

export function Eyebrow({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <div className="eyebrow"><span>{children}</span>{aside}</div>;
}

export function SampleTag({ children = '示意' }: { children?: ReactNode }) {
  return <span className="sample-tag">{children}</span>;
}

export function CrossIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}
export function SearchIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="m15.5 15.5 4.5 4.5" /></svg>;
}
