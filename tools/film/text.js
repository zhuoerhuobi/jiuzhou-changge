// 用站内的字体把片名与印文渲染成透明底的图：node text.js <输出目录>
const { chromium } = require('playwright'); const path = require('path');
const root = path.resolve(__dirname, '../..'); const out = process.argv[2];
const css = `file://${root}/node_modules/@fontsource/noto-serif-sc/chinese-simplified-900.css`;
const seals = { 'zhao': '赵武灵王十九年', 'taihe': '太和十八年', 'zhenguan': '贞观四年', 'hongwu': '洪武元年', 'shunzhi': '顺治二年' };
const page = body => `<!doctype html><link rel="stylesheet" href="${css}"><style>
  html,body{margin:0;background:transparent} body{display:inline-block;font-family:"Noto Serif SC";font-weight:900}
  .seal{display:inline-block;padding:34px 30px;background:#b73a2a;color:#f1e7d0;border-radius:10px;box-shadow:inset 0 0 0 9px #b73a2a, inset 0 0 0 13px #f1e7d0}
  .seal div{display:grid;grid-auto-flow:column;grid-auto-columns:168px;direction:rtl;padding:6px}
  .seal span{display:grid;place-items:center;font-size:150px;line-height:1;direction:ltr}
  .title{padding:40px 60px;color:#f1e7d0;font-size:300px;letter-spacing:.5em;text-indent:.5em;line-height:1.2;white-space:nowrap}
  .ask{padding:30px 40px;color:#f1e7d0;font-size:72px;letter-spacing:.16em;line-height:1.6;white-space:nowrap;font-weight:900}
</style>${body}`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1600 }, deviceScaleFactor: 1 });
  const fs = require('fs'); const tmp = path.join(out, '_text.html');
  const shot = async (name, html) => { fs.writeFileSync(tmp, page(html)); await p.goto('file://' + tmp); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    await (await p.$('body > *')).screenshot({ path: path.join(out, name + '.png'), omitBackground: true }); };
  for (const [k, v] of Object.entries(seals)) {
    const rows = Math.ceil(v.length / 2);
    const cells = [...v].map(c => `<span>${c}</span>`).join('');
    await shot('t-seal-' + k, `<div class="seal"><div style="grid-template-rows:repeat(${rows},168px)">${cells}</div></div>`);
  }
  await shot('t-title', `<div class="title">衣冠</div>`);
  await shot('t-ask', `<div class="ask">穿什么，为什么从来不只是自己的事？</div>`);
  fs.unlinkSync(tmp); await b.close();
})();
