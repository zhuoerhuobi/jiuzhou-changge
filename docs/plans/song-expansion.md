# 宋代资料扩充：采集方案

> 状态：**待采集**。
> 制定：2026-11-12 · Claude

## 1 目标与分工

按清代扩充（`data/knowledge/qing-expansion.json`，PR #74）的标准扩充宋代（960—1279，含同时期的辽、西夏、金）：新增约 350 个对象，给仓库里已有的宋代对象补属性。宁少勿滥，核验不了的删去，在交接清单里写明，不为凑数硬收。

| 谁 | 做什么 | 不做什么 |
| --- | --- | --- |
| GPT | 按第 3、4 节逐批采集原文、核验定位，把对象、主张、证据、关系、来源、版本、批次填进 `data/knowledge/song-expansion.json`；每个数据 PR 附第 5 节的交接清单 | 不写对象概述（不填 `descriptions`），不写专题、导览、时期概要、收录范围与 README 等文档；不改 `song-expansion.json` 以外的文件；不改前端与后端代码 |
| Claude | 本方案与对象清单；每个 PR 按 oldid 重新抓取页面逐条核对；统一主张措辞；撰写全部对象概述；`periods.json`、README、PROJECT、SCHEMA；已有对象的外部编号与足迹；合并 | 不替 GPT 重做采集；出处有问题的条目退回或删除 |

GPT 落笔的文字只有数据字段：主张的 `statement` 与 `qualifiers`、参与关系的 `role`、事件 `outcome` 的值、证据的 `interpretation`、批次的 `method` 与 `note`。都按第 2 节的平实写法照材料记，不发挥，不串联成文；合并前由 Claude 统一。

## 2 标准

格式与粒度照 `qing-expansion.json`，字段见 SCHEMA.md。可对照的样例（按 id 在该文件里查）：

- 人物对象与属性主张、证据：`qx-person-fan-wencheng`，`qx-conquest-claim-fwc-courtesy`、`qx-conquest-claim-fwc-taizu`。
- 关系（归附、带角色与阵营的参与）：`qx-conquest-relation-fwc-nurhaci`、`qx-conquest-relation-fwc-dalinghe`。
- 异说并列：`qx-conquest-claim-kyd-guilin-chuan` 与 `qx-conquest-claim-kyd-guilin-benji`。
- 带时间的事件对象：`qx-event-tianming`；有点位的事件与地点：`qx-event-shenyang-capital`、`qx-place-hetuala`。
- CBDB 生卒与 Wikidata 坐标：`qx-geo1-claim-fan-wencheng-birth`、`qx-geo2-claim-shanhaiguan-position` 及其证据、版本。

### 2.1 唐代第一轮出过的问题

唐代第一轮（PR #100）原文可靠，但有几处没做到，这一轮每个 PR 交之前先自查：

1. **关系太少**：283 个对象只交了 24 条关系。这一轮关系是硬任务，见“关系”一节，每个人物、每个事件都要有。
2. **事件没有时间**：73 个事件只有 14 个写了 `validTime`。事件对象必须有时间，并有一条带年的主张作依据；确实无纪年可据的，在交接清单里逐个说明。
3. **主张没有系年**：史书主张几乎都没写 `validTime`。传文里有年号纪年的，一律换算后写上。
4. **人物浅**：多数人只有六七条，停在字、籍贯、享年的对勘上。照 2.2 的清单读完本传。
5. **诸帝没有补属性**：庙号、谥号、年号、陵都要有。
6. **格式**：有引句用省略号拼接两处原文（应拆成两条证据）；有定位写成“卷096”“新唐書/卷96·…”（应是“卷九十六·某某传·……”）；有 `inputs` 的页面标题与实际页面不符。

### 2.2 人物：照本传逐段读

有专传的人物，按下面的清单把本传过一遍，材料里有的各立一条，没有的不补：

1. 字、籍贯、家世（父祖有名位的写一条；父、子是对象的连 `kin`）。
2. 出身：科第、门荫、辟署、归附，带年。
3. 仕履：关键的迁转三到五条，各带年；宰执写明入相、罢相之年。
4. 所参与的大事：每件一条，带年，`relatedIds` 连到事件对象，并写 `participated` 关系（角色照材料，阵营有明文的写上）。
5. 奏议与言论：一两条，引一句原话，statement 只转述其主张。
6. 著述：书名、卷数；作品是对象的连 `authored`。
7. 去世：年、月、地点、年岁、赠官、谥号；死于非命的写 `deathCircumstances`。
8. 对勘：以上各项凡本纪、他传、志或别的史书所记不同的，各立一条并标 `disputed`。

做完后，有专传的人物应有 10—14 条史书主张，其中至少 4 条带年。无专传、材料只有几句的，照实有多少写多少，在交接清单里列出“材料已尽”的名单。

### 出处

- 正史为主：《宋史》；辽、金、西夏事用《辽史》《金史》与《宋史·夏国传》，宋元之际参《元史》。参《续资治通鉴长编》《建炎以来系年要录》《三朝北盟会编》《文献通考》《宋会要辑稿》。正史无传的人物与作品取序跋正文、《四库全书总目》提要、宋元人笔记、文集、画史、僧传。
- 已登记的来源：《宋史》`fd-source-songshi`、《辽史》`sljx-source-liaoshi`、《金史》`sljx-source-jinshi`、《元史》`ym-source-yuanshi`、《四库全书总目》`mx-source-siku`、CBDB `mx-source-cbdb`、《梦溪笔谈》`sc-m-source-mengxi`、《宣和画谱》`sux-source-xuanhe-huapu`、《宣和书谱》`tx-source-xuanhe-shupu`、《宋高僧传》`tx-source-songgaosengzhuan`、《资治通鉴》`sux-source-zizhitongjian`。《续资治通鉴长编》等新书按下条登记。
- 页面标题：`宋史/卷001`（三位数字）、`續資治通鑑長編/卷001`；《辽史》《金史》与各种笔记、文集的标题以维基文库实际为准。
- 原文取维基文库固定 `oldid`。页面在别的资料包里登记过版本的（在 `data/knowledge/*.json` 的 `editions` 里按 `url` 查），沿用那个版本的 id 与 oldid，不另登记。
- 维基文库缺卷或修订异常（空白、错卷、明显脱文）时，用汉籍全文资料库核对，或用 Kanseki Repository 的文本并按 git 提交固定；在证据里写明所用版本。识典古籍没有固定修订，尽量不用。ctext 不用。不用来源不明的转载、百科、现代论著。
- 来源（`sources`）跨包共用，先建者拥有，已登记的沿用其 id；新书按 `sox-source-<拼音>` 登记。

### 证据

- `excerpt` 与该修订页面的**显示文字逐字一致**：繁体原文、标点照录，专名号、书名号、增删字模板里的字都算正文。显示文字以 `https://zh.wikisource.org/w/index.php?oldid=<N>&action=render` 返回的页面去掉标签后的文字为准（去掉样式、隐藏元素与脚注回链），比对时忽略空白。**引句不用省略号拼接**，要引两处就写两条证据；不跨过行内小注（显示为〈……〉）；不引卷末的现代校勘记。
- 只存极短引句（一般 8—40 字），不搬整段原文、现代点校注或译文。一条主张的不同分句各配一句引句更好。
- `locator` 写成“卷X·篇名·段落”：卷号用汉字（卷六十七、卷一百九十上），不写阿拉伯数字，不带书名；篇名用简体通行写法；段落写原纪年（“绍兴十年七月”）或可检索的段首（“‘李靖，本名藥師’段”，段首引原文）。
- 每个批次的 `inputs` 记所读页面：键为 `<页面标题>@oldid=<N>`，页面标题照维基文库实际标题（含补零位数），值为该修订 wikitext（`…&action=raw`）的 SHA-256。
- 维基文库的 `api.php` 限流很严，取页面用 `index.php`（`action=raw`、`action=render`、`action=info`）即可。

### 主张

- `statement` 用简体中文、平实句式“《书名·篇名》记……”，只复述材料的说法，一条说一件事；不写评价、因果推断与修辞（“标志着”“由此开启”“著名”“杰出”之类）。篇名不能省，不写成“《宋史》记……”。
- 属性主张带 `property` 与 `value`：人物的字、籍贯（用材料里的当时地名）、庙号、年号、谥号、爵位、称号、帝号、生年、卒年、死亡记载；事件的结果；政权的年号、都城；文献的成书。一个人有多个年号、爵位的各立一条。可用属性见 `data/object-types.json`。
- 主张所记之事有年可据的写 `validTime`；年号的 `validTime` 写起讫。
- `kind` 一般是 `source_record`；地理比定之类的研究判断用 `interpretation`。`reviewStatus` 都是 `draft`。
- 各类对象的主张条数：人物 10—14 条（见 2.2），事件 5—8 条，制度 5—8 条，文献 3—6 条，地点 2—4 条，政权与群体 4—8 条。材料薄的可以少，但不要空。

### 纪年

- 换算依据写进 `conversionBasis`（“绍兴元年=1131年，按年号序数换算，仅保留年精度。”），只到年精度，没有公元 0 年。原文未系年的不补年份；“初”“中”“末”只取能确定的范围，写成区间并标 `approximate`。
- 事在十一月、十二月（含闰月）的，按朔闰表核对公历年：该日或整月落在下一年的写下一年，整月跨两年又无具体日的写两年区间，`conversionBasis` 写“……按朔闰表核对，约当公历××年×月，仅保留年精度。”
- 年中改元的（如开宝九年十二月改太平兴国元年），事在改元之前的仍用旧年号，`conversionBasis` 照原文年号写。
- 宋与辽、金、蒙古各用自己的年号，同一件事两史纪年并见的，各照本书年号换算；换算后公历年不同的并列为异说。辽、金史里只有干支的，按干支换算并在 `conversionBasis` 写明。

### 异说

- 两书之间，或同书纪、传、志之间不一致的（年月、人名、数字、经过），各立一条主张，都标 `certainty: "disputed"`，各自在 `qualifiers` 写明“某书某篇作……，与此不同”，不裁定。
- 另一半是仓库已有主张（不在本文件里）的，本文件这条照样标 `disputed`，并在交接清单单独列出，由 Claude 改原文件。

### 贬称与定性

史书对起事者、敌对政权的贬称（贼、盗、寇、伪、逆、虏、僭等）只留在引句里，`statement` 用中性说法；书中的定性写成“某书称……”“传称……”。类传的篇名（奸臣、叛臣、逆臣、佞幸等）照用。

### 生卒年与坐标

- 生卒年只收材料明载的；不从享年倒推，享年可以写进卒年主张的句子里。
- 各主题批次不加坐标。CBDB 生卒与 Wikidata 坐标在最后的 `sox-geo-v1` 批次统一做（见 4.3）。找不到就不加足迹，不编造经纬度。

### 关系

- 只用 `data/object-types.json` 已登记的类型；每条关系至少引一条主张，所引主张的 `subjectId` 与 `relatedIds` 合起来必须包含关系的两端（`participated` 带阵营时还须包含阵营对象）。同一对端点、同一类型只写一条；仓库里已有的关系不重复。
- **每个人物至少一条关系**：`served`（所仕政权；先后仕两朝的各一条）或 `ruled`；再加材料明载的 `kin`（父子、兄弟、夫妻）、`taught`（学生 → 老师，须明说师事、受业）、`hostile`（明文相攻、相倾）、`followed`（归附、降附）、`member_of`。
- **每个事件至少一条 `participated`**（主要参与者各一条，带 `participation: {role, sideId}`，阵营照材料，没有明文就写 `null`），有地点对象的写 `occurred_at`。
- 文献：`authored`（作者 → 作品）、`records`（文献 → 它所记的人、事、制度，只连确有专条的）。制度：`established`、`abolished`（人物 → 制度）、`evolved_into`（制度之间，须有明文）。
- `succeeded_by` 所引主张须记载继位本身；`kin`、`hostile` 对称，只写一条。
- 一个 PR 里关系的条数大致不应少于新对象数。

### 文件与 id

- 只有一个文件 `data/knowledge/song-expansion.json`（`schemaVersion: 1`），各 PR 依次追加。不填 `descriptions`、`topics`、`tours`、`media`。
- id：对象用第 4 节定好的（不改 id、类型与名称）；主张 `sox-<批次>-claim-<拼音缩写>`，证据 `sox-<批次>-evidence-<同名>-<序号>`，关系 `sox-<批次>-relation-<拼音缩写>`，版本 `sox-edition-<书>-<卷号三位，上中下作 a/b/c>`，来源 `sox-source-<书>`。批次名取批次 id 中间一段，如 `sox-nandu-claim-…`。
- 对象记录的 `importBatchId` 是 `sox-registry-v1`；**事件必须写 `validTime`**，政权、制度、文献等有可确定年代的也写，人物不写（生卒由主张表达）；别名写进 `names` 并引一条主张；`claimIds` 列出本对象的主张。版本的 `label` 写成“维基文库 · 《宋史》卷六十七 · oldid 1234567”，其余字段照清代样例。
- 给已有对象（别的文件里的）补的主张也写在本文件里，`subjectId` 指向它们；原文件不改。
- 同一批次的记录用同一个带时区的时间戳。

## 3 批次与顺序

一个批次一个 `importBatchId`。按下表的 PR 序号分批提交，每个 PR 一到两个批次，前一个合并后再开下一个（都在同一个文件里追加）。

| PR | 批次 id | 主题 | 新对象 | 精修已有对象 |
| --- | --- | --- | --- | --- |
| 1 | `sox-founding-v1` | 开国与统一 | 19 | — |
| 1 | `sox-zhenren-v1` | 真宗、仁宗朝 | 23 | — |
| 2 | `sox-xifeng-v1` | 熙宁至元符政局 | 18 | — |
| 2 | `sox-xinfa-v1` | 熙宁新法 | 11 | — |
| 3 | `sox-huiqin-v1` | 徽宗、钦宗朝与靖康 | 23 | — |
| 3 | `sox-nandu-v1` | 南渡与绍兴和议 | 29 | — |
| 4 | `sox-xiaoning-v1` | 孝宗至宁宗朝 | 18 | — |
| 4 | `sox-fall-v1` | 理宗、度宗朝与宋亡 | 25 | — |
| 5 | `sox-institutions-v1` | 官制、选举、军制与法制 | 15 | — |
| 5 | `sox-economy-v1` | 财政、货币、海贸与都市 | 17 | — |
| 6 | `sox-frontier-v1` | 辽、西夏与金 | 24 | — |
| 7 | `sox-lixue-v1` | 道学与书院 | 26 | — |
| 8 | `sox-history-v1` | 史学、类书与金石目录 | 21 | — |
| 8 | `sox-science-v1` | 科技、医药与营造 | 18 | — |
| 9 | `sox-ci1-v1` | 北宋诗文与词 | 17 | — |
| 9 | `sox-ci2-v1` | 南宋诗文与笔记 | 18 | — |
| 10 | `sox-arts-v1` | 书画与器用 | 18 | — |
| 10 | `sox-religion-v1` | 佛教与道教 | 14 | — |
| 11 | `sox-refine1-v1` | 精修一：宋代诸帝、政权与已有事件 | — | 31 |
| 12 | `sox-refine2-v1` | 精修二：已有的臣僚、地点与文献 | — | 18 |
| 12 | `sox-refine3-v1` | 精修三：辽、金、西夏诸帝与已有人物 | — | 44 |
| 13 | `sox-geo-v1` | 地理与生卒：CBDB 生卒年、Wikidata 坐标、事件点位 | — | — |

