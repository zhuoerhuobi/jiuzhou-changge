import { type CSSProperties } from 'react';
import { deskNotes, labels, partIndex } from './sequence';
import { Choices, Panorama, Person, sceneStep, useInspection, type Gallery } from './GalleryParts';

export function Conscription({ g }: { g: Gallery }) {
  const [step, choose] = useInspection(g, [0, 1, 1, 2, 2, 3][g.cue.part]);
  return <div className="gs-postings" data-rank={step}>
    <div className="gs-banner-title"><span>府兵制</span>
      <button onClick={() => g.inspect('府兵制')}>折冲府　↗</button>
    </div>
    <div className="gs-ranks" aria-hidden="true">
      {['田户', '京师', '边镇'].map((item, i) => <div key={item}><b>{item}</b><i data-hot={i === step} /></div>)}
      <div className="gs-rollcall">
        {Array.from({ length: 24 }, (_, i) => {
          const group = step === 0 ? 0 : step === 1 ? i < 8 ? 1 : 0 : 2;
          const place = step === 1 && i >= 8 ? i - 8 : i;
          return <svg key={i} viewBox="0 0 32 56" style={{ '--col': place % 6, '--row': Math.floor(place / 6), '--group': group, '--num': i } as CSSProperties}>
            <path d="M9 10Q9 3 16 3T23 10Q22 18 16 18T9 10M8 19l8 5 8-5 5 14-6 4 3 12H6l3-12-6-4ZM10 49v6m12-6v6"/>
            <path d="m8 20 12 10 4-10M8 35h16M7 10h18M14 3V1h4v2" />
          </svg>;
        })}
      </div>
      {step === 3 && <button className="gs-no-men" onClick={() => g.open({ kind: 'sources', scene: g.cue.scene })}>
        <span>停折衝府。</span>以<em>無兵可校</em>之。<small>《通典》卷二十九　↗</small>
      </button>}
    </div>
    <Choices names={labels.fubing} at={step} label="府兵轮戍" choose={i => { choose(i); sceneStep(g, [0, 1, 4, 5][i]); }}/>
  </div>;
}

export function Emblems({ g }: { g: Gallery }) {
  const { cue } = g;
  const part = cue.part;
  return <><Panorama gallery={g} art="north" anchor="calc(.54 + var(--progress) * .38)" /><div className="gs-fanyang">
    <div className="gs-appointees">
      <Person gallery={g} name="李林甫" tag="右相" focus={part < 2} />
      <span className="gs-divider" />
      <Person gallery={g} name="安禄山" tag={['营州柳城','营州柳城','平卢节度使','范阳节度使','三镇节度使'][part]} focus={part >= 1} />
    </div>
    <div className="gs-seals">
      {['平卢', '范阳', '河东'].map((name, i) => <button key={name} onClick={() => sceneStep(g, i + 2)}
        aria-pressed={part >= i + 2} title={labels.command[i]}>
        <time>{[742, 744, 751][i]}</time>
        <b>{name}</b>
        <span>{labels.command[i]}</span>
      </button>)}
    </div>
  </div></>;
}

export function TangPass({ g }: { g: Gallery }) {
  const { cue } = g;
  const second = cue.part > 0;
  return <><Panorama art="pass" gallery={g} anchor="calc(.27 + var(--progress) * .58)" />
  <div className="gs-pass">
    <div className="gs-lineup">
      <Person gallery={g} name="哥舒翰" tag="潼关" focus={!second} />
      <div className="gs-pass-road">
        <b>{second ? '败报传到长安。' : '灵宝西原'}</b>
        <span><i /></span>
        <button onClick={() => g.open({ kind: 'compare', scene: cue.scene })}>战日异记　↗</button>
      </div>
      <Person gallery={g} name="李隆基" alias="唐玄宗" tag="长安" focus={second} />
    </div>
    <Choices label="潼关" names={labels.pass} at={second ? 3 : 2}
      choose={i => i < 2 ? sceneStep(g, i === 0 ? 0 : 3, 'tongguan') : sceneStep(g, i - 2)} />
  </div></>;
}

export function RiverBridge({ g }: { g: Gallery }) {
  const { cue } = g;
  const [place, pick] = useInspection(g, cue.part === 0 ? 0 : 1);
  const fallen = cue.part === 2;
  return <><Panorama art="bridge" gallery={g} anchor=".5" />
    <div className="gs-bridge" data-fort={place}>
    <div className="gs-three-cities">
      {['北城', '中潬城', '南城'].map((label, i) => <button key={label} aria-pressed={place === i}
        onClick={() => pick(i)}><span />{label}</button>)}
    </div>
    <div className="gs-bank-north"><Person gallery={g} name={fallen ? '史朝义' : '史思明'} tag={fallen ? '上元二年' : '洛阳'} /></div>
    <div className="gs-bank-south"><Person gallery={g} name="李光弼" tag="河阳" /></div>
    <p key={place} className="gs-bridge-word">{deskNotes.bridge[place]}</p>
    <button className="gs-river-name" onClick={() => g.inspect('河阳')}>河阳三城　↗</button>
  </div></>;
}

