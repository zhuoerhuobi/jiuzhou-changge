import type { ReactNode } from 'react';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';
import { hasPortrait, portraitUrl } from '@/lib/portraits';

/** 人物绣像：刻本版框里的竖幅画像，没有画像时用默认剪影。 */
export function Portrait({ id, name, size = 'md' }: { id: string; name: string; size?: 'sm' | 'md' | 'fill' }) {
  return <span className={`portrait portrait-${size}${hasPortrait(id) ? '' : ' is-default'}`}>
    <img src={portraitUrl(id)} alt={name} loading="lazy" decoding="async" />
  </span>;
}

/** 类型印：用登记表里的单字标出对象类型。 */
export function Seal({ registry, type, size = 'md' }: { registry: ObjectTypeRegistry | null; type: string; size?: 'sm' | 'md' | 'lg' }) {
  const definition = objectType(registry, type);
  if (!definition) return null;
  return <span className={`seal seal-${size}`} title={definition.label} aria-label={definition.label}>{definition.seal}</span>;
}

/** 朱印：品牌方印，文字从右向左、自上而下排列。全站只有这一处用朱色作装饰。 */
export function RedSeal({ chars, label }: { chars: string[]; label?: string }) {
  return <span className={`red-seal red-seal-${chars.length}`} aria-label={label} role={label ? 'img' : undefined}>
    {chars.map((char, index) => <span key={index} aria-hidden="true">{char}</span>)}
  </span>;
}

/** 证：陈述有出处可查。点击转到出处。 */
export function EvidenceMark({ onClick, label = '查看出处', expanded }: { onClick?: () => void; label?: string; expanded?: boolean }) {
  return <button type="button" className="mark-zheng" onClick={onClick} aria-label={label} aria-expanded={expanded} title={label}>证</button>;
}

/** 异：存在不同记载或口径。 */
export function VariantMark({ title }: { title: string }) {
  return <span className="mark-yi" title={title} aria-label={`异说：${title}`}>异</span>;
}

/** 界行：段落之间的一道细线。 */
export function Ornament() {
  return <hr className="ornament" aria-hidden="true" />;
}

/** 栏目名：鱼尾、名称、细线，条数靠右。 */
export function Eyebrow({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <div className="eyebrow"><span>{children}</span>{aside}</div>;
}

export function SampleTag({ children = '示意' }: { children?: ReactNode }) {
  return <span className="sample-tag">{children}</span>;
}

const icon = (path: ReactNode) => <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{path}</svg>;
export const CrossIcon = () => icon(<path d="m6 6 12 12M18 6 6 18" />);
export const SearchIcon = () => icon(<><circle cx="10.5" cy="10.5" r="6" /><path d="m15.5 15.5 4.5 4.5" /></>);
export const LayersIcon = () => icon(<><path d="m12 4 8 4.2-8 4.2-8-4.2z" /><path d="m4 12.2 8 4.2 8-4.2M4 16 12 20.2 20 16" /></>);
export const SettingsIcon = () => icon(<><path d="m10 3-.5 2.1-1.4.8L6 5.3 3.9 8.7l1.6 1.5v1.6l-1.6 1.5L6 16.7l2.1-.6 1.4.8.5 2.1h4l.5-2.1 1.4-.8 2.1.6 2.1-3.4-1.6-1.5v-1.6l1.6-1.5L18 5.3l-2.1.6-1.4-.8L14 3Z" /><circle cx="12" cy="11" r="3" /></>);
export const ExpandIcon = () => icon(<path d="M14 5h5v5M19 5l-6.5 6.5M10 19H5v-5M5 19l6.5-6.5" />);
export const CollapseIcon = () => icon(<path d="M19 5l-6 6M13 6v5h5M5 19l6-6M11 18v-5H6" />);
export const PlayIcon = () => icon(<path d="M8.5 6v12l10-6z" />);
export const PauseIcon = () => icon(<path d="M8.5 6v12M15.5 6v12" />);
export const MapIcon = () => icon(<><path d="M3.5 6.2 9 4l6 2.2 5.5-2.2v13.8L15 20l-6-2.2-5.5 2.2Z" /><path d="M9 4v13.8M15 6.2V20" /></>);
export const ChronicleIcon = () => icon(<><path d="M6 4v16M10 7h9M10 12h9M10 17h6" /><circle cx="6" cy="7" r="1.3" fill="currentColor" /><circle cx="6" cy="12" r="1.3" fill="currentColor" /><circle cx="6" cy="17" r="1.3" fill="currentColor" /></>);
export const PeopleIcon = () => icon(<><circle cx="12" cy="8.5" r="3.4" /><path d="M5.5 19.5c.8-3.4 3.4-5.2 6.5-5.2s5.7 1.8 6.5 5.2" /></>);
export const CultureIcon = () => icon(<><path d="M6.5 4.5h11v15h-11z" /><path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3.5" /></>);
export const VariantsIcon = () => icon(<><path d="M4.5 6h6v12h-6zM13.5 6h6v12h-6z" /><path d="M7.5 10h0M16.5 10h0" strokeWidth="2" /></>);
export const ExhibitionIcon = () => icon(<><path d="M5 5.5h14v13H5z" /><path d="M8.5 5.5v13M11.5 9.5h4.5M11.5 13h4.5" /></>);
export const MusicOnIcon = () => icon(<><path d="M10 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM19 15.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" /><path d="M10 17.5V6.5l9-2v11" /></>);
export const MusicOffIcon = () => icon(<><path d="M10 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" /><path d="M10 17.5V6.5l9-2v6.5M4 4l16 16" /></>);
export const ListIcon = () => icon(<><path d="M5 7h14M5 12h14M5 17h10" /></>);
export const ReplayIcon = () => icon(<><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9" /></>);
export const FlipIcon = () => icon(<><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" /><path d="M18 3.5V7h-3.5M6 20.5V17h3.5" /></>);
export const LocateIcon = () => icon(<><circle cx="12" cy="12" r="5" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>);
export const ChevronDownIcon = () => icon(<path d="m6.5 9.5 5.5 5.5 5.5-5.5" />);
