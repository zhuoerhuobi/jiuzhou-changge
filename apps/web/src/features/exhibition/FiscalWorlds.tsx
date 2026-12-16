import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { artRoot, deskNotes } from './sequence';
import { Choices, Person, sceneStep, useInspection, type Gallery } from './GalleryParts';

export function Marshal({ g }: { g: Gallery }) {
  const [era, choose] = useInspection(g, g.cue.part === 1 ? 0 : 1);
  const scene = g.cue.scene;
  if (scene.kind !== 'plate') return null;
  const first = era === 0;
  const earlier = first ? 'chang-an-return' : undefined;
  return <div className="gs-decree">
    <Choices label="纪年对照" names={['至德二载　757', '广德元年　763']} at={era} choose={choose} />
    <div className="gs-commanders">
      <div key={'king' + era}>
        <span>天子</span>
        <Person gallery={g} earlierScene={earlier} name={first ? '李亨' : '李豫'} alias={first ? '唐肃宗' : '唐代宗'} tag={first ? '李亨' : '李豫'} />
      </div>
      <div key={'son' + era}>
        <span>元帅</span>
        <Person gallery={g} earlierScene={earlier} name={first ? '李豫' : '李适'} alias={first ? '李俶' : '李适'} tag={first ? '广平郡王' : '雍王'} />
      </div>
      <div>
        <span>副帅</span><Person gallery={g} earlierScene={earlier} name="郭子仪" tag="郭子儀副之" />
      </div>
    </div>
    <button className="gs-comparison" onClick={() => g.open({ kind: 'sources', scene: g.cue.scene })}>
      {scene.lines.map((l, i) => <span key={i} data-on={i === era}><small>{l.label}</small>{l.text.replace(l.highlight || '', '')}<em>{l.highlight}</em></span>)}
    </button>
  </div>;
}

export function Register({ g }: { g: Gallery }) {
  const [year, setYear] = useInspection(g, g.cue.part === 0 ? 0 : 1);
  const current = year === 1;
  const scene = g.cue.scene;
  if (scene.kind !== 'plate') return null;
  return <div className="gs-record">
    <Choices names={['天宝十四载　755', '乾元三年　760']} at={year} choose={setYear} label="纪年对照" />
    <div className="gs-ledger" data-record={year}>
      <div className="gs-census">
        <header>戶籍　<span>食貨七</span></header>
        <b>{current ? '见到帐百六十九州' : '天下在籍'}</b>
        <button key={year} className="gs-number" onClick={() => g.open({ kind: 'sources', scene })}>{current ? '1,933,134' : '8,914,709'} <small>户</small></button>
        <small>{deskNotes.compare}</small>
      </div>
      <div className="gs-folios">
        <button className="gs-leaf-edge" onClick={() => g.inspect('《通典》')}>通典　卷七</button>
        {current && <div className="gs-proof-stamps" aria-label="一百六十九州">
          {Array.from({ length: 169 }, (_, i) => <i key={i} style={{ '--n': i } as CSSProperties} />)}
        </div>}
        <div className="gs-registered" key={year}>
          {scene.lines.slice(current ? 1 : 0, current ? 3 : 1).map(l => <span key={l.text}>{l.text}</span>)}
        </div>
      </div>
    </div>
    <button className="gs-underleaf" onClick={() => g.open({ kind: 'sources', scene })}>《通典》　·　查看原文　↗</button>
  </div>;
}

