# 数据契约

长期知识模型草稿位于 `apps/api/jiuzhou_api/domain.py`。当前地图使用 `apps/api/jiuzhou_api/atlas.py` 中的独立地点记录，先跑通获取与查询；不依赖草稿中的审核、主张或权限字段。JSON 字段使用 camelCase，Python 字段使用 snake_case，尚无数据库表或迁移。

## 当前地图记录

`data/atlas/places.json` 保存 dataset 和 places。每条地点记录包含 CHGIS 原始 id、name、romanizedName、kind、level、startYear/endYear、longitude/latitude、sourceUrl，以及可选 parentName/note。年份为无零年的带符号整数，筛选条件是 `startYear <= year <= endYear`。

dataset 保存来源、归属、实际记录数量、年份范围、采集年份 queryYears 和覆盖说明 coverage。原始响应单独存入 `data/atlas/raw/`，可以重跑导入。地图不会把同名同坐标的不同历史记录自动合并，也不会补造缺失的年代或坐标。

## 当前疆域记录

`data/territories/territories.geojson.gz` 保存 Cliopatria 的时期多边形，每条包含稳定 entityId、唯一时期 id、中文名与源名、polity/relation 类型、有效起讫年、Polygon/MultiPolygon、定位点、范围框、颜色和出处。当前不导入外交关系和带 components 的汇总容器，避免把联盟、春秋战国或五代十国时期本身当成国家。

按 `startYear <= year <= endYear` 获取当年的中国及周边记录。源记录起于0年时转为1年，止于0年时转为前1年，原值保留；零年转换本身不改变任一非零年份的包含关系，年代勘正另行收窄适用期。`index.json` 的 changeYears 包含开始年与结束后的第一年，前后端可按变化区间复用相同图形。文件更新会刷新后端解析缓存。

区域窗口由索引顶层 regionBounds 定义。多边形按窗口裁剪；borderGeometry 是原始边界与窗口的交集，裁剪产生的矩形边缘不当作历史国界绘制。客户端按实际视野组织政权与势力列表，几何、来源和校验信息见 provenance.json。

`calibration.json` 规定区域收录、分期名称、年代约束和异常记录撤下规则。勘正保留 nativeName、sourceRow、rawFromYear/rawToYear；分期记录附 calibrationNote/calibrationSources，实体按勘正身份区分。年代约束仅取源图时间与政权分期的交集，不外推几何。索引 coverageGaps 记录分期内缺图年份及撤下存疑原图所涉地区，coverageNote 说明概图精度；缺图不能解释为历史上没有政权。

## 中国内部区划

公开索引位于 `data/china-divisions/index.json`；几何位于 `.local/china-divisions/divisions.geojson.gz`，可由 `CHINA_DIVISIONS_PATH` 覆盖。每条保存 id、name、level、typeName、有效年代、隶属、出处、labelPoint、bbox 和 Polygon/MultiPolygon。

level 包括 polity（局部政权）、province（州/路/省）、prefecture（府/州/郡）、county（县）。具体历史名称以 typeName 为准，不把古代所有一级区划称为省。截面记录有 snapshotYear 且仅当年生效；每个 level 独立优先当年截面，其他层仍可读取连续时期记录。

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
| GET /api/v1/overview | 当前数据集 ID、实际地点与来源数、模块状态 |
| GET /api/v1/atlas | 地图数据集信息与全部已导入的地点记录，供前端按年份/名称筛选 |
| GET /api/v1/territories/index | 疆域数据集、有效年范围、变化年份与朝代入口 |
| GET /api/v1/territories?year=1100 | 当前年份中国及周边政权与势力 GeoJSON，含来源与时期信息 |
| GET /api/v1/china-divisions/index | 中国内部区划的层级、年代、截面年份和来源覆盖 |
| GET /api/v1/china-divisions?year=1911&level=county | 当年的内部行政区划 GeoJSON，level可为all/polity/province/prefecture/county |
| GET /api/v1/sources | 从 data/sources.json 读取的来源登记列表 |
| GET /docs | FastAPI 交互式接口文档 |

未实现历史对象写入接口、事件人物检索、导览或数据库读写。长期知识模型仍为草稿；实际地图记录已由 atlas 接口暴露至 OpenAPI。
