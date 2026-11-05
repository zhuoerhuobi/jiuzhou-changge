# 九州长歌

**可追溯的中国历史数字图谱。** 沿时间、山河、人物与文明探索历史，每项结论都应能回到证据。

当前已实现 **历史疆域地图**：拖动时间轴查看各时期国家、政权和势力的范围变化，点击色块查看该版疆域的年代与出处。左侧列表跟随地图视野，也可搜索全球政权和历史地名。疆域使用 Cliopatria v0.2.1，地点来自 CHGIS；Natural Earth 提供自然地理底图，无需地图服务密钥。

## 本地启动

环境：Node.js 22.12+（项目固定 22.22.0）、npm、Python 3.12、uv。Python 依赖由 uv 管理，前端依赖由根 npm workspace 管理。

```sh
npm ci
uv sync --project apps/api --frozen --python 3.12
```

两个终端分别启动：

```sh
# 终端一：API
npm run dev:api
```

```sh
# 终端二：网页
npm run dev
```

打开 <http://127.0.0.1:5173>。接口文档在 <http://127.0.0.1:8000/docs>。网页通过同源 `/api` 代理访问后端；API 未启动或不可用时页面显示错误并支持重试。

生产预览先运行 `npm run build`，再运行 `npm run preview`，地址固定为 <http://127.0.0.1:4318>（API 也需保持运行）。本项目使用独立预览端口，避免其他本地项目在通用 4173 端口注册的离线缓存覆盖页面。

地图的年份、选中对象、检索词和视角保存在 URL，刷新和前进后退可恢复。疆域按源记录的有效年份切换，覆盖前 3400 年至 1912 年的已收录政权；没有把静态疆域做形状插值。地点可单独开关，底图是现代自然地理参考。

## 地图数据

- `data/atlas/places.json`：供 API 读取的地点记录与数据集信息。
- `data/atlas/raw/`：本次 CHGIS API 原始响应，便于重新处理。
- `data/territories/territories.geojson.gz`：全球政权的带有效年份多边形；`index.json` 提供变化年与朝代入口。
- `data/territories/names-zh.json`、`name-overrides.json`：中文名称与必要的名称消歧，原始名称随记录保留。
- `apps/web/public/atlas/`：本地自然地理底图，来源版本记录在 `sources.json`。

需要重建数据时运行以下程序；已有原始响应和底图缓存会复用：

```sh
python3 scripts/import_chgis.py
python3 scripts/build_basemap.py
uv run scripts/import_territories.py
```

可用 `uv run scripts/update_territory_names.py` 从原引用文章的中文链接更新译名，再重建疆域数据。疆域导入保留来源时期与字段，按 0.02° 简化几何并保留拓扑；原包缓存于 `.local/cliopatria/`，版本与校验信息记录在 `provenance.json`。

页面使用本地保存的数据，不随浏览请求外部历史数据库。疆域按年请求，前后端缓存时间帧；服务器启用压缩。源数据的记录年代表示该版几何适用范围，不等同于政权完整存续年表；具体覆盖可从来源展开查看。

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

当前 API 不依赖数据库，尚未建立表或迁移。Compose 的本地数据库凭据仅用于开发，正式部署需另行配置。以上容器入口须在 Docker 服务可用时验证，不代表已完成线上部署。

## 目录与约定

```text
apps/web/          React + TypeScript + MapLibre 历史地图
apps/api/          FastAPI 地点数据 API 与历史数据契约
data/atlas/        地点数据集与原始响应
data/territories/  全球历史疆域与变化索引
data/sources.json  来源登记
scripts/          地点、疆域导入及底图构建
.github/workflows/ 构建和静态检查
compose.yaml      网页、API 与可选 PostGIS 存储
```

- [PROJECT.md](PROJECT.md)：目标、边界、当前状态与 M0–M5 里程碑。
- [DATA_POLICY.md](DATA_POLICY.md)：证据、不确定性、授权与 AI 使用边界。
- [SCHEMA.md](SCHEMA.md)：核心对象、时间规则与当前 API。
- [AGENTS.md](AGENTS.md)：后续协作与代码修改约定。

项目代码和历史资料的许可分别处理；当前未授予开源许可证，第三方资料保留各自权利。不要把未经许可的全文、扫描件、个人材料或密钥提交到仓库。
