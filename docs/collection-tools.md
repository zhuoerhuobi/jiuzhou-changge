# 资料采集工具节点

本页的采集方法适用于后续资料任务；唐代第二轮的完成状态与历史交接见 [执行交接](handoffs/tang-round2.md)。旧方案中的主张数量、禁止对象概述和逐条独立复核要求不再作为后续任务的默认规则。

这些工具准备阅读材料、生成任务和组装资料包；模型只负责阅读、提取和判断。每个节点单独运行，不调用模型 API，不绑定 workflow 引擎，也不自动写入正式数据库。

在仓库根目录执行，复用现有 API 的 Python 环境：

```sh
uv sync --project apps/api --frozen --python 3.12
uv run --project apps/api python -m scripts.collect.lookup --help
```

所有节点使用 UTF-8 JSON，`-o 文件` 保存结果，省略 `-o` 输出到标准输出；JSON 主输入支持 `-` 从标准输入读取。成功退出码为 0，输入或检查失败为 1；命令行参数错误为 2。文件结果先完整写入再替换，抓取或组装失败不覆盖上次成功结果；检查失败仍写出问题报告。原始材料和中间结果放 `.local/collection/`，不入 Git。

## 采集方法

1. **围绕对象收集资料。** 在本批选定的几方可信来源中，尽量收集该对象的全部相关记载，查找别名并读取本传和相关连续段落；同名、转引和无法取得的材料如实说明。保留来源、版本和可定位的篇章，同一原文在本批缓存一次并供概要、经历、关系复用。
2. **先合编可读的对象内容。** 根据资料撰写或充实 `descriptions`，连贯说明对象的背景、经历、重要事件和有据的影响；人物、事件、制度等按各自材料组织。资料充分时一般可写约 400—800 字，重要对象可以更长，材料少则照实写短，不为字数或字段凑内容。来源分歧和不确定性保留原有口径，不能凭叙事补造事实。
3. **只保留必要的结构化记录。** 为检索、属性、时间线、经历和对象关系复用或新增必要的主张、关系；不把概要每句话都拆成主张，也不设主张、带年或关系数量指标。一条新主张通常配一条合适证据即可；同一原文段落可供多个主张引用，有实质异说时分别保留相应出处。已有主张和证据优先复用。
4. **按现有模型保存来源。** 一个对象至多一条 `ObjectDescription`，已有概述使用其 ID 补充，不新增第二条；`claimIds` 至少引用一条相关主张，`passages` 引用所据版本和卷篇定位，AI 辅助整理的 `authoring.aiAssisted` 写 `true`。当前 `Evidence` 必须关联单条主张、`Relation` 至少引用一条能覆盖两端的主张；同一段原文可被多条主张分别引用，不要假定一条证据记录能直接挂到对象或多个主张上。完整原文按许可在本地缓存，资料包保留版本、定位和必要短引句。
5. **轻量校验与交付。** 采集者检查概要、身份、关键时间和来源是否相符，运行现有组装与机械检查；复核可抽取部分对象或有疑问的关系、日期和出处，不强制逐条独立对读。通过后使用主应用现有预览、增量导入和读回；有冲突时比较相关记录，空包记录缺口而不上传。

可按用户意愿复用现有角色并让两组并行；同一轮尽量共用快照和原文，导入前依据最新预览核对相关变化。只向主会话返回进度、缺口和待处理问题，减少阶段性往返及空等待；会话变长时压缩交接，避免反复携带旧批次全文。

与唐代第二轮相近规模的任务，以全部参与会话的累计输入加输出低于 10 亿 token 为目标；缓存输入已包含在输入中，不重复相加。按批查看实际用量，优先保留概要与必要来源；若执行环境没有可用的实时总计或硬限制，应如实报告，不能把目标计数冒称包含缓存的硬上限。

## 节点与接口

| 节点 | 输入 | 输出 | 职责 |
| --- | --- | --- | --- |
| `snapshot` | SQLite 或已有资料包 | `jiuzhou.snapshot.v1` | 导出历史数据、批次与类型登记表，不读账户表 |
| `lookup` | 快照和查询词 / ID | `jiuzhou.lookup.v1` | 查对象、别名、来源、版本；`--schema` 输出现有记录模型 |
| `fetch` | 固定版本 URL 或本地文件 | `jiuzhou.source.v1` | 缓存原始字节、正文与固定段落编号 |
| `passages` | 原文文档 | 搜索结果或连续原文文档 | 找段落位置，或按明确范围截取完整本传 |
| `tasks` | 快照、对象、原文、覆盖目标 | `jiuzhou.tasks.v1` | 生成缺口清单或精简阅读任务 |
| `assemble` | 模型草稿、快照、原文 | 现有 `KnowledgeBundle` | 生成 ID、证据、反向引用与批次，输出增量包 |
| `check` | 资料包、快照、原文 | `jiuzhou.check.v1` | 校验完整引用图、引句与版本，列出冲突和待修记录 |

