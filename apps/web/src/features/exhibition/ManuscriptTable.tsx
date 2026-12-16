import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from 'react';
import { artRoot, floor01 } from './sequence';
import { Choices, type Gallery } from './GalleryParts';

const span = 1764, height = 653;
const sources = [
  { sheet: 6, x: -618, left: 0, right: 416 },
  { sheet: 5, x: 251, left: 415, right: 1297 },
  { sheet: 4, x: 1154, left: 1296, right: span },
];
const details = [
  { x: 1615, y: 351, name: '开篇署名', text: '〈從父〉第十三叔' },
  { x: 895, y: 323, name: '传言寄语', text: '仁兄愛我，〈恐〉俾尔傳言。' },
  { x: 687, y: 368, name: '笔迹涂改', text: '父〈擒〉陷子死，巢傾卵覆。' },
  { x: 52, y: 427, name: '末行祭辞', text: '嗚呼哀哉！尚饗！' },
];
export const catalogue = 'https://digitalarchive.npm.gov.tw/Collection/Detail?dep=P&id=3';
export const plates = 'https://commons.wikimedia.org/wiki/File:NPM-故書000060_唐顏真卿祭姪文稿_卷.pdf';
export const credit = '台北国立故宫博物院藏颜真卿《祭侄文稿》（故書000060N000000000），取第4至6幅原件影像转WebP于浏览器对位连读，依CC BY 4.0协议使用。';

/** The three overlapping catalogue photographs remain intact. The viewport clips the scale bars. */
export function InkRoll({ frame }: { frame?: Ref<HTMLDivElement> }) {
  return <div className="gs-roll" ref={frame} role="img" aria-label="颜真卿《祭侄文稿》">
    {sources.map(({ sheet, left, right, x }) => <div key={sheet} style={{
      left: 100 * left / span + '%', width: 100 * (right - left) / span + '%',
    }}>
      <img src={artRoot + 'yan-' + sheet + '.webp'} alt="" draggable={false} style={{
        width: 1190 * 100 / (right - left) + '%', left: (x - left) * 100 / (right - left) + '%',
        height: 891 * 100 / height + '%', top: -96 * 100 / height + '%',
      }} />
    </div>)}
  </div>;
}

export function ManuscriptTable({ g }: { g: Gallery }) {
  const { cue, position, updateFrame } = g;
  const focus = cue.part - 1;
  const table = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const [lens, enable] = useState(false);
  const [printed, show] = useState(true);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!lens || !glass.current || !ink.current) return;
    const area = table.current!.getBoundingClientRect(), roll = ink.current.getBoundingClientRect();
    const x = e.clientX - area.left, y = e.clientY - area.top;
    const half = glass.current.offsetWidth / 2;
    const centerX = Math.max(half, Math.min(area.width - half, x));
    const centerY = Math.max(half, Math.min(area.height - half, y));
    glass.current.style.transform = 'translate(' + (centerX - half) + 'px,' + (centerY - half) + 'px)';
    const copy = glass.current.firstElementChild as HTMLElement;
    copy.style.width = roll.width * 2.2 + 'px';
    copy.style.transform = 'translate(' + (half - (e.clientX - roll.left) * 2.2) + 'px,' + (half - (e.clientY - roll.top) * 2.2) + 'px)';
    glass.current.style.visibility = 'visible';
  };
  useLayoutEffect(() => {
    const paper = ink.current!, panel = table.current!;
    let fit = 1, viewport = 0, base = 0;
    const shot = (n: number) => {
      const point = details[n - 1];
      if (!point) return { width: fit, left: (viewport - fit) / 2, top: 0 };
      const width = Math.max(base, fit * [1.83, 1.64, 2.1, 1.62][n - 1]);
      const left = Math.max(viewport - width, Math.min(0, viewport / 2 - point.x / span * width));
      const top = (height / 2 - point.y) * width / span;
      return { width, left, top };
    };
    const draw = () => {
      const point = details[focus];
      const { fraction } = position.current;
      const cursor = Math.max(0, Math.min(details.length, cue.part + (g.motion ? fraction : 0)));
      const n = Math.floor(cursor), u = cursor - n;
      const a = shot(n), b = shot(Math.min(n + 1, details.length));
      const mix = u * u * (3 - 2 * u);
      const width = a.width + mix * (b.width - a.width);
      const left = a.left + mix * (b.left - a.left);
      const y = a.top + mix * (b.top - a.top);
      paper.style.width = width + 'px';
      paper.style.transform = 'translate3d(' + left + 'px,calc(-50% + ' + y + 'px),0)';
      panel.style.setProperty('--ink-alpha', String(g.motion ? floor01(2.1 - Math.abs(fraction) * 4) : 1));
      if (point) {
        panel.style.setProperty('--ink-x', left + point.x * width / span + 'px');
        panel.style.setProperty('--ink-y', y + (point.y - height / 2) * width / span + 'px');
      }
    };
    const measure = () => {
      viewport = panel.clientWidth;
      fit = Math.min(viewport, panel.clientHeight * span / height);
      base = panel.clientHeight * span / height * 1.18;
      draw();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    updateFrame.current = draw;
    return () => { observer.disconnect(); if (updateFrame.current === draw) updateFrame.current = null; };
  }, [focus, cue.part, position, updateFrame, g.motion]);

  const choose = (at: number) => {
    g.go(g.score.starts[cue.section] + at + 1);
    show(true); enable(false);
  };
  return <div className="gs-table" data-focus={focus}>
    <header><button onClick={() => g.inspect('《祭侄文稿》')}>颜真卿　祭侄文稿</button>
      <div><button onClick={() => g.revisit('changshan', 1)}>回看常山传信</button>
        <button onClick={() => choose(-1)}>查看全貌</button>
        <button onClick={() => { g.pause(); enable(!lens); }} aria-pressed={lens}>放大镜</button>
        <button onClick={() => g.open({ kind: 'scan', scene: cue.scene })}>放大手稿　↗</button></div></header>
    <div className="gs-workbench" ref={table} data-glass={lens} onPointerMove={move}
      onPointerDown={e => { if (lens) { e.currentTarget.setPointerCapture(e.pointerId); move(e); } }}
      onPointerLeave={() => { if (glass.current) glass.current.style.visibility = 'hidden'; }}>
      <InkRoll frame={ink} />
      {focus >= 0 && !lens && <button className="gs-ink-ring" aria-label={details[focus].name} onClick={() => show(!printed)} />}
      {focus < 0 && !lens && <div className="gs-minutiae">{details.map((point, i) =>
        <button key={point.name} aria-label={point.name} onClick={() => choose(i)}
          style={{ '--point': point.x / span, '--row': point.y / height } as CSSProperties} />)}</div>}
      {lens && <div className="gs-loupe" ref={glass}><InkRoll /></div>}
    </div>
    <footer>
      <Choices label="读涂改痕" names={details.map(d => d.name)} at={focus} choose={choose} />
      {printed && focus >= 0 ? <button className="gs-gloss" onClick={() => show(false)}>{details[focus].text}</button> :
        <a href={catalogue} target="_blank" rel="noreferrer" title={credit}>台北国立故宫博物院藏　↗</a>}
    </footer>
  </div>;
}
