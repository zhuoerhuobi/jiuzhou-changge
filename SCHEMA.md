# 数据契约

项目中的一切历史内容都抽象为**对象**：政权、区划、地点、人物、事件、制度、文化等只是对象的类型。对象的属性记为带证据的**主张**，对象之间的联系记为带时间与证据的**关系**。模型位于 `apps/api/jiuzhou_api/domain.py`，类型登记表位于 `data/object-types.json`。

地图图层（疆域、区划、地名）、统一对象、主张、关系与追溯链均从 SQLite 提供，地图记录返回 `objectId`。`ingest.py` 从现有资料准备数据库；开发默认 `.local/knowledge.sqlite3`，正式部署为独立持久化目录中的 `storage/knowledge.sqlite3`，由 `KNOWLEDGE_DB_PATH` 指定。运行时不依赖原资料文件，应用启动不执行导入。前端以对象 ID 为焦点（URL 参数 `focus`），卷宗的概述、属性、关系与证据读取 `/objects/{id}/dossier` 与 `/objects/{id}/relations`；地图绘制仍用原图层接口。JSON 字段用 camelCase，Python 字段用 snake_case。

SQLite `user_version=6`：保留现有知识记录、`catalogs` 与 `map_features`，版本 3 → 4 增加账户与会话，4 → 5 增加 `change_log`，5 → 6 增加 `import_jobs`，均原地迁移，不重新导入历史资料。启用 WAL，查询连接使用只读事务获得同一请求的一致快照，写事务使用 BEGIN IMMEDIATE、外键和 5 秒等待。媒体二进制文件不进数据库，由 Nginx 映射独立资源目录，出处与许可仍随知识记录保存。

应用启动迁移并设置 `onlineAuthoring=true`。此后数据库是运行资料的权威来源；开发 ingest 默认保留原库，`--force` 也不能整库替换。下面的整库导入规则只适用于尚未启用在线维护的初始化数据库。

## 导入与完整性

`npm run import:knowledge` 导入已保存的资料及默认的 `data/knowledge/*.json`，不联网；生成的数据库可独立用于正式容器。`--without-divisions` 排除本地区划几何，`--database <路径>` 指定数据库位置；缺少区划几何会在状态中明确标识。每个批次保存输入文件 SHA-256、处理方法和带时区的导入时间；同样输入重复运行不重建。批次记录不等于保留了每一版历史索引，旧索引和修订历史尚未归档。

可重复传入 `--bundle <JSON路径>`，在仓库资料包之外追加 `KnowledgeBundle`：`schemaVersion: 1`，以及 objects、claims、relations、sources、editions、evidence、mapRecords、topics、exhibitions、descriptions、batches 数组；省略的数组为空。对象和记录使用本文件的领域模型，系统时间必须显式提供。每次重建必须列出完整的附加资料包；上次资料包缺失时拒绝静默撤下，明确撤下用 `--force`。同一 ID 内容冲突时拒绝合并。导入会关联新增主张和证据的反向 ID，再校验整张图：类型及属性值类型、对象引用、关系端点类型、主张与证据双向引用、来源版本、足迹与几何所属对象，以及专题、特展与对象概述引用的对象与主张；一个对象至多一段概述。校验成功才原子替换索引，失败保留旧库。

`data/knowledge/yuan-ming.json` 是元末明初样板：15 个事件、25 位人物、8 个政权、15 个地点、3 项制度和 4 部文献（《明史》《元史》《庚申外史》《国初群雄事略》）。其中元、明与重庆府复用地图导入的对象，其余 67 个为新增。材料记载记为 `source_record`，地理关联与地图点位记为 `interpretation`，审核状态都是 draft。韩林儿死因、刘福通卒年的不同记载各自存证；《国初群雄事略》所引《通鉴博论》标为转引，原书未核。生卒未核实的保持未知。维基文库版本固定到 `oldid`，不等同任何纸本版本。

有近似点位的事件共 7 个：颍州红巾起事、高邮之战、韩林儿称帝、取集庆、安丰之战、鄱阳湖之战、明夏归降。城市级点位取同年有效的 CHGIS 治所，地点关联与坐标各有证据，不代表战场范围；鄱阳湖点位只是今湖面参照。濠州、苏州平江、云南、瓜步／瓜州暂无可靠点位，不补造；大都、捕鱼儿海后来由明代样板扩充补上近似点位（见下）；湖南平江州不当作苏州平江。案件不因都城已知就默认发生在都城。

9 条 CHGIS 原始响应连同原始 SHA-256 保存在 `data/knowledge/raw/chgis-yuan-ming.json`，参与导入指纹，但不作为资料包导入。年表中明夏 1362、张士诚 1353 的起年依《明史》本传并标近似；北元对象的终年未知，年表的 1388 只是导航分期。胡惟庸、蓝玉两案的谋反是官修史书的指控，不写成已证实的事实。

`data/knowledge/early-ming-society.json` 是 M2 的专题资料，不新增对象，只给已有对象补主张与关系：黄册与里甲 9 条、卫所制 7 条（均出《明史》卷七十七食货志一、卷九十兵志二），人物之间的归附与亲属关系 10 条（出卷一百二十二至一百三十二及卷三百八本传）。洪武二十六年的户口数记为明朝政权的 `registeredHouseholds`（户）与 `registeredPopulation`（口），都司卫所数记为卫所制的 `unitCount`，单位写设置名称；口径（官方登记数、制度规定数，不等于实际人口或实有兵额）写在限定说明里。原文未系年的不补年代。来源与版本复用元末明初样板的登记。同一文件收录两个专题（户籍与赋役：黄册与里甲；军户与卫所），整理文字由 AI（Claude）依已收录主张编写，`authoring.aiAssisted` 为 true，每节列出所据主张。另收导览“从红巾到洪武”九步（1351—1393），每步设定年份与焦点，只引用已收录主张，同样标为 AI 辅助。

`data/knowledge/ming-refinement.json` 是明代样板的精修：不新增对象，给已收录的明代人物补字、籍贯、庙号、年号、谥号共 109 条属性主张（出《明史》本纪篇首、即位条与列传卒后赠谥段，引句与固定 oldid 的原文逐字核对；字与籍贯复用原身份主张的定位），并为元末明初与明中后期全部 121 个对象及明朝、南明、大顺、重庆府写了概述。概述是一段完整的叙事，由 Claude 依所引主张与《明史》本纪、列传等篇章撰写，`passages` 列出所据篇章，`authoring.aiAssisted` 为 true。同批清理了明代三个资料包里套话式的限定说明与证据判断，修正应天府、北京的名称沿革，合并三条重复的参与关系并补上角色。

