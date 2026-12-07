import { useState } from 'react';
import type { ExhibitionGenre, ExhibitionListing } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon, Eyebrow } from '@/ui/marks';
import { Cast, sealOrder, TitleLeaf } from './scenes/SceneParts';

const genreLabels: Record<ExhibitionGenre, string> = {
  turning_point: '时代转折', figures: '人物群像', inquiry: '悬案异说', comparison: '跨代对照',
};

export function ExhibitionHall({ exhibitions, error, onEnterExhibition, onClose }: {
  exhibitions: ExhibitionListing[] | null;
  error: boolean;
  onEnterExhibition: (id: string, autoPlay?: boolean) => void;
  onClose: () => void;
}) {
  const [genre, setGenre] = useState<ExhibitionGenre | 'all'>('all');
  const genres = [...new Set(exhibitions?.map(item => item.genre))];
  const single = exhibitions?.length === 1 ? exhibitions[0] : null;
  const actions = (id: string) => <div className="ex-actions">
    <button className="ex-cta" onClick={() => onEnterExhibition(id)}>展卷观展 →</button>
    <button className="ex-cta is-secondary" onClick={() => onEnterExhibition(id, true)}>自动播放 ▶</button>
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
    {single ? <article className="cover-book ex-hall-book">
      <TitleLeaf title={single.title} kicker={single.eraLabel} seal={sealOrder(single.theme.sealText)} label={single.theme.sealText} />
      <div className="ex-hall-copy">
        <Eyebrow aside={<small>{single.reviewStatus !== 'published' ? '草稿 · ' : ''}{single.sceneCount} 幕 · 约 {single.readingMinutes} 分钟</small>}>{genreLabels[single.genre]}</Eyebrow>
        <div className="ex-year-span"><time>{compactYear(single.yearStart)}</time><i /><time>{compactYear(single.yearEnd)}</time></div>
        <p className="ex-subtitle">{single.subtitle}</p>
        <blockquote className="ex-question">{single.researchQuestion}</blockquote>
        <p className="ex-prose">{single.summary}</p>
        <Cast people={(single.featuredObjects?.length ? single.featuredObjects : single.featuredObjectIds.map(id => ({ id, name: '' }))).slice(0, 6)} />
        {single.acts.length > 0 && <div className="ex-outline"><Eyebrow>分卷提纲</Eyebrow>
          <ol>{single.acts.map(act => <li key={act}>{act}</li>)}</ol></div>}
        {actions(single.id)}
      </div>
    </article> : <div className="plates ex-plates">
      {exhibitions?.filter(item => genre === 'all' || item.genre === genre).map(item => <article key={item.id}>
        {item.coverImage && <img src={'/' + item.coverImage} alt="" />}
        <Eyebrow aside={<time>{item.eraLabel}</time>}>{genreLabels[item.genre]}</Eyebrow>
        <h2>{item.title}</h2><p className="ex-question">{item.researchQuestion}</p><p className="ex-prose">{item.summary}</p>
        {actions(item.id)}
      </article>)}
    </div>}
  </section>;
}
