# 九州长歌

**可追溯的中国历史数字图谱。** 沿时间、山河、人物与文明探索中国历史，每一条陈述都能回到出处。

## 现在能做什么

打开一张纸本风格的中国及周边历史地图，拖动底部的时间脊，从史前走到 1912 年。

- **地图**：分裂时期看各政权的疆域，统一时期放大看州、路、省、府、郡、县。疆域来自 Cliopatria，内部区划与地名来自 CHGIS，底图用 Natural Earth。
- **此刻签**：左上角的小签写着这一年的干支和并立政权，本库没有疆域记录的政权用空心标出。点开可看本年事件、视野内的政权与区划。
- **卷宗**：点任何政权、地点、人物或事件，右侧打开卷宗，分概要、关系、证据三栏。说法不同时并列，不替读者裁定。
- **透镜**：顶栏可在地图之外切换年表、关系、史料、文明，年份和焦点保持不变。年表按年列出带年代的记录；关系以一位人物为中心，列出人物之间带出处的关系；史料按书和卷次浏览引用位置，“异说”栏把不同记载并列；文明是制度与生活专题，数字注明单位、年代与口径；目录按时期列出本库收了什么、没收什么，以及所据材料和已知缺口。
- **导览**：顶栏“导览”逐步走过“从红巾到洪武”九个时点，每一步设定年份与焦点，并列出所据记载。
- **秦与楚汉之际（前221—前202）**：依《史记》收录 12 个事件、19 位人物和张楚、楚怀王心等政权，主张标到篇和段落。这是 M3 按时期铺开的第一批。
- **三国（184—280）**：依《三国志》，参《后汉书》《晋书》，收录 12 个事件、30 位人物和魏、蜀、吴等五个政权；裴松之注引他书的说法标为转引。
- **两晋十六国（266—420）**：依《晋书》，收录 12 个事件、两晋十五位皇帝与十六国二十三位主要君主；帝纪与载记纪年不合处各条并列。
- **南北朝（420—589）**：依南朝四书与《魏书》《北齐书》《周书》，参《北史》，收录 12 个事件、九个主要政权的六十位君主；并立与废立不强排成单线。
- **五代十国（907—979）**：以《新五代史》为主，收录 12 个事件、五代十四位君主与十国各国主要君主；各国君主之间有后继关系。
- **元末明初样板（1351—1398）**：15 个事件、25 位人物、8 个政权，以及黄册与里甲、军户与卫所两个专题，主张都标到《明史》《元史》等的卷次。地图上有事件印记，时间脊放大后有事件刻度。专题与导览的叙述由 AI 依已收录的记载整理，页面上标“AI 整理”。

疆域是来源概图，没有逐段复原；地图上的空白不表示无人管辖。

## 本地启动

需要 Node.js 22.12+（项目固定 22.22.0）、npm、Python 3.12 和 uv。

```bash
npm ci
```

```bash
uv sync --project apps/api --frozen --python 3.12
```

```bash
uv run scripts/import_china_divisions.py
```

```bash
npm run import:knowledge
```

- 第三条导入内部区划，需要系统有 `bsdtar` 或支持 RAR 的 `tar`。边界包和生成的几何放在 `.local/`，不进仓库。
- 第四条从仓库里的资料建立知识查询库 `.local/knowledge.sqlite3`，不联网，输入没变时不重建。没有导入区划时也能运行，只是知识库里不含区划。可用 `KNOWLEDGE_DB_PATH` 换位置。

然后在两个终端分别启动 API 和网页：

```bash
npm run dev:api
```

```bash
npm run dev
```

打开 <http://127.0.0.1:5173>。组件样张在 <http://127.0.0.1:5173/?view=design>，接口文档在 <http://127.0.0.1:8000/docs>。

生产预览先 `npm run build` 再 `npm run preview`，地址是 <http://127.0.0.1:4318>，API 也要保持运行。用独立端口是为了避开其他项目在 4173 端口留下的离线缓存。

