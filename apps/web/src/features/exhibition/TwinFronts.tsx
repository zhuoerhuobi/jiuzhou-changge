import { useState, type CSSProperties } from 'react';
import { artRoot, labels, months, partIndex, type Cue } from './sequence';
import { Choices, Panorama, Person, sceneStep, useInspection, type Gallery } from './GalleryParts';

export function twinPhase(cue: Cue) {
  switch (cue.scene.id) {
    case 'suiyang': return 0;
    case 'chang-an-return': return cue.part < 2 ? 1 : 2;
    case 'held-city': return cue.part < 2 ? 2 : 3;
    case 'luoyang': return cue.part === 0 ? 3 : -1;
    default: return -1;
  }
}

function Stores({ g }: { g: Gallery }) {
  const [diverted, inspect] = useInspection(g, g.cue.part >= 4 ? 1 : 0);
  const sent = Math.round(diverted * 30);
  return <div className="gs-stores">
    <div className="gs-stock-head">
      <button onClick={() => g.inspect('睢阳')}>睢阳</button>
      <span>军粮　·　每符代表一千斛</span>
      <button onClick={() => g.open({ kind: 'sources', scene: g.cue.scene })}>查看史料 ↗</button>
    </div>
    <div className="gs-bins" style={{ '--sent': diverted } as CSSProperties}>
      <div className="gs-stacks" aria-label="城中原储六万斛">{Array.from({ length: 60 }, (_, i) =>
        <i key={i} data-moved={i >= 60 - sent}><svg viewBox="0 0 30 27" aria-hidden="true">
          <path d="M11 6 9 2l5 1 6-1-2 4c7 6 10 16 5 18-4 2-15 2-18-1C2 19 6 12 11 6Z" />
          <path d="M10 6l9 1M13 7l-3 6m5-6 2 4m-8 7 3 2 8-1" />
        </svg></i>)}</div>
      <section><strong>{60 - sent} <small>千斛</small></strong><span>{sent ? '调拨后账面余粮' : '城中原储'}</span></section>
      <section><strong>{sent} <small>千斛</small></strong><span>濮阳　济阴</span></section>
    </div>
    <div className="gs-transfer">
      <button onClick={() => inspect(0)} aria-pressed={!diverted}>原有六万斛</button>
      <input type="range" aria-label="拨出半数" min="0" max="1" step=".01"
        value={diverted} aria-valuetext={'拨出' + sent + '千斛'} onChange={e => inspect(e.currentTarget.valueAsNumber)} />
      <button onClick={() => inspect(1)} aria-pressed={diverted === 1}>拨出半数</button>
    </div>
  </div>;
}

export function TwinFronts({ g }: { g: Gallery }) {
  const { cue, score } = g;
  const phase = twinPhase(cue);
  const entry = months[phase];
  const [bias, shift] = useState(.5);
  const [focus, show] = useInspection(g, -1);
  const which = (month: number) => {
    const keys = ['suiyang', 'chang-an-return', 'chang-an-return', 'held-city'];
    g.go(partIndex(score, keys[month], [2, 1, 2, 2][month]));
  };
  const stock = cue.scene.id === 'suiyang' && cue.part >= 3;
  const night = cue.scene.id === 'held-city' && cue.part < 2;
  const map = cue.scene.id === 'suiyang' && cue.part < 2;
  const eastern = stock || night;
  const month = <div className="gs-calendar" key="calendar">
    <b>至德二载</b>
    <div>
      <input aria-label="拖动月份对读两地事" type="range" min="0" max="3" step="1"
        value={phase} aria-valuetext={entry.time} onChange={e => which(e.currentTarget.valueAsNumber)} />
      <Choices names={months.map(m => m.time)} label="两路并读" at={phase} choose={which} />
    </div>
  </div>;
  if (map) return <>{month}<div className="gs-focal"><b>睢阳</b><i>汴河</i></div></>;
  if (eastern) return <>
    {month}
    <Panorama art="besiege" gallery={g} anchor={stock ? '.36' : '.72'} />
    {stock ? <Stores g={g} /> : <div className="gs-watch">
      <div className="gs-scoop">一勺</div>
      <div><Person gallery={g} name="张巡" /><Person gallery={g} name="许远" /></div>
      <button onClick={() => sceneStep(g, 2)}>十月　›</button>
    </div>}
  </>;
  const west = cue.scene.id === 'chang-an-return';
  const line = (side: number) => <section className={'gs-front-side gs-front-' + side} data-open={focus === side}>
    <small>{side ? '东线 · 睢阳' : '西线 · 两京'}</small>
    <button onClick={() => show(focus === side ? -1 : side)} aria-expanded={focus === side}>
      {side ? entry.east : entry.west}<i aria-hidden="true">{focus === side ? '−' : '＋'}</i>
    </button>
    {focus === side && <p>{side ? entry.eastLine : entry.westLine}</p>}
  </section>;
  return <>{month}<div className="gs-two-fronts" style={{ '--divide': bias * 100 + '%' } as CSSProperties}>
    <div className="gs-two-silks">
      <img src={artRoot + 'dawn.webp'} alt="" />
      <Panorama art="besiege" gallery={g} anchor=".95" />
      <div className="gs-split-line"><span>‹　›</span></div>
      <input aria-label="两路并读" type="range" min=".13" max=".87" step=".005" value={bias}
        onChange={e => { g.pause(); shift(e.currentTarget.valueAsNumber); }} />
    </div>
    {line(0)}{line(1)}
    <div className="gs-pair-places">
      <button onClick={() => g.inspect(west ? '长安' : '洛阳')}>{west ? '长安' : '洛阳'}</button>
      <button onClick={() => g.inspect('睢阳')}>睢阳</button>
    </div>
  </div></>;
}

export function SendingLetter({ g }: { g: Gallery }) {
  const { part } = g.cue;
  const at = part;
  const people = ['颜杲卿', '颜季明', '颜真卿'];
  return <div className="gs-letter" data-night={at >= 3}>
    <div className="gs-letter-route">
      <div className="gs-lineup">
        {people.map((name, i) => <Person key={name} gallery={g} name={name} focus={at < 3 || i === 2}
          tag={['摄常山太守', '奉命传信人', '平原太守'][i]} />)}
      </div>
      <div className="gs-post">
        <button onClick={() => g.inspect('常山')}>常山</button>
        <div className="gs-post-string" data-broken={at >= 3}>
          {at < 2 && <small>拖信传至平原</small>}
          <input aria-label="季明送信" type="range" min="0" max="1000"
            value={at === 0 ? 0 : at === 1 ? Math.round(1000 * (.5 + g.position.current.fraction)) : 1000}
            onChange={e => g.go(partIndex(g.score, 'changshan', 1) - .51 + 1.02 * e.currentTarget.valueAsNumber / 1000)} />
          <i style={{ left: (at < 1 ? '4%' : at > 1 ? '95%' : 'calc(50% + var(--fraction) * 82%)') }}>
            <svg viewBox="0 0 64 40" aria-hidden="true"><path d="M1 1h62v38H1zM1 1l31 24L63 1M1 39l22-21m18 0 22 21"/><rect x="27" y="18" width="10" height="10"/></svg>
          </i>
        </div>
        <button onClick={() => g.inspect('平原')}>平原</button>
      </div>
    </div>
    <Choices label="常山与平原" names={labels.letter} at={[0, 1, 1, 2, 3][at]}
      choose={i => sceneStep(g, [0, 1, 3, 4][i])} />
  </div>;
}
