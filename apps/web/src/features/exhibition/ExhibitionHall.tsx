import { useState } from 'react';
import type { ExhibitionGenre, ExhibitionListing, ExhibitionView } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon, RedSeal } from '@/ui/marks';
import { LivingPainting } from './LivingPainting';
import { artRoot, fourScrolls } from './sequence';
import { lastSpot } from './useLongform';
import { sealOrder } from './scenes/SceneParts';

const genreLabels: Record<ExhibitionGenre, string> = {
  turning_point: '时代转折', figures: '人物群像', inquiry: '悬案异说', comparison: '跨代对照',
};

export function ExhibitionHall({ exhibitions, view, error, resume, onEnterExhibition, onClose }: {
  exhibitions: ExhibitionListing[] | null;
  view: ExhibitionView | null;
  error: boolean;
  resume?: string;
  onEnterExhibition: (id: string, autoPlay?: boolean, scene?: string, resume?: boolean) => void;
  onClose: () => void;
}) {
  const [look, preview] = useState(-1);
  const [genre, setGenre] = useState<ExhibitionGenre | 'all'>('all');
  const genres = [...new Set(exhibitions?.map(item => item.genre))];
  const single = exhibitions?.length === 1 ? exhibitions[0] : null;
  const staged = single?.id === fourScrolls && single.continuous;
  const [title, sub] = single?.title.split('：') || [];
  const scenes = view?.exhibition.id === single?.id ? view?.exhibition.scenes : undefined;
  const place = view?.exhibition.continuous && lastSpot(view.exhibition);
  const bookmark = scenes?.find(scene => scene.id === (place ? place.scene : resume));
  const chapters = scenes?.filter((s, i) => (single?.continuous || s.kind !== 'cover') && !(s.kind === 'juxtapose' && s.mode === 'coda')
    && s.act && s.act !== scenes[i - 1]?.act) ?? [];
  const excerpt = staged && look >= 0
    ? scenes?.find(s => s.id === ['changan', 'yuyang', 'suiyang', 'temple'][look])
    : undefined;
  const previewText = excerpt?.text.split('\n\n')[look === 2 ? 2 : 0]?.split(/(?<=。)/).slice(0, look === 1 ? 1 : 2).join('');
  const actions = (id: string) => <div className="ex-actions">
    <button className="ex-cta" onClick={() => onEnterExhibition(id)}>{id === fourScrolls ? '展卷入长安' : '展卷观展'} <span aria-hidden="true">›</span></button>
    <button className="ex-play" onClick={() => onEnterExhibition(id, true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M10 8l6 4-6 4z" fill="currentColor" /></svg>
      自动展卷
    </button>
  </div>;
  return <section className="ex-hall" aria-label="特展大厅">
    <header className="ex-hall-head"><h1>特展</h1>
      {genres.length > 1 && <div className="tabs" aria-label="体裁筛选">
        {(['all', ...genres] as const).map(id => <button key={id} aria-pressed={genre === id} onClick={() => setGenre(id)}>{id === 'all' ? '全部' : genreLabels[id]}</button>)}
      </div>}
      <button className="icon-button" onClick={onClose} aria-label="回到地图"><CrossIcon /></button>
    </header>
    {!exhibitions && <p role="status">{error ? '特展目录暂不可读。' : '正在展卷…'}</p>}
    {exhibitions?.length === 0 && <p>本库尚未收录已发布特展。</p>}
    {single ? <>
      <article className={single.continuous ? "ex-hall-book lf-hall" : "ex-hall-book"}>
        {single.coverImage && single.continuous ? <LivingPainting src={single.coverImage} paused={look >= 0 && window.innerWidth >= 800} /> : single.coverImage && <img className="ex-painting" alt="" fetchPriority="high" src={'/' + single.coverImage} />}
        {staged && <div className="gs-preview" aria-hidden="true">
          {['dawn', 'pass', 'besiege', 'temple'].map((key, i) => <img key={key} data-show={look === i}
            src={artRoot + key + '.webp'} alt="" fetchPriority="low" />)}
        </div>}
        <div className="ex-hall-copy">
          <p className="ex-period">{single.reviewStatus !== 'published' ? '草稿 · ' : ''}{chapters[look]?.act || single.eraLabel}
            <i />{chapters[look] ? compactYear(chapters[look].year!) + ' — ' + compactYear(chapters[look+1]?.year ?? single.yearEnd) : compactYear(single.yearStart) + ' — ' + compactYear(single.yearEnd)}</p>
          <h2>{title}<RedSeal chars={sealOrder(single.theme.sealText)} label={single.theme.sealText} /></h2>
          {sub && <p className="ex-deck">{sub}</p>}
          {single.continuous ? <p className="lf-opening">{previewText || single.researchQuestion}</p> :
          <p className="ex-question">{single.researchQuestion.split(/(?<=，)/).map((phrase, i) =>
            <span className="ex-phrase" key={i}>{phrase}</span>)}</p>}
          <div className="ex-hall-start">{actions(single.id)}
            <small>{single.continuous ? single.acts.length + ' 卷' : single.sceneCount + ' 幕'} · 约 {single.readingMinutes} 分钟</small>
            {bookmark && <button className="ex-resume" onClick={() => onEnterExhibition(single.id, false, bookmark.id, true)}>
              接着上次读 <b>{bookmark.title}</b> <span aria-hidden="true">›</span>
            </button>}
          </div>
        </div>
      </article>
      {chapters.length > 0 && <nav className="ex-chapters" aria-label="分卷提纲">
        {chapters.map((item, i) => {
          const [name, label] = item.act!.split(' · ');
          return <button key={item.id} data-peek={look === i}
            onPointerEnter={e => { if (staged && e.pointerType === 'mouse') preview(i); }}
            onPointerLeave={() => preview(-1)} onFocus={() => { if (staged && window.innerWidth >= 800) preview(i); }} onBlur={() => preview(-1)}
            onClick={() => onEnterExhibition(single.id, false, item.id)}>
            <span><small>{label ? name : ''}</small><b>{label || name}</b></span>
            <time>{item.year != null ? compactYear(item.year) : ''}</time>
          </button>;
        })}
      </nav>}
    </> : <div className="ex-plates">
      {exhibitions?.filter(item => genre === 'all' || item.genre === genre).map(item => <article key={item.id}>
        {item.coverImage && <img src={'/' + item.coverImage} alt="" />}
        <time>{item.eraLabel}</time>
        <h2>{item.title}</h2><p className="ex-question">{item.researchQuestion}</p><p className="ex-prose">{item.summary}</p>
        {actions(item.id)}
      </article>)}
    </div>}
  </section>;
}
