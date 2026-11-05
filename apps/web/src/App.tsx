import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { useOverview } from './api';
import { explorationUrl, formatYear, readExploration, validateRange, type Exploration } from './exploration';
import { modules, type ModuleId } from './modules';

function Filters({ value, onChange }: { value: Exploration; onChange: (next: Exploration) => void }) {
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const [query, setQuery] = useState(value.query);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = validateRange(from.trim(), to.trim());
    setError(issue);
    if (!issue) {
      onChange({ ...value, from: from.trim(), to: to.trim(), query: query.trim(), invalidLink: false });
    }
  }

  return (
    <form className="exploration-form" onSubmit={submit} noValidate>
      <div className="filter-heading">
        <h2>探索范围</h2>
        <span>各板块共享 · 保存在页面地址中</span>
      </div>
      <div className="filter-fields">
        <label className="year-field">
          <span>起始年份</span>
          <input name="from" type="text" inputMode="text" placeholder="不限" value={from}
            onChange={(event) => setFrom(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? 'year-error year-help' : 'year-help'} />
        </label>
        <span className="range-divider" aria-hidden="true">—</span>
        <label className="year-field">
          <span>结束年份</span>
          <input name="to" type="text" inputMode="text" placeholder="不限" value={to}
            onChange={(event) => setTo(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? 'year-error year-help' : 'year-help'} />
        </label>
        <label className="query-field">
          <span>检索词</span>
          <input name="q" type="search" maxLength={120} placeholder="人物、地点或一个问题" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        <button className="button-primary" type="submit">保存范围 <span aria-hidden="true">↗</span></button>
      </div>
      <p id="year-help" className="field-help">公元前年份填负数，如 -221；无公元 0 年。当前仅保存探索条件，资料收录后开放检索。</p>
      {error && <p id="year-error" role="alert" className="field-error">{error}</p>}
    </form>
  );
}

export function App() {
  const [exploration, setExploration] = useState(readExploration);
  const { state: overview, retry } = useOverview();
  const activeModule = modules.find((module) => module.id === exploration.view)!;
  const hasFilters = Boolean(exploration.from || exploration.to || exploration.query);

  useEffect(() => {
    const restore = () => setExploration(readExploration());
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  useEffect(() => {
    document.title = `${activeModule.title} · 九州长歌`;
  }, [activeModule.title]);

  function navigate(next: Exploration) {
    const target = explorationUrl(next);
    if (`${window.location.pathname}${window.location.search}` !== target) {
      window.history.pushState(null, '', target);
    }
    setExploration(next);
  }

  function openModule(event: MouseEvent<HTMLAnchorElement>, view: ModuleId) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate({ ...exploration, view, invalidLink: false });
  }

  return (
    <>
      <a className="skip-link" href="#main-content">跳至主要内容</a>
      <header className="site-header">
        <a className="brand" href={explorationUrl({ ...exploration, view: 'map' })} onClick={(event) => openModule(event, 'map')} aria-label="九州长歌，历史地图">
          <span className="brand-seal" aria-hidden="true">九州</span>
          <span><strong>九州长歌</strong><small>JIUZHOU CHANGGE</small></span>
        </a>
        <div className="header-note"><span className="status-dot" />初卷 · 内容筹备中</div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <p className="nav-label">六径入史 <span>SIX PERSPECTIVES</span></p>
          <nav aria-label="历史探索板块">
            {modules.map((module) => (
              <a key={module.id} className={`module-link ${module.id === exploration.view ? 'is-active' : ''}`}
                href={explorationUrl({ ...exploration, view: module.id })}
                onClick={(event) => openModule(event, module.id)} aria-current={module.id === exploration.view ? 'page' : undefined}>
                <span className="module-number" aria-hidden="true">{module.number}</span>
                <span className="module-label"><strong>{module.title}</strong><small>{module.caption}</small></span>
                <span className="module-arrow" aria-hidden="true">↗</span>
              </a>
            ))}
          </nav>
          <div className="sidebar-colophon">
            <span className="colophon-mark" aria-hidden="true">史</span>
            <p>看见历史<br />也看见它的依据</p>
            <small>史前文明 — 1912<br />长期建设，逐卷展开</small>
          </div>
        </aside>

        <main id="main-content" tabIndex={-1}>
          <section className="intro" aria-labelledby="intro-title">
            <div>
              <p className="eyebrow">中国历史数字图谱</p>
              <h1 id="intro-title">山河有迹，岁月有据。</h1>
              <p className="intro-description">沿着时间、地点与人物，回到历史留下的材料。</p>
            </div>
            <span className="intro-volume" aria-hidden="true">卷〇<span>始于有据</span></span>
          </section>

          <Filters key={`${exploration.view}:${exploration.from}:${exploration.to}:${exploration.query}`}
            value={exploration} onChange={navigate} />
          {exploration.invalidLink && <p className="link-notice" role="status">链接中的板块或年份范围无效，已恢复为可用的探索范围。</p>}
          {hasFilters && (
            <div className="active-filters" aria-label="已保存的探索范围">
              <span>已保存</span>
              {(exploration.from || exploration.to) && <strong>{exploration.from ? formatYear(exploration.from) : '不限起始'} — {exploration.to ? formatYear(exploration.to) : '不限结束'}</strong>}
              {exploration.query && <strong>“{exploration.query}”</strong>}
              <button className="text-button" type="button" onClick={() => navigate({ ...exploration, from: '', to: '', query: '', invalidLink: false })}>清除范围</button>
            </div>
          )}

          <section className="chapter" aria-labelledby="chapter-title">
            <header className="chapter-heading">
              <div>
                <p className="eyebrow">{activeModule.number} / {activeModule.title}</p>
                <h2 id="chapter-title">{activeModule.question}</h2>
                <p>{activeModule.description}</p>
              </div>
              <span className="chapter-state">待建设</span>
            </header>

            <div className="empty-panel">
              <div className="empty-emblem" aria-hidden="true"><span>{activeModule.number}</span></div>
              <p className="empty-kicker">一卷留白，待有据而书</p>
              <h3>{activeModule.emptyTitle}</h3>
              <p className="empty-description">{activeModule.emptyDescription}</p>
              {exploration.view !== 'sources' && (
                <a className="source-link" href={explorationUrl({ ...exploration, view: 'sources' })} onClick={(event) => openModule(event, 'sources')}>
                  了解史料考据 <span aria-hidden="true">→</span>
                </a>
              )}
            </div>

            <div className="chapter-bottom">
              <div className="principle"><span>立卷之约</span><p>{activeModule.principle}</p></div>
              <div className="planned"><span>逐步开放</span><ul>{activeModule.planned.map((item) => <li key={item}>{item}</li>)}</ul></div>
            </div>
          </section>

          <section className="collection" aria-labelledby="collection-title" aria-busy={overview.status === 'loading'}>
            <div className="collection-heading">
              <h2 id="collection-title">馆藏初记</h2>
              <span>{overview.status === 'ready' ? (overview.data.datasetVersion === 'unpublished' ? '历史数据尚未发布' : `数据版本 ${overview.data.datasetVersion}`) : '资料概览'}</span>
            </div>
            {overview.status === 'loading' && <p className="collection-message" role="status">正在读取资料概览…</p>}
            {overview.status === 'error' && <div className="collection-message collection-error" role="status"><p>暂时无法读取资料概览，收录数量未知。</p><button type="button" className="text-button" onClick={retry}>重新读取 ↻</button></div>}
            {overview.status === 'ready' && <dl className="collection-counts">
              {([['events', '事件'], ['people', '人物'], ['places', '地点'], ['claims', '主张'], ['sources', '来源']] as const).map(([key, label]) => (
                <div key={key}><dt>{label}</dt><dd>{overview.data.counts[key].toLocaleString('zh-CN')}<span>条</span></dd></div>
              ))}
            </dl>}
          </section>

          <footer className="main-footer"><span>九州长歌</span><p>让知道的有出处，让未知的留有余地。</p></footer>
        </main>
      </div>
    </>
  );
}