- 另有登记批次 `sox-registry-v1`：对象、来源与版本的 `importBatchId` 都用它，`inputs` 汇总全部已读页面；每个 PR 随新增内容更新。
- 引用别的批次负责、但还没入库的对象：这条关系或 `relatedIds` 先不写，在交接清单“待补关系”里列出，由后做的那个批次补上。不要提前创建别的批次的对象。
- 清单里的对象找不到可核验的原文就不建，在交接清单写明原因；清单之外确有必要的对象（多为事件地点或关系的另一端）可以加，id 按 `sox-<类型>-<拼音或英文>`，在交接清单列出。
- 出处提示只是起点，卷次以在维基文库实际核到的为准；提示有误或另有更好的篇章，照实际情况用，并在交接清单里说明。
- 每个 PR 推送前运行 `npm run import:knowledge` 与 `npm run check`。

## 4 对象清单

### 4.1 可复用的已有对象

不改它们的 id、名称与时间；可以给它们补主张、连关系。

| id | 类型 | 名称 |
| --- | --- | --- |
| `cliopatria-ffb6a3a362940162` | 政权 | 北宋 |
| `cliopatria-dbc5e03038c131b6` | 政权 | 南宋 |
| `cliopatria-3ec9a01d24c092d5` | 政权 | 辽 |
| `cliopatria-0d9b3da01a288dc5` | 政权 | 金 |
| `cliopatria-2f45eacccd65a9b4` | 政权 | 西夏 |
| `cliopatria-8aa62295c6d5e2fc` | 政权 | 西辽 |
| `cliopatria-de6585a0389ebc8a` | 政权 | 吐蕃诸部 |
| `cliopatria-bca1c109d7c86e98` | 政权 | 元 |
| `cliopatria-d3b69417a0d48725` | 政权 | 蒙古帝国 |
| `sljx-person-zhao-kuangyin` | 人物 | 赵匡胤 |
| `sljx-person-zhao-jiong` | 人物 | 赵炅 |
| `sljx-person-zhao-heng` | 人物 | 赵恒 |
| `sljx-person-zhao-zhen` | 人物 | 赵祯 |
| `sljx-person-zhao-shu` | 人物 | 赵曙 |
| `sljx-person-zhao-xu-shenzong` | 人物 | 赵顼 |
| `sljx-person-zhao-xu-zhezong` | 人物 | 赵煦 |
| `sljx-person-zhao-ji` | 人物 | 赵佶 |
| `sljx-person-zhao-huan` | 人物 | 赵桓 |
| `sljx-person-zhao-gou` | 人物 | 赵构 |
| `sljx-person-zhao-shen` | 人物 | 赵昚 |
| `sljx-person-zhao-dun` | 人物 | 赵惇 |
| `sljx-person-zhao-kuo` | 人物 | 赵扩 |
| `sljx-person-zhao-yun` | 人物 | 赵昀 |
| `sljx-person-zhao-qi` | 人物 | 赵禥 |
| `sljx-person-zhao-xian` | 人物 | 赵㬎 |
| `sljx-person-zhao-shi` | 人物 | 赵昰 |
| `sljx-person-zhao-bing` | 人物 | 赵昺 |
| `sljx-person-zhao-fu` | 人物 | 赵旉 |
| `sljx-place-yingtian-song` | 地点 | 应天府（南京） |
| `sljx-place-chanzhou` | 地点 | 澶州 |
| `sljx-place-yashan` | 地点 | 崖山 |
| `sljx-event-chanyuan-treaty` | 事件 | 澶渊之盟 |
| `sljx-event-xining-new-policies` | 事件 | 熙宁议行新法 |
| `sljx-event-jingkang-crisis` | 事件 | 靖康之变 |
| `sljx-event-gaozong-accession` | 事件 | 高宗即位 |
| `sljx-event-yashan-song-fall` | 事件 | 崖山之战与宋亡 |
| `sljx-person-zhao-pu` | 人物 | 赵普 |
| `sljx-person-kou-zhun` | 人物 | 寇准 |
| `sljx-person-fan-zhongyan` | 人物 | 范仲淹 |
| `sljx-person-wang-anshi` | 人物 | 王安石 |
| `sljx-person-sima-guang` | 人物 | 司马光 |
| `sljx-person-yue-fei` | 人物 | 岳飞 |
| `sljx-work-liaoshi` | 文献 | 辽史 |
| `sljx-person-yelu-abaoji` | 人物 | 耶律阿保机 |
| `sljx-person-yelu-deguang` | 人物 | 耶律德光 |
| `sljx-person-yelu-ruan` | 人物 | 耶律阮 |
| `sljx-person-yelu-jing` | 人物 | 耶律璟 |
| `sljx-person-yelu-xian` | 人物 | 耶律贤 |
| `sljx-person-yelu-longxu` | 人物 | 耶律隆绪 |
| `sljx-person-yelu-zongzhen` | 人物 | 耶律宗真 |
| `sljx-person-yelu-hongji` | 人物 | 耶律洪基 |
| `sljx-person-yelu-yanxi` | 人物 | 耶律延禧 |
| `sljx-person-yelu-dashi` | 人物 | 耶律大石 |
| `sljx-person-xiao-tabuyan` | 人物 | 萧塔不烟 |
| `sljx-person-yelu-yilie` | 人物 | 耶律夷列 |
| `sljx-person-yelu-pusuwan` | 人物 | 耶律普速完 |
| `sljx-person-yelu-zhilugu` | 人物 | 耶律直鲁古 |
| `sljx-person-kuchlug` | 人物 | 屈出律 |
| `sljx-event-tianzuo-captured` | 事件 | 天祚帝被俘 |
| `sljx-event-yelu-dashi-enthronement` | 事件 | 耶律大石称帝 |
| `sljx-place-qierman` | 地点 | 起儿漫 |
| `sljx-place-husiwoerduo` | 地点 | 虎思斡耳朵 |
| `sljx-person-han-derang` | 人物 | 韩德让 |
| `sljx-person-xiao-chuo` | 人物 | 萧绰 |
| `sljx-work-jinshi` | 文献 | 金史 |
| `sljx-person-wyan-aguda` | 人物 | 完颜阿骨打 |
| `sljx-person-wyan-wuqimai` | 人物 | 完颜吴乞买 |
| `sljx-person-wyan-dan` | 人物 | 完颜亶 |
| `sljx-person-wyan-liang` | 人物 | 完颜亮 |
| `sljx-person-wyan-yong` | 人物 | 完颜雍 |
| `sljx-person-wyan-jing` | 人物 | 完颜璟 |
| `sljx-person-wyan-yongji` | 人物 | 完颜永济 |
| `sljx-person-wyan-xun` | 人物 | 完颜珣 |
| `sljx-person-wyan-shouxu` | 人物 | 完颜守绪 |
| `sljx-person-wyan-chenglin` | 人物 | 完颜承麟 |
| `sljx-event-jin-founded` | 事件 | 阿骨打称帝建金 |
| `sljx-event-jin-southern-invasion-caishi` | 事件 | 海陵南侵与采石之战 |
| `sljx-event-caizhou-jin-fall` | 事件 | 蔡州陷落与金亡 |
| `sljx-place-caizhou` | 地点 | 蔡州 |
| `sljx-place-caishi` | 地点 | 采石 |
| `sljx-place-zhongdu` | 地点 | 中都 |
| `sljx-person-yu-yunwen` | 人物 | 虞允文 |
| `sljx-person-wyan-zonghan` | 人物 | 完颜宗翰 |
| `sljx-person-wyan-zongbi` | 人物 | 完颜宗弼 |
| `sljx-person-liyuanhao` | 人物 | 李元昊 |
| `sljx-person-liliangzuo` | 人物 | 李谅祚 |
| `sljx-person-libingchang` | 人物 | 李秉常 |
| `sljx-person-liqianshun` | 人物 | 李乾顺 |
| `sljx-person-lirenxiao` | 人物 | 李仁孝 |
| `sljx-person-lichunyou` | 人物 | 李纯祐 |
| `sljx-person-lianquan` | 人物 | 李安全 |
| `sljx-person-lizunxu` | 人物 | 李遵顼 |
| `sljx-person-lidewang` | 人物 | 李德旺 |
| `sljx-person-lixian` | 人物 | 李睍 |
| `sljx-place-xingzhou` | 地点 | 兴州 |
| `sljx-event-western-xia-fall-1227` | 事件 | 西夏亡 |
| `sljx-person-lijiqian` | 人物 | 李继迁 |
| `fd-person-pan-mei` | 人物 | 潘美 |
| `y9-event-xiangfan-fall` | 事件 | 樊城攻取与襄阳降 |
| `y9-event-linan-surrender` | 事件 | 临安降 |
| `tx-institution-sansheng` | 制度 | 唐三省与政事堂 |
| `tx-institution-keju` | 制度 | 唐代科举 |
| `tx-institution-hanlin` | 制度 | 翰林学士院 |
| `tx-institution-tanglv` | 制度 | 唐律 |
| `fd-place-kaifeng` | 地点 | 开封 |
| `fd-place-hangzhou` | 地点 | 杭州 |
| `sc-person-wanyan-xiyin` | 人物 | 完颜希尹 |
| `st-work-xintangshu` | 文献 | 《新唐书》 |
| `fd-work-xinwudaishi` | 文献 | 新五代史 |
| `fd-work-jiuwudaishi` | 文献 | 旧五代史 |
| `sc-person-shen-kuo` | 人物 | 沈括 |
| `sc-person-bi-sheng` | 人物 | 毕昇 |
| `sc-work-mengxi-bitan` | 文献 | 《梦溪笔谈》 |
| `sc-culture-movable-type` | 文化 | 活字印刷 |
| `fd-event-zhou-end-song-rise` | 事件 | 周恭帝逊位及宋兴 |
| `fd-event-later-shu-surrender-965` | 事件 | 后蜀降宋 |
| `fd-event-southern-tang-falls-to-song` | 事件 | 南唐金陵被宋军攻克 |
| `fd-event-wuyue-submits-song` | 事件 | 钱俶入朝与吴越国除 |
| `fd-event-northern-han-surrender-979` | 事件 | 北汉降宋 |
| `sc-person-yeli-renrong` | 人物 | 野利仁荣 |
| `fd-person-li-yu` | 人物 | 李煜 |
| `fd-person-qian-hongchu` | 人物 | 钱俶 |
| `fd-person-mengchang` | 人物 | 孟昶 |
| `fd-person-liu-chang` | 人物 | 刘鋹 |
| `fd-person-gaojichong` | 人物 | 高继冲 |
| `fd-person-liujiyuan` | 人物 | 刘继元 |
| `fd-person-chai-zongxun` | 人物 | 柴宗训 |
| `fd-place-yangzhou` | 地点 | 扬州 |
| `fd-place-tanzhou` | 地点 | 潭州 |
| `fd-place-fuzhou` | 地点 | 福州 |
| `fd-place-taiyuan` | 地点 | 太原 |
| `fd-work-songshi` | 文献 | 宋史 |
| `y9-place-xiangyang` | 地点 | 襄阳 |
| `y9-person-bayan-conqueror` | 人物 | 伯颜（八邻部） |

其他已有对象在 `data/knowledge/*.json` 里按名称查。

### 4.2 各批次通用说明

- 政权对象：北宋 `cliopatria-ffb6a3a362940162`，南宋 `cliopatria-dbc5e03038c131b6`，辽 `cliopatria-3ec9a01d24c092d5`，金 `cliopatria-0d9b3da01a288dc5`，西夏 `cliopatria-2f45eacccd65a9b4`，西辽 `cliopatria-8aa62295c6d5e2fc`，吐蕃诸部 `cliopatria-de6585a0389ebc8a`，蒙古帝国 `cliopatria-d3b69417a0d48725`，元 `cliopatria-bca1c109d7c86e98`；高丽、大理、交趾等在 `data/atlas` 与已有资料包里按名称查。靖康二年（1127）以前仕宋的 `served` 指向北宋，建炎以后指向南宋，跨两段的各一条。
- 《宋史》成于元末，卷帙大而纪、传、志互相出入很多（《四库全书总目》已举出纪传月日互异之例）。读本传时主动对勘本纪，重要的年月再核《续资治通鉴长编》（北宋）或《建炎以来系年要录》（高宗朝）；不同的并列为异说，不裁定。
- 人物卷次由《宋史》总目自动对出，类传写成“某某传N·人名”；附传（“（附传）”）在其父兄或主传之下。总目与正文不符的以正文为准。
- 宋人称辽、金、西夏、蒙古为“虏”“贼”“寇”，辽、金史称宋为“宋人”“南人”乃至“岛夷”；statement 用政权名与中性动词（进攻、议和、称帝、归降），贬称只留在引句里。
- 元代扩充（`docs/plans/yuan-expansion.md`，前缀 `yx-`）登记了宋元之际蒙古一方的人物与事件。它入库之前，与那些对象的关系列进交接清单“待补关系”；入库之后可直接引用。
- 唐代扩充的对象（前缀 `tx-`）、五代十国的对象（前缀 `fd-`）已在 main，可以引用。

### `sox-founding-v1`　开国与统一