快照和原文文档由工具生成，不需要模型填写。模型草稿只填业务字段，交接格式见下文。节点的 JSON 可以保存在文件里，也可以由外部 workflow 传递；工具本身没有任务调度、隐式重试和自动模型升级。

## 1. 取得基线

有在线修订时，使用正式数据库的只读快照作为基线。工具以 SQLite `mode=ro` 和一个读事务导出，不迁移、不重建数据库，也不导出用户、会话或密码。数据库正在运行时保留它正常使用的 WAL 文件，不直接复制单个主文件。

```sh
uv run --project apps/api python -m scripts.collect.snapshot --db storage/knowledge.sqlite3 -o .local/collection/base.json
```

离线整理也可以合并仓库资料；相同记录复用，ID 相同但内容不同会报错。这种基线只包含指定文件，可能缺少地图导入生成的对象，不能冒充线上最新数据。

```sh
uv run --project apps/api python -m scripts.collect.snapshot --bundles data/knowledge -o .local/collection/repo-base.json
uv run --project apps/api python -m scripts.collect.lookup --snapshot .local/collection/base.json --query 李林甫
uv run --project apps/api python -m scripts.collect.lookup --snapshot .local/collection/base.json --kind editions --query 旧唐书
uv run --project apps/api python -m scripts.collect.lookup --schema claims -o .local/collection/claim-schema.json
```

`lookup --id` 返回完整记录，`--query` 返回简短候选并支持 `--limit` / `--offset`。不按同名自动归并对象。

## 2. 原文获取与切分

维基文库必须指定固定 `oldid`。同一次获取保存该修订的 raw 字节和 render 正文；批次采用 raw 的 SHA-256。已有相同版本缓存时不再联网。

```sh
uv run --project apps/api python -m scripts.collect.fetch 'https://zh.wikisource.org/w/index.php?oldid=7902172' --edition tx-edition-jiutangshu-106 --title '卷一百六·李林甫传' -o .local/collection/jts106.json
uv run --project apps/api python -m scripts.collect.passages .local/collection/jts106.json --find 李林甫 --find 陳希烈 -o .local/collection/positions.json
```

`--find` 只定位，返回 `jiuzhou.source-search.v1`；不能把命中片段当成完整本传传给组装器。看过篇章边界后，用 `--start N --end M` 选择连续范围，首尾均含，段落从 1 开始，原段号如 `p000023` 不重新编号。

```sh
uv run --project apps/api python -m scripts.collect.passages .local/collection/jts106.json --start 3 --end 12 -o .local/collection/biography.json
```

上面的 3—12 仅说明范围语法，实际篇章边界以搜索结果和原文为准。保留完整本传与必要上下文，避免只搜姓名而漏掉省略主语的记载。

通用文本或 HTML 可以从 URL 或本地文件读入。网络 URL 需要显式 `--revision`，工具不会识别各站点的版本机制；本地文件以内容 SHA-256 固定。Kanseki 等 Git 文本可将提交号作为 revision。

```sh
uv run --project apps/api python -m scripts.collect.fetch 'https://example.org/book/chapter' --file .local/collection/chapter.txt --edition edition-id --title '卷篇名称' --revision commit-or-version -o .local/collection/chapter.json
```

HTML 使用 `--format html`。解析器去除脚本、样式、常见导航和隐藏元素，保留正文字符、标点与行内小注；它不做 OCR、繁简转换和标点改写。使用新站点时先看输出是否是正确正文。

## 3. 生成任务

对现有对象，脚本从主张和证据实际归属生成上下文，不依赖资料包里可能尚未补齐的反向列表。包括已有记载、引用版本、相关关系和邻接对象候选；类型登记表只保留所需类型。原文只放在任务文档顶层一次，不为每个人物重复附带。

```sh
uv run --project apps/api python -m scripts.collect.tasks .local/collection/base.json --object tx-person-li-linfu --source .local/collection/biography.json --min-claims 10 --min-dated 4 --relation served -o .local/collection/task.json
```

`--object`、`--source`、`--property`、`--relation`、`--instruction` 可以重复。覆盖目标用于提醒缺项，不证明材料确实存在，也不要求模型凑数。`--type person --only-gaps --summary` 可先生成一份仅含覆盖统计和缺口的工作清单，再逐个生成阅读任务。

草稿前先用 `lookup` 查到引用目标 ID；`--schema claims`、`--schema relations` 等可以按需查询模型，不必每次把所有类型模型送进上下文。

## 4. 模型草稿与组装

草稿格式为 `jiuzhou.draft.v1`，集合名沿用资料包的 `objects`、`claims`、`relations`、`sources`、`editions`、`evidence`、`descriptions`、`media`、`topics`、`tours`。不接收地图几何和模型填写的批次。

新记录填写稳定的本批 `key`，已有记录明确填写 `id`，两者不能同时出现。引用本批记录用 `@集合/key`，只在引用字段中解析，不改写普通文字。相同批次和 key 永远生成相同 ID；不要因调整输出顺序而重命名 key。已有 ID 的记录可以只给要修改的业务字段，组装时保留基线中的其他字段。来源和版本优先复用快照中的既有 ID。

