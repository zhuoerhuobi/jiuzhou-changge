# 数据契约

当前可执行定义位于 `apps/api/jiuzhou_api/domain.py`。Pydantic 校验输入，JSON 字段使用 camelCase；Python 字段使用 snake_case。这里是应用数据契约，尚无数据库表、迁移或历史对象查询接口。

## 核心关系

```text
Person / Place / Organization / Event / Concept
                   ↓ claimIds
                 Claim
                   ↓ evidenceIds
                Evidence ── editionId → Edition ── sourceId → Source

Relationship → 两个实体 + 时间 + claimIds
Topic → 研究问题 + 实体
Tour → 分步关联实体与主张
```

| 对象 | 主要字段 / 职责 |
| --- | --- |
| Person | 人名、别名、外部标识、生卒时间、主张 |
| Place | 稳定地点身份、分时期名称及位置；无位置时 positions 为空 |
| Organization | 政权、机构或其他组织，支持有效时间 |
| Event | 时间、参与实体、地点、分类、父事件 |
| Concept | 制度、技术、思想、经济、社会等概念 |
| Claim | statement、kind、entityIds、validTime、evidenceIds、certainty、reviewStatus |
| Evidence | claimId、editionId、locator、supports/refutes/qualifies、可选摘录与释读 |
| Source | 作品/资料集的身份、作者、类型、覆盖说明、权利登记 |
| Edition | sourceId、具体版本、出版信息及独立权利记录 |
| Relationship | 两个实体、关系类型、有效时间、主张 |
| Topic / Tour | 研究问题、实体及有证据的导览步骤 |

实体 ID 为稳定且非空的字符串，名称不充当身份。修改标题不改变 ID；同名对象必须分配不同 ID。双向引用最终由写入和发布流程校验，当前模型只验证单个对象的字段结构。

## 时间与空间

`HistoricalYear` 保存 `era: BCE | CE` 与大于零的 `year`。页面 URL 采用带符号年份：`-221` 对应 BCE 221，`1` 对应 CE 1。双方均不接受年份 0；内部排序属性不是对外纪年，不能直接展示。

`HistoricalTime` 保存原始表述 originalText、start/end、precision、certainty 和 conversionBasis。当前仅支持年、区间或未知，区间可单侧开放；未知时间不携带规范化边界，不补造月日。区间按历史顺序校验。原始历法到规范化年份的换算依据由录入者提供，本阶段不实现历法换算引擎。

地点采用经纬度点位并标注 exact/approximate，每个点位有 claimIds 和可选有效时间；未知位置用空列表。区域、多边形、古河道、疆域快照尚未建模，不能用一个点声称覆盖整个区域。

`validTime` 表示历史成立的时间；`createdAt` / `updatedAt` 表示系统录入与修改的带时区时间，登记文件必须显式提供，读取时不会重置为当前时间。revision、revisionNote、importBatchId 为后续修订/批次管理保留字段，当前没有自动存档历史的实现。

## 证据与审核

主张类型分为 fact、source_record、interpretation；确定程度分为 certain、approximate、disputed、unknown；审核状态分为 draft、in_review、published、withdrawn。已发布主张在字段级必须有证据 ID、审核说明与审核时间；这不代替对证据存在性、支持关系及许可的审查。

来源和版本的 UsageRights 分别登记 acquisition、localProcessing、externalModel、publicDisplay、redistribution、commercialUse，以及条款链接、复核时间和说明。每项初始为 unknown，不能推断为允许。

## 当前 API

| 方法与路径 | 返回内容 |
| --- | --- |
| GET /api/health | API 存活状态，不检查数据库 |
| GET /api/v1/overview | 项目阶段、未发布版本标记、历史条目零计数、来源登记数和六模块目录 |
| GET /api/v1/sources | 从 data/sources.json 校验后读取的来源登记列表，初始为空 |
| GET /docs | FastAPI 交互式接口文档 |

未实现历史对象 CRUD、正式发布、检索、导览或数据库读写。Pydantic 历史模型当前保存在代码中，未被这些元数据接口完整暴露至 OpenAPI；下一步根据真实样例确定写入契约与数据库迁移。