export function Succession({ g }: { g: Gallery }) {
  const { part } = g.cue;
  return <div className="gs-last-yan">
    <div className="gs-lineup">
      <Person gallery={g} name="李豫" alias="唐代宗" tag="广平郡王李俶" focus={part === 0} />
      <Person gallery={g} name="仆固怀恩" tag="朔方军" focus={part === 1} />
      <Person gallery={g} name="史朝义" tag="燕" focus={part >= 2} />
      <Person gallery={g} name="李怀仙" tag="幽州" focus={part >= 3} />
    </div>
    <Choices names={['代宗即位', '再复洛阳', '败走河北', '史朝义败亡']} at={part} label="宝应年间" choose={i => sceneStep(g, i)} />
  </div>;
}

const steps: Record<string, [string[], number[]]> = {
  east: [['长安', '东赴洛阳就食'], [0, 1]],
  border: [['沿边驻军', '自领支度', '沿边十镇'], [0, 3, 4]],
  yuyang: [['范阳起兵', '洛阳陷', '洛阳称帝'], [0, 1, 2]],
  tongguan: [['退守潼关', '凭险固守', '玄宗催战'], [0, 1, 3]],
  lingwu: [['马嵬分道', '太子北上', '灵武即位'], [0, 1, 3]],
  luoyang: [['两京初复', '回纥入洛', '河北再乱'], [0, 1, 3]],
  xiangzhou: [['九镇围城', '滏水兵溃', '退守河阳'], [0, 3, 4]],
  hebei: [labels.hebei, [1, 2, 3, 4]],
};
const players: Record<string, string[][]> = {
  east: [['李隆基', '唐玄宗']],
  yuyang: [['安禄山', '范阳']],
  tongguan: [['哥舒翰','潼关'],['李隆基','长安']],
  lingwu: [['李隆基','成都'],['李亨','灵武']],
  xiangzhou: [['郭子仪','朔方'],['史思明','相州']],
  luoyang: [['李豫','广平郡王'],['安庆绪','相州']],
  hebei: [['李怀仙', '幽州'], ['田承嗣', '魏博']],
};

export function FieldMap({ g }: { g: Gallery }) {
  const { cue } = g;
  const id = cue.scene.id, part = cue.part;
  const turn = steps[id];
  const selected = turn ? turn[1].filter(v => v <= part).length - 1 : 0;
  const [office, selectOffice] = useInspection(g, part >= 3 ? 1 : 0);
  const storm = id === 'xiangzhou' && part === 3;
  return <>
    <div className="gs-map-legend">
      {part === 0 && cue.section > 0 && g.score.book.scenes[cue.section - 1].act !== cue.scene.act &&
        <h2>{cue.scene.act?.split(' · ')[1]}</h2>}
      {id === 'border' && <div className="gs-authority">
        <button onClick={() => g.inspect('节度使')}>节度使</button>
        <div>{['兵马', '支度', '营田', '采访'].map((word, i) => <button key={word} onClick={() => selectOffice(i)}
          aria-pressed={i === office} data-authority={part >= [0, 3, 3, 3][i]}>{word}</button>)}</div>
        {part >= 4 && <b>四十九万</b>}
        <p key={office}>{deskNotes.office[office]}</p>
      </div>}
      {id === 'hebei' && <div className="gs-garrisons" key={part < 3 ? 'before' : 'after'}>
        {(part < 3 ? ['田承嗣', '李怀仙', '张忠志', '薛嵩'] : ['魏博', '成德', '幽州']).map(n => <span key={n}>{n}</span>)}
      </div>}
      <div className="gs-field-actors">{players[id]?.map(([actor, tag], i) =>
        <Person key={actor} gallery={g} name={actor} tag={tag}
          focus={id !== 'lingwu' || part === 0 || i === 1} />)}</div>
    </div>
    {turn && <div className="gs-map-steps">
      <Choices names={turn[0]} at={Math.max(0, selected)} choose={i => g.go(partIndex(g.score, id, turn[1][i]))} label={cue.scene.title} />
    </div>}
    {storm && <div className="gs-wind" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => <i key={i} style={{ '--n': i } as CSSProperties} />)}
    </div>}
  </>;
}