`data/knowledge/ming-expansion.json` 是明代样板的扩充：新增 111 个对象（48 位人物、27 个事件、8 项制度、14 部文献、11 个地点、2 个群体与 1 个学派）、911 条主张与 212 条关系，按内廷与朝局、边防与战事、财政与海洋、学术与西学、文艺、地理与生年六个批次整理，每个新对象都有概述。材料以《明史》为主，新增职官、食货、兵、刑法诸志与宦官、奸臣、文苑、方伎、外国诸传；另取《明史纪事本末》《万历野获编》《明儒学案》《东西洋考》《四库全书总目》《清史稿》，《本草纲目》《几何原本》的序、《徐霞客游记》，以及墓志、传记、曲论、诗选等。维基文库版本固定到 oldid，引句与该修订的显示文字逐字核对，行内模板里的纪年、专名与原注照显示文字计入。人物生卒年另取 CBDB：主张写成“CBDB 记……”，证据定位到人物编号与字段，对象 externalIds 记 `cbdb` 编号；与史书年份不同的，两边都标 disputed。地点坐标取 Wikidata 的 P625，按条目修订号固定版本，坐标主张为 interpretation；发生地有坐标的事件引用同一条坐标主张取得近似点位，元末明初的徐达入大都、捕鱼儿海之战，明中后期的土木之变、宁王之乱、万历援朝、北京失陷等由此有了点位，捕鱼儿海比定为贝尔湖属研究判断。《明史》称“大清兵”的1618—1629年战事，参战方记作后金。`taught` 的正向标签是“师从”，由学生指向老师。批次 `mx-registry-v1` 登记新对象与共用版本，各主题批次记录所读页面的 SHA-256。

`data/knowledge/qing-expansion.json` 是清代的扩充与精修，规范同明代扩充：新增 230 个对象（110 位人物、60 个事件、20 项制度、19 个地点、16 部文献、3 个群体、吴周政权与徽班皮黄），按鼎革与南明、中枢与案狱、边疆与藩部、财政与民变、晚清战事、太平天国与湘淮、洋务与新政、学术与西学、文艺九个批次整理；另有两个精修批次为 `qing.json` 原有的政权、诸帝、事件、地点与人物补庙号、年号、谥号、字、籍贯等属性并撰写概述（不改原对象的名称与时间），两个批次补 CBDB 生卒与山海关、澎湖、金田、马关的坐标。共 2099 条主张、582 条关系、290 段概述。材料以《清史稿》为主，《明史》《小腆纪年》《清稗类钞》《啸亭杂录》《海国图志》《四库全书总目》为辅，条约、界碑、诏书、太平天国文书与清人著作引原文；作品类对象只记书中自述与材料所记，作者归属不一的（如《红楼梦》）并列。维基文库引句按页面显示文字核对：专名号模板的多段、书名号模板与增删字模板都计入正文。同一关系在两个批次中重复的只保留一条，合并所引主张。批次 `qx-registry-v1` 登记新对象与共用版本；`qing.json` 同批修正了阿睦尔撒纳再出师之年的措辞、洪福瑱被获月份的异说与溥仪身份引句。

`data/knowledge/sui-expansion.json` 是隋代的扩充与精修，规范同清代扩充，前缀 `sux-`：新增 171 个对象（77 位人物、40 个事件、21 个地点、14 个政权、6 项制度、6 部文献、4 个郡、安济桥、瓦岗军与天台宗），按开皇之政与平陈，制度、财政与工程，突厥、吐谷浑与西域，东征高丽与南海诸国，瓦岗、江都之变与隋亡，隋末四方割据，学术、宗教与文艺七个批次整理；另有两个精修批次为 `sui-tang.json`、`southern-northern-dynasties.json` 原有的隋代诸帝、政权、事件、地点与人物补庙号、年号、谥号、字、籍贯、爵位等属性并撰写概述（不改原对象的名称与时间）。共 1840 条主张、440 条关系、193 段概述，其中 327 条主张标为 disputed。材料以《隋书》为主，隋末群雄取新、旧《唐书》逐人对勘，另参《周书》《陈书》《北齐书》《北史》《资治通鉴》《通典》；正史无传的人物与作品取序跋正文、《四库全书总目》提要、《续高僧传》《隋天台智者大师别传》《历代名画记》《宣和画谱》《广弘明集》《大业杂记》《朝野佥载》《唐摭言》与张嘉贞《石桥铭序》。维基文库引句按固定 oldid 的页面显示文字逐字核对；十一月、十二月的纪年按朔闰表换算公历年。隋末政权照 `夏（窦建德）` 的写法命名并带起讫年，都城只在材料有明文时记，据上下文比定的记为 interpretation。史书对起事者、割据者的贬称只留在引句里。同一关系在两个批次中重复的只保留一条，合并所引主张。《资治通鉴》《通典》等来源由本包登记（`sux-source-*`），供后续资料包引用。批次 `sux-geo-v1` 补 CBDB 生卒与 Wikidata 坐标：37 人记 CBDB 编号，其中 12 人有生卒主张（CBDB 只有 Tackett 估算卒年的不录年份）；16 处地点有近似点位（西海郡是行政区划，只记坐标主张、不加点位；含 `fd-`、`st-` 的扬州、太原、黎阳、乐寿，外部编号与足迹写回原文件），在已有点位的地点发生的事件同时加点位。复核补并列的异说以 `sux-*-claim-*-tj`、`-bs` 等为键，记在原批次下。批次 `sux-registry-v1` 登记新对象与共用版本；`sui-tang.json` 同批给五条已有主张补标 disputed（开通济渠的征发地、窦建德称号与年号的年月、被擒月份）。

