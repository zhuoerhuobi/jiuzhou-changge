import { useState } from 'react';
import { RedSeal } from '@/ui/marks';
import { labels, partIndex } from './sequence';
import { Choices, Panorama, Person, sceneStep, useInspection, type Gallery } from './GalleryParts';
import { LivingPainting } from './LivingPainting';

const hours = ['晨钟', '午鼓', '暮鼓'];

export function Capital({ g }: { g: Gallery }) {
  const { cue } = g;
  const [hour, setHour] = useInspection(g, cue.part < 2 ? 0 : cue.part === 2 ? 1 : 2);
  return <>
    <Panorama art="dawn" gallery={g} time={hour} anchor={cue.title ? '.415' : 'calc(.65 - var(--progress) * .36)'} />
    {cue.title ? <div className="gs-title">
      <h1 aria-label={g.score.book.title}><span>{g.score.book.title.slice(0, 2)}</span><span>{g.score.book.title.slice(2)}</span></h1>
      <RedSeal chars={['之', '安', '乱', '史']} label="安史之乱" />
      <button className="gs-enter" onClick={() => g.go(1)}>滚动展卷 <span aria-hidden="true">↓</span></button>
    </div> : <div className="gs-city-site">
      <button onClick={() => g.inspect(cue.part === 0 ? '大明宫' : '长安')}>
        {cue.part === 0 ? '大明宫' : cue.part === 3 ? '皇城' : labels.day[Math.round(hour)]}
      </button>
    </div>}
    <div className="gs-dial">
      <svg viewBox="0 0 300 78" aria-hidden="true">
        <path d="M12 68 Q150 -38 288 68" fill="none" stroke="currentColor" opacity=".72" />
        <path d="M1 68H299" stroke="currentColor" opacity=".35" />
        {Array.from({ length: 25 }, (_, i) => <path key={i} d={'M' + (12 + i * 11.5) + ' 68v-' + (i % 6 ? 4 : 9)} stroke="currentColor" opacity=".7" />)}
        <g transform={'translate(' + (12 + 138 * hour) + ' ' + (68 - 53 * hour * (2 - hour)) + ')'}>
          <circle r="12" fill="none" stroke="currentColor" opacity=".5" /><circle r="7" fill="currentColor" />
        </g>
      </svg>
      <input type="range" min="0" max="2" step=".01" value={hour} aria-label="长安晨昏" aria-valuetext={hours[Math.round(hour)]}
        onChange={e => setHour(e.currentTarget.valueAsNumber)} title="拖动切换时辰" />
      <Choices names={hours} label="长安晨昏" at={Math.round(hour)} choose={setHour} />
    </div>
  </>;
}

export function Transit({ g, salt }: { g: Gallery; salt: boolean }) {
  const [mode, choose] = useInspection(g, g.cue.part === 0 && !salt ? 1 : 0);
  const { cue, position, go } = g;
  const first = partIndex(g.score, cue.scene.id);
  const stranded = mode === 1;
  const at = cue.part;
  return <>
    <Panorama gallery={g} art="ferry" anchor={stranded ? '.953' : 'calc(.95 - var(--progress) * .9)'} freight={stranded}/>
    <div className="gs-canal">
      <div className="gs-chop">{salt ? '盐' : '漕'}</div>
      <div>
        {salt ? <h3>{labels.salt[at]}</h3> : <Choices label="漕粮分段转运" at={mode} choose={choose} names={['分仓转运', '长途直运']} />}
        {!salt && <h3>{stranded ? '停舟候水' : ['江淮漕运', '分段入仓', '陆转三门', '转输关中'][at]}</h3>}
        {salt && <button className="gs-aside" onClick={() => g.revisit('grain', 1)}>‹　开元年间　·　江淮漕运</button>}
        {!stranded && !salt && at === 3 && <button className="gs-aside" onClick={() => g.open({ kind: 'sources', scene: cue.scene })}>凡三年，運七百萬石　↗</button>}
      </div>
    </div>
    <div className="gs-towpath">
      <div><i style={{ transform: 'scaleX(var(--progress))' }} /><b /></div>
      <input aria-label={salt ? '盐利接续漕运' : '拖动粮标看转运'} type="range" min="0" max="1" step=".001"
        value={position.current.progress} onChange={event => go(first + event.currentTarget.valueAsNumber * (cue.total - .55) - .25)} />
      <Choices at={at} label={salt ? '榷盐法' : '漕运'} names={salt ? labels.salt : ['停舟候水', '分段入仓', '陆转三门', '转输关中']}
        choose={n => sceneStep(g, n)} />
    </div>
  </>;
}

