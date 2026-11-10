import type { ReactNode } from 'react';
import { CrossIcon } from './marks';

/** 透镜页：书口旁的一张书页。地图仍在旁边，选中对象照常打开卷宗。 */
export function Page({ title, note, onClose, children, className, back }: {
  title: string; note?: ReactNode; onClose: () => void; children: ReactNode; className?: string;
  /** 页眉左侧的返回，如专题里的“文明”。 */
  back?: { label: string; onClick: () => void };
}) {
  return <section className={`page ${className || ''}`} aria-label={title}>
    <header className="page-head">
      {back && <button type="button" className="page-back" onClick={back.onClick}><span aria-hidden="true">‹</span>{back.label}</button>}
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      <button type="button" className="icon-button" onClick={onClose} aria-label="回到地图"><CrossIcon /></button>
    </header>
    <div className="page-body">{children}</div>
  </section>;
}