太祖、太宗两朝（960—997）：代周之后收兵权，先后平荆湖、后蜀、南汉、南唐，吴越纳土，平北汉，高梁河与雍熙两次北伐失利，蜀中王小波、李顺起事；并收金匮之盟的各种记载。代周、后蜀、南唐、吴越、北汉已有事件对象（见 4.1），本批的人物与它们连 `participated`。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-shi-shouxin` | 人物 | 石守信 | 《宋史》卷二百五十石守信传；收兵权一事见本传 |
| `sox-person-cao-bin` | 人物 | 曹彬 | 《宋史》卷二百五十八曹彬传；平后蜀为都监、平南唐为主将、雍熙北伐东路 |
| `sox-person-yang-ye` | 人物 | 杨业 | 《宋史》卷二百七十二杨业传；陈家谷之败；子延昭附传 |
| `sox-person-zhao-tingmei` | 人物 | 赵廷美 | 《宋史》卷二百四十四宗室传一·魏王廷美；卷四太宗纪一 |
| `sox-person-zhao-dezhao` | 人物 | 赵德昭 | 《宋史》卷二百四十四宗室传一·燕王德昭 |
| `sox-person-du-taihou` | 人物 | 杜太后 | 《宋史》卷二百四十二后妃传上·太祖母昭宪杜太后 |
| `sox-person-lv-mengzheng` | 人物 | 吕蒙正 | 《宋史》卷二百六十五吕蒙正传 |
| `sox-person-lv-duan` | 人物 | 吕端 | 《宋史》卷二百八十一吕端传；太宗崩后立真宗一事 |
| `sox-person-chen-tuan` | 人物 | 陈抟 | 《宋史》卷四百五十七隐逸传上·陈抟 |
| `sox-event-beijiu-shibingquan` | 事件 | 杯酒释兵权 | 《宋史》卷二百五十石守信传；《续资治通鉴长编》卷二（建隆二年七月）；司马光《涑水记闻》卷一。本纪不载，照实写，各书所记之年不同的并列 |
| `sox-event-jinkui` | 事件 | 金匮之盟 | 《宋史》卷二百四十二杜太后传、卷二百四十四魏王廷美传、卷二百五十六赵普传；《续资治通鉴长编》卷二（建隆二年六月）、卷二十二（太平兴国六年九月）。所约传位次序各篇不同，并列 |
| `sox-event-jinghu-963` | 事件 | 平荆南与湖南 | 《宋史》卷一太祖纪一（乾德元年）、卷四百八十三世家六（湖南周氏、荆南高氏）、卷二百五十一慕容延钊传 |
| `sox-event-nanhan-971` | 事件 | 平南汉 | 《宋史》卷二、卷三太祖纪（开宝三年九月至四年二月）、卷四百八十一世家四·南汉刘氏、卷二百五十八潘美传 |
| `sox-event-gaolianghe` | 事件 | 高梁河之战 | 《宋史》卷四太宗纪一（太平兴国四年七月）；《辽史》卷九景宗纪下、卷八十三耶律休哥传。胜负与太宗受伤与否各书详略不同，照各书写 |
| `sox-event-yongxi-beifa` | 事件 | 雍熙北伐 | 《宋史》卷五太宗纪二（雍熙三年正月至七月）、卷二百五十八曹彬传与潘美传、卷二百七十二杨业传；《辽史》卷十一圣宗纪二、卷八十三 |
| `sox-event-wang-xiaobo-li-shun` | 事件 | 王小波、李顺起事 | 《宋史》卷五太宗纪二（淳化四年二月、五年正月至五月）、卷四百六十六宦者传一·王继恩；《续资治通鉴长编》卷三十五、三十六；沈括《梦溪笔谈》卷二十五记李顺事 |
| `sox-place-chenqiao-yi` | 地点 | 陈桥驿 | 《宋史》卷一太祖纪一（建隆元年正月） |
| `sox-place-gaolianghe` | 地点 | 高梁河 | 同事件 |
| `sox-place-chenjiagu` | 地点 | 陈家谷 | 《宋史》卷二百七十二杨业传 |

- 石守信等罢典禁兵之年，《长编》与《涑水记闻》等说法不一；《宋史》本纪只记其出镇。只写各书明载的，不合成一个定说。
- 潘美 `fd-person-pan-mei`、赵普 `sljx-person-zhao-pu`、李煜、钱俶、孟昶、刘鋹、高继冲、刘继元都是已有对象；辽方的耶律休哥由“辽、西夏与金”批次登记。
- 王小波、李顺没有专传，不建人物对象，事件的主张里提名即可；史文的“贼”“盗”只留在引句里。

### `sox-zhenren-v1`　真宗、仁宗朝

真宗、仁宗两朝（997—1063）：澶渊之后的天书与东封，刘太后垂帘，宋夏战争与庆历和议，富弼使辽，庆历新政，侬智高起事；宰执有王旦、王钦若、丁谓、吕夷简、晏殊、韩琦、富弼、文彦博、欧阳修，另有包拯、狄青、杨延昭。范仲淹、寇准、李元昊与澶渊之盟已有对象。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-wang-dan` | 人物 | 王旦 | 《宋史》卷二百八十二王旦传 |
| `sox-person-wang-qinruo` | 人物 | 王钦若 | 《宋史》卷二百八十三王钦若传；天书、《册府元龟》 |
| `sox-person-ding-wei` | 人物 | 丁谓 | 《宋史》卷二百八十三丁谓传 |
| `sox-person-liu-taihou` | 人物 | 刘太后 | 《宋史》卷二百四十二后妃传上·真宗章献明肃刘皇后；卷九仁宗纪一 |
| `sox-person-yang-yanzhao` | 人物 | 杨延昭 | 《宋史》卷二百七十二杨业传附延昭 |
| `sox-person-lv-yijian` | 人物 | 吕夷简 | 《宋史》卷三百十一吕夷简传 |
| `sox-person-yan-shu` | 人物 | 晏殊 | 《宋史》卷三百十一晏殊传 |
| `sox-person-han-qi` | 人物 | 韩琦 | 《宋史》卷三百十二韩琦传；好水川、庆历新政、英宗与神宗之立 |
| `sox-person-fu-bi` | 人物 | 富弼 | 《宋史》卷三百十三富弼传；使辽、庆历新政 |
| `sox-person-wen-yanbo` | 人物 | 文彦博 | 《宋史》卷三百十三文彦博传 |
| `sox-person-ouyang-xiu` | 人物 | 欧阳修 | 《宋史》卷三百十九欧阳修传；庆历新政、《朋党论》、知贡举、修《新唐书》《新五代史》 |
| `sox-person-bao-zheng` | 人物 | 包拯 | 《宋史》卷三百十六包拯传 |
| `sox-person-di-qing` | 人物 | 狄青 | 《宋史》卷二百九十狄青传；侬智高之役、枢密使 |
| `sox-person-nong-zhigao` | 人物 | 侬智高 | 《宋史》卷四百九十五蛮夷传三·广源州；卷十二仁宗纪四 |
| `sox-event-tianshu-fengshan` | 事件 | 天书与东封 | 《宋史》卷七真宗纪二（大中祥符元年正月天书、十月封泰山）、卷一百四礼志七·封禅、卷二百八十二王旦传、卷二百八十三王钦若传 |
| `sox-event-yuanhao-chengdi` | 事件 | 元昊称帝 | 《宋史》卷四百八十五夏国传上（宝元元年）、卷十仁宗纪二；《辽史》卷一百十五西夏外纪 |
| `sox-event-haoshuichuan` | 事件 | 好水川之战 | 《宋史》卷四百八十五夏国传上、卷三百二十五任福传、卷三百十二韩琦传、卷十一仁宗纪三（庆历元年二月） |
| `sox-event-fu-bi-shiliao` | 事件 | 富弼使辽与增币 | 《宋史》卷三百十三富弼传、卷十一仁宗纪三（庆历二年）；《辽史》卷十九兴宗纪二（重熙十一年）。“纳”“贡”“献”之争照各书所记 |
| `sox-event-qingli-xinzheng` | 事件 | 庆历新政 | 《宋史》卷三百十四范仲淹传（答手诏条陈十事）、卷十一仁宗纪三（庆历三年至五年）、卷三百十二、卷三百十三、卷三百十九；《续资治通鉴长编》卷一百四十三 |
| `sox-event-qingli-heyi` | 事件 | 庆历和议 | 《宋史》卷四百八十五夏国传上（庆历四年）、卷十一仁宗纪三 |
| `sox-event-nong-zhigao-qishi` | 事件 | 侬智高起事 | 《宋史》卷十二仁宗纪四（皇祐四年四月至五年正月）、卷二百九十狄青传、卷四百九十五 |
| `sox-place-haoshuichuan` | 地点 | 好水川 | 同事件 |
| `sox-place-kunlun-guan` | 地点 | 昆仑关 | 《宋史》卷二百九十狄青传 |

- 范仲淹 `sljx-person-fan-zhongyan`、寇准 `sljx-person-kou-zhun`、李元昊 `sljx-person-liyuanhao`、赵恒、赵祯是已有对象，由精修批次补属性；本批只在关系与 `relatedIds` 里引用。
- 欧阳修的文学与金石著述由“北宋诗文与词”“史学”两个批次补主张，本批写他的仕履与政事。
- 西夏方面的记载对勘《宋史·夏国传》与《辽史·西夏外纪》；宋人称元昊“僭号”“反”，statement 用“称帝”“进攻”。

### `sox-xifeng-v1`　熙宁至元符政局

神宗、哲宗两朝（1067—1100）的朝局与边事：熙宁变法的推行者与反对者，熙河开边，五路伐夏与永乐城之败，元丰改制，乌台诗案，元祐更化与绍圣绍述。王安石、司马光与熙宁议行新法已有对象；新法各条由“新法”批次登记。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-zeng-bu` | 人物 | 曾布 | 《宋史》卷四百七十一奸臣传一·曾布 |
| `sox-person-zhang-dun` | 人物 | 章惇 | 《宋史》卷四百七十一奸臣传一·章惇 |
| `sox-person-cai-que` | 人物 | 蔡确 | 《宋史》卷四百七十一奸臣传一·蔡确 |
| `sox-person-lv-gongzhu` | 人物 | 吕公著 | 《宋史》卷三百三十六吕公著传 |
| `sox-person-su-shi` | 人物 | 苏轼 | 《宋史》卷三百三十八苏轼传；仕履、乌台诗案、元祐与绍圣间的升黜；文学由“北宋诗文与词”批次补 |
| `sox-person-su-zhe` | 人物 | 苏辙 | 《宋史》卷三百三十九苏辙传 |
| `sox-person-fan-chunren` | 人物 | 范纯仁 | 《宋史》卷三百十四范仲淹传附纯仁 |
| `sox-person-wang-shao` | 人物 | 王韶 | 《宋史》卷三百二十八王韶传 |
| `sox-person-chong-e` | 人物 | 种谔 | 《宋史》卷三百三十五种世衡传附谔 |
| `sox-person-gao-taihou` | 人物 | 高太后 | 《宋史》卷二百四十二后妃传上·英宗宣仁圣烈高皇后；卷十七哲宗纪一 |
| `sox-event-xihe-kaibian` | 事件 | 熙河开边 | 《宋史》卷三百二十八王韶传、卷十五神宗纪二（熙宁五年至七年）、卷四百九十二吐蕃传 |
| `sox-event-wutai-shian` | 事件 | 乌台诗案 | 《宋史》卷三百三十八苏轼传、卷十五或卷十六神宗纪（元丰二年）；《续资治通鉴长编》卷二百九十九至三百一 |
| `sox-event-yuanfeng-gaizhi` | 事件 | 元丰改制 | 《宋史》卷一百六十一职官志一序、卷十六神宗纪三（元丰三年至五年） |
| `sox-event-wulu-faxia` | 事件 | 五路伐夏 | 《宋史》卷十六神宗纪三（元丰四年）、卷四百八十六夏国传下、卷三百三十五种谔传、卷四百六十七宦者传二·李宪 |
| `sox-event-yongle-cheng` | 事件 | 永乐城之败 | 《宋史》卷三百三十四徐禧传、卷四百八十六夏国传下、卷十六神宗纪三（元丰五年九月）。死者之数各书不同，并列 |
| `sox-event-yuanyou-genghua` | 事件 | 元祐更化 | 《宋史》卷十七哲宗纪一（元丰八年至元祐元年）、卷三百三十六司马光传、卷二百四十二高皇后传 |
| `sox-event-shaosheng-shaoshu` | 事件 | 绍圣绍述 | 《宋史》卷十八哲宗纪二（绍圣元年）、卷四百七十一章惇传 |
| `sox-place-yongle-cheng` | 地点 | 永乐城 | 同事件 |

- 王安石 `sljx-person-wang-anshi`、司马光 `sljx-person-sima-guang`、赵顼、赵煦与熙宁议行新法 `sljx-event-xining-new-policies` 是已有对象。
- 《宋史》把蔡确、章惇、曾布列入“奸臣传”，篇名照用，对人物的定性写成“传称”；新旧两党互相攻讦之词只照录，不取为定论。

### `sox-xinfa-v1`　熙宁新法

熙宁、元丰间颁行的各项新法：设制置三司条例司，行均输、青苗、农田水利、免役、市易、保甲、方田均税诸法与太学三舍法；各法的内容、颁行之年、罢复经过分条记录。另收吕惠卿与上《流民图》的郑侠。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-institution-tiaolisi` | 制度 | 制置三司条例司 | 《宋史》卷一百六十一职官志一、卷三百二十七王安石传、卷十四神宗纪一（熙宁二年二月置，三年五月罢） |
| `sox-institution-junshu` | 制度 | 均输法 | 《宋史》卷一百八十六食货志下八·均输、卷十四（熙宁二年七月） |
| `sox-institution-qingmiao` | 制度 | 青苗法 | 《宋史》卷一百七十六食货志上四·常平义仓（青苗）、卷十四（熙宁二年九月）、卷三百二十七 |
| `sox-institution-nongtian-shuili` | 制度 | 农田水利法 | 《宋史》卷一百七十三食货志上一·农田、卷九十五河渠志五、卷十四（熙宁二年十一月） |
| `sox-institution-mianyi` | 制度 | 免役法 | 《宋史》卷一百七十七食货志上五·役法上、卷十五（熙宁四年） |
| `sox-institution-shiyi` | 制度 | 市易法 | 《宋史》卷一百八十六食货志下八·市易、卷十五（熙宁五年三月） |
| `sox-institution-baojia` | 制度 | 保甲法 | 《宋史》卷一百九十二兵志六·保甲、卷十五（熙宁三年十二月） |
| `sox-institution-fangtian` | 制度 | 方田均税法 | 《宋史》卷一百七十四食货志上二·方田、卷十五（熙宁五年八月） |
| `sox-institution-sanshe` | 制度 | 太学三舍法 | 《宋史》卷一百五十七选举志三·学校试、卷十五（熙宁四年十月） |
| `sox-person-lv-huiqing` | 人物 | 吕惠卿 | 《宋史》卷四百七十一奸臣传一·吕惠卿 |
| `sox-person-zheng-xia` | 人物 | 郑侠 | 《宋史》卷三百二十一郑侠传；《流民图》与熙宁七年王安石罢相 |

- 每项新法写：颁行之年与主事者、条文要点（引志文一两句）、反对者所论、元祐罢废与绍圣恢复之年。数值（息率、役钱等）用数值主张。
- 关系：王安石 `established` 各法（所引主张须同时提到两者）；元祐间罢废的，主其事者 `abolished`；各法都 `part_of` 或在 `relatedIds` 里连到 `sljx-event-xining-new-policies`。
- 《宋史·食货志》与本纪、《长编》所记颁行月日常有出入，并列。

### `sox-huiqin-v1`　徽宗、钦宗朝与靖康

