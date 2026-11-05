# 九州长歌

**可追溯的中国历史数字图谱。** 沿时间、山河、人物与文明探索历史，每项结论都应能回到证据。

当前为 **M0 工程骨架**：六板块入口和共享探索状态可用；来源登记为空，历史内容尚未收录。数据库、内容审核、地图图层和 AI 导览尚未接入。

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

页面选择的板块、时期和检索词保存在 URL，刷新和前进后退可恢复。目前条件仅保存为探索状态，尚无历史数据查询能力。检索词会出现在地址栏，不应输入私密资料。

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
apps/web/          React + TypeScript + Vite 探索工作台
apps/api/          FastAPI 元数据 API 与历史数据契约
data/sources.json  受版本管理的来源登记，初始为空
.github/workflows/ 构建和静态检查
compose.yaml      网页、API 与可选 PostGIS 存储
```

- [PROJECT.md](PROJECT.md)：目标、边界、当前状态与 M0–M5 里程碑。
- [DATA_POLICY.md](DATA_POLICY.md)：证据、不确定性、授权与 AI 使用边界。
- [SCHEMA.md](SCHEMA.md)：核心对象、时间规则与当前 API。
- [AGENTS.md](AGENTS.md)：后续协作与代码修改约定。

项目代码和历史资料的许可分别处理；当前未授予开源许可证，第三方资料保留各自权利。不要把未经许可的全文、扫描件、个人材料或密钥提交到仓库。
