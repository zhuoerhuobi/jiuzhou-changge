# 特展 V2 重构设计方案：山河永在 · 墨卷随行

> 目标：彻底废除“上一幕/下一幕 PPT 翻页”与“白板拍死地图”的割裂体验，打造 **A+B 融合形态**——**全屏连续舆图滚动长卷（Scrollytelling）+ 一键自动展卷播放**；内容密度坚持**克制精炼**（每段一两句抓人叙事 + 原典摘录，完整详述与出处收进就地轻展开），彻底对齐 `DESIGN.md` 的刻本舆图与宣纸长卷美学。

## 零、硬性边界
- **零后端 Schema 改动**：沿用 `SCHEMA_VERSION = 7` 及 `GET /api/v1/exhibitions`、`GET /api/v1/exhibitions/{id}` 契约。
- **零新增 npm 依赖**：纯 TypeScript + React 19 + MapLibre GL + 原生 Canvas 2D + CSS。
- **仓库规范（`AGENTS.md`）**：不新建或修改任何测试脚本/测试用例；不触碰 `compose.local.yaml`；不提交 `.local/`。

---

## 一、根治“像 PPT 且不流畅”的五大架构原则

1. **山河永不退场**：`App.tsx` 在 `exhibitionActive` 期间始终保持 `showTerritories={true}`，彻底废除 `<main key={scene.id}>` 整页卸载重挂与不透明米黄板子硬切。
2. **连续纸雾过渡（`.ex-veil`）**：在 `.map-stage`（`z-index: 1`）与 `.ex-scroll`（`z-index: 4`）之间放置 `position: fixed; inset: 0; z-index: 2; pointer-events: none;` 的半透宣纸薄雾层，由滚轮进度实时插值 `--veil-opacity` 与 `--veil-blur`（跨越幕界 `25vh` 平滑混合）：
   - `cover`: `opacity: 0.62, blur: 1.5px`（隐约透出 751 盛唐疆域与大河，呼应 `cover.css`）
   - `map`: `opacity: 0, blur: 0px`（完全清透）
   - `portraits`: `opacity: 0.56, blur: 2px`（绣像 `mix-blend-mode: multiply` 直接融于宣纸，山河轮廓在背后隐约呼吸）
   - `desk`: `opacity: 0.76, blur: 3px`（高对比易读的古籍校勘纸面）
   - `juxtapose (split)`: `opacity: 0.72, blur: 2.5px`（点击/切换「透视疆域」时平滑降至 `0.18, blur: 0px`）
   - `juxtapose (coda)`: `opacity: 0.80, blur: 3px`
3. **刻本舆图美学，零塑料框套框**：严格遵循 `DESIGN.md`：
   - 只用 `--paper` (`#eee4cd`) / `--sheet` (`#f6f0e2`) / `--sheet-strong` (`#fbf7ec`) / `--ink` (`#221c15`) / `--frame` (`#2b241b`) / `--rule` / `--rule-strong`。
   - **朱色 `--zhu` (`#b73a2a`) 严格克制**：只用于当前进度游标、当前年份高亮/印章、行军主进攻线与原典分歧划重点，绝不滥用做装饰边框与标签；按钮主色用 `--ink`，悬停转 `--zhu`（同 `.cover-enter`）。
   - 用**竖排 Heavy 宋体**、**文武边栏**、**鱼尾 `.eyebrow`**、**单线 `界行`** 取代四周黑框卡片与灰底药丸。
4. **修复 2×2 印章字序**：传统四字印自右向左竖读（参照 `Cover.tsx` `['长','九','歌','州']` 读作“九州长歌”）。新增 `sealOrder(text: string): string[]`：四字 `[a,b,c,d]` 重排为 `[c,a,d,b]`（如 `"安史之乱"` → `['之','安','乱','史']`）。`scene.sealChars` 已是印序（`['乱','安','唐','史']`），勿重复重排。
5. **消除 404 配乐主按钮**：从 `ExhibitionHall.tsx` 与 `CoverScene.tsx` 删除「配乐启幕」按钮。`audio.ts` 增加带模块级缓存的 `probeAudioAvailable(file: string): Promise<boolean>`（`HEAD /<file>`），仅在 `ExhibitionStage` 内静默探测一次；仅当 `res.ok` 为 `true` 时，右上角悬浮控制区才显示安静的 `乐` 小印。