徽宗、钦宗两朝（1100—1127）：蔡京当国与元祐党籍碑，花石纲，方腊、宋江起事，海上之盟与收燕，金兵两次南下、东京之围，以及金人所立的张邦昌、刘豫两个政权。靖康之变与高宗即位已有事件对象。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-cai-jing` | 人物 | 蔡京 | 《宋史》卷四百七十二奸臣传二·蔡京 |
| `sox-person-tong-guan` | 人物 | 童贯 | 《宋史》卷四百六十八宦者传三·童贯 |
| `sox-person-wang-fu` | 人物 | 王黼 | 《宋史》卷四百七十佞幸传·王黼 |
| `sox-person-zhu-mian` | 人物 | 朱勔 | 《宋史》卷四百七十佞幸传·朱勔 |
| `sox-person-li-gang` | 人物 | 李纲 | 《宋史》卷三百五十八、三百五十九李纲传；靖康守城、建炎初为相七十余日 |
| `sox-person-chong-shidao` | 人物 | 种师道 | 《宋史》卷三百三十五种世衡传附师道 |
| `sox-person-zong-ze` | 人物 | 宗泽 | 《宋史》卷三百六十宗泽传 |
| `sox-person-zhang-bangchang` | 人物 | 张邦昌 | 《宋史》卷四百七十五叛臣传上·张邦昌 |
| `sox-person-liu-yu` | 人物 | 刘豫 | 《宋史》卷四百七十五叛臣传上·刘豫；《金史》卷七十七刘豫传 |
| `sox-person-fang-la` | 人物 | 方腊 | 《宋史》卷四百六十八宦者传三·童贯附方腊；卷二十二徽宗纪四 |
| `sox-person-zhao-liangsi` | 人物 | 赵良嗣 | 《宋史》卷四百七十二奸臣传二·赵良嗣 |
| `sox-person-chen-dong` | 人物 | 陈东 | 《宋史》卷四百五十五忠义传十·陈东 |
| `sox-event-yuanyou-dangji` | 事件 | 立元祐党籍碑 | 《宋史》卷十九徽宗纪一（崇宁元年九月、二年、三年六月）、卷四百七十二蔡京传 |
| `sox-event-huashigang` | 事件 | 花石纲 | 《宋史》卷四百七十朱勔传、卷二十二徽宗纪四 |
| `sox-event-fang-la-qishi` | 事件 | 方腊起事 | 《宋史》卷二十二徽宗纪四（宣和二年十月至三年四月）、卷四百六十八童贯传附方腊 |
| `sox-event-song-jiang-qishi` | 事件 | 宋江起事 | 《宋史》卷二十二徽宗纪四（宣和三年二月）、卷三百五十一侯蒙传、卷三百五十三张叔夜传。只有这几条，照实写，不取小说 |
| `sox-event-haishang-zhimeng` | 事件 | 海上之盟 | 《宋史》卷四百七十二赵良嗣传、卷二十二（重和元年至宣和二年）；《金史》卷二太祖纪 |
| `sox-event-yanjing-1123` | 事件 | 宋金交割燕京 | 《宋史》卷二十二（宣和四年、五年）、卷四百六十八童贯传；《金史》卷二、卷三 |
| `sox-event-dongjing-1126` | 事件 | 靖康元年东京之围 | 《宋史》卷二十三钦宗纪（靖康元年正月至二月）、卷三百五十八李纲传上、卷三百三十五种师道传；《金史》卷七十四宗望传 |
| `sox-event-zhang-bangchang-chengdi` | 事件 | 金立张邦昌 | 《宋史》卷四百七十五张邦昌传、卷二十三（靖康二年三月）、卷二十四高宗纪一 |
| `sox-event-liu-yu-chengdi` | 事件 | 金立刘豫 | 《宋史》卷四百七十五刘豫传、卷二十六高宗纪三（建炎四年）；《金史》卷七十七刘豫传（天会八年立、十五年废） |
| `sox-polity-da-chu` | 政权 | 楚（张邦昌） | 《宋史》卷四百七十五张邦昌传 |
| `sox-polity-liu-qi` | 政权 | 齐（刘豫） | 《宋史》卷四百七十五刘豫传；《金史》卷七十七 |

- 赵佶 `sljx-person-zhao-ji`、赵桓 `sljx-person-zhao-huan`、靖康之变 `sljx-event-jingkang-crisis` 是已有对象；金方的完颜宗望由“辽、西夏与金”批次登记，完颜宗翰 `sljx-person-wyan-zonghan` 已有。
- 宋江、高俅、梁师成等不建人物对象。《宋史》称方腊、宋江为“贼”“盗”，称张邦昌、刘豫为“僭”“伪”，这些字眼只留在引句里；两个政权对象的名称已定。
- 燕京交割的条件与岁币数额，宋、金两史所记不同的并列。

### `sox-nandu-v1`　南渡与绍兴和议

高宗一朝（1127—1162）：苗刘之变，金兵渡江与黄天荡，川陕的富平、和尚原之战，平杨么，淮西兵变，顺昌、郾城之战，绍兴和议与岳飞之死；将相有韩世忠、张俊、刘光世、刘锜、吴玠、吴璘、张浚、赵鼎、秦桧、胡铨，另有孟太后与韦太后。岳飞、虞允文、完颜宗弼与采石之战已有对象。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-han-shizhong` | 人物 | 韩世忠 | 《宋史》卷三百六十四韩世忠传 |
| `sox-person-zhang-jun-general` | 人物 | 张俊 | 《宋史》卷三百六十九张俊传 |
| `sox-person-liu-guangshi` | 人物 | 刘光世 | 《宋史》卷三百六十九刘光世传 |
| `sox-person-liu-qi` | 人物 | 刘锜 | 《宋史》卷三百六十六刘锜传 |
| `sox-person-wu-jie` | 人物 | 吴玠 | 《宋史》卷三百六十六吴玠传 |
| `sox-person-wu-lin` | 人物 | 吴璘 | 《宋史》卷三百六十六吴玠传附璘 |
| `sox-person-zhang-jun` | 人物 | 张浚 | 《宋史》卷三百六十一张浚传 |
| `sox-person-zhao-ding` | 人物 | 赵鼎 | 《宋史》卷三百六十赵鼎传 |
| `sox-person-qin-hui` | 人物 | 秦桧 | 《宋史》卷四百七十三奸臣传三·秦桧 |
| `sox-person-hu-quan` | 人物 | 胡铨 | 《宋史》卷三百七十四胡铨传；绍兴八年上书请斩秦桧 |
| `sox-person-miao-fu` | 人物 | 苗傅 | 《宋史》卷四百七十五叛臣传上·苗傅 |
| `sox-person-meng-taihou` | 人物 | 孟太后 | 《宋史》卷二百四十三后妃传下·哲宗昭慈圣献孟皇后 |
| `sox-person-wei-taihou` | 人物 | 韦太后 | 《宋史》卷二百四十三后妃传下·徽宗韦贤妃（显仁皇后） |
| `sox-person-wanqi-xie` | 人物 | 万俟卨 | 《宋史》卷四百七十四奸臣传四·万俟卨 |
| `sox-event-miao-liu` | 事件 | 苗刘之变 | 《宋史》卷二十五高宗纪二（建炎三年三月至四月）、卷四百七十五苗傅传、卷二百四十三孟皇后传 |
| `sox-event-huangtiandang` | 事件 | 黄天荡之战 | 《宋史》卷三百六十四韩世忠传、卷二十六高宗纪三（建炎四年三月至四月）；《金史》卷七十七宗弼传。相持日数与胜负两史不同，并列 |
| `sox-event-fuping` | 事件 | 富平之战 | 《宋史》卷三百六十一张浚传、卷二十六（建炎四年九月）、卷三百六十六吴玠传；《金史》卷七十七宗弼传、卷七十二娄室传 |
| `sox-event-heshangyuan` | 事件 | 和尚原之战 | 《宋史》卷三百六十六吴玠传、卷二十六（绍兴元年十月）；《金史》卷七十七 |
| `sox-event-yang-yao` | 事件 | 岳飞平杨么 | 《宋史》卷三百六十五岳飞传、卷二十八高宗纪五（绍兴五年六月） |
| `sox-event-huaixi-bingbian` | 事件 | 淮西兵变 | 《宋史》卷二十八高宗纪五（绍兴七年八月）、卷三百六十一张浚传、卷三百六十九刘光世传 |
| `sox-event-linan-xingzai` | 事件 | 定行在于临安 | 《宋史》卷二十九高宗纪六（绍兴八年）、卷八十八地理志四·临安府 |
| `sox-event-shunchang` | 事件 | 顺昌之战 | 《宋史》卷三百六十六刘锜传、卷二十九（绍兴十年六月）；《金史》卷七十七 |
| `sox-event-yancheng` | 事件 | 郾城之战 | 《宋史》卷三百六十五岳飞传、卷二十九（绍兴十年七月） |
| `sox-event-shaoxing-heyi` | 事件 | 绍兴和议 | 《宋史》卷二十九高宗纪六（绍兴十一年十一月）、卷四百七十三秦桧传；《金史》卷四熙宗纪（皇统元年、二年）、卷七十七宗弼传 |
| `sox-event-yue-fei-zhisi` | 事件 | 岳飞之死 | 《宋史》卷三百六十五岳飞传、卷四百七十三秦桧传、卷二十九（绍兴十一年十二月）、卷三百八十何铸传 |
| `sox-place-huangtiandang` | 地点 | 黄天荡 | 同事件 |
| `sox-place-heshangyuan` | 地点 | 和尚原 | 同事件 |
| `sox-place-shunchang` | 地点 | 顺昌 | 同事件 |
| `sox-place-yancheng` | 地点 | 郾城 | 同事件 |

- 岳飞 `sljx-person-yue-fei`、赵构 `sljx-person-zhao-gou`、完颜宗弼 `sljx-person-wyan-zongbi`、虞允文、采石之战是已有对象；岳飞本人的属性由精修批次补。
- 张浚（`sox-person-zhang-jun`）与张俊（`sox-person-zhang-jun-general`）是两个人，引句里的用字要核对。
- 绍兴十一年十二月二十九日在公历 1142 年初，按纪年一节的办法核对朔闰，写 1142 年。
- 郾城、朱仙镇等战事《金史》多不载，照实写“《金史》不载”或只引宋方记载；和议的条款（划界、岁币、称臣）宋、金两史各立主张。
- 杨么、钟相不建人物对象；“伪齐”用 `sox-polity-liu-qi`。

### `sox-xiaoning-v1`　孝宗至宁宗朝

孝宗、光宗、宁宗三朝（1162—1224）：隆兴北伐与隆兴和议，绍熙内禅，庆元党禁，开禧北伐、吴曦之变与嘉定和议，史弥远废立；人物有李显忠、赵汝愚、韩侂胄、史弥远、吴曦、毕再遇、李全，以及光宗李皇后、宁宗杨皇后与济王赵竑。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-li-xianzhong` | 人物 | 李显忠 | 《宋史》卷三百六十七李显忠传 |
| `sox-person-zhao-ruyu` | 人物 | 赵汝愚 | 《宋史》卷三百九十二赵汝愚传 |
| `sox-person-han-tuozhou` | 人物 | 韩侂胄 | 《宋史》卷四百七十四奸臣传四·韩侂胄 |
| `sox-person-shi-miyuan` | 人物 | 史弥远 | 《宋史》卷四百十四史弥远传 |
| `sox-person-wu-xi` | 人物 | 吴曦 | 《宋史》卷四百七十五叛臣传上·吴曦 |
| `sox-person-bi-zaiyu` | 人物 | 毕再遇 | 《宋史》卷四百二毕再遇传 |
| `sox-person-li-quan` | 人物 | 李全 | 《宋史》卷四百七十六、四百七十七叛臣传中、下·李全 |
| `sox-person-li-huanghou` | 人物 | 李皇后（光宗） | 《宋史》卷二百四十三后妃传下·光宗慈懿李皇后 |
| `sox-person-yang-huanghou` | 人物 | 杨皇后（宁宗） | 《宋史》卷二百四十三后妃传下·宁宗恭圣仁烈杨皇后 |
| `sox-person-zhao-hong` | 人物 | 赵竑 | 《宋史》卷二百四十六宗室传三·镇王竑 |
| `sox-event-longxing-beifa` | 事件 | 隆兴北伐 | 《宋史》卷三十三孝宗纪一（隆兴元年四月至五月，符离之溃）、卷三百六十一张浚传、卷三百六十七李显忠传；《金史》卷六世宗纪上、卷八十七纥石烈志宁传 |
| `sox-event-longxing-heyi` | 事件 | 隆兴和议 | 《宋史》卷三十三（隆兴二年十二月）；《金史》卷六（大定五年正月）。成于岁末年初，公历年按朔闰核对 |
| `sox-event-shaoxi-neishan` | 事件 | 绍熙内禅 | 《宋史》卷三十六光宗纪、卷三十七宁宗纪一（绍熙五年七月）、卷三百九十二赵汝愚传、卷二百四十三高宗吴皇后传 |
| `sox-event-qingyuan-dangjin` | 事件 | 庆元党禁 | 《宋史》卷三十七（庆元元年至嘉泰二年）、卷四百七十四韩侂胄传、卷四百二十九朱熹传、卷三百九十二 |
| `sox-event-kaixi-beifa` | 事件 | 开禧北伐 | 《宋史》卷三十八宁宗纪二（开禧二年五月下诏）、卷四百七十四、卷四百二毕再遇传；《金史》卷十二章宗纪四、卷九十三仆散揆传 |
| `sox-event-wu-xi-zhibian` | 事件 | 吴曦之变 | 《宋史》卷四百七十五吴曦传、卷三十八（开禧二年十二月至三年二月）、卷四百二安丙传 |
| `sox-event-jiading-heyi` | 事件 | 嘉定和议 | 《宋史》卷三十九宁宗纪三（嘉定元年）、卷四百十四史弥远传；《金史》卷十二（泰和八年） |
| `sox-event-shi-miyuan-feili` | 事件 | 史弥远废立 | 《宋史》卷四十一理宗纪一（嘉定十七年闰八月）、卷二百四十六镇王竑传、卷四百十四、卷二百四十三杨皇后传 |

- 赵昚、赵惇、赵扩、赵昀是已有对象；朱熹、辛弃疾、陆游、陈亮由学术与文学批次登记，本批只在庆元党禁、开禧北伐里引用。
- 《宋史》把韩侂胄列入“奸臣传”、吴曦与李全列入“叛臣传”，篇名照用，定性写成“传称”。韩侂胄之死、函首送金，宋、金两史所记并列。

### `sox-fall-v1`　理宗、度宗朝与宋亡

理宗至帝昺（1224—1279）：端平入洛，孟珙、余玠经营荆襄与四川，鄂州之围与贾似道请和，公田法，贾似道败死，李庭芝守扬州，二王南走，文天祥被执与就义；人物另有史嵩之、赵葵、丁大全、张珏、陆秀夫、张世杰、陈宜中、谢枋得、谢太后。襄樊、临安降、崖山已有事件对象；钓鱼城之役与丁家洲之战由元代清单登记。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-shi-songzhi` | 人物 | 史嵩之 | 《宋史》卷四百十四史嵩之传 |
| `sox-person-meng-gong` | 人物 | 孟珙 | 《宋史》卷四百十二孟珙传；蔡州灭金、守荆襄 |
| `sox-person-yu-jie` | 人物 | 余玠 | 《宋史》卷四百十六余玠传 |
| `sox-person-zhao-kui` | 人物 | 赵葵 | 《宋史》卷四百十七赵葵传 |
| `sox-person-ding-daquan` | 人物 | 丁大全 | 《宋史》卷四百七十四奸臣传四·丁大全 |
| `sox-person-jia-sidao` | 人物 | 贾似道 | 《宋史》卷四百七十四奸臣传四·贾似道 |
| `sox-person-zhang-jue` | 人物 | 张珏 | 《宋史》卷四百五十一忠义传六·张珏 |
| `sox-person-li-tingzhi` | 人物 | 李庭芝 | 《宋史》卷四百二十一李庭芝传 |
| `sox-person-jiang-cai` | 人物 | 姜才 | 《宋史》卷四百五十一忠义传六·姜才 |
| `sox-person-wen-tianxiang` | 人物 | 文天祥 | 《宋史》卷四百十八文天祥传 |
| `sox-person-lu-xiufu` | 人物 | 陆秀夫 | 《宋史》卷四百五十一忠义传六·陆秀夫 |
| `sox-person-zhang-shijie` | 人物 | 张世杰 | 《宋史》卷四百五十一忠义传六·张世杰 |
| `sox-person-chen-yizhong` | 人物 | 陈宜中 | 《宋史》卷四百十八陈宜中传 |
| `sox-person-xie-fangde` | 人物 | 谢枋得 | 《宋史》卷四百二十五谢枋得传 |
| `sox-person-xie-taihou` | 人物 | 谢太后 | 《宋史》卷二百四十三后妃传下·理宗谢皇后 |
| `sox-person-lv-wenhuan` | 人物 | 吕文焕 | 《宋史》无专传：卷四十六度宗纪（咸淳三年至九年）、卷四百五十忠义传五·张顺张贵；《元史》卷八世祖纪五、卷一百二十八阿里海牙传。材料薄就少写 |
| `sox-event-duanping-ruluo` | 事件 | 端平入洛 | 《宋史》卷四十一理宗纪一（端平元年六月至八月）、卷四百十七赵葵传 |
| `sox-event-yu-jie-zhishu` | 事件 | 余玠治蜀 | 《宋史》卷四百十六余玠传、卷四十二、四十三理宗纪（淳祐二年至宝祐元年） |
| `sox-event-ezhou-1259` | 事件 | 鄂州之围与贾似道请和 | 《宋史》卷四十四理宗纪四（开庆元年九月至闰十一月）、卷四百七十四贾似道传；《元史》卷四世祖纪一 |
| `sox-event-gongtianfa` | 事件 | 行公田法 | 《宋史》卷四十五理宗纪五（景定四年）、卷一百七十三食货志上一、卷四百七十四 |
| `sox-event-jia-sidao-baisi` | 事件 | 贾似道贬死 | 《宋史》卷四百七十四贾似道传、卷四十七瀛国公纪（德祐元年） |
| `sox-event-yangzhou-1276` | 事件 | 李庭芝守扬州 | 《宋史》卷四百二十一李庭芝传、卷四百五十一姜才传、卷四十七（德祐二年） |
| `sox-event-erwang-nanzou` | 事件 | 二王南走与福州即位 | 《宋史》卷四十七瀛国公纪附二王（德祐二年五月）、卷四百五十一陆秀夫传与张世杰传 |
| `sox-event-wen-tianxiang-jiuyi` | 事件 | 文天祥被执与就义 | 《宋史》卷四百十八文天祥传；《元史》卷十、卷十二世祖纪（至元十五年十二月被执，十九年十二月死） |
| `sox-place-ezhou` | 地点 | 鄂州 | 《宋史》卷八十八地理志四·鄂州；同事件 |

