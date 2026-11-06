# 九州长歌

**可追溯的中国历史数字图谱。** 沿时间、山河、人物与文明探索历史，每项结论都应能回到证据。

当前已实现 **中国及周边历史地图**，界面为纸本风格的探索工作台：左侧"此刻"列出这一年、这片视野里的政权与区划，右侧卷宗展示选中对象的分期、疆域版本与出处，底部时间脊按中国主要王朝与分裂时期分别切分，另以条带展示并立政权。地图上分裂时期看政权与势力，统一时期继续展开内部州、路、省、府、郡、县等区划。疆域色块与内部分界分别显示，随年份变化；可搜索、点选并查看原始出处。疆域采用 Cliopatria 的区域子集，内部区划和地点来自 CHGIS；Natural Earth 提供自然地理参考底图。疆域仍是来源概图，尚未逐段复原，不能视为全历史精确疆界。

## 本地启动

环境：Node.js 22.12+（项目固定 22.22.0）、npm、Python 3.12、uv。Python 依赖由 uv 管理，前端依赖由根 npm workspace 管理。

```sh
npm ci
uv sync --project apps/api --frozen --python 3.12
uv run scripts/import_china_divisions.py
npm run import:knowledge
```

内部区划首次使用需运行上面的导入命令；需系统具备 `bsdtar` 或支持 RAR 的 `tar`。边界包和生成几何保存在 `.local/`，不随 Git 仓库或镜像分发，后续运行复用本地缓存。

`import:knowledge` 从已保存的疆域、区划和地名资料建立统一知识查询库 `.local/knowledge.sqlite3`，不联网；若本地区划几何未导入，会明确记录未包含该层。输入未变时不重建。更新源资料后重新运行此命令，再启动 API。可用 `KNOWLEDGE_DB_PATH` 指定查询库位置。

统一接口提供稳定对象、分期名称、空间足迹、材料记载主张、带出处的关系和 `Claim → Evidence → Edition → Source` 追溯链。地图记录的 `objectId` 可直接用于对象卷宗查询；没有把地图覆盖区间当作对象完整存续时间。当前只导入已有政权、区划和地点，不包含人物、事件或自动生成的历史叙述。

两个终端分别启动：

```sh
# 终端一：API
npm run dev:api
```

```sh
# 终端二：网页
npm run dev
```

打开 <http://127.0.0.1:5173>，组件样例页为 <http://127.0.0.1:5173/?view=design>。接口文档在 <http://127.0.0.1:8000/docs>。网页通过同源 `/api` 代理访问后端；API 未启动或不可用时页面显示错误并支持重试。

生产预览先运行 `npm run build`，再运行 `npm run preview`，地址固定为 <http://127.0.0.1:4318>（API 也需保持运行）。本项目使用独立预览端口，避免其他本地项目在通用 4173 端口注册的离线缓存覆盖页面。

地图的年份、选中对象、检索词和视角保存在 URL，刷新和前进后退可恢复。展示窗口为中国及直接周边，不提供世界视角；疆域按源记录与勘正后的有效年份切换。内部区划默认开启，放大后逐级显示更细边界和名称。

1820 年可查看 26 个省级范围和 318 个府级区域；1911 年有 18 个省级、267 个府级、1,499 个县级区域。较早时期的连续州郡资料主要覆盖华南、东南部分区域，例如 250 年有 3 个上级区划和 25 个郡级区域，950 年有 22 个上级区划和 96 个府州区域；不代表这些时期已全国完整覆盖。1820 省界源包无法完整读取，省级范围按同年府界原 `LEV1_CH` 隶属合并，来源说明随记录保留。

## 地图数据