---

## 二、时间轴与空间镜头编译：`apps/web/src/features/exhibition/timeline.ts`

零硬编码、通用适配任意特展。输入 `ExhibitionView`，为每一幕生成 `SceneBeatMeta`：
- `index`, `scene`, `act`, `displayYear`（用于顶部年份数字平滑滚跳）
- `mapYear`：疆域切片年份（`map` 幕取 `scene.year`；非 `map` 幕继承最近前一个 `map` 幕年份；首幕 `cover` 取第一个 `map` 幕年份；尾幕 `juxtapose` 若 `scene.year` 与前图不同则取 `scene.year`，如 `780`——避免相邻幕无意义反复重拉疆域）。
- `camera`: `{ bounds?: [number, number, number, number]; center?: [number, number]; zoom?: number; maxZoom?: number; key: string }`：
  - `map` 幕直接用 `scene.camera`；
  - 非 `map` 幕从 `scene.focusId` + `scene.objectIds`（及 `portraits.figures` / `desk.witnessIds`）解析有效 `Point` 足迹生成温和包裹框（最小跨度 ≥ `3.2° × 2.0°`，`maxZoom: 5.8`），若无点位则回退到最近邻 `map` 幕视野。
- `veil`: `{ opacity, blur }`（按上表）。
- `echoRoutes`: 连续 `map` 幕累计保留此前最多 3 条历史路线（淡墨虚线残影），直观呈现战局演进。
- `highlightPolities` / `dimOtherPolities`: 非 `map` 幕温和沿用最近 `map` 幕配置，避免政权色彩跳闪。
- `autoPlayMs`: `cover: 2800`；无路线 `map: 5800`；有路线 `map: 7800 + routes.length * 1400`；`portraits: 6200`；`desk: 7800`；`juxtapose(split): 6800`；`juxtapose(coda): 0`。

---

## 三、60fps 笔锋 Canvas 叠加层（`apps/web/src/features/map/theaterCanvas.ts`）与 `HistoryMap.tsx` 改造

1. **彻底删除旧路线循环**：删除 `HistoryMap.tsx` 中 `requestAnimationFrame` 每帧调用 `GeoJSONSource.setData()` 的行军线循环，以及 `mapStyle` 中不再使用的 `'theater-routes'` source 与 `theater-route-*` layers。
2. **挂载 Canvas 层**：在 `.map-stage` 内 `.map-canvas` 与 `.map-grain` 之间挂载 `<canvas className="theater-canvas" aria-hidden="true" />`（让纸纹也轻覆于墨线上），`position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;`。
3. **DPR 同步与零重渲染重绘**：
   - 在现有 `ResizeObserver` 中按 `dpr = Math.min(window.devicePixelRatio || 1, 2)` 同步画布像素尺寸；每帧重绘前 `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` 并 `clearRect`；宽高为 0 时直接返回。
   - 绑定 `map.on('render', draw)` 与 `map.on('move', draw)`，并通过外部 `theater.onRedrawReady` / `routeProgressRef` 允许 `ExhibitionStage` 在 `scroll` 回调中**零 React 重渲染**触发 `< 0.3ms` 即时重绘；卸载时严格 `map.off(...)` 与 `cancelAnimationFrame`。