下面是格式模板，不是可直接导入的历史资料：

```json
{
  "format": "jiuzhou.draft.v1",
  "claims": [{
    "key": "person-appointment",
    "subjectId": "已有对象ID",
    "statement": "《书名·篇名》记……。",
    "certainty": "certain",
    "citations": [{
      "editionId": "已有版本ID",
      "paragraphId": "p000003",
      "excerpt": "从该段逐字摘取的短引句"
    }],
    "relatedIds": ["已有政权ID"]
  }],
  "descriptions": [{
    "key": "person-overview",
    "objectId": "已有对象ID",
    "text": "依据所引主张和来源篇章合编的连贯概述。",
    "claimIds": ["@claims/person-appointment"],
    "passages": [{"editionId": "已有版本ID", "locator": "卷X·篇名·段落"}],
    "authoring": {"method": "依据来源整理", "aiAssisted": true, "note": ""}
  }],
  "relations": [{
    "key": "person-served",
    "relationType": "served",
    "fromId": "已有对象ID",
    "toId": "已有政权ID",
    "claimIds": ["@claims/person-appointment"]
  }],
  "notes": ["材料已尽、疑点和未完成事项可在这里交接"]
}
```

关系的依据必须实际提到两端：需要时在主张中提供 `relatedIds`。主张默认 `source_record` / `draft`，不自动推断年代或关系。纪年、类型属性、异说、关系方向仍按 SCHEMA 与本轮采集要求填写。

`citations` 是组装器的简写。它核对指定段落中的引句，生成稳定证据 ID、版本 URL 和可检索段首定位；可补充 `locator`、`relation`、`interpretation`。也可以直接填写标准 `evidence` 集合。没有可核实原文的内容不会由工具补造。

`fetch` 的原文文档保留页面版本和内容摘要。当前 `assemble` 只把本包新证据引用到的原文摘要自动写入批次 `inputs`；仅被概述 `passages` 引用的来源不会自动写入 `inputs`。这些来源仍通过版本和卷篇定位关联概述，原文文档及其摘要保留在本地，无需为填满 `inputs` 而新增多余证据。

```sh
uv run --project apps/api python -m scripts.collect.assemble .local/collection/draft.json --snapshot .local/collection/base.json --source .local/collection/biography.json --batch tx-example-v1 --method '实际使用的模型与采集方法' -o .local/collection/bundle.json
```

工具填写统一时间、修订字段和批次，补齐反向引用，省略与基线业务内容相同的记录。`--at` 可固定本批时间，`--note` 写批次说明。它不会猜测同名对象、从享年推生年、替模型裁定异说或合并语义近似的主张。

## 5. 校验与修正

```sh
uv run --project apps/api python -m scripts.collect.check .local/collection/bundle.json --snapshot .local/collection/base.json --source .local/collection/biography.json -o .local/collection/check.json
```

复用现有领域模型，组合基线与本包检查引用图，校验属性类型、纪年、关系依据和对象类型，并检查本包引句是否存在于指定版本的某个段落中。只忽略空白，不做繁简和标点模糊匹配；不把跨段拼接认作一条原文。本地按采用全部包内记录检查，报告标记 `selection: all-incoming-for-validation`；正式导入的实际覆盖选择仍由主应用校验。报告含：

- `ok`、`issues`：结构、引用、出处问题；有问题退出码为 1。
- `importable`：检查通过且存在记录时为 true；组装器省略了全部未变化记录时，检查仍可通过，但该值为 false，workflow 应结束而不上传空包。
- `repairRecords`：能够定位到具体记录的问题，附该记录；未能定位的全局图问题仍在 `issues` 中，不能当作已解决。
- `changes` / `counts`：新增、相同和内容冲突；冲突表示需要在主应用里比较选择，不自动覆盖。
- `warnings`：没有短引句的证据、相同版本 URL 的其他已有 ID 等。
- `quoteCheck` / `verifiedExcerpts`：明确说明是否做了原文核对。`--structure-only` 可以只做结构检查，但报告标记 skipped。

只把失败记录、问题和对应原文交回模型。引句匹配只能证明文字存在；采集者仍需检查概要与材料是否相符，同名辨析、关键时间和异说可结合实际抽查。遇到全局引用错误时查看所指记录。

## 组合 workflow

常见流程是：快照 → 缺口清单 → 缓存原文 → 本传切分 → 阅读任务 → 模型草稿 → 组装 → 校验 → 修正有问题的记录 → 主应用导入。

也可以只做“本地文本 → 原文文档 → 组装 → 校验”，或者对已有草稿直接组装。各节点互不调度；外部 workflow 决定批次、模型、暂停点与调用顺序。中间文件允许复用，已成功的原文获取无需重跑；草稿和 batch/key 保留即可继续处理。

最终上传 `bundle.json`，使用主应用现有的检查、比较和确认导入。工具检查使用采集时的基线；确认导入时仍由主应用根据最新正式数据判断冲突。仓库中的资料包可另行提交 Git，但不能用整库 ingest 替换已在线维护的正式数据库。