- 赵昀、赵禥、赵㬎、赵昰、赵昺与襄樊之役 `y9-event-xiangfan-fall`、临安降 `y9-event-linan-surrender`、崖山 `sljx-event-yashan-song-fall`、蔡州 `sljx-event-caizhou-jin-fall` 是已有对象。
- 钓鱼城之役 `yx-event-diaoyucheng`、丁家洲之战 `yx-event-dingjiazhou` 与元方的阿术、张弘范、刘整等由元代扩充登记。元代扩充入库前，与它们的关系列进交接清单“待补关系”。
- 文天祥死于至元十九年十二月，公历在 1283 年初，按朔闰核对。《正气歌》《指南录后序》由“南宋诗文”批次登记。
- 《宋史》《元史》对同一战事的记载对勘（年月、兵数、降否），不同的并列；“北兵”“大元兵”等称呼只留在引句里。

### `sox-institutions-v1`　官制、选举、军制与法制

宋代的中枢与地方官制、科举与学校、兵制、法典：二府与三司，官、职、差遣之分，台谏，知州通判与路级监司，科举的殿试、糊名、誊录，国子监与太学，禁军与厢军，《宋刑统》与编敕。以《宋史》各志为主。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-institution-erfu` | 制度 | 中书门下与枢密院 | 《宋史》卷一百六十一职官志一（宰相、参知政事）、卷一百六十二职官志二·枢密院 |
| `sox-institution-sansi` | 制度 | 三司 | 《宋史》卷一百六十二职官志二·三司使、卷一百七十九食货志下一·会计 |
| `sox-institution-chaiqian` | 制度 | 官、职、差遣 | 《宋史》卷一百六十一职官志一序（“官以寓禄秩、叙位著，职以待文学之选，而别为差遣以治内外之事”） |
| `sox-institution-taijian` | 制度 | 台谏 | 《宋史》卷一百六十四职官志四·御史台、卷一百六十一·谏院 |
| `sox-institution-zhizhou-tongpan` | 制度 | 知州与通判 | 《宋史》卷一百六十七职官志七（府州军监、通判） |
| `sox-institution-lu-jiansi` | 制度 | 路与监司 | 《宋史》卷一百六十七职官志七（转运使、提点刑狱、安抚使、提举常平）、卷八十五地理志一序 |
| `sox-institution-keju` | 制度 | 宋代科举 | 《宋史》卷一百五十五选举志一、卷一百五十六选举志二 |
| `sox-institution-guozijian-taixue` | 制度 | 国子监与太学 | 《宋史》卷一百五十七选举志三、卷一百六十五职官志五·国子监 |
| `sox-institution-jinjun-xiangjun` | 制度 | 禁军与厢军 | 《宋史》卷一百八十七兵志一序与禁军上、卷一百八十九兵志三·厢兵 |
| `sox-institution-xingtong-bianchi` | 制度 | 宋代律敕 | 《宋史》卷一百九十九刑法志一 |
| `sox-work-song-xingtong` | 文献 | 《宋刑统》 | 《宋史》卷一百九十九刑法志一（建隆四年）、卷二百六十三窦仪传；本书进表 |
| `sox-work-qingyuan-tiaofa` | 文献 | 《庆元条法事类》 | 《宋史》卷三十八宁宗纪二（嘉泰二年）、卷二百四艺文志三；本书残本卷首 |
| `sox-person-dou-yi` | 人物 | 窦仪 | 《宋史》卷二百六十三窦仪传 |
| `sox-event-dianshi-973` | 事件 | 开宝六年殿试 | 《宋史》卷一百五十五选举志一、卷三太祖纪三（开宝六年三月） |
| `sox-event-huming-tenglu` | 事件 | 行糊名与誊录 | 《宋史》卷一百五十五选举志一（淳化三年糊名，景德、大中祥符间置誊录院）；《续资治通鉴长编》相应年月 |

- 制度对象写：设置与沿革之年、员额与职掌（引志文）、前后变化。元丰改制 `sox-event-yuanfeng-gaizhi` 由“熙宁至元符政局”批次登记，本批的官制对象与它连关系。
- 与唐制有明文承袭的（“宋承唐制”之类的志文），可用 `evolved_into` 连到唐代扩充的制度对象（`tx-institution-sansheng`、`tx-institution-keju`、`tx-institution-hanlin`、`tx-institution-tanglv` 等），所引主张须明说沿袭。
- 员额、兵数之类用数值主张，注明年份口径。

### `sox-economy-v1`　财政、货币、海贸与都市

宋代的赋税与专卖、纸币、海外贸易和都市生活：两税与支移折变，榷茶与盐钞，榷场，交子与会子，市舶司，经界法，占城稻的推广；记录汴京与临安的《东京梦华录》《梦粱录》，记海外诸国的《诸蕃志》。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-institution-liangshui` | 制度 | 宋代两税 | 《宋史》卷一百七十四食货志上二·赋税（支移、折变） |
| `sox-institution-chafa` | 制度 | 榷茶 | 《宋史》卷一百八十三、一百八十四食货志下五、下六·茶 |
| `sox-institution-yanfa` | 制度 | 盐法与盐钞 | 《宋史》卷一百八十一至一百八十三食货志下三至下五·盐 |
| `sox-institution-quechang` | 制度 | 榷场 | 《宋史》卷一百八十六食货志下八·互市 |
| `sox-institution-jiaozi` | 制度 | 交子 | 《宋史》卷一百八十一食货志下三·会子（交子附）；《续资治通鉴长编》卷一百一（天圣元年十一月置益州交子务） |
| `sox-institution-huizi` | 制度 | 会子 | 《宋史》卷一百八十一食货志下三·会子（绍兴三十年） |
| `sox-institution-shibosi` | 制度 | 宋代市舶司 | 《宋史》卷一百八十六食货志下八·互市舶法、卷一百六十七职官志七·提举市舶司 |
| `sox-institution-jingjiefa` | 制度 | 经界法 | 《宋史》卷一百七十三食货志上一·农田（绍兴十二年李椿年）、卷三十高宗纪七 |
| `sox-event-jiaoziwu-1023` | 事件 | 置益州交子务 | 同“交子” |
| `sox-event-zhancheng-dao` | 事件 | 取占城稻分给三路 | 《宋史》卷一百七十三食货志上一（大中祥符四年）、卷八真宗纪三 |
| `sox-event-quanzhou-shibosi` | 事件 | 泉州置市舶司 | 《宋史》卷一百八十六、卷十七哲宗纪一（元祐二年） |
| `sox-person-zhang-yong` | 人物 | 张咏 | 《宋史》卷二百九十三张咏传 |
| `sox-person-meng-yuanlao` | 人物 | 孟元老 | 无传：《东京梦华录》自序（绍兴十七年）；《四库全书总目》提要 |
| `sox-person-zhao-rugua` | 人物 | 赵汝适 | 无传：《诸蕃志》自序（宝庆元年）；《四库全书总目》提要 |
| `sox-work-dongjing-menghualu` | 文献 | 《东京梦华录》 | 自序；《四库全书总目》史部地理类提要 |
| `sox-work-mengliang-lu` | 文献 | 《梦粱录》 | 吴自牧自序；《四库全书总目》提要 |
| `sox-work-zhufan-zhi` | 文献 | 《诸蕃志》 | 自序；《四库全书总目》提要 |

- 开封 `fd-place-kaifeng`、杭州 `fd-place-hangzhou` 已有对象；泉州由元代清单登记（`yx-place-quanzhou`），本批不建，相关的 `occurred_at` 列进待补关系。
- 交子的起源，《宋史·食货志》与《长编》所记详略不同，张咏本传不载其事，照实写，不把后世“张咏创交子”的说法当成本传记载。
- 志文里的岁入、茶盐课额、会子界数等用数值主张，注明年份。三部笔记只写成书、作者、卷数与书中自述，不大段搬运内容；可各引两三条记都市行业、节序、蕃舶的短句，用 `records` 连到开封、杭州。

### `sox-frontier-v1`　辽、西夏与金

与宋并立的辽、西夏、金三朝中，仓库里只有诸帝与少数人物。这一批补三朝的将相、几件大事与制度：辽的耶律休哥、萧挞凛、耶律乙辛，南北面官；西夏的任得敬；金的完颜宗望、完颜宗干、完颜昌、仆散揆、纥石烈执中、完颜陈和尚，猛安谋克；以及青唐的唃厮啰。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-yelu-xiuge` | 人物 | 耶律休哥 | 《辽史》卷八十三耶律休哥传 |
| `sox-person-xiao-talin` | 人物 | 萧挞凛 | 《辽史》卷八十五萧挞凛传；《宋史》卷七真宗纪二（景德元年澶州城下中弩） |
| `sox-person-yelu-yixin` | 人物 | 耶律乙辛 | 《辽史》卷一百十奸臣传上·耶律乙辛；卷二十三道宗纪三；卷七十一后妃传·道宗宣懿皇后 |
| `sox-person-ren-dejing` | 人物 | 任得敬 | 《宋史》卷四百八十六夏国传下；《金史》卷一百三十四西夏传（大定十年分国不许，被诛） |
| `sox-person-gusiluo` | 人物 | 唃厮啰 | 《宋史》卷四百九十二吐蕃传·唃厮啰 |
| `sox-person-wanyan-zongwang` | 人物 | 完颜宗望 | 《金史》卷七十四宗望传 |
| `sox-person-wanyan-zonggan` | 人物 | 完颜宗干 | 《金史》卷七十六宗干传 |
| `sox-person-wanyan-chang` | 人物 | 完颜昌 | 《金史》卷七十七挞懒传（主以河南、陕西地与宋，天眷二年被诛） |
| `sox-person-pusan-kui` | 人物 | 仆散揆 | 《金史》卷九十三仆散揆传 |
| `sox-person-hushahu` | 人物 | 纥石烈执中 | 《金史》卷一百三十二逆臣传·纥石烈执中（胡沙虎） |
| `sox-person-wanyan-chenheshang` | 人物 | 完颜陈和尚 | 《金史》卷一百二十三忠义传三·完颜陈和尚 |
| `sox-event-hubudagang` | 事件 | 护步答冈之战 | 《辽史》卷二十八天祚皇帝纪二（天庆五年）；《金史》卷二太祖纪（收国元年）。兵数两史不同，并列 |
| `sox-event-tianjuan-xinzhi` | 事件 | 金熙宗改官制 | 《金史》卷四熙宗纪（天眷元年）、卷五十五百官志一序 |
| `sox-event-hailing-qiandu` | 事件 | 海陵迁都燕京 | 《金史》卷五海陵纪（天德三年营建、贞元元年迁都）、卷二十四地理志上·中都路 |
| `sox-event-shizong-jiwei` | 事件 | 金世宗即位于辽阳 | 《金史》卷六世宗纪上（大定元年十月）、卷五海陵纪 |
| `sox-event-hushahu-shijun` | 事件 | 纥石烈执中弑卫绍王 | 《金史》卷十三卫绍王纪（至宁元年八月）、卷一百三十二、卷十四宣宗纪上 |
| `sox-event-zhenyou-nanqian` | 事件 | 贞祐南迁 | 《金史》卷十四宣宗纪上（贞祐二年五月） |
| `sox-event-dachangyuan` | 事件 | 大昌原之战 | 《金史》卷一百二十三完颜陈和尚传、卷十七哀宗纪上（正大五年） |
| `sox-event-ren-dejing-fenguo` | 事件 | 任得敬分国 | 《宋史》卷四百八十六；《金史》卷一百三十四、卷六世宗纪上（大定十年） |
| `sox-institution-nanbeimian-guan` | 制度 | 辽南北面官 | 《辽史》卷四十五百官志一序 |
| `sox-institution-mengan-mouke` | 制度 | 猛安谋克 | 《金史》卷四十四兵志、卷四十六食货志一·户口 |
| `sox-place-liao-shangjing` | 地点 | 辽上京 | 《辽史》卷三十七地理志一·上京道 |
| `sox-place-jin-shangjing` | 地点 | 金上京 | 《金史》卷二十四地理志上·上京路（会宁府） |
| `sox-place-xingqingfu` | 地点 | 兴庆府 | 《宋史》卷四百八十五夏国传上 |

- 政权 id：辽 `cliopatria-3ec9a01d24c092d5`，金 `cliopatria-0d9b3da01a288dc5`，西夏 `cliopatria-2f45eacccd65a9b4`，北宋 `cliopatria-ffb6a3a362940162`，南宋 `cliopatria-dbc5e03038c131b6`，西辽 `cliopatria-8aa62295c6d5e2fc`，吐蕃诸部 `cliopatria-de6585a0389ebc8a`。
- 页面标题：`遼史/卷83`、`金史/卷74`（不补零；以维基文库实际标题为准）。来源 `sljx-source-liaoshi`、`sljx-source-jinshi` 已登记。
- 辽、金人名译写各书不一（挞懒／完颜昌，胡沙虎／纥石烈执中，斡离不／宗望）：对象名称已定，别名写进 `names` 并引主张。
- 三史互见的事（澶州、高梁河、海上之盟、和议）对勘《宋史》；各史互称对方的贬称只留在引句里。蒙古取中都 `yx-event-zhongdu-1215`、三峰山之战由元代清单登记。
- 完颜希尹 `sc-person-wanyan-xiyin`、韩德让、萧绰、完颜宗翰、完颜宗弼、耶律大石是已有对象，由精修三补属性。

### `sox-lixue-v1`　道学与书院

宋代儒学：宋初胡瑗、孙复、石介的讲学，周敦颐、张载、二程、邵雍，南渡前后的杨时、胡安国，朱熹、张栻、吕祖谦、陆九渊与鹅湖之会，陈亮、叶适，朱门后学真德秀；著作有《太极图说》《正蒙》《近思录》《四书章句集注》；白鹿洞、岳麓两书院；理宗时道学诸儒从祀孔庙。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-hu-yuan` | 人物 | 胡瑗 | 《宋史》卷四百三十二儒林传二·胡瑗 |
| `sox-person-sun-fu` | 人物 | 孙复 | 《宋史》卷四百三十二儒林传二·孙复 |
| `sox-person-shi-jie` | 人物 | 石介 | 《宋史》卷四百三十二儒林传二·石介 |
| `sox-person-zhou-dunyi` | 人物 | 周敦颐 | 《宋史》卷四百二十七道学传一·周敦颐 |
| `sox-person-zhang-zai` | 人物 | 张载 | 《宋史》卷四百二十七道学传一·张载 |
| `sox-person-cheng-hao` | 人物 | 程颢 | 《宋史》卷四百二十七道学传一·程颢 |
| `sox-person-cheng-yi` | 人物 | 程颐 | 《宋史》卷四百二十七道学传一·程颐 |
| `sox-person-shao-yong` | 人物 | 邵雍 | 《宋史》卷四百二十七道学传一·邵雍 |
| `sox-person-yang-shi` | 人物 | 杨时 | 《宋史》卷四百二十八道学传二·杨时 |
| `sox-person-hu-anguo` | 人物 | 胡安国 | 《宋史》卷四百三十五儒林传五·胡安国 |
| `sox-person-zhu-xi` | 人物 | 朱熹 | 《宋史》卷四百二十九道学传三·朱熹；仕履、庆元党禁中落职、著述、卒与谥 |
| `sox-person-zhang-shi` | 人物 | 张栻 | 《宋史》卷四百二十九道学传三·张栻 |
| `sox-person-lv-zuqian` | 人物 | 吕祖谦 | 《宋史》卷四百三十四儒林传四·吕祖谦 |
| `sox-person-lu-jiuyuan` | 人物 | 陆九渊 | 《宋史》卷四百三十四儒林传四·陆九渊 |
| `sox-person-chen-liang` | 人物 | 陈亮 | 《宋史》卷四百三十六儒林传六·陈亮 |
| `sox-person-ye-shi` | 人物 | 叶适 | 《宋史》卷四百三十四儒林传四·叶适 |
| `sox-person-zhen-dexiu` | 人物 | 真德秀 | 《宋史》卷四百三十七儒林传七·真德秀 |
| `sox-culture-daoxue` | 文化 | 道学 | 《宋史》卷四百二十七道学传一序 |
| `sox-event-ehu-zhihui` | 事件 | 鹅湖之会 | 《宋史》卷四百三十四陆九渊传与陆九龄传；《象山先生全集》卷三十六年谱（淳熙二年）、卷三十四语录；吕祖谦书札。《宋史》所记甚简，照实写 |
| `sox-event-daoxue-congsi` | 事件 | 道学诸儒从祀 | 《宋史》卷四十二理宗纪二（淳祐元年正月诏周敦颐、张载、程颢、程颐、朱熹从祀）、卷一百五礼志八 |
| `sox-work-taiji-tushuo` | 文献 | 《太极图说》 | 《宋史》卷四百二十七周敦颐传（载全文） |
| `sox-work-zhengmeng` | 文献 | 《正蒙》 | 《宋史》卷四百二十七张载传（《西铭》《正蒙》）；《四库全书总目》提要 |
| `sox-work-jinsilu` | 文献 | 《近思录》 | 朱熹序（淳熙二年）、吕祖谦跋；《四库全书总目》提要 |
| `sox-work-sishu-jizhu` | 文献 | 《四书章句集注》 | 《宋史》卷四百二十九朱熹传；《大学章句序》《中庸章句序》（淳熙己酉）；《四库全书总目》提要 |
| `sox-institution-bailudong` | 制度 | 白鹿洞书院 | 《宋史》卷四百二十九朱熹传（知南康军时兴复）；朱熹《白鹿洞书院揭示》；吕祖谦《白鹿洞书院记》 |
| `sox-institution-yuelu` | 制度 | 岳麓书院 | 张栻《潭州重修岳麓书院记》（乾道二年）；《宋史》卷四百二十九张栻传与朱熹传 |