4. **弧长均匀采样 + 笔锋绘制**：
   - `echoRoutes`：淡赭墨残影（`rgba(85, 74, 59, 0.22)`，宽 `1.6px`，虚线 `[5, 5]`，起止微点）。
   - 活跃 `routes`：多路线按 `order` 轻度错峰重叠推进；支持手动点击「重演墨线」触发 `1100ms` cubic-out 覆盖补间动画。
   - 极淡引导虚线（`globalAlpha: 0.09`）+ 墨晕底线（`lineWidth: 9, globalAlpha: 0.14`）+ 实心/虚线主笔锋（`lineWidth: 2.6, globalAlpha: 0.90`，`expedition`/`envoy` 用 `[6, 4]` 虚线）+ 起点空心宣纸印圈 + 途经点随笔尖掠过轻“钤”出现。
   - **随动笔锋箭头**：画在实时插值端点 `(tx, ty)` 上，按屏幕投影切线 `Math.atan2(ty - py, tx - px)` 旋转。
   - **抵达墨波**：当单条路线 `p >= 0.94` 时在终点画克制扩散同心墨环（`prefers-reduced-motion` 下直接显示完整线与静环）。
   - **Canvas 路线题字**：在曲线中点沿法线微偏移处用 `600 12px "Noto Serif SC"` 绘制，配 `rgba(246, 240, 226, 0.92)` 描边晕（`lineWidth: 4`），随 `p` 在 `0.42 → 0.62` 间淡入。
5. **地图直驱运镜（绕开 React 状态与 URL 往返抖动）**：
   - 扩展 `MapTheaterOverlay`：`camera?: { bounds?: [number, number, number, number]; center?: [number, number]; zoom?: number; maxZoom?: number; key: string }`、`cameraPadding`、`interactive?: boolean`、`routeProgressRef`、`echoRoutes`、`showPins?: boolean`、`onRedrawReady?: (fn: (() => void) | null) => void`。
   - 当 `theater.camera?.key` 变化且 `!theater.interactive` 时，直接在 `HistoryMap` 内用 `map.cameraForBounds` 计算目标镜头；短距微移用 `easeTo({ duration: 950, easing: cubicOut }, { atlasCamera: true })`，大跨度/缩放变化（`|dZoom| > 0.9` 或中心距离大）用 `flyTo({ duration: 1250, curve: 1.15 }, { atlasCamera: true })`；**绝不调用 `onCamera()`**。
   - `interactive === false` 时禁用 `scrollZoom`、`dragPan`、`doubleClickZoom`、`boxZoom`、`keyboard`；一旦切到 `interactive === true` 或 `theater === undefined`（退展）**必须全部恢复启用**。
6. **地图人物/城池标点（`.theater-pin`）**：
   - **严禁**对 MapLibre `Marker` 根元素写 CSS `transform` 动画；所有进出场淡入缩放与 hover 微抬必须写在内部 `<span class="theater-pin-inner">` 上。
   - 人物标点：`40px`（`primary` `48px`）圆形裁剪（`object-position: 50% 18%`），双线纸边环；城池/事件标点沿用 `.map-mark-seal` 刻本方印（`事` / `城`）；名称去掉方框，改为纯 `--sheet` 柔和 `text-shadow`。
   - 非 `map` 幕（`showPins === false`）温和淡出至 `opacity: 0; pointer-events: none`。

---

## 四、连续滚动剧场壳层与自动展卷（`ExhibitionStage.tsx`）

1. **连续 DOM 流**：一次渲染所有幕于 `<div ref={scrollRef} className="ex-scroll">`，绝不用 `key={scene.id}` 卸载。
2. **零重渲染 rAF 滚动驱动**：
   - 更新根 CSS 变量 `--scroll-p`（`0..1`）、`--veil-opacity`、`--veil-blur`（跨幕平滑插值）。
   - 仅在整数 `activeIndex` 变化时更新 React state，并节流 `~280ms` 调用 `onSyncScene(id)`（`replace = true`）。
   - 计算当前 `map` 幕 `localProgress`（自进入 `15%` 视口起至 `72%` 处映射 `0 → 1`），直接写入 `routeProgressRef.current`、触发 `canvasRedraw()`，并更新该幕 DOM 上的 `--route-p` CSS 变量。
   - 维护每幕的 `is-visible` / `is-active` / `is-past` 类名。
