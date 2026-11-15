# 唐代第二轮：新会话交接

继续使用工作区 `D:\projects\.codex-worktrees\jiuzhou-tang-pilot`；以最新 `main` 代码为起点，每批新建工作分支。先读本页、`workflows/collection/tang-round2-dual.json`、`data/collection-plans/tang-round2-remaining.json`、`docs/plans/tang-round2.md` 全文、`docs/plans/tang-expansion.md` 第 1、2、5 节和 `docs/collection-tools.md`。以用户新会话的明确执行授权为准，按队列持续完成，不为每批增加审批。

试采十人已通过主应用以 zehb 正式导入，job `3db2d268-9ffb-48fb-a415-01e059a7372b`：新增 82、更新 17、跳过 0，contentRevision 6→7；包括 37 条新主张、44 条证据、1 条关系及 7 条已有主张补时间，已逐人读回。不要再导入该试采包。其记录见 `docs/collection-runs/tang-pilot-10.md` 和 `data/knowledge-candidates/tang-pilot-10.run.json`；历史报告中的“未导入”是当时状态。试采十人后续只做清单所列核对，李承乾仅三条带年，其中两条是同一封爵异文；数量不代表材料穷尽。

基线 `.local/collection/tang-round2/base.json` 是 2026-11-15 21:15:50（北京时间）正式库只读快照，revision 7，SHA-256 `760fa283cf3d37fa74d97d6494738dea41d35689c2702a7e0624006fb241f062`，9,335 对象；对应 `baseline-receipt.json`。清单的数量为此时实测，不是旧方案表格的采前数量。每批开始对正式库重新快照；如已变化，以新快照重查已有内容。Git 中的旧资料文件与正式 SQLite 是不同状态，不能把仓库旧包整库 ingest 到正式库。

上述现有快照及下述凭据位于此工作区的 `.local/collection/`，不随 Git 合并。新批次产物也放在此工作区。

## 两个独立角色

每批由协调主会话分别启动采集者和专职复核者，均固定 `gpt-6.1-terra`、`medium`、`fork_turns=none`，明确提供本页、规范、目标、路径。采集者取快照、查缺、获取固定版本原文和完整段落、草拟、组装、机械检查和定向返修。复核者独立读取候选、相应原文、基线及规范，逐条审核所有新增或修改记录，包括对象字段、主张、关系、证据归属、来源和版本，以及断句、身份、纪年、异说和依据；不得只信采集者总结或 check.ok。复核报告列阻塞问题、警告、缺口、通过状态、已复核记录与交付包 SHA-256。业务内容修改后，只重审变化记录及受影响的依赖，未变记录沿用复核；仅时间戳或 JSON 排版变化不重做语义审核。主会话只调度与机械验收，不代做史义判稿。

每批最多十个主对象，前批完成导入和读回，或记录材料不足导致的缺口后才开始下一批。清单中同一对象按 ID 去重并保留所有原批次来源；制度正文和地理回查是不同目标的再次使用，不另算主对象。材料不足如实记缺口，不凑数；权限或原文确实不可得才报告阻碍。

## 顺序与恢复

按 JSON 的 `queue` 顺序，从首个未完成批次继续。第一批 `tx-emperors-v1-part01` 是高祖、太宗、高宗、武曌、中宗、殇帝、睿宗、玄宗、肃宗、代宗；逐帝两书本纪和《唐会要》帝号对读，按原方案补庙号、谥号、年号、即位、崩、陵、封爵、在位大事与可证关系，已有记录不重复。各批在 `.local/collection/tang-round2/<批次>/` 留快照、原文、草稿、候选、检查、复核与导入读回记录；完成后更新清单状态和收据。恢复时先核对最近收据、正式库版本及候选 SHA，再选未完成批次，不重跑已完成批次。

`tx-dianzhi-text` 按四书原文及原方案分组，每组最多十个涉及主对象；`tx-geo2` 在其后，清单已列 PR #100 的 43 人及 ID，还需把周边新人与符合条件的事件分组并记录。异名回查 CBDB 须核身份；无证据不补坐标或生卒。各批通过 `scripts.collect.snapshot/lookup/fetch/passages/tasks/assemble/check` 按 `docs/collection-tools.md` 实际参数执行；先修复检查失败，检查通过且为空包才记录缺口、不上传。非空包须通过原文检查和复核。

## 正式环境与发布

NAS：`192.168.31.10:22`，用户 zehb，项目 `/home/zehb/Projects/jiuzhou-changge`，正式库 `/volume1/docker/JiuzhouChangge/storage/knowledge.sqlite3`；应用入口 `http://192.168.31.10:18088`。当前 Windows 用户可用本机 DPAPI PSCredential：`.local/collection/access/nas-credential.xml` 和 `.local/collection/access/app-credential.xml`，用 PowerShell `Import-Clixml` 读取，在进程内用 `GetNetworkCredential().Password` 进行 SSH 和应用登录，不打印、不写入仓库。SSH 免密不可用；可通过进程内凭据使用 Python Paramiko。凭据仅此 Windows 用户可解密，不需要记忆明文。

应用登录可用 PowerShell 的 `$login = Invoke-RestMethod -Method Post -Uri http://192.168.31.10:18088/api/v1/session -ContentType application/json -Body $body -SessionVariable session`，JSON body 的 `username` 和 `password` 从 `Import-Clixml` 的 PSCredential 在进程内取得。后续写请求同时带 `-WebSession $session` 和 `-Headers @{'X-CSRF-Token'=$login.csrfToken}`，这是现有接口要求：`POST /api/v1/imports` multipart 表单字段 `file` 上传候选，`POST /api/v1/imports/{id}/preview` 提交所选 `overwrite`，`POST /api/v1/imports/{id}/commit` 传最新预览 token；具体结构以 `apps/api/jiuzhou_api/imports.py` 和应用界面为准。

快照使用正式 SQLite 的只读事务及正常 WAL，不复制单独数据库文件；可通过 NAS 现有 Docker 镜像 `jiuzhou-changge-api:da438ac` 一次性运行采集工具（项目只读、storage 只读、输出目录可写，`PYTHONPATH=/app/apps/api`），或在已有 uv 环境运行。导入使用主应用既有登录、候选上传、预检、冲突比较和确认流程；不得直接 SQL 替换。确认前再核候选 SHA 与复核通过报告一致，并按主应用最新预览逐项处理冲突；导入后记录 job、增改跳过数、revision，并从应用读回涉及对象、新改主张和关系，核对实际展示。不要重跑整个正式 ingest。
