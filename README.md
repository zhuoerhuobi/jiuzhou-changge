# 九州长歌

**可追溯的中国历史数字图谱。** 沿时间、山河、人物与文明探索历史，每项结论都应能回到证据。

当前已实现 **历史地名地图**：CHGIS 真实地点记录与年份联动，可搜索、缩放、点击地点查看存续年份及原始记录。地图使用本地 Natural Earth 陆地、河流和湖泊底图，无需地图服务密钥。当前数据按代表年份和行政类别选取，范围说明可在地图的数据来源中查看。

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

地图的年份、选中地点、检索词和视角保存在 URL，刷新和前进后退可恢复。时间筛选使用每条地点记录的起讫年；底图是现代自然地理参考，当前不含历史疆域与古河道复原。

## 地图数据

- `data/atlas/places.json`：供 API 读取的地点记录与数据集信息。
- `data/atlas/raw/`：本次 CHGIS API 原始响应，便于重新处理。
- `apps/web/public/atlas/`：本地自然地理底图，来源版本记录在 `sources.json`。

需要重建数据时运行以下程序；已有原始响应和底图缓存会复用：

```sh
python3 scripts/import_chgis.py
python3 scripts/build_basemap.py
```

导入保留 CHGIS 原始 ID、坐标、年份和来源链接；不会触发逐条审批。页面读取已经保存的数据，不随每次浏览请求外部 CHGIS 服务。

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
data/sources.json  来源登记
scripts/          地点导入与自然地理底图构建
.github/workflows/ 构建和静态检查
compose.yaml      网页、API 与可选 PostGIS 存储
```

- [PROJECT.md](PROJECT.md)：目标、边界、当前状态与 M0–M5 里程碑。
- [DATA_POLICY.md](DATA_POLICY.md)：证据、不确定性、授权与 AI 使用边界。
- [SCHEMA.md](SCHEMA.md)：核心对象、时间规则与当前 API。
- [AGENTS.md](AGENTS.md)：后续协作与代码修改约定。

项目代码和历史资料的许可分别处理；当前未授予开源许可证，第三方资料保留各自权利。不要把未经许可的全文、扫描件、个人材料或密钥提交到仓库。