3. **桌面端“可滚动 + 地图标点随时直点”机制**：
   - `!mobile && !mapExplore` 时：`.ex-scroll` 设为 `pointer-events: none; scrollbar-width: none;`，仅实体交互/文本区块 `pointer-events: auto;`——地图空白处的所有人物头像/城池/政权标签**随时可直接悬停与点击开卷宗**。
   - 在 `window` 注册非被动 `wheel` 监听：若 `hasFolio || tocOpen || mapExplore || e.ctrlKey || e.metaKey` 直接放行；若目标位于带真实内部滚动且未触顶/底的容器则放行；否则 `preventDefault()` 并把归一化 `deltaY`（兼容 `deltaMode` 0/1/2）累加至 `scrollRef.scrollTop`，同时暂停自动播放。
   - 移动端（`mobile && !mapExplore`）：`.ex-scroll` 保持 `pointer-events: auto; -webkit-overflow-scrolling: touch;`。
   - `mapExplore === true` 时：地图恢复自由拖拽缩放，`.ex-scroll` 淡出不可点，顶部中央浮现极简纸签条 `自由浏览舆图 · 点击标点查卷宗 [ 回到长卷 ]`（`Esc` 亦可退出）。
4. **极简悬浮 HUD**：
   - **左上**：纸雾晕底的 `‹ 退展` + 剧名与当前分卷名（首幕淡隐）。
   - **右上**：`EB Garamond` 平滑滚跳年份数字（`tabular-nums lining-nums`，跨幕 `420ms` rAF 逐年递增/递减）+ 竖排小号纪年标签 + `▶ 展卷 / ❚❚ 暂停`（带 SVG 环形进度指示；播放时轻露 `1× / 1.5×` 切换）+ `目录` +（仅当音频探测成功）`乐`。
   - **右侧竖向刻本卷轴刻度尺（`.ex-spine`，桌面端）**：细墨竖线 + 16 道按分卷分组的细刻度（案桌幕缀赭色小菱形）+ 连续朱色游标 + 悬停题名年签，支持点击跳转与垂直拖拽搓动。
   - **移动端**：顶部 `2px` 朱色极细进度线 + 底部轻巧悬浮胶囊条（`▶` | `年份 · 幕名` | `目录`）。
5. **一键自动展卷播放引擎**：
   - `rAF` 平滑推进 `scrollRef.scrollTop`，按各幕 `autoPlayMs / speed` 分配节奏，`coda` 自动停住。
   - 任何手动滚轮、触摸、拖拽刻度尺、方向键/`Esc`、翻转案桌卡、切案宗栏签、开启自由看图、打开卷宗均**立刻温和暂停**。
   - 键盘支持：`↓`/`→`/`PageDown` 下一幕，`↑`/`←`/`PageUp` 上一幕，`P` 或 `Space`（非按钮焦点）播放/暂停，`Esc` 逐层关闭。
   - 深链恢复：初始带 `?scene=<id>` 时自动 `scrollTop` 定位到该幕。

---

## 五、特展大厅与五种景别视觉重构

1. **`ExhibitionHall.tsx`（特展大厅）**：
   - 单展采用 `.cover-book` 同源双线版框：左栏竖排 Heavy 宋体剧名（按 `：` 拆为主/副竖列）+ `sealOrder(theme.sealText)` 朱印 + 竖排时代签；右栏用 `界行` 分隔年份跨度（大号 `EB Garamond` 墨色）、鱼尾体裁栏名、楷体核心问题、宋体简介、6 张严格 `3:4` 文武边栏 `multiply` 绣像、简洁分卷提纲，底部操作为 `展卷观展 →` 与 `自动播放 ▶`（无 404 配乐按钮，独立 `.ex-cta` 样式，绝不继承 `.button` 的 `text-indent: 0.3em`）。
   - 多展沿用 `culture.css` `.plates` 风格。
2. **`CoverScene.tsx`（引首）**：
   - `min-height: 100dvh` **无外框**铺在半透 751 盛唐舆图之上：竖排 Heavy 宋体主/副题名（手机端切横排）+ `RedSeal` + 竖排引题 + 楷体 `lead` 与单句核心问句 + 6 张小号 `3:4` `multiply` 绣像 + `向下展卷 ↓` / `自动播放 ▶` + 底部轻盈滚动提示。