- `data/atlas/places.json`：供 API 读取的地点记录与数据集信息。
- `data/atlas/raw/`：本次 CHGIS API 原始响应，便于重新处理。
- `data/territories/territories.geojson.gz`：中国及周边政权的带有效年份多边形；`index.json` 提供区域范围、变化年与朝代入口。
- `data/china-divisions/`：历史内部分区的公开索引与来源元数据；实际几何在 `.local/china-divisions/divisions.geojson.gz`。
- `data/territories/names-zh.json`、`name-overrides.json`：中文名称与必要的名称消歧，原始名称随记录保留。
- `data/territories/calibration.json`：区域收录范围、带依据的政权分期及存疑记录撤下规则；重建时自动应用，逐条处理结果保存在 `provenance.json`。
- `apps/web/public/atlas/`：本地自然地理底图，来源版本记录在 `sources.json`；`relief/` 为淡色地势瓦片，由公开高程数据生成，来源记录在 `relief/source.json`。
- `data/object-types.json`：对象类型与关系类型登记表；`data/chronology.json`：时间脊使用的历代年表，带来源与核对说明。

需要重建数据时运行以下程序；已有原始响应和底图缓存会复用：

```sh
python3 scripts/import_chgis.py
python3 scripts/build_basemap.py
uv run scripts/build_relief.py
uv run scripts/import_territories.py
uv run scripts/import_china_divisions.py
```

可用 `uv run scripts/update_territory_names.py` 更新译名，再重建疆域数据。疆域仅取研究区域，几何简化降至 0.003°，边线单独从原边界提取，避免把区域裁剪框画成国界。CHGIS 原始坐标系转换为 WGS84，同年同级有截面数据时优先使用截面，1820/1911 的截面不套用到其他年份。

页面使用本地保存的数据，不随浏览请求外部历史数据库。疆域按年请求，前后端缓存时间帧；服务器启用压缩。源数据的记录年代不等同于政权完整存续年表；勘正只收窄明显越界的适用期，不用前朝、后朝或邻年地图补绘缺图。两晋、两汉、后金与清等名称按期区分；联盟、时期汇总图和明显异常的记录不作为领土展示。缺少南唐早期、后周多数年份、宋元明部分交替年份等疆域时会显示缺图提示，空白处不表示无人管辖。

## 常用检查

```sh
npm run check
npm run build
docker compose config --quiet
```

`check` 执行 TypeScript 检查、Python 静态检查和字节码编译；`build` 生成前端 `apps/web/dist/`。GitHub Actions 使用锁文件执行这些检查。不包含自动化测试或测试脚本。

## 容器入口

Docker 服务启动后：

```sh
docker compose up --build
```

打开 <http://127.0.0.1:8080>，Nginx 提供网页并代理 API。端口和本地数据库配置见 `.env.example`，需要自定义时复制为 `.env`。默认仅监听本机回环地址。

PostgreSQL/PostGIS 作为下一阶段的存储预留，通过可选 profile 单独启动：

```sh
docker compose --profile storage up -d db
```

地图图层继续读版本化文件，统一知识接口使用可重建的 SQLite 查询库；尚未接入 PostgreSQL/PostGIS，未建立其表或迁移。API 容器启动时从挂载的资料重建查询库。Compose 的本地数据库凭据仅用于开发，正式部署需另行配置。以上容器入口须在 Docker 服务可用时验证，不代表已完成线上部署。

## 目录与约定

```text
apps/web/          React + TypeScript + MapLibre 探索工作台（字体自托管）
apps/api/          FastAPI 地图与统一知识 API、模型、资料导入和查询索引
data/atlas/        地点数据集与原始响应
data/territories/  中国及周边历史疆域与变化索引
data/china-divisions/ 历史内部区划索引（几何在.local）
data/sources.json  来源登记
scripts/          地点、疆域导入及底图构建
.github/workflows/ 构建和静态检查
compose.yaml      网页、API 与可选 PostGIS 存储
```

- [PROJECT.md](PROJECT.md)：目标、边界、当前状态与 M0–M5 里程碑。
- [DATA_POLICY.md](DATA_POLICY.md)：证据、不确定性、授权与 AI 使用边界。
- [SCHEMA.md](SCHEMA.md)：对象模型、时间规则与当前 API。
- [DESIGN.md](DESIGN.md)：界面布局、视觉 Token、地图与时间脊的设计规范。
- [AGENTS.md](AGENTS.md)：后续协作与代码修改约定。

项目代码和历史资料的许可分别处理；当前未授予开源许可证，第三方资料保留各自权利。不要把未经许可的全文、扫描件、个人材料或密钥提交到仓库。
