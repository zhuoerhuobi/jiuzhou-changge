import { useMemo, useState } from 'react';
import type { ExhibitionGenre, ExhibitionListing } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon, Portrait, RedSeal } from '@/ui/marks';

const genreLabels: Record<ExhibitionGenre, string> = {
  turning_point: '时代转折',
  figures: '人物群像',
  inquiry: '悬案异说',
  comparison: '跨代对照',
};

export function ExhibitionHall({
  exhibitions, error, mobile, onEnterExhibition, onClose,
}: {
  exhibitions: ExhibitionListing[] | null;
  error: boolean;
  mobile: boolean;
  onEnterExhibition: (id: string, withAudio?: boolean) => void;
  onClose: () => void;
}) {
  const [genre, setGenre] = useState<ExhibitionGenre | 'all'>('all');
  const genres = useMemo(() => {
    const present = new Set((exhibitions || []).map(item => item.genre));
    return (Object.keys(genreLabels) as ExhibitionGenre[]).filter(g => present.has(g));
  }, [exhibitions]);

  const list = useMemo(() => {
    const all = exhibitions || [];
    return genre === 'all' ? all : all.filter(item => item.genre === genre);
  }, [exhibitions, genre]);

  const single = list.length === 1 && genre === 'all' ? list[0] : null;

  return <section className={`ex-hall ${mobile ? 'is-mobile' : ''}`} aria-label="特展大厅">
    <header className="ex-hall-head">
      <div className="ex-hall-title">
        <h1>特展</h1>
        <p>以舆图、人物绣像与原典案桌编排的沉浸历史特展</p>
      </div>
      <div className="ex-hall-head-actions">
        {genres.length >= 2 && (
          <div className="ex-genre-tabs" role="tablist" aria-label="体裁筛选">
            <button type="button" className={genre === 'all' ? 'is-active' : ''} onClick={() => setGenre('all')}>全部</button>
            {genres.map(g => (
              <button key={g} type="button" className={genre === g ? 'is-active' : ''} onClick={() => setGenre(g)}>
                {genreLabels[g]}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="icon-button" onClick={onClose} aria-label="回到地图"><CrossIcon /></button>
      </div>
    </header>

    {!exhibitions && (
      <p className="ex-hall-empty">{error ? '特展目录暂不可读。' : '正在展卷备展…'}</p>
    )}

    {exhibitions && exhibitions.length === 0 && (
      <p className="ex-hall-empty">本库尚未收录已发布特展。</p>
    )}

    {single && (
      <article
        className="ex-hero-poster"
        style={{
          '--ex-accent': single.theme.accent,
          '--ex-accent-soft': single.theme.accentSoft,
        } as React.CSSProperties}
      >
        <div className="ex-hero-left">
          <div className="ex-hero-tags">
            <span className="ex-genre-tag">{genreLabels[single.genre]}</span>
            <span className="ex-era-tag">{single.eraLabel}</span>
            {single.reviewStatus !== 'published' && <span className="ex-draft-tag">草稿</span>}
          </div>
          <div className="ex-hero-title-row">
            <h2>{single.title}</h2>
            <RedSeal chars={[...single.theme.sealText].slice(0, 4)} label={single.theme.sealText} />
          </div>
          <p className="ex-hero-sub">{single.subtitle}</p>
          <blockquote className="ex-hero-question">{single.researchQuestion}</blockquote>
          {(single.featuredObjects?.length || single.featuredObjectIds.length > 0) && (
            <div className="ex-hero-cast" aria-label="领衔人物">
              {(single.featuredObjects?.length
                ? single.featuredObjects
                : single.featuredObjectIds.map(id => ({ id, name: '' }))
              ).slice(0, 6).map(person => (
                <span key={person.id} className="ex-hero-portrait" title={person.name || undefined}>
                  <Portrait id={person.id} name={person.name || person.id} size="sm" />
                  {person.name && <small>{person.name}</small>}
                </span>
              ))}
            </div>
          )}
          <div className="ex-hero-actions">
            <button type="button" className="button is-primary ex-btn-lg" onClick={() => onEnterExhibition(single.id, false)}>
              入卷观展 →
            </button>
            {single.hasAudio && (
              <button type="button" className="button ex-btn-lg" onClick={() => onEnterExhibition(single.id, true)}>
                配乐启幕
              </button>
            )}
          </div>
        </div>

        <div className="ex-hero-right">
          <div className="ex-hero-years">
            <span>{compactYear(single.yearStart)}</span>
            <i aria-hidden="true" />
            <span>{compactYear(single.yearEnd)}</span>
          </div>
          <p className="ex-hero-summary">{single.summary}</p>
          {single.acts.length > 0 && (
            <div className="ex-hero-acts">
              <h3>分卷提纲</h3>
              <ol>
                {single.acts.map(act => <li key={act}>{act}</li>)}
              </ol>
            </div>
          )}
          <footer className="ex-hero-foot">
            <span>共 {single.sceneCount} 幕</span>
            <span>约 {single.readingMinutes} 分钟</span>
          </footer>
        </div>
      </article>
    )}

    {!single && list.length > 0 && (
      <div className={`ex-hall-grid cols-${list.length <= 3 ? list.length : 3}`}>
        {list.map(item => (
          <article key={item.id} className="ex-poster-card">
            <div className="ex-hero-tags">
              <span className="ex-genre-tag">{genreLabels[item.genre]}</span>
              <span className="ex-era-tag">{item.eraLabel}</span>
              {item.reviewStatus !== 'published' && <span className="ex-draft-tag">草稿</span>}
            </div>
            <h2>{item.title}</h2>
            <p className="ex-poster-sub">{item.subtitle}</p>
            <blockquote className="ex-poster-q">{item.researchQuestion}</blockquote>
            <p className="ex-poster-summary">{item.summary}</p>
            <footer className="ex-poster-foot">
              <span>{compactYear(item.yearStart)}—{compactYear(item.yearEnd)} · {item.sceneCount} 幕</span>
              <button type="button" className="button is-primary" onClick={() => onEnterExhibition(item.id, false)}>观展 →</button>
            </footer>
          </article>
        ))}
      </div>
    )}
  </section>;
}