/** Move one household between registers. Its location and the place of assessment are separate choices. */
export function Household({ g }: { g: Gallery }) {
  const { part } = g.cue;
  const [law, changeLaw] = useInspection(g, part < 2 ? 0 : 1);
  const [home, changeHome] = useInspection(g, part < 1 ? 0 : 1);
  const [drag, setDrag] = useState<number | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; origin: number; span: number } | null>(null);
  const settled = law ? home : 0;
  const start = (e: PointerEvent<HTMLButtonElement>) => {
    g.pause();
    from.current = { x: e.clientX, origin: home, span: board.current!.clientWidth * .49 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (!from.current) return;
    const { x, span, origin } = from.current;
    setDrag(Math.max(0, Math.min(1, origin + (e.clientX - x) / span)));
  };
  const end = (e: PointerEvent<HTMLButtonElement>) => {
    if (!from.current) return;
    if (Math.abs(e.clientX - from.current.x) > 5) changeHome((drag ?? home) >= .5 ? 1 : 0);
    else changeHome(1 - home);
    from.current = null;
    setDrag(null);
  };
  const scenes = g.cue.scene;
  return <div className="gs-tax">
    <Choices label="赋税" names={['租庸调', '两税法']} at={law} choose={changeLaw} />
    <div className="gs-register-board" ref={board} style={{ '--address': drag ?? home, '--taxed': settled } as CSSProperties}>
      {['原籍', '现居'].map((place, i) => <section key={place} data-taxed={i === settled}>
        <header>{place}<span>{i ? '客户' : '主户'}</span></header>
        <p>{i === 0 ? '原籍存丁额' : '现居入税籍'}</p>
        <span className="gs-dotted" />
        <div className="gs-signature">{i === settled && <span>{law ? '贫富为差' : '按丁征收'}</span>}</div>
      </section>)}
      <button className="gs-house" data-drag={drag !== null}
        aria-pressed={home === 1} aria-label="拖动户帖至他乡" onPointerDown={start} onPointerMove={move}
        onPointerUp={end} onPointerCancel={() => { from.current = null; setDrag(null); }}
        onClick={e => { if (!e.detail) changeHome(1 - home); }}>
        <svg viewBox="0 0 90 62" aria-hidden="true"><path d="m5 31 19-8L43 7l17 14 22 8-8 4-12-2H28l-15 3zM16 34v21h59V33M30 56V35h30v21M38 55V39h14v16M12 57h66M6 30l8 9h16m27-2 15 2 11-10M45 9V3" /></svg>
        <b>戶帖</b><span aria-hidden="true">{home ? '←' : '→'}</span>
      </button>
    </div>
    <p className="gs-tax-result" key={law + '-' + home}>{part === 4 && law ? deskNotes.two :
      part === 6 && law ? '建中三年　·　每千增二百' : deskNotes.house[law * 2 + home]}</p>
    <div className="gs-house-actions">
      <button onClick={() => changeHome(1 - home)}>{home ? '重置此刻　↶' : '拖动户帖至他乡　→'}</button>
      <button onClick={() => g.inspect(law ? '两税法' : '均田与租庸调')}>{law ? '两税法' : '租庸调'}　↗</button>
    </div>
    {part === 4 && law === 1 && <div className="gs-quarters"><time>夏　六月</time><time>秋　十一月</time></div>}
    {scenes.kind === 'plate' && law === 1 && part !== 4 && <span className="gs-law-writing">{scenes.lines.map(l => <i key={l.text}>{l.text}</i>)}</span>}
  </div>;
}

const categories = ['食货', '选举', '职官', '礼', '乐', '兵', '刑', '州郡', '边防'];
export function Library({ g }: { g: Gallery }) {
  const { cue } = g;
  const scene = cue.scene;
  const leaf = scene.id === 'book' && scene.kind === 'plate' ? scene : null;
  const [reveal, setReveal] = useInspection(g, cue.part === 1 && leaf ? 1 : 0);
  return <div className="gs-library">
    {!leaf ? <>
      <Person name="杜佑" tag="淮南节度使" gallery={g} />
      <div className="gs-codex">
        <button className="gs-codex-title" onClick={() => g.inspect('《通典》')}>通典　<small>二百卷</small></button>
        <div className="gs-spines">{categories.map((cat, i) => i ? <span key={cat}>{cat}</span> :
          <button key={cat} onClick={() => sceneStep(g, 0, 'book')}>{cat}<span>‹</span></button>)}</div>
        <div className="gs-table-note">{cue.part >= 3 ? '實采群言，徵諸人事，將施有政。' : '贞元十七年　·　淮南进呈'}</div>
      </div>
    </> : <>
      <div className="gs-memory" style={{ backgroundImage: 'url(' + artRoot + 'dawn.webp)' }} data-reveal={!!reveal} />
      <button className="gs-book-leaf" onClick={() => setReveal(1 - reveal)} aria-pressed={!!reveal}>
        <small>{leaf.heading}</small>
        {leaf.lines.map((l, i) => <b key={i} data-lit={i === 2 || !reveal}>{l.text}</b>)}
        <small>{leaf.byline}</small>
      </button>
      <button className="gs-winter" onClick={() => g.revisit('tianbao', 2)}>{reveal ? '天宝十四载　冬' : '八百九十一万四千七百零九户'}</button>
    </>}
  </div>;
}
