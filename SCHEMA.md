# 数据契约

项目中的一切历史内容都抽象为**对象**：政权、区划、地点、人物、事件、制度、文化等只是对象的类型。对象的属性记为带证据的**主张**，对象之间的联系记为带时间与证据的**关系**。契约草稿位于 `apps/api/jiuzhou_api/domain.py`，类型登记表位于 `data/object-types.json`。

当前地图图层（疆域、区划、地名）仍以各自的文件和接口提供，前端在 `apps/web/src/lib/objects.ts` 中把它们适配为对象视图，交给通用卷宗渲染；尚无统一的对象存储、对象接口或主张数据。JSON 字段使用 camelCase，Python 字段使用 snake_case，尚无数据库表或迁移。

## 当前地图记录

`data/atlas/places.json` 保存 dataset 和 places。每条地点记录包含 CHGIS 原始 id、name、romanizedName、kind、level、startYear/endYear、longitude/latitude、sourceUrl，以及可选 parentName/note。年份为无零年的带符号整数，筛选条件是 `startYear <= year <= endYear`。

dataset 保存来源、归属、实际记录数量、年份范围、采集年份 queryYears 和覆盖说明 coverage。原始响应单独存入 `data/atlas/raw/`，可以重跑导入。地图不会把同名同坐标的不同历史记录自动合并，也不会补造缺失的年代或坐标。

## 当前疆域记录

`data/territories/territories.geojson.gz` 保存 Cliopatria 的时期多边形，每条包含稳定 entityId、唯一时期 id、中文名与源名、polity/relation 类型、有效起讫年、Polygon/MultiPolygon、定位点、范围框、颜色和出处。当前不导入外交关系和带 components 的汇总容器，避免把联盟、春秋战国或五代十国时期本身当成国家。

按 `startYear <= year <= endYear` 获取当年的中国及周边记录。源记录起于0年时转为1年，止于0年时转为前1年，原值保留；零年转换本身不改变任一非零年份的包含关系，年代勘正另行收窄适用期。`index.json` 的 changeYears 包含开始年与结束后的第一年，前后端可按变化区间复用相同图形。文件更新会刷新后端解析缓存。

区域窗口由索引顶层 regionBounds 定义。多边形按窗口裁剪；borderGeometry 是原始边界与窗口的交集，裁剪产生的矩形边缘不当作历史国界绘制。客户端按实际视野组织政权与势力列表，几何、来源和校验信息见 provenance.json。

接口在读取时依 calibrationPeriod 附上 `period`（勘正分期的名称与起讫年）。分期表示名称与源图的适用区间，不等于政权完整存续年表。`/api/v1/territories/entities/{entityId}` 返回一个政权全部源图记录的年代（不含几何）及其勘正分期与依据，卷宗以此显示"疆域版本"。

`calibration.json` 规定区域收录、分期名称、年代约束和异常记录撤下规则。勘正保留 nativeName、sourceRow、rawFromYear/rawToYear；分期记录附 calibrationNote/calibrationSources，实体按勘正身份区分。年代约束仅取源图时间与政权分期的交集，不外推几何。索引 coverageGaps 记录分期内缺图年份及撤下存疑原图所涉地区，coverageNote 说明概图精度；缺图不能解释为历史上没有政权。

## 中国内部区划

公开索引位于 `data/china-divisions/index.json`；几何位于 `.local/china-divisions/divisions.geojson.gz`，可由 `CHINA_DIVISIONS_PATH` 覆盖。每条保存 id、name、level、typeName、有效年代、隶属、出处、labelPoint、bbox 和 Polygon/MultiPolygon。

level 包括 polity（局部政权）、province（州/路/省）、prefecture（府/州/郡）、county（县）。具体历史名称以 typeName 为准，不把古代所有一级区划称为省。截面记录有 snapshotYear 且仅当年生效；每个 level 独立优先当年截面，其他层仍可读取连续时期记录。

## 对象模型

```text
HistoricalObject ── type → 对象类型登记表（data/object-types.json）
   │  names[]（随时间变化的名称）· validTime · footprints[]（点、区域、路线）
   ├── Claim（主张）：subjectId + property + value，或一句陈述；带 validTime、certainty、evidenceIds
   │      └── Evidence ── editionId → Edition ── sourceId → Source（可关联 type=work 的文献对象）
   └── Relation（关系）：relationType + fromId + toId；带 validTime 与 claimIds

Topic → 研究问题 + 对象
Tour  → 步骤；每一步设定年份与焦点对象，并引用主张
```

| 对象 | 主要字段 / 职责 |
| --- | --- |
| HistoricalObject | 稳定 id、type、名称与分时期名称、外部标识、存续时间、空间足迹、主张 |
| Footprint | point（经纬度）或 region/route（geometryRef 指向图层记录）；exact / approximate / schematic；需有主张或来源 |
| Claim | statement、kind、subjectId，可选 property/value（文本、数值与单位、时间、对象）、relatedIds、validTime、certainty、reviewStatus |
| Relation | relationType、fromId、toId、validTime、claimIds（至少一条） |
| Evidence / Edition / Source | 证据定位到卷、篇、页与版本；来源与版本分别登记权利 |
| Topic / Tour | 专题与导览，引用对象和主张 |