`data/knowledge/tang-expansion.json` 是唐代的扩充与精修，前缀 `tx-`，采集方案见 `docs/plans/tang-expansion.md`：新增 283 个对象（149 位人物、73 个事件、22 部文献、14 项制度、13 处地点、7 个文化条目、3 个政权、2 件器物），按开元天宝，安史之乱，藩镇与中唐朝局，党争、宦官与唐末，佛道与外来宗教，初盛唐诗人，律令官制选举与财政，经史历算医药与典籍，吐蕃南诏与河陇，辽东海东与日本，开国统一与贞观君臣，中晚唐诗文与传奇，高宗武后与中宗睿宗朝，突厥回纥与西域，书画乐舞与营造十五个主题批次整理；三个精修批次为 `sui-tang.json`、`script.json`、`five-dynasties-ten-kingdoms.json` 原有的 59 个唐代对象补主张；`tx-geo-v1` 是 CBDB 生卒年与 Wikidata 坐标。共 2053 条主张、2327 条证据、347 条关系、341 段概述，其中 237 条主张标为 disputed。原文由 GPT 采集，Claude 按固定 oldid 的页面显示文字逐条回查引句与 inputs 的 SHA-256，统一措辞，据已有主张补事件时间、主张的 `relatedIds` 与关系，另从已登记的本纪、列传页面补了 10 条带纪年的主张（键以 `sup-` 开头），并撰写全部概述。材料以新、旧《唐书》对读为主，参《资治通鉴》《旧五代史》《新五代史》《宋高僧传》《历代名画记》《唐朝名画录》《宣和书谱》《唐才子传》《全唐文》及作品的序跋与正文；秦叔宝、尉迟敬德两条《新唐书》卷八十九的对勘用识典古籍数字文本，没有固定修订号。CBDB 生卒年取在线 API 与官方 SQLite 快照（2026-11-07），只录公元年；坐标取 Wikidata 条目固定修订的 P625，记为 interpretation，足迹精度为 approximate。天宝三载至至德三载称“载”，武周用周正，十一月、十二月的纪年按朔闰表换算公历年。同批给 `sui-tang.json` 四条已有主张补标 disputed（房玄龄名字、史思明称号、史朝义结局、韩愈籍贯与贬所），并给 38 个已有人物补 `externalIds.cbdb`。本包主张自身大多没有 `validTime`，事件对象中开元括户、白江口之战、牛李党争没有时间。此后第二轮 44 组补采通过主应用在线增量导入正式 SQLite 数据库，未合回本仓库的 `tang-expansion.json`，详见 `docs/handoffs/tang-round2.md`。

样板整理对象用 `ym-` 前缀保持稳定身份；其中地点与CHGIS治所的跨来源对应通过单独的 interpretation 主张明确记录，原编号保存在 externalIds 和证据定位中，不改变或自动合并已有地图对象。

对象沿用 `cliopatria-*` 或 `chgis-v4-*` 身份，TGAZ 地名对象使用 `chgis-tgaz-<原始id>`。不同来源不按名称、坐标或 Wikidata 自动合并。`MapRecord.id` 为 `<layer>:<recordId>`，保存稳定对象 ID、数据集版本、原编号、覆盖年代、截面年、范围框与原属性；几何仍在原图层。由府界合并生成的 1820 省级范围没有独立原始编号，originalId 为空，保留派生方法与处理编号。TGAZ 只按原文 `historical_context.part of` 的父 ID 导入两端均已收录且年代可读的 `recorded_under` 关系，原始父名称和日期保留；不按 `parentName` 猜测父对象，也不把治所点当作辖域。

自动导入的主张均为 `source_record`、审核状态为 draft，不冒充独立核实的事实；带定位到具体记录的证据，不复制史料全文。对象 `validTime` 保持未知；名称、足迹和主张各带来源记录自己的覆盖期。来源概图使用 schematic，治所点使用 approximate；`Footprint.nature` 分别标识 territory、influence、administration、seat、location，避免将影响范围混成行政管辖。对象查询按实际记录区间筛选，不用最早与最晚记录填补中间缺年。

## 当前地图记录

`data/atlas/places.json` 保存 dataset 和 places。每条地点记录包含 CHGIS 原始 id、name、romanizedName、kind、level、startYear/endYear、longitude/latitude、sourceUrl，以及可选 parentName/note。年份为无零年的带符号整数，筛选条件是 `startYear <= year <= endYear`。

dataset 保存来源、归属、实际记录数量、年份范围、采集年份 queryYears 和覆盖说明 coverage。原始响应单独存入 `data/atlas/raw/`，可以重跑导入。地图不会把同名同坐标的不同历史记录自动合并，也不会补造缺失的年代或坐标。`data/atlas/corrected-records.json` 记录有文献依据的年代勘正和来源注记错配：导入时按其中的 startYear/endYear 改写起讫年，只标注错配的记录年代与坐标照旧，原始响应不改；provenance 的 correctedRecords 保存同一清单。

## 当前疆域记录

`data/territories/territories.geojson.gz` 保存 Cliopatria 的时期多边形，每条包含稳定 entityId、唯一时期 id、中文名与源名、polity/relation 类型、有效起讫年、Polygon/MultiPolygon、定位点、范围框、颜色和出处。当前不导入外交关系和带 components 的汇总容器，避免把联盟、春秋战国或五代十国时期本身当成国家。

按 `startYear <= year <= endYear` 获取当年的中国及周边记录。源记录起于0年时转为1年，止于0年时转为前1年，原值保留；零年转换本身不改变任一非零年份的包含关系，年代勘正另行收窄适用期。`index.json` 的 changeYears 包含开始年与结束后的第一年，前后端可按变化区间复用相同图形。文件更新会刷新后端解析缓存。

区域窗口由索引顶层 regionBounds 定义。多边形按窗口裁剪；borderGeometry 是原始边界与窗口的交集，裁剪产生的矩形边缘不当作历史国界绘制。客户端按实际视野组织政权与势力列表，几何、来源和校验信息见 provenance.json。

接口在读取时依 calibrationPeriod 附上 `period`（勘正分期的名称与起讫年）。分期表示名称与源图的适用区间，不等于政权完整存续年表。`/api/v1/territories/entities/{entityId}` 返回一个政权全部源图记录的年代（不含几何）及其勘正分期与依据，卷宗以此显示"疆域版本"。

`calibration.json` 规定区域收录、分期名称、年代约束和异常记录撤下规则。勘正保留 nativeName、sourceRow、rawFromYear/rawToYear；分期记录附 calibrationNote/calibrationSources，实体按勘正身份区分。年代约束仅取源图时间与政权分期的交集，不外推几何。索引 coverageGaps 记录分期内缺图年份及撤下存疑原图所涉地区，coverageNote 说明概图精度；缺图不能解释为历史上没有政权。

## 中国内部区划

公开索引位于 `data/china-divisions/index.json`；几何位于 `.local/china-divisions/divisions.geojson.gz`，可由 `CHINA_DIVISIONS_PATH` 覆盖。每条保存 id、name、level、typeName、有效年代、隶属、出处、labelPoint、bbox 和 Polygon/MultiPolygon。

level 包括 polity（局部政权）、province（州/路/省）、prefecture（府/州/郡）、county（县）。具体历史名称以 typeName 为准，不把古代所有一级区划称为省。截面记录有 snapshotYear 且仅当年生效；每个 level 独立优先当年截面，其他层仍可读取连续时期记录。源编号为占位值（如 -9999）的记录互不相干，不按源编号归并，以记录 id 作为 entityId；typeName 为“非政区国土”的记录按原类型显示，不归入府州郡级。

## 对象模型