export function CourtRoad({ g }: { g: Gallery }) {
  const { cue } = g;
  const selected = cue.part < 2 ? 0 : cue.part === 2 ? 1 : 2;
  const figures = selected === 0 ? [['陈玄礼', '龙武大将军'], ['李辅国', '宦官'], ['李亨', '太子']]
    : selected === 1 ? [['杨国忠', '右相'], ['李隆基', '玄宗']] : [['李隆基', '玄宗'], ['杨贵妃', '贵妃']];
  return <>
    <Panorama gallery={g} art="station" anchor="calc(.12 + var(--progress) * .79)" />
    <div className="gs-carriage" key={selected}>
      <div className="gs-lineup">
        {figures.map(([name, tag]) => <Person key={name} name={name} tag={tag} gallery={g} />)}
      </div>
      <Choices names={labels.mawei} at={selected} label="马嵬驿之变" choose={i => sceneStep(g, [1, 2, 4][i])}/>
      <button className="gs-aside" onClick={() => g.open({ kind: 'compare', scene: cue.scene })}>《资治通鉴》　·　《旧唐书》　↗</button>
    </div>
  </>;
}

export function Village({ g }: { g: Gallery }) {
  const { cue } = g;
  const [line, pick] = useInspection(g, Math.max(0, cue.part - 2));
  if (cue.scene.kind !== 'plate') return null;
  return <>
    <Panorama art="village" gallery={g} anchor="calc(.43 + var(--progress) * .56)" />
    <div className="gs-poem">
      <button className="gs-script-title" onClick={() => g.inspect('《无家别》')}>無家別</button>
      {cue.scene.lines.map((row, i) => <button key={i} aria-pressed={line === i} onClick={() => { pick(i); sceneStep(g, i + 2); }}>
        {row.text.split(/(?<=，)/).map(t => <span key={t}>{t}</span>)}
      </button>)}
      <button onClick={() => g.inspect('杜甫')}>杜甫</button>
    </div>
  </>;
}

export function Temple({ g }: { g: Gallery }) {
  const [seat, pick] = useState('');
  return <>
    <Panorama art="temple" gallery={g} anchor="calc(.52 + var(--progress) * .45)" />
    <div className="gs-salon">
      <button className="gs-place" onClick={() => g.inspect('仙游寺')}>仙游寺</button>
      <div>{['王质夫', '白居易', '陈鸿'].map((name, i) =>
        <button key={name} data-active={seat ? name === seat : i === [1, 2, 0, 1][g.cue.part]}
          onFocus={() => pick(name)} onPointerEnter={() => pick(name)} onPointerLeave={() => pick('')} onBlur={() => pick('')}
          onClick={() => g.inspect(name)}>{name}</button>)}</div>
    </div>
  </>;
}

export function AfterSong({ g }: { g: Gallery }) {
  const { cue, view } = g;
  const [past, pick] = useInspection(g, cue.scene.id === 'tianbao' || cue.part === 0 ? 0 : cue.part === 1 ? 1 : 2);
  const river = view.exhibition.scenes.find(s => s.id === 'song')?.heroMedia;
  const hall = view.exhibition.scenes.find(s => s.id === 'tianbao')?.heroMedia;
  const poem = cue.scene.kind === 'plate' && cue.scene.verse;
  const chosen = cue.verse ? 2 : past;
  return <>
    {chosen === 1 ? <Panorama art="station" gallery={g} anchor=".41" />
      : <LivingPainting key={chosen} src={(chosen === 0 ? hall : river)!} paused={g.paused} moving={g.motion} />}
    {cue.scene.id === 'tianbao' ? cue.part < 2 ? <div className="gs-politics">
        <Person gallery={g} name={cue.part === 0 ? '李林甫' : '安禄山'} tag={cue.part === 0 ? '前相' : '三镇节度使'} />
        <Person gallery={g} name="杨国忠" tag="右相" />
      </div> : <button className="gs-count" onClick={() => g.open({ kind: 'sources', scene: cue.scene })}>
        <small>天宝十四载　·　天下在籍</small><span>8,914,709 <small>户</small></span>
      </button> : cue.verse && poem ? <div className="gs-coda">
      <h2>{poem.text.split(/(?<=，)/).map(s => <span key={s}>{s}</span>)}</h2>
      <button onClick={() => g.inspect('《长恨歌》')}>{poem.sourceLabel}</button>
      <nav><button onClick={() => g.go(0)}>重返卷首</button>
        <button onClick={() => g.open({ kind: 'sources', scene: cue.scene })}>所据史料</button></nav>
    </div> : <div className="gs-recall">
      <Choices names={['宫廷旧事', '马嵬驿', '长恨歌']} at={past} choose={pick} label="翻回诗中" />
    </div>}
  </>;
}