**类型登记表**列出对象类型（id、名称、单字类型印、时间形态、空间形态、常用属性）与关系类型（名称、反向名称、允许的起止类型、是否对称）。新增类型只改登记表，接口校验 id 与类型印唯一、属性和关系引用的类型都已登记。首批对象类型：

| 类型印 | id | 类型 | 例 |
| --- | --- | --- | --- |
| 政 | polity | 政权 | 秦国、北宋、辽 |
| 区 | division | 行政区划 | 府、州、郡、县 |
| 地 | place | 地点 | 咸阳、长平 |
| 人 | person | 人物 | |
| 群 | group | 群体 | 家族、学派、军队 |
| 事 | event | 事件 | 战役、改革、灾害 |
| 制 | institution | 制度 | 郡县制、科举 |
| 文 | culture | 思想与文化 | 学派、宗教、文学艺术 |
| 典 | work | 文献 | 史书、碑刻、档案 |
| 物 | artifact | 器物与遗址 | |

有发生时间的改革归入事件（如商鞅变法），长期存续的安排归入制度（如郡县制），二者以"确立""废止"关系连接。属性不写死为对象字段：如"秦国都城为咸阳"记为 subject=秦国、property=capital、value=咸阳对象的一条主张，不同说法可以并存。

实体 ID 为稳定且非空的字符串，名称不充当身份。修改标题不改变 ID；同名对象必须分配不同 ID。双向引用最终由写入和发布流程校验，当前契约只验证单个对象的字段结构。

## 历代年表

`data/chronology.json` 供时间脊使用：eras 为等宽显示的时代分段（权重决定宽度），entries 为政权与时期区间（regime / period），可标 approxStart/approxEnd 与说明，每条引用登记的来源。与疆域勘正分期重合的条目取勘正年份；条带只表示存续区间，不表示疆域或正统次序。并立政权由客户端按区间自动分轨，仅一家存续的区间通栏显示。

## 时间与空间

`HistoricalYear` 保存 `era: BCE | CE` 与大于零的 `year`。页面 URL 采用带符号年份：`-221` 对应 BCE 221，`1` 对应 CE 1。双方均不接受年份 0；内部排序属性不是对外纪年，不能直接展示。

`HistoricalTime` 保存原始表述 originalText、start/end、precision、certainty 和 conversionBasis。当前仅支持年、区间或未知，区间可单侧开放；未知时间不携带规范化边界，不补造月日。区间按历史顺序校验。原始历法到规范化年份的换算依据由录入者提供，本阶段不实现历法换算引擎。

空间以足迹表示：点位带经纬度，区域与路线通过 geometryRef 指向图层中的具体记录，并标注 exact / approximate / schematic；未知位置用空列表，不补造坐标。古河道与历史海岸线尚未建模，地图上的河道与地势是现代地理。

`validTime` 表示历史成立的时间；`createdAt` / `updatedAt` 表示系统录入与修改的带时区时间，登记文件必须显式提供，读取时不会重置为当前时间。revision、revisionNote、importBatchId 为后续修订/批次管理保留字段，当前没有自动存档历史的实现。

## 证据与审核

主张类型分为 fact、source_record、interpretation；确定程度分为 certain、approximate、disputed、unknown；审核状态分为 draft、in_review、published、withdrawn。已发布主张在字段级必须有证据 ID、审核说明与审核时间；这不代替对证据存在性、支持关系及许可的审查。

来源和版本的 UsageRights 分别登记 acquisition、localProcessing、externalModel、publicDisplay、redistribution、commercialUse，以及条款链接、复核时间和说明。每项初始为 unknown，不能推断为允许。

## 当前 API

| 方法与路径 | 返回内容 |
| --- | --- |
| GET /api/health | API 存活状态，不检查数据库 |
| GET /api/v1/overview | 当前数据集 ID、实际地点与来源数、模块状态 |
| GET /api/v1/atlas | 地图数据集信息与全部已导入的地点记录，供前端按年份/名称筛选 |
| GET /api/v1/territories/index | 疆域数据集、有效年范围、变化年份与朝代入口 |
| GET /api/v1/territories?year=1100 | 当前年份中国及周边政权与势力 GeoJSON，含来源与时期信息 |
| GET /api/v1/china-divisions/index | 中国内部区划的层级、年代、截面年份和来源覆盖 |
| GET /api/v1/china-divisions?year=1911&level=county | 当年的内部行政区划 GeoJSON，level可为all/polity/province/prefecture/county |
| GET /api/v1/territories/entities/{entityId} | 一个政权的全部源图记录年代（不含几何）与勘正分期 |
| GET /api/v1/object-types | 对象类型与关系类型登记表 |
| GET /api/v1/chronology | 时间脊使用的时代分段与政权区间，带来源 |
| GET /api/v1/sources | 从 data/sources.json 读取的来源登记列表 |
| GET /docs | FastAPI 交互式接口文档 |

未实现对象、主张、关系的存储与读写接口，也没有事件人物检索或导览。对象模型契约与类型登记表已定义；地图记录仍由各图层接口提供。
