import { useState } from 'react';
import { useObjectTypes } from '@/lib/catalog';
import { EvidenceMark, Eyebrow, Ornament, RedSeal, SampleTag, Seal, VariantMark } from '@/ui/marks';
import { ganzhi } from '@/lib/time';
import { pigments } from '@/lib/objects';

const paper = [['--paper', '纸 · 地图陆地'], ['--sheet', '页 · 书页'], ['--sheet-strong', '签 · 题签与浮层'], ['--sheet-deep', '深页 · 悬停底'], ['--sea', '水 · 海面'], ['--river', '河道']];
const ink = [['--ink', '墨 · 正文'], ['--ink-2', '淡墨'], ['--ink-3', '次要文字'], ['--ink-4', '缺项、占位'], ['--frame', '版框 · 墨线'], ['--zhu', '朱 · 此刻与焦点'], ['--ochre', '赭 · 出处与问题']];
const pigmentNames = ['靛', '赭', '藤黄', '胭脂', '石青', '青莲', '檀', '汁绿', '石绿', '黛'];

/** 组件样例页：与产品同一份代码，用来检查设计规范是否落地。打开方式：?view=design */
export function DesignSamples() {
  const registry = useObjectTypes();
  return <main className="design-page">
    <header className="design-head">
      <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
      <div><h1>九州长歌 · 组件样例</h1><p>规范见仓库 DESIGN.md。本页只展示组件，不含史实数据。</p></div>
    </header>

    <section className="design-block">
      <Eyebrow>纸与墨</Eyebrow>
      <div className="swatch-row">{[...paper, ...ink].map(([token, label]) => <figure key={token}><i style={{ background: `var(${token})` }} /><figcaption><b>{label}</b><code>{token}</code></figcaption></figure>)}</div>
      <Ornament />
      <Eyebrow>矿彩 · 只用于历史内容</Eyebrow>
      <div className="swatch-row">{pigments.map((color, index) => <figure key={color}><i style={{ background: color }} /><figcaption><b>{pigmentNames[index]}</b><code>--pg-{index}</code></figcaption></figure>)}</div>
    </section>

    <section className="design-block">
      <Eyebrow>字</Eyebrow>
      <div className="specimen-row"><span className="tiqian">春秋战国</span><p className="specimen display">九州长歌 · 秦楚齐</p></div>
      <small>思源宋体 Heavy：题签、书名、卷宗题名、地图上的政权名</small>
      <p className="specimen song">天下形势，诸国并立。</p><small>思源宋体：名称与叙述</small>
      <p className="specimen kai">太祖高皇帝，讳元璋，字国瑞，姓朱氏。</p><small>霞鹜文楷：史料原文与问句</small>
      <p className="specimen hei">搜索政权、区划、地名 · 查看出处</p><small>思源黑体：界面与标签，最小 12px</small>
      <p className="specimen num">前 245 · 1368 · 1912</p><small>EB Garamond：年份与数字；干支 {ganzhi(-245)}、{ganzhi(1368)} 由年份推算</small>
    </section>

    <section className="design-block">
      <Eyebrow>类型印 · 来自对象类型登记表</Eyebrow>
      <div className="seal-row">{registry ? registry.types.map(type => <span key={type.id}><Seal registry={registry} type={type.id} />{type.label}</span>) : <span>登记表未载入（需要 API）。</span>}</div>
      <Ornament />
      <Eyebrow>标记</Eyebrow>
      <div className="seal-row">
        <span>可追问的陈述<EvidenceMark /></span>
        <span>寿昌六年<VariantMark title="《辽史》作寿隆，碑刻与钱币作寿昌" /></span>
        <span>人物与事件<SampleTag /></span>
      </div>
      <Ornament />
      <Eyebrow>操作</Eyebrow>
      <div className="seal-row">
        <button type="button" className="button is-primary">顺读</button>
        <button type="button" className="button">定位</button>
        <button type="button" className="text-button">重新加载</button>
      </div>
    </section>

    <MotionSamples />

    <section className="design-block">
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

/** 基础动效样张：纸、墨、印三种进场可重放，化（换年溶解）可来回切换。 */
function MotionSamples() {
  const [run, setRun] = useState(0);
  const [later, setLater] = useState(false);
  return <section className="design-block">
    <Eyebrow aside={<button type="button" className="text-button" onClick={() => setRun(run + 1)}>重放</button>}>动 · 全站统一，不随朝代变</Eyebrow>
    <div className="motion-row" key={run}>
      <figure><div className="motion-stage"><div className="motion-paper">卷宗</div></div><figcaption><b>纸</b>书页进场 · 220ms</figcaption></figure>
      <figure><div className="motion-stage"><p className="motion-ink">天下形势，诸国并立</p></div><figcaption><b>墨</b>内容替换 · 160ms</figcaption></figure>
      <figure><div className="motion-stage"><span className="map-mark is-event"><span className="map-mark-seal">事</span><span className="map-mark-name">靖难之役</span></span></div><figcaption><b>印</b>印记压下 · 240ms</figcaption></figure>
      <figure>
        <button type="button" className="motion-stage" onClick={() => setLater(!later)} aria-label="切换年份">
          <svg viewBox="0 0 200 120" aria-hidden="true">
            <g className={`motion-frame${later ? '' : ' is-on'}`}>
              <path d="M12 18 L96 14 L104 58 L92 106 L16 100 Z" fill={pigments[0]} stroke={pigments[0]} />
              <path d="M96 14 L188 22 L184 102 L92 106 L104 58 Z" fill={pigments[1]} stroke={pigments[1]} />
            </g>
            <g className={`motion-frame${later ? ' is-on' : ''}`}>
              <path d="M12 18 L96 14 L142 36 L134 96 L92 106 L16 100 Z" fill={pigments[0]} stroke={pigments[0]} />
              <path d="M96 14 L188 22 L184 102 L92 106 L134 96 L142 36 Z" fill={pigments[1]} stroke={pigments[1]} />
            </g>
          </svg>
          <span className="motion-year">{later ? '1403' : '1398'}</span>
        </button>
        <figcaption><b>化</b>换年溶解 · 400ms，点图切换</figcaption>
      </figure>
    </div>
    <small>移：镜头 700ms 缓出。应：悬停变色 120ms，按下下沉 1px。系统开启“减少动态效果”时全部瞬时。</small>
  </section>;
}