- 《宋史》分“道学传”“儒林传”，篇名照用。学者之间用 `taught`（学生 → 老师，材料须明说师事、受业、从学）；讲友、论辩不用 `taught`，可在主张里写并互列 `relatedIds`。
- 学说只转述本传与原著里的话，引一两句原文，statement 不作阐释与评价（不写“集大成”“开创”之类）。
- 朱熹与庆元党禁 `sox-event-qingyuan-dangjin`（孝宗至宁宗朝批次）连 `participated`；王安石、司马光、欧阳修、苏轼等是别的批次或已有的对象。
- 书院对象的类型是制度；所在地不另建地点对象，写在主张里。

### `sox-history-v1`　史学、类书与金石目录

宋代的修史与编纂：宋初的《太平御览》《太平广记》《册府元龟》，司马光《资治通鉴》，南宋李焘、李心传、徐梦莘的当代史，郑樵《通志》，王应麟《玉海》；金石与目录之学有赵明诚《金石录》、晁公武《郡斋读书志》。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-li-fang` | 人物 | 李昉 | 《宋史》卷二百六十五李昉传 |
| `sox-person-li-tao` | 人物 | 李焘 | 《宋史》卷三百八十八李焘传 |
| `sox-person-li-xinchuan` | 人物 | 李心传 | 《宋史》卷四百三十八儒林传八·李心传 |
| `sox-person-xu-mengxin` | 人物 | 徐梦莘 | 《宋史》卷四百三十八儒林传八·徐梦莘 |
| `sox-person-zheng-qiao` | 人物 | 郑樵 | 《宋史》卷四百三十六儒林传六·郑樵 |
| `sox-person-wang-yinglin` | 人物 | 王应麟 | 《宋史》卷四百三十八儒林传八·王应麟 |
| `sox-person-hong-mai` | 人物 | 洪迈 | 《宋史》卷三百七十三洪皓传附迈 |
| `sox-person-zhao-mingcheng` | 人物 | 赵明诚 | 无专传：《宋史》卷三百五十一赵挺之传；李清照《金石录后序》；《四库全书总目》《金石录》提要 |
| `sox-person-chao-gongwu` | 人物 | 晁公武 | 无传：《郡斋读书志》自序；《四库全书总目》提要 |
| `sox-work-taiping-yulan` | 文献 | 《太平御览》 | 《宋史》卷二百六十五李昉传、卷四太宗纪一（太平兴国二年）、卷二百七艺文志六；《四库全书总目》提要 |
| `sox-work-taiping-guangji` | 文献 | 《太平广记》 | 进书表（太平兴国三年）；《四库全书总目》提要 |
| `sox-work-cefu-yuangui` | 文献 | 《册府元龟》 | 《宋史》卷二百八十三王钦若传、卷七、卷八真宗纪（景德二年至大中祥符六年）；《四库全书总目》提要 |
| `sox-work-zizhi-tongjian` | 文献 | 《资治通鉴》 | 《宋史》卷三百三十六司马光传、卷十六神宗纪三（元丰七年）；司马光《进书表》；《四库全书总目》提要 |
| `sox-work-xu-changbian` | 文献 | 《续资治通鉴长编》 | 《宋史》卷三百八十八李焘传；《四库全书总目》提要 |
| `sox-work-xinian-yaolu` | 文献 | 《建炎以来系年要录》 | 《宋史》卷四百三十八李心传传；《四库全书总目》提要 |
| `sox-work-sanchao-beimeng` | 文献 | 《三朝北盟会编》 | 《宋史》卷四百三十八徐梦莘传；自序（绍熙五年）；《四库全书总目》提要 |
| `sox-work-tongzhi` | 文献 | 《通志》 | 《宋史》卷四百三十六郑樵传；《通志总序》；《四库全书总目》提要 |
| `sox-work-yuhai` | 文献 | 《玉海》 | 《宋史》卷四百三十八王应麟传；《四库全书总目》提要 |
| `sox-work-rongzhai-suibi` | 文献 | 《容斋随笔》 | 《宋史》卷三百七十三洪皓传附迈；各笔自序；《四库全书总目》提要 |
| `sox-work-jinshilu` | 文献 | 《金石录》 | 赵明诚自序、李清照后序；《四库全书总目》提要 |
| `sox-work-junzhai-dushuzhi` | 文献 | 《郡斋读书志》 | 自序；《四库全书总目》提要 |

- 司马光 `sljx-person-sima-guang` 与《新唐书》`st-work-xintangshu`、《新五代史》`fd-work-xinwudaishi`、《旧五代史》`fd-work-jiuwudaishi` 是已有对象：给它们连 `authored`（欧阳修等），所引主张写明奉诏、成书之年。
- 文献对象写：撰者与奉诏、起讫与成书之年（`composed`）、卷数、体例（引序或提要一句）。卷数各处不同的并列。
- 《资治通鉴》《通典》在仓库里只登记为来源（`sux-source-zizhitongjian`），这里建的是文献对象，两者不冲突。
- 维基文库没有可核验的序跋正文时，只据《宋史》本传与《四库全书总目》提要写。

### `sox-science-v1`　科技、医药与营造

宋代的技术与实学著作：苏颂与水运仪象台，李诫《营造法式》，曾公亮《武经总要》及其中的火药方与指南鱼，秦九韶《数书九章》，宋慈《洗冤集录》，唐慎微《证类本草》，钱乙的儿科，王惟一与天圣针灸铜人；火药、指南针两个条目汇集宋人的记载。沈括、毕昇、《梦溪笔谈》、活字印刷已有对象。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-su-song` | 人物 | 苏颂 | 《宋史》卷三百四十苏颂传 |
| `sox-person-li-jie` | 人物 | 李诫 | 无传：《营造法式》卷首进书札子与看详（崇宁二年）；《四库全书总目》提要 |
| `sox-person-zeng-gongliang` | 人物 | 曾公亮 | 《宋史》卷三百十二曾公亮传 |
| `sox-person-qin-jiushao` | 人物 | 秦九韶 | 无传：《数书九章》自序（淳祐七年）；周密《癸辛杂识》续集下；《四库全书总目》提要 |
| `sox-person-song-ci` | 人物 | 宋慈 | 无传：《洗冤集录》自序（淳祐丁未）；刘克庄《宋经略墓志铭》 |
| `sox-person-tang-shenwei` | 人物 | 唐慎微 | 无传：《证类本草》卷末宇文虚中跋；《四库全书总目》提要 |
| `sox-person-qian-yi` | 人物 | 钱乙 | 《宋史》卷四百六十二方技传下·钱乙 |
| `sox-person-wang-weiyi` | 人物 | 王惟一 | 无传：《铜人腧穴针灸图经》夏竦序（天圣四年）；《续资治通鉴长编》卷一百五（天圣五年十月） |
| `sox-artifact-shuiyun-yixiangtai` | 器物 | 水运仪象台 | 《宋史》卷三百四十苏颂传、卷八十律历志十三或卷四十八天文志一；苏颂《新仪象法要》进状（元祐间） |
| `sox-artifact-zhenjiu-tongren` | 器物 | 天圣针灸铜人 | 同王惟一 |
| `sox-work-yingzao-fashi` | 文献 | 《营造法式》 | 卷首札子与看详；《四库全书总目》提要 |
| `sox-work-wujing-zongyao` | 文献 | 《武经总要》 | 《宋史》卷三百十二曾公亮传、卷二百七艺文志六；仁宗御制序；《四库全书总目》提要 |
| `sox-work-shushu-jiuzhang` | 文献 | 《数书九章》 | 自序；《四库全书总目》提要 |
| `sox-work-xiyuan-jilu` | 文献 | 《洗冤集录》 | 自序 |
| `sox-work-zhenglei-bencao` | 文献 | 《证类本草》 | 跋与诸序（大观二年艾晟序、政和六年重修）；《四库全书总目》提要 |
| `sox-work-xiaoer-yaozheng` | 文献 | 《小儿药证直诀》 | 《宋史》卷四百六十二方技传下·钱乙；阎孝忠序；《四库全书总目》提要 |
| `sox-culture-huoyao` | 文化 | 火药与火器 | 《武经总要》前集卷十一、十二（火药法）；《宋史》卷一百九十七兵志十一·器甲之制（开庆元年突火枪）；《金史》卷一百十三赤盏合喜传（震天雷、飞火枪） |
| `sox-culture-zhinanzhen` | 文化 | 指南针 | 沈括《梦溪笔谈》卷二十四；《武经总要》前集卷十五（指南鱼）；朱彧《萍洲可谈》卷二；徐兢《宣和奉使高丽图经》卷三十四 |

- 沈括 `sc-person-shen-kuo`、毕昇 `sc-person-bi-sheng`、《梦溪笔谈》`sc-work-mengxi-bitan`、活字印刷 `sc-culture-movable-type` 由精修二补属性，本批可连关系（`records`：《梦溪笔谈》→ 指南针）。
- 火药、指南针两个条目只汇集各书的原文记载，每条主张写“某书记……”，不写“发明”“世界最早”之类的判断。
- 无传的人物以原书序跋为主；序跋在维基文库找不到可核验文本的，只据《四库全书总目》提要，再没有就不建，在交接清单说明。
- 器物与著作的年代照序、表所署；铜人、仪象台的尺寸等用数值主张。

### `sox-ci1-v1`　北宋诗文与词

北宋的诗文作者与流派：宋初王禹偁、林逋、杨亿与西昆体，梅尧臣、苏洵、曾巩，柳永，苏门的黄庭坚、秦观，周邦彦、贺铸，江西诗派；作品收《岳阳楼记》《赤壁赋》《西昆酬唱集》；嘉祐二年欧阳修知贡举一事。欧阳修、苏轼、苏辙、晏殊由政局批次登记，这里给他们补文学方面的主张。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-wang-yucheng` | 人物 | 王禹偁 | 《宋史》卷二百九十三王禹偁传 |
| `sox-person-lin-bu` | 人物 | 林逋 | 《宋史》卷四百五十七隐逸传上·林逋 |
| `sox-person-yang-yi` | 人物 | 杨亿 | 《宋史》卷三百五杨亿传 |
| `sox-person-mei-yaochen` | 人物 | 梅尧臣 | 《宋史》卷四百四十三文苑传五·梅尧臣 |
| `sox-person-su-xun` | 人物 | 苏洵 | 《宋史》卷四百四十三文苑传五·苏洵 |
| `sox-person-zeng-gong` | 人物 | 曾巩 | 《宋史》卷三百十九曾巩传 |
| `sox-person-liu-yong` | 人物 | 柳永 | 无传：叶梦得《避暑录话》卷下；吴曾《能改斋漫录》卷十六；《四库全书总目》《乐章集》提要。材料薄就少写 |
| `sox-person-huang-tingjian` | 人物 | 黄庭坚 | 《宋史》卷四百四十四文苑传六·黄庭坚 |
| `sox-person-qin-guan` | 人物 | 秦观 | 《宋史》卷四百四十四文苑传六·秦观 |
| `sox-person-zhou-bangyan` | 人物 | 周邦彦 | 《宋史》卷四百四十四文苑传六·周邦彦 |
| `sox-person-he-zhu` | 人物 | 贺铸 | 《宋史》卷四百四十三文苑传五·贺铸 |
| `sox-culture-xikun-ti` | 文化 | 西昆体 | 《宋史》卷三百五杨亿传；《西昆酬唱集》杨亿序；欧阳修《六一诗话》；《四库全书总目》提要 |
| `sox-culture-jiangxi-shipai` | 文化 | 江西诗派 | 胡仔《苕溪渔隐丛话》前集卷四十八（吕本中《江西诗社宗派图》）；刘克庄《江西诗派小序》；《四库全书总目》 |
| `sox-work-xikun-chouchang-ji` | 文献 | 《西昆酬唱集》 | 杨亿序；《四库全书总目》提要 |
| `sox-work-yueyanglou-ji` | 文献 | 《岳阳楼记》 | 本文（庆历四年春滕子京谪守巴陵郡；末署“时六年九月十五日”） |
| `sox-work-chibi-fu` | 文献 | 《赤壁赋》 | 本文（“壬戌之秋，七月既望”）；《宋史》卷三百三十八苏轼传（谪黄州） |
| `sox-event-jiayou-gongju` | 事件 | 嘉祐二年贡举 | 《宋史》卷三百十九欧阳修传、卷三百三十八苏轼传、卷三百十九曾巩传、卷十二仁宗纪四（嘉祐二年） |

- 文学家写：字、籍贯、科第与仕履（带年）、师友（明文的 `taught`、苏门之称）、集名与卷数、卒年。作品的评语只引材料原话（“传称”“某某谓”），statement 不写“豪放”“婉约”“一代宗师”之类。
- 《岳阳楼记》的作者范仲淹 `sljx-person-fan-zhongyan` 是已有对象，连 `authored`。作品对象只收这几篇，写撰作之年与文中自述，不搬全文。
- 《宋史·文苑传》与提要、笔记所记不同的（柳永的名与登第之年等）并列。

### `sox-ci2-v1`　南宋诗文与笔记

南宋的诗词文与笔记：李清照、陈与义、张孝祥，陆游、范成大、杨万里，辛弃疾，姜夔、刘克庄，严羽《沧浪诗话》，周密；作品收《剑南诗稿》《稼轩长短句》《夷坚志》《正气歌》；并收都市里的瓦舍说话与杂剧。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-li-qingzhao` | 人物 | 李清照 | 无专传：《宋史》卷四百四十四文苑传六·李格非（附女清照）；《金石录后序》；《四库全书总目》《漱玉词》提要 |
| `sox-person-chen-yuyi` | 人物 | 陈与义 | 《宋史》卷四百四十五文苑传七·陈与义 |
| `sox-person-zhang-xiaoxiang` | 人物 | 张孝祥 | 《宋史》卷三百八十九张孝祥传 |
| `sox-person-lu-you` | 人物 | 陆游 | 《宋史》卷三百九十五陆游传 |
| `sox-person-fan-chengda` | 人物 | 范成大 | 《宋史》卷三百八十六范成大传 |
| `sox-person-yang-wanli` | 人物 | 杨万里 | 《宋史》卷四百三十三儒林传三·杨万里 |
| `sox-person-xin-qiji` | 人物 | 辛弃疾 | 《宋史》卷四百一辛弃疾传；南归、历任帅臣、开禧间起用与卒 |
| `sox-person-jiang-kui` | 人物 | 姜夔 | 无传：周密《齐东野语》卷十二（姜尧章自叙）；《四库全书总目》《白石道人诗集》《白石道人歌曲》提要 |
| `sox-person-liu-kezhuang` | 人物 | 刘克庄 | 《宋史》无传：林希逸《后村先生刘公行状》；《四库全书总目》《后村集》提要 |
| `sox-person-yan-yu` | 人物 | 严羽 | 无传：《沧浪诗话》；《四库全书总目》《沧浪集》提要。材料薄就少写 |
| `sox-person-zhou-mi` | 人物 | 周密 | 无传：《齐东野语》《武林旧事》自序；《四库全书总目》各书提要 |
| `sox-work-canglang-shihua` | 文献 | 《沧浪诗话》 | 本书（诗辨）；《四库全书总目》诗文评类提要 |
| `sox-work-jiannan-shigao` | 文献 | 《剑南诗稿》 | 《宋史》卷三百九十五陆游传；陆子虡跋；《四库全书总目》提要 |
| `sox-work-jiaxuan-changduanju` | 文献 | 《稼轩长短句》 | 范开《稼轩词序》（淳熙戊申）；《四库全书总目》《稼轩词》提要 |
| `sox-work-yijian-zhi` | 文献 | 《夷坚志》 | 《宋史》卷三百七十三洪皓传附迈；各志自序；《四库全书总目》提要 |
| `sox-work-zhengqi-ge` | 文献 | 《正气歌》 | 本文并序（“余囚北庭，坐一土室”）；《宋史》卷四百十八文天祥传 |
| `sox-culture-washe-shuohua` | 文化 | 瓦舍与说话 | 孟元老《东京梦华录》卷五（京瓦伎艺）；耐得翁《都城纪胜》（瓦舍众伎）；吴自牧《梦粱录》卷二十（小说讲经史） |
| `sox-culture-song-zaju` | 文化 | 宋杂剧 | 《都城纪胜》（瓦舍众伎）；《梦粱录》卷二十（妓乐）；周密《武林旧事》卷十（官本杂剧段数） |