```text
HistoricalObject ── type → 对象类型登记表（data/object-types.json）
   │  names[]（随时间变化的名称）· validTime · footprints[]（点、区域、路线）
   ├── Claim（主张）：subjectId + property + value，或一句陈述；带 validTime、certainty、evidenceIds
   │      └── Evidence ── editionId → Edition ── sourceId → Source（可关联 type=work 的文献对象）
   └── Relation（关系）：relationType + fromId + toId；带 validTime 与 claimIds

ObjectDescription → 对象 + 概述（整理文字 + 所据主张）
Topic → 研究问题 + 口径说明 + 对象 + 分节（整理文字 + 所据主张）和 / 或专题树节点
Exhibition → 分卷、场景与段落，引用库内对象、关系、坐标、主张、证据与图像
Media → 对象的本地/持久化资源图片或外部图文链接：来源页、说明与许可
```

| 对象 | 主要字段 / 职责 |
| --- | --- |
| HistoricalObject | 稳定 id、type、名称与分时期名称、外部标识、存续时间、空间足迹、主张 |
| Footprint | point（经纬度）或 region/route（geometryRef 指向图层记录）；exact / approximate / schematic；需有主张或来源 |
| Claim | statement、kind、subjectId，可选 property/value（文本、数值与单位、时间、对象）、relatedIds、validTime、certainty、reviewStatus |
| Relation | relationType、fromId、toId、validTime、claimIds（至少一条）、可选的 summary，participated 可另带 participation |
| Evidence / Edition / Source | 证据定位到卷、篇、页与版本；来源与版本分别登记权利 |
| ObjectDescription | objectId、text、claimIds（至少一条）、passages（所据篇章：editionId + 卷与篇名）、authoring；`text` 为多段白话叙述（空行分段，长文支持 `### 小标题`、`> 引文` 与 `**加粗**`；首段须为纯叙述句，供扉页“一人/一事”提取首句）；`claimIds` 作为核心事实锚点，不要求与正文逐句对应 |
| Topic / Exhibition | 专题与特展，引用对象、主张与证据；专题可带分节文章、专题树或两者；特展按 scenes 顺序或分卷连读；`authoring` 记录整理方法与是否由 AI 辅助 |
| Media | objectId、kind、file、sourceUrl、pageUrl、caption、creator、license、primary、sourceId；有 file 的是本地/持久化资源图片（含仓库预置与在线上传），没有的是外部链接 |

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

人物属性有字、籍贯（文本，写材料所用的当时地名）、生年、卒年、庙号、年号、称号、爵位、帝号、谥号与死亡记载。没有年代的属性（如字、庙号）对任何年份都适用。

实体 ID 为稳定且非空的字符串，名称不充当身份。修改标题不改变 ID；同名对象必须分配不同 ID。导入执行跨对象引用校验；数值主张必须有单位，属性及对象值需符合登记表。缺少来源细项可继续补充，不新增逐条人工审批或许可阻断。

`participated` 关系可带 `participation: {role: string, sideId: string | null}`。角色必须有文本；阵营以人物、群体或政权对象为锚，证据主张必须同时涉及参与者、事件和阵营锚。阵营只用于这场事件，不推定长期结盟；未收录阵营时为 null。比如徐达在鄱阳湖之战的角色为“前锋将领（随后还守应天）”，sideId 指朱元璋。`succeeded_by`（后继为）也可连接两个人物，表示材料记载的君主继位，证据主张须记载继位本身。`followed`（归附）连接两个人物，只表示材料记载的投奔、追随或受聘，不推定此后始终从属。人物 `title`（称号）、`nobleTitle`（爵位）、`imperialTitle`（帝号）、`deathCircumstances`（死亡记载）均为文本属性，由各条 Claim.validTime 控制适用时间，与 names[] 独立。

Topic 字段：title、researchQuestion、summary、scope（地域、年代与统计口径的总说明）、year（打开专题时的页面纪年，可空）、order（文明首页排列顺序，可空，不重复）、plate（图版图片路径，可空）、objectIds、sections、nodes、lanes（专题树各列的名称，可空）、authoring；sections 与 nodes 至少有一项。每节 `{title, text, claimIds}`，claimIds 至少一条；text 是整理文字，不是史料原文。Exhibition（SQLite schema v7 取代旧 Tour）字段：title、subtitle、genre（`turning_point | figures | inquiry | comparison`）、eraLabel、yearStart、yearEnd（均非 0）、researchQuestion、summary、order、coverImage（可空）、featuredObjectIds、theme（DynastyTheme）、audioTracks（AudioTrack[]）、defaultTrackId（可空）、topicId（可空）、scenes（至少两幕，首幕须为 `cover`）、reviewStatus、authoring；每幕按 `kind` 区分 `cover` / `map` / `portraits` / `desk` / `juxtapose`，严格引用库内 `objectIds`、`claimIds` 与有效坐标 `footprint`。`authoring` 为 `{method, aiAssisted, note}`，记录整理方法，界面不显示。导入时校验专题、特展引用的对象、主张、证据、坐标、专题与批次都已收录。

**专题树。** 文明透镜下一级是专题，如“文字”。专题树是共享对象图上的一个整理视图，不另存一套图。节点为对象节点 `{id, objectId, text, claimIds, lane, main, year?, figure?, plate?}` 或问题节点 `{id, kind: "question", title, text, lane, year?, attach}`。对象节点的 text 是整理文字，至少引一条主张；问题节点是思辨入口，不进知识库，不需要主张，`attach` 指向本专题的其他节点。`lane` 是列号（0—12，0 为主干），`main` 标记主干；`year` 是纵向位置的页面纪年，对象节点缺省取对象起年。`figure` 指定代表图像所属的对象，树上的小图取它的主图；缺省取节点对象自己的主图，再缺省取第一件例证的图。`plate` 是立像图片的路径（可空）：立像属艺术层的再创作，不是例证，不入 `media`；有立像的节在树上以立像为封面，画成竖幅，整棵树的行距随之放大。专题可带 `lanes`（各列的名称，按列号排列）：有列名的树在顶上标出列名，并把同一列上下相邻的两节用列线相连；列线只表示先后，不是演变主张，两节之间已有演变或影响连线时不再画。树上的边不存在专题里，而是取节点对象之间的 `evolved_into`（演变为 / 源出）与 `influenced`（影响 / 受其影响）关系：多条进入同一对象即合流，一个对象发出多条即分叉。`exemplified_by`（例见 / 例证）把“隶书”这类抽象对象连到具体的器物、文献、地点或事件，地图落点取例证对象的足迹，抽象对象本身不补坐标。“演变为”“影响”多为研究判断，所引主张标为 `interpretation`。导入校验：节点 ID 在专题内唯一，同一对象在一个专题树上只出现一次，问题节点的 attach 指向本专题的其他节点，figure 指向已收录的对象，有列名时每个节点的列号都有对应的列名，各专题的 order 不重复。