年份、焦点对象、检索词和地图视角都写在网址里，可以分享，刷新和前进后退都能恢复。

## 数据

| 位置 | 内容 |
| --- | --- |
| `data/territories/` | 中国及周边政权的分年疆域（Cliopatria 子集）、中文名、勘正分期与撤下规则 |
| `data/china-divisions/` | 内部区划的索引与来源；几何在 `.local/` |
| `data/atlas/` | CHGIS 地名记录与原始响应 |
| `data/knowledge/` | 知识资料包：元末明初样板及其 CHGIS 原始响应，以及黄册里甲、卫所两个专题的资料 |
| `data/chronology.json` | 时间脊用的历代年表 |
| `data/periods.json` | 时期目录的说明：每个时期的概要、收录范围与已知缺口 |
| `data/object-types.json` | 对象类型与关系类型登记表 |
| `data/sources.json` | 来源登记 |
| `apps/web/public/atlas/` | 自然地理底图与淡色地势瓦片 |

区划覆盖并不均匀。1820 年有 26 个省级、318 个府级区域；1911 年有 18 个省级、267 个府级、1,499 个县级区域。更早的连续资料主要在华南和东南，例如 250 年有 25 个郡级区域，950 年有 96 个府州区域。1820 年的省界源包读不全，省级范围由同年府界按隶属合并而成。

重建地图数据（已有的原始响应和底图缓存会复用）：

```bash
python3 scripts/import_chgis.py
```

```bash
python3 scripts/build_basemap.py
```

```bash
uv run scripts/build_relief.py
```

```bash
uv run scripts/import_territories.py
```

```bash
uv run scripts/import_china_divisions.py
```

译名用 `uv run scripts/update_territory_names.py` 更新，再重建疆域。

几点处理原则：

- 页面只读本地保存的数据，浏览时不请求外部历史数据库。
- 疆域的记录年代不等于政权的存续年代。勘正只收窄明显越界的适用期，不用邻年或前后朝的地图补画缺图。
- 联盟、时期汇总图和明显异常的记录不当作疆域显示。
- 缺图的年份会提示。

## 检查

```bash
npm run check
```

```bash
npm run build
```

```bash
docker compose config --quiet
```

`check` 做 TypeScript 类型检查、Python 静态检查和字节码编译；`build` 生成 `apps/web/dist/`。GitHub Actions 跑同样的检查。项目没有自动化测试。

## 容器

```bash
docker compose up --build
```

打开 <http://127.0.0.1:8080>，Nginx 提供网页并代理 API，API 容器启动时从挂载的资料重建知识库。端口等配置见 `.env.example`，默认只监听本机。

PostgreSQL/PostGIS 预留给下一阶段，可单独启动，但还没有建表或接入：

```bash
docker compose --profile storage up -d db
```

Compose 里的数据库凭据只用于本地开发。容器入口需要在有 Docker 的机器上验证，项目尚未部署上线。

## 目录

```text
apps/web/             React + TypeScript + MapLibre 前端（字体自托管）
apps/api/             FastAPI：地图接口、知识接口、模型、导入与查询索引
data/                 地图、区划、知识资料包、年表与来源登记
scripts/              地名、疆域、区划导入与底图构建
docs/plans/           分阶段的技术方案
.github/workflows/    构建与静态检查
compose.yaml          网页、API 与可选的 PostGIS
```

- [PROJECT.md](PROJECT.md)：目标、边界、当前状态与里程碑
- [DATA_POLICY.md](DATA_POLICY.md)：证据、不确定性、授权与 AI 的使用边界
- [SCHEMA.md](SCHEMA.md)：对象模型、时间规则与接口
- [DESIGN.md](DESIGN.md)：界面与交互规范
- [AGENTS.md](AGENTS.md)：协作约定

代码与历史资料分别授权。项目暂未采用开源许可证，第三方资料保留各自的权利。不要把未经许可的全文、扫描件、个人材料或密钥提交到仓库。
