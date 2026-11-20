# 唐代第二轮：完成记录与交接

第二轮 44 个队列项已于 2026-11-16 完成，最后一次读回的正式库 `contentRevision` 为 58；当时的进度和各组收据见 `data/collection-plans/tang-round2-remaining.json`。后续使用前应读取当前库状态，不重跑已完成队列或试采包。继续采集时以最新 `main` 为起点，按当前对象和来源范围读取 [采集方法](../collection-tools.md) 及有关计划；`workflows/collection/tang-round2-dual.json` 已按新方法调整，不强制读取旧计划全文。

试采十人已通过主应用以 zehb 正式导入，job `3db2d268-9ffb-48fb-a415-01e059a7372b`：新增 82、更新 17、跳过 0，contentRevision 6→7；包括 37 条新主张、44 条证据、1 条关系及 7 条已有主张补时间，已逐人读回。不要再导入该试采包。其记录见 `docs/collection-runs/tang-pilot-10.md` 和 `data/knowledge-candidates/tang-pilot-10.run.json`；历史报告中的“未导入”是当时状态。试采十人后续只做清单所列核对，李承乾仅三条带年，其中两条是同一封爵异文；数量不代表材料穷尽。

历史基线 `.local/collection/tang-round2/base.json` 是 2026-11-15 21:15:50（北京时间）的正式库只读快照，revision 7，SHA-256 `760fa283cf3d37fa74d97d6494738dea41d35689c2702a7e0624006fb241f062`，9,335 对象；对应 `baseline-receipt.json`。它仅供追溯，不是后续采集的当前基线。Git 中的旧资料文件与正式 SQLite 是不同状态，不能把仓库旧包整库 ingest 到正式库。

上述现有快照及下述凭据位于此工作区的 `.local/collection/`，不随 Git 合并。新批次产物也放在此工作区。

## 后续采集

采集者围绕对象读取选定可信来源的相关段落，合编概要、经历和关系；复用或新增现有模型所需的少量主张，新主张通常一条证据即可。采集者自查对象身份、关键时间与来源，复核按需要抽查，不强制每条记录由独立角色重读。对象概要、来源关联和模型约束以 [采集方法](../collection-tools.md) 为准。

每批可沿用最多十个主对象；按用户要求可复用已有角色并行准备两组，导入前检查最新预览与相关冲突。清单中同一对象按 ID 去重；材料不足如实记录，不凑数。

## 顺序与恢复

第二轮队列已无待执行项。后续任务按其当前计划选择对象；各批保留来源、候选、检查与导入读回结果，更新对应进度。恢复时先核对相关收据和正式库状态，不重跑已完成批次。

`tx-dianzhi-text` 四组及 `tx-geo2` 七组的结果与缺口已记在清单和各组收据中。部分 CBDB 在线查询受限，相关组使用官方固定版并保留版本限制；跨文件地点与无坐标项也已交接。各批可继续复用 `scripts.collect.snapshot/lookup/fetch/passages/tasks/assemble/check`；空包记录缺口，不上传。

## 正式环境与发布

NAS：`192.168.31.10:22`，用户 zehb，项目 `/home/zehb/Projects/jiuzhou-changge`，正式库 `/volume1/docker/JiuzhouChangge/storage/knowledge.sqlite3`；应用入口 `http://192.168.31.10:18088`。SSH 优先使用本机 `~/.ssh/config` 别名与密钥登录；无密钥配置时，当前 Windows 用户可用本机 DPAPI PSCredential：`.local/collection/access/nas-credential.xml` 和 `.local/collection/access/app-credential.xml`，用 PowerShell `Import-Clixml` 读取，在进程内用 `GetNetworkCredential().Password` 进行 SSH 和应用登录，不打印、不写入仓库。若受限于本地免密开关，可通过进程内凭据使用 Python Paramiko。凭据仅此 Windows 用户可解密，不需要记忆明文。

应用登录可用 PowerShell 的 `$login = Invoke-RestMethod -Method Post -Uri http://192.168.31.10:18088/api/v1/session -ContentType application/json -Body $body -SessionVariable session`，JSON body 的 `username` 和 `password` 从 `Import-Clixml` 的 PSCredential 在进程内取得。后续写请求同时带 `-WebSession $session` 和 `-Headers @{'X-CSRF-Token'=$login.csrfToken}`，这是现有接口要求：`POST /api/v1/imports` multipart 表单字段 `file` 上传候选，`POST /api/v1/imports/{id}/preview` 提交所选 `overwrite`，`POST /api/v1/imports/{id}/commit` 传最新预览 token；具体结构以 `apps/api/jiuzhou_api/imports.py` 和应用界面为准。

快照使用正式 SQLite 的只读事务及正常 WAL，不复制单独数据库文件；可通过 NAS 当前运行版本的 `jiuzhou-changge-api:<APP_VERSION>` 镜像（标签见 `/volume1/docker/JiuzhouChangge/.env`）一次性运行采集工具（项目只读、storage 只读、输出目录可写，`PYTHONPATH=/app/apps/api`），或在已有 uv 环境运行。导入使用主应用既有登录、候选上传、预检、冲突比较和确认流程；不得直接 SQL 替换。导入后记录 job、增改跳过数和 revision，并从应用读回本批对象及概述、关系等改动。不要重跑整个正式 ingest。