**图片。** Media 挂在对象上，分两种。`file` 是资源相对路径：开发资料位于 `apps/web/public/media/<专题或批次>/<名称>.webp`，正式部署资源独立持久化，在线上传为 `media/uploads/<hash>.webp`。图像转成长边不超过 1600px 的 WebP、去掉元数据；`sourceUrl` 保存原图地址，`license` 必填并照来源页记录。`primary` 标记对象主图，每个对象至多一张。长文章、馆藏图集只记 pageUrl，kind 为 article 或 gallery，界面以外链打开。pageUrl、sourceUrl 均须 https；caption 记录图像内容与出处。初始化检查资源文件已存在，在线修订检查新上传哈希文件已发布，同一不可变文件可以被多条记录引用。

关系分页的 objects 除邻接对象外，也包含本页 participation.sideId 所需的阵营锚对象，便于直接显示阵营名称；`labels` 列出这些对象的庙号、年号、帝号、爵位与称号（`{subjectId, property, text, validTime}`），供世系等列表直接显示。卷宗接口另返回 `description`（对象概述，可空；所据篇章的版本与来源并入 editions、sources）与 `references`（属性值指向的对象，如都城），前端据此显示概述与对象名称；另返回 `topics`：对象所在的专题树节点 `{topicId, title, nodeId, nodeName, via}`，对象本身是节点时 via 为空，作为某节点对象的例证时 via 为该节点对象的 ID。

卷宗的 `reading` 为只读浏览信息，基于当前 SQLite 快照计算，不写回原文、主张或关系表。三组条目都以 `id`、`type`、`name` 标识相邻对象，空组返回空数组。

- `mentions` 按正文首次出现顺序列出所提对象。`term` 为第一次命中的原词，`excerpt` 为其所在句的节选，`lead` 取目标概述开头，`hits` 给出 `{start, text, repeat}`。start 是未去除换行、加粗标记的 `description.text` 中从零计数的 UTF-16 偏移，repeat 表示本行此前已提到同一对象。
- `mentionedBy` 反向列出提到当前对象的卷宗及对应的 `term`、`excerpt`。这两组共用一次识别结果。匹配范围为有概述的对象及已收录的人物、事件、作品，优先完整长名，兼用分期名称和有统治关系支持的朝代加庙号。略过自指、孤立单字、歧义未解的同名、小标题和独立引文，书名内部不再拆词。索引随数据库构建时间、内容修订号变化而重建。
- `peers` 仅用于人物。每项的 `events` 列出双方各有 `participated` 关系的同一事件，格式为 `{id, name, claimIds}`，保留两端关系引用的主张并去重。共同涉及一事不能推断二人曾见面或同属一方。

页面用 `focus=A&with=B` 表示一份对读，按两端的直接关系、共同事件、概述摘句组成，任一类存在即可打开。`focus=A&at=B` 表示展开 A 的正文并定位到 B。两种链接仍保留年份、透镜和地图视角。随附的对读小记由 Gemini 依据修订 540 的概述与相关记载整理，保存在 `apps/web/src/features/folio/stories.ts`，仅作阅读层文案。

## 特展与卷宗

`Relation.summary` 是可空的关系简述，提供时须含非空白字符。卷宗、对读页和引用这条关系的特展共读该字段，依据仍由关系的 `claimIds` 提供。在线修订与资料包导入均校验受影响的特展。若展文仍引用某条关系，不能清空其简述、删除关系或将其改到无关对象上。

`Exhibition.continuous` 默认为 false。旧特展按既有方式读取 cover、map、portraits、desk 和 juxtapose。连读特展首项为 cover，正文按 act 分卷，使用 map、portraits 和 plate。标题用于目录，text 用空行分段。查询列表也返回 continuous，acts 和 readingMinutes 用于大厅。

- 各段的 `formerIds` 可承接旧链接，全展的 id 与 formerIds 不可重复。`nextDate` 可在同一场景内更换纪年。paragraph 从零计，须指向第二段或以后的实际段落，year 是页面纪年，label 是题签文字。
- `notes` 的每项以 objectId 指向唯一对象，aliases 列出原文中的别称，relatedIds 指向可继续阅读的对象，claimIds 指向这条注释的依据。text 与 relationId 必须提供一项且只能提供一项。使用 relationId 时，当前对象必须是这条关系的一端。连读模式中的绣像与地图标记都须有相应注释。cases 可附至多两组史料异文，条目引用的 evidenceId 必须属于对应的 claimId。
- map 的 camera 是终点。可指定同结构的 startCamera 和 mobileCamera，分别给出起点和窄屏终点。路线的 startAt 和 endAt 是段内进度，满足 `0 ≤ startAt < endAt ≤ 1`，默认覆盖整段。坐标依旧来自相应年代的点位，缺省年代的点可用作地望。
- plate 供连读特展使用。在 heroMedia、mediaId、lines 中选择一种图版。heroMedia 沿用引首画资源路径，mediaId 要求馆藏图片有文件且属于 focusId。移录的 lines 每行有 text，可选 label 和原句中的 highlight。提供移录时必填 byline，可附 heading。verse 复用 StageQuote 的原文、claimId 和 sourceLabel。
- 卷宗返回 `exhibitions` 数组，按已发布展文中的出场次序提供 exhibitionId、title、sceneId、heading、year、yearLabel、text。关系简述按请求时的记录读取，展览草稿不出现在卷宗中。没有相应条目时返回空数组。

## 历代年表

`data/chronology.json` 供时间脊使用：eras 按中国主要王朝与分裂时期分别切分连续导航窗口，人工“时长折中”权重决定宽度，段内年份线性；通常以后朝建立年衔接，三国与晋以280年西晋平吴为界，清以1644年入关衔接，导航窗口不等于任何单一政权的完整存续。entries 独立保存政权与时期区间（regime / period），可标 approxStart/approxEnd 与说明，每条引用登记的来源。与疆域勘正分期重合的条目取勘正年份；条带只表示存续区间，不表示疆域或正统次序。条目起止年均含在内；仅一家存续的区间用该政权的颜色，多家并立或处在时期（period）区间内的由客户端合成一条，不分家。

条目可带 `objectId` 关联知识对象，尚未完成关联的为 null。此关联不创造地图几何；判断本年是否有疆域时仍须检查当年的 territories 记录。

## 时期目录

`data/periods.json` 保存时期目录的说明文字：`{note, authoring, periods: [{era, summary, scope, gaps[]}]}`。`era` 必须是年表 eras 中的名称，每段最多一条；`summary` 可空，`scope` 写收录范围，`gaps` 列已知缺口。说明由 Claude 撰写，`authoring` 记录整理方法，界面不显示。没有说明的分段照常列出。