- 洪迈由“史学”批次登记，文天祥由“宋亡”批次登记，这里连 `authored`。
- 陆游、辛弃疾、范成大的仕履带年；与开禧北伐、隆兴和议等事件有关的，连 `participated` 或列 `relatedIds`。
- 瓦舍、杂剧两个条目只汇集宋人笔记的原文记载，不写后世戏曲史的判断；与元杂剧 `yx-culture-zaju` 的关系留给元代批次。
- 写法同“北宋诗文与词”批次。

### `sox-arts-v1`　书画与器用

宋代的书法、绘画与相关著录：蔡襄、米芾，李成、范宽、郭熙、李公麟，南宋院画的李唐、马远、夏圭；《淳化阁帖》，翰林图画院，《图画见闻志》《宣和画谱》《宣和书谱》《林泉高致》；汝窑与官窑在宋人笔记里的记载；《清明上河图》。苏轼、黄庭坚由别的批次登记，这里补他们书画方面的主张。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-cai-xiang` | 人物 | 蔡襄 | 《宋史》卷三百二十蔡襄传 |
| `sox-person-mi-fu` | 人物 | 米芾 | 《宋史》卷四百四十四文苑传六·米芾 |
| `sox-person-li-cheng` | 人物 | 李成 | 《宋史》卷四百三十一儒林传一·李觉（父成）；郭若虚《图画见闻志》卷三；《宣和画谱》卷十一 |
| `sox-person-fan-kuan` | 人物 | 范宽 | 无传：《图画见闻志》卷四；《宣和画谱》卷十一；刘道醇《圣朝名画评》卷二 |
| `sox-person-guo-xi` | 人物 | 郭熙 | 无传：《图画见闻志》卷四；《宣和画谱》卷十一；《林泉高致》郭思序 |
| `sox-person-li-gonglin` | 人物 | 李公麟 | 《宋史》卷四百四十四文苑传六·李公麟 |
| `sox-person-li-tang` | 人物 | 李唐 | 无传：夏文彦《图绘宝鉴》卷四；邓椿《画继》 |
| `sox-person-ma-yuan` | 人物 | 马远 | 无传：《图绘宝鉴》卷四 |
| `sox-person-xia-gui` | 人物 | 夏圭 | 无传：《图绘宝鉴》卷四 |
| `sox-person-guo-ruoxu` | 人物 | 郭若虚 | 无传：《图画见闻志》自序；《四库全书总目》提要 |
| `sox-institution-hanlin-tuhuayuan` | 制度 | 翰林图画院 | 《宋史》卷一百五十七选举志三·画学、卷一百六十六职官志六·翰林院；邓椿《画继》卷十 |
| `sox-artifact-chunhua-getie` | 器物 | 《淳化阁帖》 | 欧阳修《集古录跋尾》；黄伯思《法帖刊误》；《四库全书总目》《淳化阁帖释文》等提要（淳化三年） |
| `sox-artifact-qingming-shanghe-tu` | 器物 | 《清明上河图》 | 卷后张著跋（金大定丙午）。维基文库没有可核验的跋文就不建，在交接清单说明 |
| `sox-work-tuhua-jianwen-zhi` | 文献 | 《图画见闻志》 | 自序；《四库全书总目》提要 |
| `sox-work-xuanhe-huapu` | 文献 | 《宣和画谱》 | 卷首叙（宣和庚子）；《四库全书总目》提要 |
| `sox-work-xuanhe-shupu` | 文献 | 《宣和书谱》 | 《四库全书总目》提要 |
| `sox-work-linquan-gaozhi` | 文献 | 《林泉高致》 | 郭思序；《四库全书总目》提要 |
| `sox-culture-ru-guan-yao` | 文化 | 汝窑与官窑 | 陆游《老学庵笔记》卷二（“惟用汝器”）；陶宗仪《南村辍耕录》卷二十九（引叶寘《坦斋笔衡》窑器）；周煇《清波杂志》卷五 |

- 赵佶 `sljx-person-zhao-ji` 是已有对象；他的书画与画院之事写成他的主张并连到 `sox-institution-hanlin-tuhuayuan`。
- 来源：《宣和画谱》`sux-source-xuanhe-huapu`、《宣和书谱》`tx-source-xuanhe-shupu`、《历代名画记》已登记；《图绘宝鉴》是元人书，页面为 `圖繪寳鑑 (四庫全書本)`，新登记来源。
- 画家写：籍贯、师承（`taught`）、所长、官职或画院身份、画史里的品评（引原话，写“某书称”）。传世画作的归属不写，除非材料本身著录。
- 窑器条目只汇集宋元人笔记原文，不写窑址与考古判断。

### `sox-religion-v1`　佛教与道教

宋代的佛教著述、禅宗与道教：赞宁与《宋高僧传》，《景德传灯录》《碧岩录》《五灯会元》《佛祖统纪》，圆悟克勤、大慧宗杲，《开宝藏》的雕印；道教有张伯端《悟真篇》、《云笈七签》、林灵素与徽宗崇道。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `sox-person-zanning` | 人物 | 赞宁 | 无传：《宋高僧传》卷首进书表与序（端拱元年）；王禹偁《右街僧录通惠大师文集序》；志磐《佛祖统纪》卷四十三 |
| `sox-person-keqin` | 人物 | 圆悟克勤 | 普济《五灯会元》卷十九；《碧岩录》卷首诸序 |
| `sox-person-zonggao` | 人物 | 大慧宗杲 | 《五灯会元》卷十九；《宋史》卷三百七十四张九成传（绍兴中坐与张九成往来被贬） |
| `sox-person-zhang-boduan` | 人物 | 张伯端 | 无传：《悟真篇》自序（熙宁乙卯）；《四库全书总目》提要 |
| `sox-person-lin-lingsu` | 人物 | 林灵素 | 《宋史》卷四百六十二方技传下·林灵素 |
| `sox-work-song-gaosengzhuan` | 文献 | 《宋高僧传》 | 进书表与序；《四库全书总目》提要 |
| `sox-work-jingde-chuandenglu` | 文献 | 《景德传灯录》 | 杨亿序；《佛祖统纪》卷四十四（景德元年）；《四库全书总目》提要 |
| `sox-work-biyanlu` | 文献 | 《碧岩录》 | 卷首普照序（建炎戊申）等 |
| `sox-work-wudeng-huiyuan` | 文献 | 《五灯会元》 | 卷首序（宝祐元年）；《四库全书总目》提要 |
| `sox-work-fozu-tongji` | 文献 | 《佛祖统纪》 | 志磐自序（咸淳五年）；《四库全书总目》提要 |
| `sox-work-wuzhen-pian` | 文献 | 《悟真篇》 | 自序；《四库全书总目》提要 |
| `sox-work-yunji-qiqian` | 文献 | 《云笈七签》 | 张君房自序；《四库全书总目》提要 |
| `sox-artifact-kaibao-zang` | 器物 | 《开宝藏》 | 《佛祖统纪》卷四十三（开宝四年敕雕、太平兴国八年印经院） |
| `sox-event-huizong-chongdao` | 事件 | 徽宗崇道 | 《宋史》卷二十一、二十二徽宗纪（政和三年至宣和元年；政和七年“教主道君皇帝”）、卷四百六十二方技传下·林灵素 |

- 来源：《宋高僧传》`tx-source-songgaosengzhuan` 已登记；《佛祖统纪》《五灯会元》《景德传灯录》新登记，页面与卷次以维基文库实际为准，没有可核验文本的对象不建。
- 僧人写：俗姓籍贯、师承（`taught`）、住持之地、赐号、著述、示寂之年；灵异故事不立主张。
- 全真教 `yx-culture-quanzhen`、丘处机由元代清单登记。《宋史》称林灵素为“方技”，篇名照用。

### `sox-refine1-v1`　精修一：宋代诸帝、政权与已有事件

给已有的宋代十八帝、北宋与南宋两个政权、十一个已有事件补属性：庙号、谥号、年号（逐个）、即位与崩、陵名；政权的国都、年号、户口；事件的经过、结果与参与者。

| id | 名称 | 要补什么 |
| --- | --- | --- |
| `sljx-person-zhao-kuangyin` | 赵匡胤 | 庙号太祖、谥号（初谥与加谥）、年号建隆、乾德、开宝各一条，即位与崩（开宝九年十月），永昌陵。《宋史》卷一至卷三 |
| `sljx-person-zhao-jiong` | 赵炅 | 太宗；初名匡义、改光义、即位改炅；年号太平兴国、雍熙、端拱、淳化、至道；永熙陵。《宋史》卷四、卷五 |
| `sljx-person-zhao-heng` | 赵恒 | 真宗；年号咸平、景德、大中祥符、天禧、乾兴；永定陵。《宋史》卷六至卷八 |
| `sljx-person-zhao-zhen` | 赵祯 | 仁宗；年号九个；永昭陵。《宋史》卷九至卷十二 |
| `sljx-person-zhao-shu` | 赵曙 | 英宗；濮王之子入继、濮议；年号治平；永厚陵。《宋史》卷十三 |
| `sljx-person-zhao-xu-shenzong` | 赵顼 | 神宗；年号熙宁、元丰；永裕陵。《宋史》卷十四至卷十六 |
| `sljx-person-zhao-xu-zhezong` | 赵煦 | 哲宗；年号元祐、绍圣、元符；永泰陵。《宋史》卷十七、卷十八 |
| `sljx-person-zhao-ji` | 赵佶 | 徽宗；年号六个；禅位、北迁、崩于五国城（绍兴五年）；永祐陵。《宋史》卷十九至卷二十二 |
| `sljx-person-zhao-huan` | 赵桓 | 钦宗；年号靖康；北迁与崩（《宋史》卷二十三与《金史》所记之年对勘） |
| `sljx-person-zhao-gou` | 赵构 | 高宗；年号建炎、绍兴；绍兴三十二年禅位、淳熙十四年崩；永思陵。《宋史》卷二十四至卷三十二 |
| `sljx-person-zhao-shen` | 赵昚 | 孝宗；年号隆兴、乾道、淳熙；永阜陵。《宋史》卷三十三至卷三十五 |
| `sljx-person-zhao-dun` | 赵惇 | 光宗；年号绍熙；永崇陵。《宋史》卷三十六 |
| `sljx-person-zhao-kuo` | 赵扩 | 宁宗；年号庆元、嘉泰、开禧、嘉定；永茂陵。《宋史》卷三十七至卷四十 |
| `sljx-person-zhao-yun` | 赵昀 | 理宗；年号八个；永穆陵。《宋史》卷四十一至卷四十五 |
| `sljx-person-zhao-qi` | 赵禥 | 度宗；年号咸淳；永绍陵。《宋史》卷四十六 |
| `sljx-person-zhao-xian` | 赵㬎 | 恭帝（瀛国公）；年号德祐；降元后封瀛国公。《宋史》卷四十七 |
| `sljx-person-zhao-shi` | 赵昰 | 端宗；年号景炎；崩于碙洲。《宋史》卷四十七附 |
| `sljx-person-zhao-bing` | 赵昺 | 帝昺；年号祥兴。《宋史》卷四十七附 |
| `cliopatria-ffb6a3a362940162` | 北宋 | 北宋：国号与定都（`capital` → `fd-place-kaifeng`）、四京；《宋史》卷八十五地理志一序所记户数（注明年份口径） |
| `cliopatria-dbc5e03038c131b6` | 南宋 | 南宋：行在临安（`capital` → `fd-place-hangzhou`）；《宋史》卷八十五序或卷八十八所记南渡后户口 |
| `fd-event-zhou-end-song-rise` | 周恭帝逊位及宋兴 | 陈桥兵变与受禅：《宋史》卷一太祖纪一（建隆元年正月）、卷二百五十石守信传、卷二百五十六赵普传；《续资治通鉴长编》卷一；`outcome` |
| `sljx-event-chanyuan-treaty` | 澶渊之盟 | 《宋史》卷七真宗纪二（景德元年十二月）、卷二百八十一寇准传、卷二百九十曹利用传；《辽史》卷十四圣宗纪五；岁币之数；`outcome`。成于十二月，公历年按朔闰核对 |
| `sljx-event-xining-new-policies` | 熙宁议行新法 | 《宋史》卷十四神宗纪一、卷三百二十七王安石传；`outcome` |
| `sljx-event-jingkang-crisis` | 靖康之变 | 《宋史》卷二十三钦宗纪（靖康元年闰十一月城陷、二年四月北迁）；《金史》卷三太宗纪、卷七十四；`outcome` |
| `sljx-event-gaozong-accession` | 高宗即位 | 《宋史》卷二十四高宗纪一（建炎元年五月庚寅朔）；`outcome` |
| `sljx-event-jin-southern-invasion-caishi` | 海陵南侵与采石之战 | 《宋史》卷三十二高宗纪九（绍兴三十一年十一月）、卷三百八十三虞允文传；《金史》卷五海陵纪；`outcome` |
| `sljx-event-yashan-song-fall` | 崖山之战与宋亡 | 《宋史》卷四十七附二王、卷四百五十一；《元史》卷十世祖纪七、卷一百五十六张弘范传；`outcome` |
| `fd-event-later-shu-surrender-965` | 后蜀降宋 | 《宋史》卷二太祖纪二（乾德二年十一月至三年正月）、卷四百七十九世家二·西蜀孟氏 |
| `fd-event-southern-tang-falls-to-song` | 南唐金陵被宋军攻克 | 《宋史》卷三太祖纪三（开宝七年九月至八年十一月）、卷四百七十八世家一·南唐李氏、卷二百五十八曹彬传 |
| `fd-event-wuyue-submits-song` | 钱俶入朝与吴越国除 | 《宋史》卷四太宗纪一（太平兴国三年五月）、卷四百八十世家三·吴越钱氏 |
| `fd-event-northern-han-surrender-979` | 北汉降宋 | 《宋史》卷四太宗纪一（太平兴国四年正月至五月）、卷四百八十二世家五·北汉刘氏 |

- 只补现有主张没有的内容；现有主张见 `data/knowledge/song-liao-jin-xia.json` 与 `five-dynasties-ten-kingdoms.json`，原文件不改，新主张写在本文件里。
- 庙号、谥号、年号写成属性主张（`templeName`、`posthumousName`、`eraName`），引本纪篇首或卷末原文；年号的 `validTime` 写起讫年。谥号屡次加字的，初谥与最终谥号各一条。
- 即位、崩在十一月、十二月的，照纪年一节核对公历年。
- 关系：`ruled`、`succeeded_by` 仓库已有的不重复；补帝后、父子的 `kin`（另一端须是对象），并让各主题批次的新人物与这些事件连 `participated`。

### `sox-refine2-v1`　精修二：已有的臣僚、地点与文献

给已有的宋代臣僚与相关对象补属性并照本传逐段读：赵普、寇准、范仲淹、王安石、司马光、岳飞、虞允文、潘美、沈括、毕昇；地点应天府、澶州、采石、崖山、开封、杭州；《梦溪笔谈》与活字印刷。

| id | 名称 | 要补什么 |
| --- | --- | --- |
| `sljx-person-zhao-pu` | 赵普 | 《宋史》卷二百五十六赵普传：字、籍贯、三度入相之年、封爵、卒与谥 |
| `sljx-person-kou-zhun` | 寇准 | 《宋史》卷二百八十一寇准传：澶渊之役、罢相、贬雷州、卒与谥 |
| `sljx-person-fan-zhongyan` | 范仲淹 | 《宋史》卷三百十四范仲淹传：字、籍贯、科第、守边、参知政事、卒与谥 |
| `sljx-person-wang-anshi` | 王安石 | 《宋史》卷三百二十七王安石传：字、籍贯、科第、两次入相与罢相之年、封爵、卒与谥、著述 |
| `sljx-person-sima-guang` | 司马光 | 《宋史》卷三百三十六司马光传：字、籍贯、居洛修书、元祐为相、卒与谥 |
| `sljx-person-yue-fei` | 岳飞 | 《宋史》卷三百六十五岳飞传：字、籍贯、历次战事与官职（带年）、被害、孝宗时追复、谥武穆与追封鄂王之年 |
| `sljx-person-yu-yunwen` | 虞允文 | 《宋史》卷三百八十三虞允文传 |
| `fd-person-pan-mei` | 潘美 | 《宋史》卷二百五十八潘美传 |
| `sc-person-shen-kuo` | 沈括 | 《宋史》卷三百三十一沈遘传附括：字、籍贯、使辽、永乐城后贬、著述 |
| `sc-person-bi-sheng` | 毕昇 | 只有《梦溪笔谈》卷十八一条材料，核对已有主张，不强补 |
| `sc-work-mengxi-bitan` | 《梦溪笔谈》 | 《宋史》卷三百三十一沈遘传附括、卷二百六艺文志五；自序；《四库全书总目》提要 |
| `sc-culture-movable-type` | 活字印刷 | 《梦溪笔谈》卷十八（庆历中布衣毕昇为活板） |
| `sljx-place-yingtian-song` | 应天府（南京） | 《宋史》卷八十五地理志一·应天府（大中祥符七年建南京） |
| `sljx-place-chanzhou` | 澶州 | 《宋史》卷八十六地理志二·开德府（澶州） |
| `sljx-place-caishi` | 采石 | 《宋史》卷三百八十三虞允文传；卷八十八地理志四·太平州 |
| `sljx-place-yashan` | 崖山 | 《宋史》卷四十七附二王 |
| `fd-place-kaifeng` | 开封 | 《宋史》卷八十五地理志一·京城、开封府 |
| `fd-place-hangzhou` | 杭州 | 《宋史》卷八十八地理志四·临安府（建炎三年升府、绍兴八年定行在） |

- 人物照 2.2 的清单读本传，补到 10—14 条；王安石、司马光、岳飞材料多，可到 16 条。原文件不改。
- 《宋史》本传与本纪、《长编》所记年月不同的并列；岳飞传多据岳珂所编，凡《金史》或他传有不同说法的照录并列。

### `sox-refine3-v1`　精修三：辽、金、西夏诸帝与已有人物

给已有的辽九帝、西辽五主、金十帝、西夏十主与李继迁补庙号、谥号、年号、即位与崩；给韩德让、萧绰、完颜宗翰、完颜宗弼、完颜希尹、野利仁荣补本传内容；给已有的六个事件补经过与结果。

| id | 名称 | 要补什么 |
| --- | --- | --- |
| `sljx-person-yelu-abaoji` | 耶律阿保机 | 《辽史》卷一、卷二太祖纪：庙号、谥号、年号神册、天赞、天显，称帝与崩 |
| `sljx-person-yelu-deguang` | 耶律德光 | 《辽史》卷三、卷四太宗纪：年号、改国号、灭晋、崩于栾城 |
| `sljx-person-yelu-ruan` | 耶律阮 | 《辽史》卷五世宗纪 |
| `sljx-person-yelu-jing` | 耶律璟 | 《辽史》卷六、卷七穆宗纪 |
| `sljx-person-yelu-xian` | 耶律贤 | 《辽史》卷八、卷九景宗纪 |
| `sljx-person-yelu-longxu` | 耶律隆绪 | 《辽史》卷十至卷十七圣宗纪：年号统和、开泰、太平 |
| `sljx-person-yelu-zongzhen` | 耶律宗真 | 《辽史》卷十八至卷二十兴宗纪 |
| `sljx-person-yelu-hongji` | 耶律洪基 | 《辽史》卷二十一至卷二十六道宗纪 |
| `sljx-person-yelu-yanxi` | 耶律延禧 | 《辽史》卷二十七至卷三十天祚皇帝纪 |
| `sljx-person-yelu-dashi` | 耶律大石 | 《辽史》卷三十天祚皇帝纪四附耶律大石：称号、年号延庆与康国、庙号 |
| `sljx-person-xiao-tabuyan` | 萧塔不烟 | 同上（感天皇后称制，年号咸清） |
| `sljx-person-yelu-yilie` | 耶律夷列 | 同上（年号绍兴） |
| `sljx-person-yelu-pusuwan` | 耶律普速完 | 同上（年号崇福） |
| `sljx-person-yelu-zhilugu` | 耶律直鲁古 | 同上（年号天禧；为屈出律所夺） |
| `sljx-person-han-derang` | 韩德让 | 《辽史》卷八十二耶律隆运传：赐姓名、封爵、卒年 |
| `sljx-person-xiao-chuo` | 萧绰 | 《辽史》卷七十一后妃传·景宗睿智皇后：摄政、统和间亲征、崩年 |
| `sljx-person-wyan-aguda` | 完颜阿骨打 | 《金史》卷二太祖纪：庙号、谥号、年号收国与天辅 |
| `sljx-person-wyan-wuqimai` | 完颜吴乞买 | 《金史》卷三太宗纪：年号天会 |
| `sljx-person-wyan-dan` | 完颜亶 | 《金史》卷四熙宗纪：年号天眷、皇统；被弑 |
| `sljx-person-wyan-liang` | 完颜亮 | 《金史》卷五海陵纪：年号天德、贞元、正隆；被弑于瓜洲；废为庶人 |
| `sljx-person-wyan-yong` | 完颜雍 | 《金史》卷六至卷八世宗纪：年号大定 |
| `sljx-person-wyan-jing` | 完颜璟 | 《金史》卷九至卷十二章宗纪：年号明昌、承安、泰和 |
| `sljx-person-wyan-yongji` | 完颜永济 | 《金史》卷十三卫绍王纪 |
| `sljx-person-wyan-xun` | 完颜珣 | 《金史》卷十四至卷十六宣宗纪 |
| `sljx-person-wyan-shouxu` | 完颜守绪 | 《金史》卷十七、卷十八哀宗纪 |
| `sljx-person-wyan-chenglin` | 完颜承麟 | 《金史》卷十八哀宗纪下（末帝） |
| `sljx-person-wyan-zonghan` | 完颜宗翰 | 《金史》卷七十四宗翰传 |
| `sljx-person-wyan-zongbi` | 完颜宗弼 | 《金史》卷七十七宗弼传 |
| `sc-person-wanyan-xiyin` | 完颜希尹 | 《金史》卷七十三希尹传 |
| `sc-person-yeli-renrong` | 野利仁荣 | 《宋史》卷四百八十五夏国传上（主蕃学、制蕃书）；只有几句，核对已有主张，不强补 |
| `sljx-person-lijiqian` | 李继迁 | 《宋史》卷四百八十五夏国传上 |
| `sljx-person-liyuanhao` | 李元昊 | 《宋史》卷四百八十五：庙号景宗、谥号、年号、称帝与被弑；《辽史》卷一百十五 |
| `sljx-person-liliangzuo` | 李谅祚 | 《宋史》卷四百八十五（毅宗） |
| `sljx-person-libingchang` | 李秉常 | 《宋史》卷四百八十六夏国传下（惠宗） |
| `sljx-person-liqianshun` | 李乾顺 | 《宋史》卷四百八十六（崇宗） |
| `sljx-person-lirenxiao` | 李仁孝 | 《宋史》卷四百八十六（仁宗）；《金史》卷一百三十四 |
| `sljx-person-lichunyou` | 李纯祐 | 同上（桓宗） |
| `sljx-person-lianquan` | 李安全 | 同上（襄宗） |
| `sljx-person-lizunxu` | 李遵顼 | 同上（神宗） |
| `sljx-person-lidewang` | 李德旺 | 同上（献宗） |
| `sljx-person-lixian` | 李睍 | 同上（末主） |
| `sljx-event-jin-founded` | 阿骨打称帝建金 | 《金史》卷二太祖纪（收国元年正月）；《辽史》卷二十八；`outcome` |
| `sljx-event-tianzuo-captured` | 天祚帝被俘 | 《辽史》卷三十（保大五年二月）；《金史》卷三；`outcome` |
| `sljx-event-yelu-dashi-enthronement` | 耶律大石称帝 | 《辽史》卷三十附耶律大石；所记甲辰岁与延庆纪年照原文，公历年的比定作为 `interpretation` |

- 原文件 `song-liao-jin-xia.json`、`script.json` 不改。西夏诸主的庙号、谥号、年号以《宋史·夏国传》为主，对勘《辽史·西夏外纪》《金史·西夏传》，不同的并列。
- 西辽的年代在《辽史》里只有干支与在位年数，换算有争议：照原文立主张，公历年写成近似并说明依据，不取一个确数冒充明文。
- 金亡、西夏亡两个已有事件由元代扩充的批次与本轮“辽、西夏与金”批次分别补，这里不重复。

### 4.3 `sox-geo-v1`　地理与生卒

全部主题与精修批次做完后再做。

- **CBDB 生卒年**：给宋代人物（本轮新建的与 4.1 里已有的）查 CBDB，依朝代、籍贯、别名、仕履核定是同一人后，照录生年、卒年：主张写成“CBDB 记某某生于××年。”“CBDB 记某某卒于××年。”，带 `property`（`birth` / `death`）与时间值。在线接口 `https://cbdb.fas.harvard.edu/cbdbapi/person.php?id=<编号>&o=json` 可用时，证据定位写“CBDB 人物 <编号> · YearBirth”（或 YearDeath），引句照录该字段的值，版本为 `sox-edition-cbdb-<查阅日期>`；接口不通时用官方 SQLite 快照，定位写“CBDB 人物 <编号> · c_birthyear”，版本记快照日期、下载地址与文件 SHA-256。来源都是 `mx-source-cbdb`。本轮新建人物的 `externalIds` 记 `cbdb`。查不到、无法确认身份或没有生卒年的不写，名单列进交接清单。与史书所记不同的，CBDB 主张标 `disputed` 并在 `qualifiers` 写明；史书那条在本文件里的也标 `disputed`，在别的文件里的列进交接清单。
- **Wikidata 坐标**：给本轮新建的地点取 Wikidata 条目的 P625，按条目修订号固定（`https://www.wikidata.org/wiki/Special:EntityData/<Q号>.json?revision=<修订号>`）；坐标主张记为 `interpretation`、`certainty: "approximate"`，statement 写“Wikidata 所记某地坐标，取作某地的近似位置。”，`qualifiers` 写明条目名称与“不代表当时城址或范围”；证据定位“<Q号>·P625·revision <修订号>”，引句照录 JSON 里的 `"latitude": …, "longitude": …`；版本 `sox-edition-wd-<Q号>`，来源新登记 `sox-source-wikidata`。地点对象加近似点位足迹并记 `externalIds.wikidata`。古今地名对应不明确的不加。
- **事件点位**：事件有 `occurred_at`、所指地点（本轮新建的）已有坐标主张的，给事件对象加近似点位足迹，引用同一条坐标主张与 `occurred_at` 所据主张。唐代第一轮漏了这一步。
- 已有对象（别的文件里的）的 `externalIds` 与足迹不要改，把核定的 CBDB 编号、可用的坐标条目列进交接清单，由 Claude 写入原文件。

## 5 交接清单

每个数据 PR 的说明里附：

1. 本批收录条数：各类对象、主张（其中带年的条数）、证据、关系（按类型）、异说对数；没有时间的事件、没有关系的人物各有几个、是哪些。
2. 所读页面与 `oldid`（按书列卷次）。
3. 清单里想收但核验不了而删去的对象或条目，各一句原因；清单外新增的对象及理由；“材料已尽”的对象名单。
4. 发现的异说：哪两处、各怎么说、如何并列；其中另一半是仓库已有主张（不在本文件里）的单独列出。
5. 待补关系：因对方对象尚未入库而没写的关系。
6. 需要 Claude 判断的地方：对象归属与名称、时间口径、纪年疑点、用了非维基文库版本之处、对已有对象的修改建议（外部编号、足迹、应补标异说的已有主张）。

合并后的事由 Claude 做：统一 `statement` 措辞，撰写概述，更新 `periods.json` 的宋代概要、收录范围与缺口，以及 README、PROJECT、SCHEMA。