3. **`MapScene.tsx`（舆图沙盘）**：
   - 外层高度：有路线 `150dvh`、无路线 `105dvh`；内层 `position: sticky; top: 0; height: 100dvh;`（`.ex-scroll` 到 sticky 元素间绝不用 `overflow: hidden`，如需裁切用 `overflow: clip`）。
   - 叙述栏贴左或贴右（`width: min(352px, 34vw)`，把 ≥65% 画面让给活地图），半透纸雾软栏（`rgba(246, 240, 226, 0.86); backdrop-filter: blur(6px);` + 单侧 `2px solid var(--frame)` 边线）。
   - 内容克制：鱼尾栏名与纪年 + Heavy 宋体题名 + 楷体 `lead` + 精炼 `text` +（有路线时）`var(--route-p)` 细进度线 + 无框对象小签 + `自由看图 · 重演墨线 · 所据 N 条`。
4. **`PortraitsScene.tsx`（绣像 · 群像 / 对峙）**——彻底根治头像裁成 132px 细长条 Bug：
   - **严禁使用 `<Portrait size="fill" />`**（避开 `pages.css` `.portrait-fill { max-width: 132px }` 污染）。改用专用 `.ex-portrait`（`aspect-ratio: 3/4`、显式 `width: clamp(...)`：`ensemble` `112–152px`、`triad` `132–172px`、`duel` `156–198px`、`solo` `210px`，文武边栏双墨线，`mix-blend-mode: multiply`，`object-fit: cover; object-position: 50% 18%`；**绝不水平镜像翻转画像**，守住 `右衽` 规范）。
   - `duel`：左右面对面横向舞台 + 中央精致 SVG 墨线张力轴与冲突签（点击展开主张）。
   - `ensemble` / `triad`：开放式画廊，仅以细竖线 `界行` 分栏，零卡片外框；悬停人物或点张力签时高亮关联人物、其余温和淡化。
   - 整幕高度控制在 `1440×900` 单屏内完整呈现、无溢出；完整 `scene.text` 与 `所据 N 条记载` 收于底部折叠 `详述与出处`。
5. **`DeskScene.tsx`（史料案桌 · 朱批校勘）**：
   - 开放式双线刻本跨页（上下 `2px solid var(--frame)` 套内细线），以细 `界行` 分栏（2/3/2×2）。案宗切换用 `.tabs` 下划线栏签。
   - **真 3D 流畅翻页**：`perspective: 1100px`，`.ex-desk-flipper { display: grid; transform-style: preserve-3d; transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1); }`，正反两面共享 `grid-area: 1 / 1; backface-visibility: hidden;`，高度自动取较长一面、绝不跳动或裁切（`prefers-reduced-motion` 下平滑淡切）。翻卡自动暂停自动播放。
   - 底部：小号 `3:4` 证人头像条 + 折叠 `编者按 · 展开详述`。移动端保留顶部「分歧速览条」+ `scroll-snap` 横滑与圆点。
6. **`JuxtaposeScene.tsx`（盛衰两照 & 尾声）**：
   - `split`：左右双栏由中央竖向 `界行` 分隔，顶部内置**实时底图对照切换器**（`[ 751 盛唐疆域 ]` / `[ 780 战后疆域 ]` + `透视疆域` 开关）；可比数值指标配比例细条，点击展开主张。
   - `coda`：安静疏朗的刻本「跋」页——居中诗意题名、朱印、楷体 `synthesis`、精炼 `text`、2×2 `界行` 分栏延伸入口、`重展全卷 ↑` 与 `退展入图`。

---

## 六、E5 数据修复
- `.local/collection/exhibition-anshi-e5/bundle.json`：修复 `scene-02-empire-751` 中 `label: "营州"` 的 pin，`objectId` 从 `"tx-person-geluofeng"` 改为 `"tx-place-yingzhou"`（并确认 `"tx-place-yingzhou"` 在该幕 `objectIds` 中），递增 `revision` 至 `2` 并更新 `revisionNote`。