`GET /api/v1/periods` 按 eras 顺序返回 `{era, startYear, endYear, note, coverage}`。coverage 只统计有文字材料出处（sourceType 为 text）的主张：对象的某条这类主张（按主张自身年代：时间值，否则 validTime），或引用这类主张的关系，其年代与分段相交，该对象就计入这一段；地图记录的覆盖年代不计。单侧开放的年代按已知一端计，不视为延续到底。分段共用边界年，边界年归后一段，最后一段含终年；一个对象可计入多段。没有已知年代的对象（如夏、商诸王）按年表锚定：年表中带 `objectId` 的政权条目，若该政权自身的文字材料主张都无年代，或某对象只经引用文字材料的关系与该政权相连，就按这条年表的起止中点计入一段。coverage 含 `objectTypes`（类型 → 对象数）、`claims`（这些对象的文字材料主张数）、`disputedClaims` 与 `works`（来源及引用的主张数，按条数降序）。条数表示收录量，不表示历史本身的多少。

## 时间与空间

`HistoricalYear` 保存 `era: BCE | CE` 与大于零的 `year`。页面 URL 采用带符号年份：`-221` 对应 BCE 221，`1` 对应 CE 1。双方均不接受年份 0；内部排序属性不是对外纪年，不能直接展示。

`HistoricalTime` 保存原始表述 originalText、start/end、precision、certainty 和 conversionBasis。当前仅支持年、区间或未知，区间可单侧开放；未知时间不携带规范化边界，不补造月日。区间按历史顺序校验。原始历法到规范化年份的换算依据由录入者提供，本阶段不实现历法换算引擎。

空间以足迹表示：点位带经纬度，区域与路线通过 geometryRef 指向图层中的具体记录，并标注 exact / approximate / schematic；未知位置用空列表，不补造坐标。古河道与历史海岸线尚未建模，地图上的河道与地势是现代地理。

`validTime` 表示历史成立的时间；`createdAt` / `updatedAt` 表示系统录入与修改的带时区时间，登记文件必须显式提供，读取时不会重置为当前时间。输入变化重建时，已有对象保留 createdAt、增加 revision，updatedAt 与 importBatchId 指向本次处理；没有自动存档全部历史修订的实现。

## 证据与审核

主张类型分为 fact、source_record、interpretation；确定程度分为 certain、approximate、disputed、unknown；审核状态分为 draft、in_review、published、withdrawn。已发布主张在字段级必须有证据 ID、审核说明与审核时间；这不代替对证据存在性、支持关系及许可的审查。

来源和版本的 UsageRights 分别登记 acquisition、localProcessing、externalModel、publicDisplay、redistribution、commercialUse，以及条款链接、复核时间和说明。每项初始为 unknown，不能推断为允许。

## 当前 API

### 资料包导入

编辑者和管理员在“设置 → 资料管理”上传 JSON 或 ZIP，在同一个 API 内检查、比较和确认；所有任务接口只对本人开放，写请求继续要求会话 CSRF token，不检查 Origin。

| 方法与路径 | 内容 |
| --- | --- |
| POST /api/v1/imports | multipart 的 file 字段；创建任务并同步检查，201 返回 ImportJob。内容未通过时 status 为 invalid、issues 列出位置和原因，不写入历史记录 |
| GET /api/v1/imports | 最近 30 个本人任务摘要，包含实际结果数量 |
| GET /api/v1/imports/{id} | 任务状态、比较记录、覆盖选择、检查 token、问题及提交结果 |
| POST /api/v1/imports/{id}/preview | `{overwrite: ["种类:记录ID"]}`，重新检查所选覆盖；新增自动选用，相同跳过，冲突默认保留当前 |
| GET /api/v1/imports/{id}/record?kind=objects&record_id=... | 当前与包内业务字段、预览图地址及 stale 标识 |
| GET /api/v1/imports/{id}/media/{hash}.webp | 本人暂存图像预览，不经公共资源映射 |
| POST /api/v1/imports/{id}/commit | `{token}`，按已检查选择原子提交；同任务重复确认返回第一次结果 |
| DELETE /api/v1/imports/{id} | 取消未提交任务并清理其暂存目录，204；已导入任务不提供撤回 |

JSON 沿用 `KnowledgeBundle` schemaVersion 1，支持 objects、claims、evidence、relations、descriptions、sources、editions、media、topics、exhibitions；mapRecords 非空时拒绝，地图数据仍通过原开发命令准备。ZIP 根目录放 bundle.json，随包图像位于 media/；不下载远程 URL。上传最多 100 MB，ZIP 展开最多 250 MB、5000 个成员，路径须为包内相对路径，不接受符号链接、重复路径或加密 ZIP。随包图像复用编辑器的 JPEG/PNG/WebP 解码、尺寸检查及 WebP 规范化。

记录的 createdAt、updatedAt、revision、revisionNote、importBatchId 由服务器维护，输入中这些字段可省略，比较时不计入。每种记录以稳定 ID 区分，包内重复 ID 拒绝；不按同名合并，不隐式删除现有记录，已有对象类型保持不变。对象 claimIds、主张 evidenceIds 按实际 subjectId/claimId 归属补齐；明确给出的引用会检查存在性与归属，这两组反向索引不作为内容冲突字段。补齐涉及已有记录时在预览中标记“关联更新”。其他业务字段按整条记录选用包内或当前版本。

预览复用领域模型与图校验，引用可以指向同包或已入库记录，并检查受影响的概述唯一性、主图唯一性、关系依据与地图来源引用。检查 token 绑定原包 SHA-256、业务内容、选择及相关记录/查询成员版本。确认前在只读快照验证，写事务中复核相关版本和成员后调用共用 writing.py 写记录、查询索引、修订摘要和本任务结果；相关编辑或新增冲突返回 409，要求重新检查，无关修改不使任务失效。记录与任务状态一并提交，进程中断不会留下半批资料。

import_jobs 状态为 uploaded（文件已接收，可重新检查）、invalid、preview、committed、cancelled。原包、规范化 bundle.json 和图像暂存于 storage/imports/{id}/，不公开映射；已提交任务保留原包与实际修订结果。确认先发布不可变哈希图像，后提交数据库；失败可能保留未引用图像，不在失败处理里删除共享文件。取消只清理该任务的暂存目录。JSON 图像引用须已入库或已上传，新图像使用 ZIP 携带。

结果包含 created、updated、skipped、committedAt 及逐条 changes（种类、ID、标题和前后修订号），关联更新包含在实际 updated 中。对象相关修改写入 change_log，所有记录的批次与操作者可从 import_jobs 和导入批次追溯。当前客户端完成后失效知识查询缓存，其他浏览者重新进入或刷新获取更新。

### 在线修订

访客读取接口保持公开；以下接口要求编辑者或管理员登录，写入使用相同的会话和 CSRF 边界。

