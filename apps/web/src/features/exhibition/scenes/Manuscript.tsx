import { useRef, useState } from 'react';
import type { Media } from '@/lib/knowledge';
import { CrossIcon, ExpandIcon } from '@/ui/marks';

/** 作品卷宗与展页共用一张馆藏图。放大时保持原件比例，手机可平移查看细节。 */
export function Manuscript({ media, onOpen }: { media: Media; onOpen: () => void }) {
  const [focused, setFocused] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const image = '/' + media.file;
  const credit = <figcaption>
    <span>{media.caption}</span>
    <a href={media.pageUrl} target="_blank" rel="noreferrer">{media.license} ↗</a>
  </figcaption>;
  const enlarge = () => {
    dialog.current?.showModal();
    const el = panel.current!;
    el.scrollLeft = Math.max(0, el.scrollWidth * (focused ? .366 : .5) - el.clientWidth / 2);
    el.scrollTop = Math.max(0, el.scrollHeight * .47 - el.clientHeight / 2);
  };
  return <figure className="ex-manuscript">
    <button className={`ex-ms-image${focused ? ' is-detail' : ''}`} onClick={enlarge} aria-label="放大局部">
      <img src={image} alt={media.caption} loading="lazy" width={1600} height={1198} />
      <span><ExpandIcon /> 放大局部</span>
    </button>
    {credit}
    <div className="ex-ms-actions">
      <button className="ex-text-link" aria-pressed={focused} onClick={() => setFocused(!focused)}>
        {focused ? '恢复原图' : '聚焦涂改处'}
      </button>
      <button className="ex-text-link" onClick={onOpen}>查看卷宗</button>
      <a href="https://digitalarchive.npm.gov.tw/Collection/Detail/3?dep=P" target="_blank" rel="noreferrer">查看馆藏原页 ↗</a>
    </div>
    <dialog className="ex-ms-dialog" ref={dialog} aria-label={media.caption}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="ex-dialog-sheet">
        <header><h2>{media.creator}《祭侄文稿》</h2>
          <button className="icon-button" aria-label="关闭大图" onClick={() => dialog.current?.close()}><CrossIcon /></button>
        </header>
        <div ref={panel} className="ex-ms-pan" tabIndex={0} aria-label="放大局部">
          <img src={image} alt={media.caption} width={1600} height={1198} loading="lazy" />
        </div>
        {credit}
      </div>
    </dialog>
  </figure>;
}
