import { useObjectTypes } from './lib/catalog';
import { EvidenceMark, Eyebrow, Ornament, RedSeal, SampleTag, Seal, VariantMark } from './components/marks';
import { ganzhi } from './lib/time';
import { pigments } from './lib/objects';

const paper = [['--paper', '纸 · 地图陆地'], ['--sheet', '笺 · 纸片面板'], ['--sheet-deep', '深笺 · 选中底'], ['--sea', '水 · 海面'], ['--river', '河道']];
const ink = [['--ink', '墨 · 正文'], ['--ink-2', '淡墨'], ['--ink-3', '次要文字'], ['--ink-4', '缺项、占位'], ['--zhu', '朱 · 此刻与焦点'], ['--ochre', '赭金 · 分隔']];
const pigmentNames = ['靛', '赭', '藤黄', '胭脂', '石青', '青莲', '檀', '汁绿', '石绿', '黛'];

/** 组件样例页：与产品同一份代码，用来检查设计规范是否落地。打开方式：?view=design */
export function DesignSamples() {
  const registry = useObjectTypes();
  return <main className="design-page">
    <header className="design-head">
      <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
      <div><h1>九州长歌 · 组件样例</h1><p>规范见仓库 DESIGN.md。本页只展示组件，不含史实数据。</p></div>
    </header>

    <section className="design-block paper">
      <Eyebrow>纸与墨</Eyebrow>
      <div className="swatch-row">{[...paper, ...ink].map(([token, label]) => <figure key={token}><i style={{ background: `var(${token})` }} /><figcaption><b>{label}</b><code>{token}</code></figcaption></figure>)}</div>
      <Ornament />
      <Eyebrow>矿彩 · 只用于历史内容</Eyebrow>
      <div className="swatch-row">{pigments.map((color, index) => <figure key={color}><i style={{ background: color }} /><figcaption><b>{pigmentNames[index]}</b><code>--pg-{index}</code></figcaption></figure>)}</div>
    </section>

    <section className="design-block paper">
      <Eyebrow>字</Eyebrow>
      <p className="specimen brush">九州长歌 · 秦 楚 齐</p><small>马善政楷书：品牌、地图上的政权名、卷宗大字</small>
      <p className="specimen song">天下形势，诸国并立</p><small>思源宋体：标题、名称、叙述</small>
      <p className="specimen hei">搜索政权、区划、地名 · 查看出处</p><small>思源黑体：界面与标签，最小 12px</small>
      <p className="specimen song num">前 245 · {ganzhi(-245)} · 1100 · {ganzhi(1100)}</p><small>年份：公元前为负数显示为"前"，干支由年份推算</small>
    </section>

    <section className="design-block paper">
      <Eyebrow>类型印 · 来自对象类型登记表</Eyebrow>
      <div className="seal-row">{registry ? registry.types.map(type => <span key={type.id}><Seal registry={registry} type={type.id} />{type.label}</span>) : <span>登记表未载入（需要 API）。</span>}</div>
      <Ornament />
      <Eyebrow>标记</Eyebrow>
      <div className="seal-row">
        <span>可追问的陈述<EvidenceMark /></span>
        <span>寿昌六年<VariantMark title="《辽史》作寿隆，碑刻与钱币作寿昌" /></span>
        <span>人物与事件<SampleTag /></span>
        <span><RedSeal chars={['政']} label="政权" /> 卷宗朱印</span>
      </div>
      <Ornament />
      <Eyebrow>操作</Eyebrow>
      <div className="seal-row">
        <button type="button" className="brush-button">定 位</button>
        <button type="button" className="text-button">重新加载</button>
        <div className="layer-chips"><button type="button" aria-pressed="true">疆域</button><button type="button" aria-pressed="false">地名</button></div>
      </div>
    </section>

    <section className="design-block paper">
      <Eyebrow>确定程度用形状表达</Eyebrow>
      <div className="certainty-row">
        <span><svg viewBox="0 0 80 12"><rect x="2" y="3" width="76" height="6" className="c-solid" /></svg>确定</span>
        <span><svg viewBox="0 0 80 12"><defs><linearGradient id="fade" x1="0" x2="1"><stop offset="0" stopOpacity="0" stopColor="#5a4e3e" /><stop offset=".25" stopColor="#5a4e3e" /><stop offset=".75" stopColor="#5a4e3e" /><stop offset="1" stopOpacity="0" stopColor="#5a4e3e" /></linearGradient></defs><rect x="2" y="3" width="76" height="6" fill="url(#fade)" /></svg>约数</span>
        <span><svg viewBox="0 0 80 12"><rect x="2" y="1" width="50" height="4" className="c-solid" /><rect x="22" y="7" width="56" height="4" className="c-solid" /></svg>异说并存</span>
        <span><svg viewBox="0 0 80 12"><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="#7d705c" /></pattern><rect x="2" y="3" width="76" height="6" fill="url(#hatch)" /></svg>缺图、待补</span>
      </div>
    </section>
  </main>;
}