| 方法与路径 | 内容 |
| --- | --- |
| GET /api/v1/objects/{id}/editing | 返回对象及当前编辑所需的 claims、evidence、relations、descriptions、sources、editions、media、references 和 referenceClaims；包含完整修订号，禁止缓存。referenceClaims 是其他对象的只读引用依据，不并入当前对象的可编辑记载 |
| PUT /api/v1/objects/{id}/editing | 原子保存该对象及本次相关变更，返回最新 EditingView；网址 ID 与输入对象 ID 须相同 |
| POST /api/v1/objects | 同一输入结构，新建对象并返回 EditingView，201 |
| GET /api/v1/authoring/sources?q=史记 | 编辑器选择来源，最多 50 条 |
| GET /api/v1/authoring/editions?source_id=source-shiji | 该来源的全部版本 |
| POST /api/v1/media/uploads | multipart 的 file 字段；JPEG、PNG、WebP，最多 10 MB、4000 万像素；输出 `{file,width,height}`，201 |

保存输入为 `{object, claims?, evidence?, relations?, descriptions?, sources?, editions?, media?, removed?, note?}`。object 必填，各种数组只提交实际新增或修改的记录；每条为 `{id, expectedRevision, data}`，新记录的 expectedRevision 为 null，已有记录为读取到的修订号。data 只收该种记录的业务字段，不接受系统时间、实际 revision、录入者、账户角色或导入批次；具体字段以 OpenAPI 的输入模型为准。服务器保留 createdAt，生成 updatedAt 与下一修订号。已有对象类型不在单条修订中改变。

来源和版本只允许补建；已有共享条目供选择，避免一次人物修订更改所有引用。`removed` 为 `{kind,id,expectedRevision}` 列表，kind 仅可为 claims、evidence、relations、descriptions、media；省略记录不表示删除。禁止从当前卷宗覆盖或删除不属于它的资料；删除仍被其他概述、专题、关系等引用的记载或出处时返回 422。对象本体删除、共享来源改写、地图几何和专题编排没有写接口。

复用 KnowledgeBundle 的类型、属性与引用校验，并从 SQLite 解析已存在的引用。所有将覆盖或删除的记录都核对修订号，冲突返回 409 及涉及记录的 expectedRevision/currentRevision；界面保留输入，可查看当前资料或确认后重新载入。记录、双向关系索引、名称检索、时间空间观察、修订摘要在同一事务提交。`change_log` 只记操作者、对象、时间、说明和修改前后修订号，不是完整内容版本库。状态接口增加 onlineAuthoring、contentRevision、lastEditedAt。

图像按 EXIF 方向归正，去元数据，长边最多 1600px，转成 WebP 后按内容 SHA-256 发布到 `media/uploads/<hash>.webp`。文件完成发布后，保存资料才可引用它；写库失败可能保留未引用文件，不删除已发布哈希文件。API 只读写上传目录，Nginx 只读映射所有资源。共享同一图像的记录可以引用同一路径。上传文件不进入 Git，亦不进入应用镜像。

保存后，当前客户端失效知识查询缓存并重新取数；其他浏览者重新进入或刷新获取更新，不做实时推送。卷宗响应增加 media，显示图像及其来源与许可。

### 账户与查询

账户接口：访客可读取会话并登录；其余操作须登录，成员管理仅管理员可用。Cookie 为 `jiuzhou_session`（HttpOnly、SameSite=Lax、路径 `/api`，HTTPS 时 Secure），14 天有效；数据库只保存随机凭证的 SHA-256。不检查 Origin 来源，登录后写入仍须传 `X-CSRF-Token`，取自 session 响应的 csrfToken。Nginx 保留带端口的 Host，API 只在内部网络接收其代理请求。401 为未登录，403 为权限或 CSRF 不符，409 为用户名重复或最后一位管理员限制，422 为输入错误，429 为五分钟内十次登录失败。用户名为 3—32 位字母、数字、下划线或短横线，密码 10—128 位，Argon2id 散列。所有用户响应均不含密码散列。

| 方法与路径 | 输入及返回 |
| --- | --- |
| GET /api/v1/session | `{user, csrfToken}`；访客两项为 null；禁止缓存 |
| POST /api/v1/session | `{username, password}`，设置 Cookie 并返回会话；无公开注册 |
| DELETE /api/v1/session | 退出当前设备，204 |
| PATCH /api/v1/account | `{displayName}`，返回更新后的 User |
| PUT /api/v1/account/password | `{currentPassword, password}`；保留当前会话，撤销其他会话，204 |
| GET /api/v1/users | 管理员读取成员 User 列表 |
| POST /api/v1/users | `{username, displayName, role}`；role 默认为 editor；201 返回 `{user, initialPassword}`，初始密码只显示一次 |
| PATCH /api/v1/users/{id} | `{displayName, role, active}`；停用或角色变更撤销该成员全部会话，不能停用或降级最后一位有效管理员 |
| PUT /api/v1/users/{id}/password | 管理员重设其他成员密码，返回 `{user, initialPassword}` 并撤销其全部会话；本人在账户栏目修改 |

User 为 `{id, username, displayName, role: admin|editor, active, createdAt, updatedAt}`。第一位管理员通过 `python -m jiuzhou_api.manage` 交互创建，已有管理员时拒绝再次初始化。账户和会话均保留在同一 SQLite 中，容器重建不丢失。

| 方法与路径 | 返回内容 |
| --- | --- |
| GET /api/health | API 存活状态，不检查数据库 |
| GET /api/ready | 检查 SQLite 表结构和运行目录数据；未就绪返回 503 |
| GET /api/v1/overview | 当前数据集 ID、实际地点与来源数、模块状态 |
| GET /api/v1/atlas | 地图数据集信息与全部已导入的地点记录，供前端按年份/名称筛选 |
| GET /api/v1/territories/index | 疆域数据集、有效年范围、变化年份与朝代入口 |
| GET /api/v1/territories?year=1100 | 当前年份中国及周边政权与势力 GeoJSON，含来源与时期信息 |
| GET /api/v1/china-divisions/index | 中国内部区划的层级、年代、截面年份和来源覆盖 |
| GET /api/v1/china-divisions?year=1911&level=county | 当年的内部行政区划 GeoJSON，level可为all/polity/province/prefecture/county |
| GET /api/v1/territories/entities/{entityId} | 一个政权的全部源图记录年代（不含几何）与勘正分期 |
| GET /api/v1/object-types | 对象类型与关系类型登记表 |
| GET /api/v1/chronology | 时间脊使用的时代分段与政权区间，带来源 |
| GET /api/v1/periods | 时期目录：每个时代分段的说明（可空）与收录统计；知识库不可用时 `knowledgeReady` 为 false、`coverage` 为 null，说明照常返回 |
| GET /api/v1/sources | SQLite 中当前来源列表，含在线补建的来源 |
| GET /api/v1/knowledge/status | 当前索引版本、实际数量、导入批次 ID 与区划几何是否已导入；未导入返回 503 |
| GET /api/v1/import-batches/{id} | 导入时间、方法和逐输入文件 SHA-256 |
| GET /api/v1/objects?q=长安&type=place&year=750 | 跨年份名称与外部编号检索；type、year（或成对的 start、end 区间）、bbox、sourceId 可选，limit 1—100、offset 从 0 起；返回 items/total/limit/offset。sort=birth 时按生年由早到晚排列，生年未知者在后，同年按对象 ID 排列；摘要的 birthYear 为生年或 null，公元前年份为负数，多条生年取最早的已知年份。默认按名称排列。摘要另带 startYear、endYear 与 spanBasis：人物为最早的生年与最晚的卒年，其他对象为 validTime 的起讫年，此时 spanBasis 为 own；两者都没有时退回本库记录覆盖的最早与最晚年份，spanBasis 为 records（记录覆盖不等于存续）；仍没有则三项均为 null |
| GET /api/v1/footprints?year=1363&types=event,place&bbox=115,28,118,31 | 有明确时间的点位足迹 GeoJSON；types、bbox 可选；未指定 types 时包括全部类型 |
| GET /api/v1/timeline?start=1351&end=1398&types=event | 对象 validTime 与闭区间相交的时间条目；types 可选；limit 1—100（默认30）、offset 从0起，返回 items/total/limit/offset |
| GET /api/v1/timeline/index?types=event | 全部有年份的时间条目的精简索引，一次返回、不分页：`{items: [{id, type, name, startYear, endYear, certainty, originalText, described}]}`，按起年、对象 ID 排列；described 表示对象有概述。types 可选，规则同 timeline |
| GET /api/v1/variants?start=1271&end=1368 | 年代与闭区间相交、且有 certainty 为 disputed 的主张的对象，按年代、对象 ID 排列：`{items: [{subject: ObjectSummary, groups: [{property, claims}]}], total, limit, offset, evidence, editions, sources}`。同一属性的主张归成一组，没有属性的归入 property 为 null 的一组；evidence、editions、sources 只含本页主张所引的记录。对象按自身的起讫年归位，没有时按本库记录覆盖的年份，再没有则取最早的相关对象自身年代的中点，全无年代的不返回。limit 1—100（默认30）、offset 从0起 |
| GET /api/v1/objects/resolve?layer=atlas&recordId=hvd_112264 | 将现有地图记录解析为稳定对象；layer 为 territories/china-divisions/atlas |
| GET /api/v1/objects/{id} | 对象本体，含分期名称、足迹与主张 ID |
| GET /api/v1/objects/{id}/dossier | 结构化卷宗，含对象、概述、全部主张、证据、版本、来源、reading 与已发布的特展条目 exhibitions |
| GET /api/v1/objects/{id}/relations | 双向关系与邻接对象，year、relationType、limit、offset 可选。limit 为 1 至 200，默认 30 |
| GET /api/v1/objects/{id}/map-records | 分页列出原始地图记录；year、limit、offset 可选，不含几何 |
| GET /api/v1/claims?start=1351&end=1398&types=person&properties=birth,death&certainty=disputed | 按主张自身年代（时间值，否则 validTime）与区间相交、主题对象类型、属性和确定程度筛选；条件均可选，指定年代时未知时间不返回；返回 `{claim, subject, startYear, endYear}` 分页 |
| GET /api/v1/claims/{id} | 单条主张 |
| GET /api/v1/claims/{id}/provenance | 主张及完整 Evidence → Edition → Source 追溯链 |
| GET /api/v1/relations/{id} | 单条关系与主张 ID |
| GET /api/v1/evidence/{id} | 单条证据与版本 ID |
| GET /api/v1/citations | 每种来源及其被引用的版本（卷次），附证据条数与主张条数 |
| GET /api/v1/editions/{id}/claims | 某一版本支持、反驳或限定的主张，附该版本的证据与主题对象摘要；limit、offset 可选 |
| GET /api/v1/editions/{id} | 具体资料版本与来源 ID |
| GET /api/v1/sources/{id} | 当前知识索引中的来源快照 |
| GET /api/v1/topics | 全部专题（不展开），另附 nodeCount、startYear、endYear（由节点纪年推出，可空）；按 order 排列，未设 order 的按 year 排在后面 |
| GET /api/v1/topics/{id} | 专题及其节点纪年（`years`，节点 ID → 页面纪年或 null）、所引对象与例证对象、树内的演变 / 影响关系与例证关系、所引主张与追溯链、图片（`media`），以及 `alsoIn`（对象 ID → 收录它的其他专题与节点） |
| GET /api/v1/exhibitions | 已发布特展列表，含 continuous 与 acts（已登录用户传 `include_drafts=true` 可含草稿） |
| GET /api/v1/exhibitions/{id} | 特展及场景、随文注释和异文引用的对象、主张、证据、版本、来源、媒体与关系 |
| GET /docs | FastAPI 交互式接口文档 |

对象 `year` 筛选表示该年有已收录时间记录，`start`/`end` 表示区间内有这类记录（须成对给出，不可与 year 同用），均不宣称完整存续；对象有生年或卒年主张时，其时间记录先按生卒年裁剪，生前身后的称号、追赠等记录不使对象匹配生卒年以外的年份；未知时间不匹配年份筛选，未限定 year 时仍可查询。`bbox=west,south,east,north` 是视野相交筛选，不是点在历史疆域内的精确判定；与 year 同用时必须同一条足迹同时匹配时空。来源筛选表示对象含该来源的引用。未知对象返回 404，非法筛选返回 422，未导入、损坏或表结构版本不符的数据库返回 503。地图和知识查询共用此数据库，不回退到仓库文件。

点位 Feature 的 `id` 为 `<objectId>:point:<足迹序号>`；geometry 仅有 Point。properties 含 objectId、type、name（当年分期名称，未匹配则用对象名）、precision（exact/approximate/schematic）、nature、startYear/endYear、validTime、claimIds、sourceId。仅按足迹自己的 validTime 筛选，未知时间不返回，不沿用对象寿命或邻年位置；开放边界为 null，单年起讫相同。同对象可有多条足迹，序号随资料版本可变，焦点应保存 objectId。

时间条目为 `{object: ObjectSummary, startYear, endYear, precision, certainty, originalText, claimIds}`。使用对象明确的 validTime，不把地图记录覆盖期拼成完整存续；未知时间不返回，开放边界为 null。按起年、止年、对象 ID 排序；同年排序不表示事件先后。types 是逗号分隔的已登记类型，空值、未知类型、年份0及反向区间均返回422。数据库未就绪时返回503。

已实现离线初始化、统一查询、账户、在线修订与主应用资料包导入。专题与特展可随资料包入库，单条网页编排未实现。地图时点接口继续独立应用同层截面优先规则；知识对象查询保留所有原记录，不用时点显示优先级撤销材料记载。
