# 唐代资料扩充：第二轮补采

> 状态：十人试采已正式入库；剩余任务与当前基线见 [新会话交接](../handoffs/tang-round2.md)。下文统计为方案制定时的历史基线。
> 制定：2026-11-12 · Claude

## 1 这一轮做什么

第一轮收了 283 个对象，原文与出处可靠，但比隋、清两包薄：多数人物只有六七条主张，诸帝只各补了一条封爵，主张大多没有系年，关系只有交来的 24 条。这一轮不扩对象面（只新增一批周边政权的君长），把已有对象做深。

分工、出处、证据、主张、纪年、异说、贬称、关系、id 的写法都照 `docs/plans/tang-expansion.md` 第 1、2 节，文件仍是 `data/knowledge/tang-expansion.json`，在后面追加。下面只写与第一轮不同的地方。

- 不改已有主张的 `statement`、`qualifiers` 和已有证据（Claude 已统一过措辞）。发现已有主张有错，列进交接清单。
- 可以给已有主张补 `validTime` 与 `relatedIds`：只限该主张的引句或定位里已有纪年的；补了哪些，在交接清单列出 id。
- 不动 `descriptions`。合并后由 Claude 依新主张重写概述。
- `sui-tang.json`、`script.json` 等别的文件不改；给已有对象补的主张写在本文件里，`subjectId` 指向它们。
- 主张 id 用新的批次段，如 `tx-kaiyuan2-claim-…`、`tx-emperors-claim-…`，不与第一轮的键重名。

## 2 做深的标准

### 2.1 人物：照本传逐段读

有专传的人物，按下面的清单过一遍两《唐书》本传，材料里有的各立一条，没有的不补：

1. 字、籍贯、家世（父祖有名位的写一条；父、子是已有对象的连 `kin`）。
2. 出身：科第、门荫、辟署，带年。
3. 仕履：关键的迁转三到五条，各带年；宰相写明拜相、罢相之年。
4. 所参与的大事：每件一条，带年，`relatedIds` 连到事件对象，并写 `participated` 关系（角色照材料，阵营有明文的写上）。
5. 奏议与言论：一两条，引一句原话，statement 只转述其主张。
6. 著述：书名、卷数；作品是已有对象的连 `authored`。
7. 去世：年、月、地点、年岁、赠官、谥号；死于非命的写 `deathCircumstances`。
8. 两书对勘：以上各项凡《新唐书》与《旧唐书》不同的，各立一条并标 `disputed`；本纪、《资治通鉴》所记年月与本传不同的也并列。

做完后，有专传的人物应有 10—14 条史书主张，其中至少 4 条带年。无专传、材料只有几句的（如附见于他人传中的、僧人、画家），照实有多少写多少，在交接清单里列出“材料已尽”的名单。

### 2.2 事件

- 每个事件至少一条带年的主张，对象写 `validTime`；年月以本纪为主，对勘本传与《资治通鉴》，不同的并列。
- 经过分两三条写（起因、关键一战或一议、收束），结果写 `outcome`。数字（兵力、户口、斩获）各书不同的并列。
- 关系：主要参与者各一条 `participated`（带角色与阵营）；有地点对象的写 `occurred_at`。第一轮已有的关系不重复，先在文件里按两端 id 查。

### 2.3 主张的时间

传文里的年号纪年（“开元四年”“贞元初”“大和九年十一月”）都换算后写进主张的 `validTime`，`conversionBasis` 照第一轮的写法。“初”“中”“末”只取能确定的范围，写成区间并标 `approximate`；原文没有纪年、只能靠上下文推的不写。

### 2.4 关系

这一轮关系是硬任务，数量上每个人物至少应有一条：

- `served`：所仕政权（先后仕两朝的各一条）。第一轮已连了 108 条，没有的补上。
- `kin`：父子、兄弟、夫妻、翁婿，两端都是对象才写。
- `taught`：材料明说师事、受业、传法的，学生 → 老师。
- `hostile`：有明文相攻、相倾轧的（李德裕与牛僧孺、李宗闵之类），所引主张要同时提到两人。
- `followed`：归附、降附。
- `authored`、`records`：作者与作品；文献记载某人某事。
- 制度之间用 `evolved_into`；人物立废制度用 `established`、`abolished`。

每条关系所引主张的 `subjectId` 与 `relatedIds` 合起来必须包含两端。

## 3 批次与顺序

| PR | 批次 id | 内容 |
| --- | --- | --- |
| 1 | `tx-emperors-v1` | 诸帝：庙号、谥号、年号、即位与崩、陵 |
| 2 | `tx-founding2-v1`、`tx-wuzhou2-v1` | 开国至中睿朝的人物与事件 |
| 3 | `tx-kaiyuan2-v1`、`tx-anshi2-v1` | 开元天宝与安史 |
| 4 | `tx-fanzhen2-v1`、`tx-latetang2-v1` | 中唐与唐末 |
| 5 | `tx-west2-v1`、`tx-tibet2-v1`、`tx-east2-v1` | 周边 |
| 6 | `tx-religion2-v1`、`tx-learning2-v1` | 宗教与学术 |
| 7 | `tx-poetry12-v1`、`tx-poetry22-v1`、`tx-arts2-v1` | 诗文与书画 |
| 8 | `tx-refine3-v1` | 已有的臣僚、文人 |
| 9 | `tx-neighbors-v1` | 吐蕃、南诏、回纥、渤海、新罗的君长与三个事件（新对象） |
| 10 | `tx-institutions2-v1`、`tx-dianzhi-v1` | 制度做深；《唐会要》《唐六典》《唐律疏议》《通典》正文与制度沿革 |
| 11 | `tx-geo2-v1` | 事件点位、剩余的 CBDB 生卒 |

每个 PR 推送前运行 `npm run import:knowledge` 与 `npm run check`，说明里附 `tang-expansion.md` 第 5 节的交接清单，另加两项：补了 `validTime` 的已有主张 id；“材料已尽”的对象名单。

## 4 各批次的对象

表里的“现有主张”不含 CBDB 生卒与坐标主张，“带年”是其中有 `validTime` 的条数，“关系”是该对象现有关系数。“没有的属性”只是统计，材料不载的不必补。

### `tx-emperors-v1`　诸帝

二十二位皇帝现在各只有两三条史书主张。每位补齐：庙号（`templeName`）、谥号（`posthumousName`，初谥一条，后来加谥的另立一条并写明加谥之年）、年号（`eraName`，一个年号一条，`validTime` 写该年号的起讫年）、即位（带年）、崩（`death`，句中写地点与年岁；死因另有记载的再立 `deathCircumstances`）、陵名与葬年（写成普通主张）、即位前的封爵（`nobleTitle`，已有的不重复）。另写两三条本纪所记在位期间的大事，各带年，并在 `relatedIds` 里连到已有的事件对象。

- 出处：两《唐书》本纪逐帝对读，年号、谥号、陵名再核《唐会要》卷一、卷二“帝号”（页面 `唐會要/卷001`、`唐會要/卷002`）。三处有出入的并列为异说。
- 关系：仓库里已有 `ruled`、`succeeded_by` 的不重复；补帝后、父子、兄弟的 `kin`（另一端须是已有对象）。
- 武曌的年号多，照《旧唐书·则天皇后纪》《新唐书·则天皇后纪》逐个立条；武周用周正的那几年，`conversionBasis` 写明。唐、武周两个政权对象（`cliopatria-8f74f33d4c9968fc`、`cliopatria-a6da360cda4da091`）不必重复立年号。
- 李裕（`st-person-li-yu-dewang`）、李熅（`st-person-li-yun-xiang`）不是本批的任务。

| id | 庙号或通称 | 现有主张 | 带年 | 没有的属性 | 本纪 |
| --- | --- | --- | --- | --- | --- |
| `st-person-li-yuan` | 高祖 | 2 | 1 | 谥号、年号 | 《旧唐书》卷一；《新唐书》卷一 |
| `st-person-li-shimin` | 太宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷二、卷三；《新唐书》卷二 |
| `st-person-li-zhi` | 高宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷四、卷五；《新唐书》卷三 |
| `st-person-wu-zhao` | 则天皇后 | 2 | 1 | 庙号、谥号、年号 | 《旧唐书》卷六；《新唐书》卷四、卷七十六 |
| `st-person-li-xian-zhongzong` | 中宗 | 3 | 2 | 谥号、年号 | 《旧唐书》卷七；《新唐书》卷四 |
| `st-person-li-chongmao` | 殇帝（少帝） | 2 | 1 | 庙号、谥号、年号 | 《旧唐书》卷七、卷八十六；《新唐书》卷五、卷八十一 |
| `st-person-li-dan` | 睿宗 | 4 | 3 | 庙号、谥号、年号 | 《旧唐书》卷七；《新唐书》卷五 |
| `st-person-li-longji` | 玄宗 | 3 | 2 | 谥号、年号 | 《旧唐书》卷八、卷九；《新唐书》卷五 |
| `st-person-li-heng` | 肃宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十；《新唐书》卷六 |
| `st-person-li-yu-daizong` | 代宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十一；《新唐书》卷六 |
| `st-person-li-kuo` | 德宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十二、卷十三；《新唐书》卷七 |
| `st-person-li-song` | 顺宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十四；《新唐书》卷七 |
| `st-person-li-chun` | 宪宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十四、卷十五；《新唐书》卷七 |
| `st-person-li-heng-muzong` | 穆宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十六；《新唐书》卷八 |
| `st-person-li-zhan` | 敬宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十七上；《新唐书》卷八 |
| `st-person-li-ang` | 文宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十七上、卷十七下；《新唐书》卷八 |
| `st-person-li-yan-wuzong` | 武宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十八上；《新唐书》卷八 |
| `st-person-li-chen` | 宣宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十八下；《新唐书》卷八 |
| `st-person-li-cui` | 懿宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十九上；《新唐书》卷九 |
| `st-person-li-xuan-xizong` | 僖宗 | 3 | 2 | 庙号、谥号、年号 | 《旧唐书》卷十九下；《新唐书》卷九 |
| `st-person-li-ye-zhaozong` | 昭宗 | 4 | 3 | 庙号、谥号、年号 | 《旧唐书》卷二十上；《新唐书》卷十 |
| `st-person-li-zhu` | 哀帝 | 2 | 1 | 庙号、谥号、年号 | 《旧唐书》卷二十下；《新唐书》卷十 |

### `tx-founding2-v1`　开国、统一与贞观君臣

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-zhangsun-wuji` | 人物 | 长孙无忌 | 8 | 0 | 4 | 谥号 |
| `tx-person-li-ji` | 人物 | 李勣 | 7 | 0 | 6 | 卒年、谥号 |
| `tx-person-yuchi-jingde` | 人物 | 尉迟敬德 | 7 | 0 | 3 | 字、谥号 |
| `tx-person-qin-shubao` | 人物 | 秦叔宝 | 7 | 0 | 1 | 字、卒年、谥号 |
| `tx-person-li-xiaogong` | 人物 | 李孝恭 | 7 | 0 | 3 | 字、籍贯、卒年、谥号 |
| `tx-person-hou-junji` | 人物 | 侯君集 | 7 | 0 | 3 | 字、卒年、谥号 |
| `tx-person-chu-suiliang` | 人物 | 褚遂良 | 8 | 0 | 2 | 籍贯、谥号 |
| `tx-person-yu-shinan` | 人物 | 虞世南 | 6 | 0 | 1 | — |
| `tx-person-ma-zhou` | 人物 | 马周 | 5 | 0 | 1 | 谥号 |
| `tx-person-zhangsun-huanghou` | 人物 | 长孙皇后 | 8 | 0 | 2 | 字、卒年、谥号 |
| `tx-person-li-jiancheng` | 人物 | 李建成 | 8 | 0 | 3 | 字、籍贯 |
| `tx-person-li-chengqian` | 人物 | 李承乾 | 8 | 0 | 1 | 字、籍贯、卒年、谥号 |
| `tx-person-liu-heita` | 人物 | 刘黑闼 | 8 | 0 | 1 | 字、谥号 |
| `tx-person-xieli` | 人物 | 颉利可汗 | 8 | 0 | 3 | 字、籍贯、谥号 |
| `tx-event-qianshuiyuan` | 事件 | 浅水原之战 | 4 | 0 | 2 | — |
| `tx-event-bobi` | 事件 | 柏壁之战 | 4 | 0 | 3 | — |
| `tx-event-xiao-xian-conquest` | 事件 | 唐平萧铣 | 4 | 0 | 2 | — |
| `tx-event-liu-heita-rising` | 事件 | 刘黑闼起兵 | 6 | 0 | 3 | — |
| `tx-event-fu-gongshi-conquest` | 事件 | 唐平辅公祏 | 4 | 0 | 3 | — |
| `tx-event-weishui-626` | 事件 | 渭水之盟 | 4 | 0 | 2 | — |
| `tx-event-eastern-turk-fall` | 事件 | 李靖破东突厥 | 4 | 0 | 2 | — |
| `tx-event-chengqian-deposed` | 事件 | 废太子承乾 | 5 | 0 | 3 | — |

- 秦叔宝、尉迟敬德有两条证据引自识典古籍的《新唐书》卷八十九，没有固定修订。换成可固定的版本：Kanseki Repository 的《新唐书》文本按 git 提交固定，或汉籍全文资料库；换不了就在交接清单说明。

### `tx-wuzhou2-v1`　高宗、武后与中宗睿宗朝

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-wang-huanghou` | 人物 | 王皇后（高宗） | 9 | 0 | 2 | 字、卒年、谥号 |
| `tx-person-shangguan-yi` | 人物 | 上官仪 | 8 | 0 | 2 | 谥号 |
| `tx-person-xu-jingzong` | 人物 | 许敬宗 | 7 | 0 | 3 | 谥号 |
| `tx-person-pei-yan` | 人物 | 裴炎 | 8 | 0 | 2 | 卒年、谥号 |
| `tx-person-xu-jingye` | 人物 | 徐敬业 | 8 | 1 | 2 | 字、籍贯、谥号 |
| `tx-person-di-renjie` | 人物 | 狄仁杰 | 6 | 0 | 2 | 谥号 |
| `tx-person-lai-junchen` | 人物 | 来俊臣 | 9 | 0 | 3 | 字、卒年、谥号 |
| `tx-person-zhang-jianzhi` | 人物 | 张柬之 | 10 | 0 | 2 | 籍贯、谥号 |
| `tx-person-wu-sansi` | 人物 | 武三思 | 7 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-zhang-yizhi` | 人物 | 张易之 | 7 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-wei-huanghou` | 人物 | 韦皇后 | 7 | 0 | 2 | 字、谥号 |
| `tx-person-shangguan-waner` | 人物 | 上官婉儿 | 9 | 0 | 2 | 字、籍贯 |
| `tx-person-taiping-gongzhu` | 人物 | 太平公主 | 7 | 0 | 2 | 字、籍贯、卒年、谥号 |
| `tx-event-wang-deposed-wu-enthroned` | 事件 | 废王皇后立武氏 | 4 | 0 | 5 | — |
| `tx-event-wu-regency-684` | 事件 | 武后临朝与废中宗 | 4 | 0 | 4 | — |
| `tx-event-xu-jingye-rising` | 事件 | 徐敬业起兵 | 4 | 0 | 3 | — |
| `tx-event-tonggui-kuli` | 事件 | 置铜匦与酷吏之狱 | 4 | 0 | 1 | — |
| `tx-event-shenlong-coup` | 事件 | 神龙政变 | 4 | 0 | 4 | — |
| `tx-event-tanglong-coup` | 事件 | 唐隆政变 | 4 | 0 | 4 | — |
| `tx-event-xiantian-coup` | 事件 | 先天政变 | 4 | 0 | 1 | — |

### `tx-kaiyuan2-v1`　开元天宝

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-yao-chong` | 人物 | 姚崇 | 10 | 0 | 1 | — |
| `tx-person-song-jing` | 人物 | 宋璟 | 8 | 0 | 1 | 字 |
| `tx-person-zhang-yue` | 人物 | 张说 | 11 | 0 | 3 | 籍贯 |
| `tx-person-zhang-jiuling` | 人物 | 张九龄 | 9 | 0 | 2 | — |
| `tx-person-li-linfu` | 人物 | 李林甫 | 7 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-yang-guozhong` | 人物 | 杨国忠 | 17 | 0 | 3 | 字、谥号 |
| `tx-person-yang-guifei` | 人物 | 杨贵妃 | 9 | 0 | 2 | 字、谥号 |
| `tx-person-gao-lishi` | 人物 | 高力士 | 9 | 0 | 1 | 字、谥号 |
| `tx-person-yuwen-rong` | 人物 | 宇文融 | 8 | 0 | 2 | 字、谥号 |
| `tx-person-pei-yaoqing` | 人物 | 裴耀卿 | 9 | 0 | 3 | 籍贯 |
| `tx-person-wang-zhongsi` | 人物 | 王忠嗣 | 12 | 1 | 1 | 字、谥号 |
| `tx-person-geshu-han` | 人物 | 哥舒翰 | 10 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-gao-xianzhi` | 人物 | 高仙芝 | 7 | 0 | 2 | 字、籍贯、谥号 |
| `tx-event-kuohu` | 事件 | 开元括户 | 4 | 0 | 2 | 对象无时间 |
| `tx-event-fengshan-725` | 事件 | 开元十三年封禅 | 6 | 0 | 1 | — |
| `tx-event-pei-yaoqing-caoyun` | 事件 | 裴耀卿改漕运 | 6 | 0 | 1 | — |
| `tx-event-zhang-jiuling-dismissed` | 事件 | 张九龄罢相 | 5 | 0 | 3 | — |

- 开元括户 `tx-event-kuohu` 没有时间：《旧唐书·玄宗纪上》开元九年、十二年，《资治通鉴》卷二百一十二开元九年正月宇文融上言、十二年得户数；据此立带年主张，对象 `validTime` 写起讫。

### `tx-anshi2-v1`　安史之乱

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-li-guangbi` | 人物 | 李光弼 | 9 | 0 | 1 | 字 |
| `tx-person-zhang-xun` | 人物 | 张巡 | 9 | 0 | 2 | 谥号 |
| `tx-person-xu-yuan` | 人物 | 许远 | 8 | 0 | 3 | 字、谥号 |
| `tx-person-yan-gaoqing` | 人物 | 颜杲卿 | 16 | 1 | 2 | — |
| `tx-person-pugu-huaien` | 人物 | 仆固怀恩 | 11 | 0 | 4 | 字、籍贯、谥号 |
| `tx-person-li-mi-changyuan` | 人物 | 李泌 | 13 | 0 | 1 | 谥号 |
| `tx-person-li-fuguo` | 人物 | 李辅国 | 10 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-yu-chaoen` | 人物 | 鱼朝恩 | 8 | 0 | 2 | 字、谥号 |
| `tx-event-luoyang-fall-755` | 事件 | 洛阳陷落与安禄山称帝 | 5 | 0 | 2 | — |
| `tx-event-tongguan-fall` | 事件 | 潼关失守 | 8 | 0 | 3 | — |
| `tx-event-mawei` | 事件 | 马嵬驿之变 | 7 | 0 | 4 | — |
| `tx-event-lingwu-accession` | 事件 | 肃宗灵武即位 | 5 | 0 | 3 | — |
| `tx-event-suiyang` | 事件 | 睢阳之战 | 12 | 0 | 3 | — |
| `tx-event-two-capitals-recovered` | 事件 | 收复两京 | 9 | 0 | 5 | — |
| `tx-event-xiangzhou-759` | 事件 | 相州之败 | 6 | 0 | 4 | — |
| `tx-event-shi-chaoyi-end` | 事件 | 史朝义败亡 | 5 | 0 | 2 | — |
| `tx-event-tibet-changan-763` | 事件 | 吐蕃入长安 | 7 | 0 | 4 | — |
| `tx-event-pugu-huaien-revolt` | 事件 | 仆固怀恩之叛 | 4 | 0 | 2 | — |
| `tx-place-tongguan` | 地点 | 潼关 | 2 | 0 | 1 | — |
| `tx-place-mawei` | 地点 | 马嵬驿 | 2 | 0 | 1 | — |
| `tx-place-suiyang` | 地点 | 睢阳 | 2 | 0 | 1 | — |

### `tx-fanzhen2-v1`　藩镇与中唐朝局

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-tian-chengsi` | 人物 | 田承嗣 | 10 | 0 | 2 | 谥号 |
| `tx-person-li-xilie` | 人物 | 李希烈 | 6 | 0 | 1 | 字、谥号 |
| `tx-person-zhu-ci` | 人物 | 朱泚 | 6 | 0 | 3 | 字、谥号 |
| `tx-person-li-huaiguang` | 人物 | 李怀光 | 7 | 0 | 4 | 字、谥号 |
| `tx-person-li-sheng` | 人物 | 李晟 | 7 | 0 | 1 | 谥号 |
| `tx-person-hun-jian` | 人物 | 浑瑊 | 7 | 0 | 4 | 字、谥号 |
| `tx-person-ma-sui` | 人物 | 马燧 | 6 | 0 | 1 | 谥号 |
| `tx-person-lu-zhi` | 人物 | 陆贽 | 6 | 0 | 3 | 谥号 |
| `tx-person-wang-shuwen` | 人物 | 王叔文 | 6 | 0 | 3 | 字、谥号 |
| `tx-person-pei-du` | 人物 | 裴度 | 8 | 0 | 1 | 谥号 |
| `tx-person-li-su` | 人物 | 李愬 | 4 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-wu-yuanji` | 人物 | 吴元济 | 4 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-wu-yuanheng` | 人物 | 武元衡 | 4 | 0 | 0 | — |
| `tx-event-heshuo-sanzhen` | 事件 | 河朔三镇之立 | 4 | 0 | 2 | — |
| `tx-event-sizhen-revolt` | 事件 | 建中四镇之乱 | 4 | 0 | 0 | — |
| `tx-event-jingyuan-mutiny` | 事件 | 泾原兵变与奉天之难 | 4 | 0 | 5 | — |
| `tx-event-yongzhen-reform` | 事件 | 永贞革新 | 4 | 0 | 1 | — |
| `tx-event-huaixi` | 事件 | 淮西之役 | 4 | 0 | 2 | — |

### `tx-latetang2-v1`　党争、宦官与唐末

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-niu-sengru` | 人物 | 牛僧孺 | 7 | 0 | 2 | 籍贯 |
| `tx-person-li-deyu` | 人物 | 李德裕 | 7 | 0 | 3 | 谥号 |
| `tx-person-li-xun` | 人物 | 李训 | 10 | 0 | 2 | 籍贯、谥号 |
| `tx-person-qiu-shiliang` | 人物 | 仇士良 | 8 | 1 | 1 | 谥号 |
| `tx-person-pang-xun` | 人物 | 庞勋 | 8 | 0 | 1 | 字、籍贯、卒年、谥号 |
| `tx-person-wang-xianzhi` | 人物 | 王仙芝 | 6 | 0 | 1 | 字、籍贯、卒年、谥号 |
| `tx-person-li-keyong` | 人物 | 李克用 | 9 | 0 | 4 | 字、籍贯、谥号 |
| `tx-person-tian-lingzi` | 人物 | 田令孜 | 10 | 0 | 1 | 籍贯、谥号 |
| `tx-person-gao-pian` | 人物 | 高骈 | 9 | 0 | 1 | 谥号 |
| `tx-person-li-maozhen` | 人物 | 李茂贞 | 11 | 0 | 2 | 谥号 |
| `tx-person-cui-yin` | 人物 | 崔胤 | 7 | 0 | 1 | 籍贯、卒年、谥号 |
| `tx-event-niu-li-dangzheng` | 事件 | 牛李党争 | 4 | 0 | 2 | 对象无时间 |
| `tx-event-ganlu` | 事件 | 甘露之变 | 4 | 0 | 2 | — |
| `tx-event-zelu` | 事件 | 会昌平泽潞 | 5 | 1 | 0 | — |
| `tx-event-pang-xun-rising` | 事件 | 庞勋起事 | 4 | 0 | 1 | — |
| `tx-event-wang-xianzhi-rising` | 事件 | 王仙芝起事 | 5 | 0 | 1 | — |
| `tx-event-huang-chao-end` | 事件 | 黄巢败亡 | 4 | 0 | 3 | — |
| `tx-event-shangyuanyi` | 事件 | 上源驿之变 | 4 | 0 | 2 | — |
| `tx-event-zhaozong-luoyang` | 事件 | 昭宗迁洛与遇弑 | 4 | 0 | 3 | — |
| `tx-event-baimayi` | 事件 | 白马驿之祸 | 4 | 0 | 1 | — |

- 牛李党争 `tx-event-niu-li-dangzheng` 没有时间：起点取材料明载的事（《资治通鉴》卷二百三十七元和三年四月制举对策、卷二百四十一长庆元年科场案；《旧唐书·李宗闵传》），终点取大中初李德裕贬崖州（《旧唐书·宣宗纪》《李德裕传》）；各立带年主张，对象 `validTime` 写区间，`conversionBasis` 说明起讫各据哪一条。

### `tx-west2-v1`　突厥、回纥与西域

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-su-dingfang` | 人物 | 苏定方 | 12 | 0 | 5 | — |
| `tx-person-pei-xingjian` | 人物 | 裴行俭 | 9 | 0 | 2 | — |
| `tx-person-guo-yuanzhen` | 人物 | 郭元振 | 9 | 0 | 1 | 谥号 |
| `tx-person-ashina-helu` | 人物 | 阿史那贺鲁 | 6 | 0 | 3 | 字、籍贯、卒年、谥号 |
| `tx-person-gudulu` | 人物 | 骨咄禄 | 6 | 0 | 4 | 字、籍贯、卒年、谥号 |
| `tx-person-mochuo` | 人物 | 默啜 | 6 | 0 | 4 | 字、籍贯、卒年、谥号 |
| `tx-person-pijia` | 人物 | 毗伽可汗 | 6 | 0 | 1 | 字、籍贯、卒年、谥号 |
| `tx-person-guli-peiluo` | 人物 | 骨力裴罗 | 6 | 0 | 2 | 字、籍贯、卒年、谥号 |
| `tx-polity-xueyantuo` | 政权 | 薛延陀 | 5 | 0 | 0 | — |
| `tx-polity-dashi` | 政权 | 大食 | 5 | 0 | 1 | — |
| `tx-event-gaochang-640` | 事件 | 侯君集灭高昌 | 5 | 1 | 2 | — |
| `tx-event-qiuci-648` | 事件 | 取龟兹与置安西四镇 | 4 | 0 | 1 | — |
| `tx-event-helu-657` | 事件 | 苏定方平阿史那贺鲁 | 4 | 0 | 2 | — |
| `tx-event-second-turk-revival` | 事件 | 后突厥复兴 | 5 | 1 | 2 | — |
| `tx-event-sizhen-692` | 事件 | 王孝杰复安西四镇 | 4 | 0 | 2 | — |
| `tx-event-uighur-founding` | 事件 | 回纥建国 | 5 | 1 | 1 | — |
| `tx-event-talas` | 事件 | 怛罗斯之战 | 4 | 0 | 2 | — |
| `tx-event-uighur-fall-840` | 事件 | 回鹘汗国之亡 | 5 | 1 | 0 | — |
| `tx-place-suiye` | 地点 | 碎叶 | 2 | 0 | 0 | — |
| `tx-place-qiuci` | 地点 | 龟兹 | 3 | 0 | 3 | — |

- 回鹘汗国之亡 `tx-event-uighur-fall-840` 现在只有约略的区间：核《旧唐书·回纥传》、《新唐书·回鹘传下》与《资治通鉴》卷二百四十六开成五年，立带年主张。

### `tx-tibet2-v1`　吐蕃、南诏与河陇

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-songtsen-gampo` | 人物 | 松赞干布 | 8 | 0 | 3 | 字、籍贯、卒年、谥号 |
| `tx-person-wencheng-gongzhu` | 人物 | 文成公主 | 6 | 0 | 2 | 字、籍贯、卒年、谥号 |
| `tx-person-lu-dongzan` | 人物 | 禄东赞 | 8 | 0 | 1 | 字、籍贯、卒年、谥号 |
| `tx-person-jincheng-gongzhu` | 人物 | 金城公主 | 10 | 0 | 0 | 字、籍贯、卒年、谥号 |
| `tx-person-piluoge` | 人物 | 皮逻阁 | 6 | 0 | 3 | 字、籍贯、卒年、谥号 |
| `tx-person-geluofeng` | 人物 | 阁罗凤 | 8 | 0 | 4 | 字、籍贯、卒年、谥号 |
| `tx-person-yimouxun` | 人物 | 异牟寻 | 6 | 0 | 2 | 字、籍贯、卒年、谥号 |
| `tx-person-wei-gao` | 人物 | 韦皋 | 6 | 0 | 2 | 卒年、谥号 |
| `tx-person-zhang-yichao` | 人物 | 张议潮 | 9 | 1 | 3 | 字、籍贯、谥号 |
| `tx-polity-guiyijun` | 政权 | 归义军 | 4 | 0 | 1 | — |
| `tx-event-wencheng-641` | 事件 | 文成公主入蕃 | 4 | 0 | 3 | — |
| `tx-event-dafeichuan` | 事件 | 大非川之战 | 5 | 1 | 2 | — |
| `tx-event-nanzhao-tianbao-war` | 事件 | 天宝征南诏 | 7 | 1 | 2 | — |
| `tx-event-qingshui-783` | 事件 | 清水会盟 | 5 | 1 | 0 | — |
| `tx-event-pingliang-787` | 事件 | 平凉劫盟 | 5 | 1 | 1 | — |
| `tx-event-cangshan-794` | 事件 | 苍山会盟 | 4 | 0 | 2 | — |
| `tx-event-changqing-huimeng` | 事件 | 长庆会盟 | 4 | 0 | 0 | — |
| `tx-event-zhang-yichao-848` | 事件 | 张议潮归唐 | 4 | 0 | 2 | — |
| `tx-artifact-tangbo-stele` | 器物 | 唐蕃会盟碑 | 1 | 0 | 0 | — |
| `tx-place-luoxie` | 地点 | 逻些 | 1 | 0 | 1 | — |
| `tx-place-shazhou` | 地点 | 沙州 | 1 | 0 | 1 | — |

### `tx-east2-v1`　辽东、海东与日本

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-xue-rengui` | 人物 | 薛仁贵 | 9 | 1 | 3 | 字、谥号 |
| `tx-person-liu-rengui` | 人物 | 刘仁轨 | 7 | 0 | 3 | 谥号 |
| `tx-person-yeon-gaesomun` | 人物 | 渊盖苏文 | 6 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-kim-chunchu` | 人物 | 金春秋 | 6 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-dae-joyeong` | 人物 | 大祚荣 | 10 | 0 | 3 | 字、籍贯、谥号 |
| `tx-person-abe-nakamaro` | 人物 | 阿倍仲麻吕 | 7 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-choe-chiwon` | 人物 | 崔致远 | 8 | 0 | 1 | 字、籍贯、谥号 |
| `tx-event-goguryeo-645` | 事件 | 太宗亲征高丽 | 4 | 0 | 3 | — |
| `tx-event-baekje-660` | 事件 | 唐灭百济 | 4 | 0 | 3 | — |
| `tx-event-baekgang` | 事件 | 白江口之战 | 4 | 0 | 1 | 对象无时间 |
| `tx-event-goguryeo-668` | 事件 | 唐灭高丽 | 4 | 0 | 3 | — |
| `tx-event-tang-silla-war` | 事件 | 唐与新罗之战 | 4 | 0 | 2 | — |
| `tx-event-yingzhou-696` | 事件 | 营州之乱 | 4 | 0 | 2 | — |
| `tx-event-balhae-713` | 事件 | 渤海受册 | 4 | 0 | 1 | — |
| `tx-event-kentoshi` | 事件 | 日本遣唐使 | 4 | 0 | 0 | — |
| `tx-place-anshi-cheng` | 地点 | 安市城 | 2 | 0 | 1 | — |
| `tx-place-yingzhou` | 地点 | 营州 | 2 | 0 | 1 | — |

- 白江口之战 `tx-event-baekgang` 没有时间：《新唐书·高宗纪》龙朔三年九月戊午，《资治通鉴》卷二百一龙朔三年九月；《旧唐书·刘仁轨传》不系年，照实写。

### `tx-religion2-v1`　佛道与外来宗教

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-xuanzang` | 人物 | 玄奘 | 8 | 0 | 2 | 字、谥号 |
| `tx-person-yijing` | 人物 | 义净 | 7 | 0 | 1 | 谥号 |
| `tx-person-huineng` | 人物 | 慧能 | 5 | 0 | 2 | 字、谥号 |
| `tx-person-shenxiu` | 人物 | 神秀 | 4 | 0 | 1 | 字 |
| `tx-person-fazang` | 人物 | 法藏 | 4 | 0 | 1 | 谥号 |
| `tx-person-bukong` | 人物 | 不空 | 4 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-jianzhen` | 人物 | 鉴真 | 6 | 0 | 1 | 字、卒年、谥号 |
| `tx-person-sima-chengzhen` | 人物 | 司马承祯 | 7 | 0 | 0 | 谥号 |
| `tx-person-aluoben` | 人物 | 阿罗本 | 6 | 0 | 0 | 字、籍贯、卒年、谥号 |
| `tx-culture-chan` | 文化 | 禅宗 | 4 | 0 | 2 | — |
| `tx-culture-huayan` | 文化 | 华严宗 | 4 | 0 | 1 | — |
| `tx-culture-mizong` | 文化 | 密宗 | 4 | 0 | 1 | — |
| `tx-culture-jingjiao` | 文化 | 景教 | 4 | 0 | 1 | — |
| `tx-event-xuanzang-journey` | 事件 | 玄奘西行求法 | 5 | 0 | 1 | — |
| `tx-event-jianzhen-voyage` | 事件 | 鉴真东渡 | 4 | 0 | 1 | — |
| `tx-event-fogu-819` | 事件 | 元和迎佛骨 | 4 | 0 | 3 | — |
| `tx-event-huichang-feifo` | 事件 | 会昌废佛 | 4 | 0 | 0 | — |
| `tx-work-datang-xiyuji` | 文献 | 《大唐西域记》 | 4 | 0 | 1 | — |
| `tx-work-nanhai-jigui` | 文献 | 《南海寄归内法传》 | 3 | 0 | 1 | — |
| `tx-work-tanjing` | 文献 | 《六祖坛经》 | 3 | 0 | 1 | — |
| `tx-artifact-jingjiao-stele` | 器物 | 大秦景教流行中国碑 | 3 | 0 | 1 | — |
| `tx-place-daci-en-si` | 地点 | 大慈恩寺 | 2 | 0 | 0 | — |
| `tx-place-famen-si` | 地点 | 法门寺 | 2 | 0 | 1 | — |

### `tx-learning2-v1`　经史、历算、医药与典籍

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-kong-yingda` | 人物 | 孔颖达 | 5 | 0 | 2 | 谥号 |
| `tx-person-yan-shigu` | 人物 | 颜师古 | 7 | 0 | 2 | 谥号 |
| `tx-person-lu-deming` | 人物 | 陆德明 | 9 | 0 | 2 | 字、卒年、谥号 |
| `tx-person-linghu-defen` | 人物 | 令狐德棻 | 6 | 0 | 4 | 字、谥号 |
| `tx-person-liu-zhiji` | 人物 | 刘知几 | 8 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-wu-jing` | 人物 | 吴兢 | 7 | 0 | 2 | 字、谥号 |
| `tx-person-li-chunfeng` | 人物 | 李淳风 | 9 | 0 | 1 | 字、卒年、谥号 |
| `tx-person-yixing` | 人物 | 一行 | 7 | 0 | 2 | 字、卒年、谥号 |
| `tx-person-sun-simiao` | 人物 | 孙思邈 | 6 | 0 | 1 | 字、谥号 |
| `tx-person-lu-yu` | 人物 | 陆羽 | 5 | 0 | 1 | 谥号 |
| `tx-work-wujing-zhengyi` | 文献 | 《五经正义》 | 5 | 0 | 2 | — |
| `tx-work-jingdian-shiwen` | 文献 | 《经典释文》 | 3 | 0 | 1 | — |
| `tx-work-shitong` | 文献 | 《史通》 | 5 | 0 | 1 | — |
| `tx-work-zhenguan-zhengyao` | 文献 | 《贞观政要》 | 3 | 0 | 0 | — |
| `tx-work-qianjin-yaofang` | 文献 | 《千金要方》 | 3 | 0 | 1 | — |
| `tx-work-chajing` | 文献 | 《茶经》 | 3 | 0 | 1 | — |
| `tx-work-dayan-li` | 文献 | 《大衍历》 | 3 | 0 | 1 | — |
| `tx-institution-shiguan` | 制度 | 史馆 | 5 | 0 | 1 | — |
| `tx-event-zhenguan-xiushi` | 事件 | 贞观修史 | 4 | 0 | 2 | — |
| `tx-event-kaiyuan-ceying` | 事件 | 开元测影与造大衍历 | 4 | 0 | 1 | — |

### `tx-poetry12-v1`　初盛唐诗人

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-wang-bo` | 人物 | 王勃 | 7 | 0 | 2 | 谥号 |
| `tx-person-yang-jiong` | 人物 | 杨炯 | 7 | 0 | 1 | 字、卒年、谥号 |
| `tx-person-lu-zhaolin` | 人物 | 卢照邻 | 7 | 0 | 1 | 谥号 |
| `tx-person-luo-binwang` | 人物 | 骆宾王 | 6 | 0 | 2 | 字、谥号 |
| `tx-person-chen-ziang` | 人物 | 陈子昂 | 8 | 0 | 0 | 谥号 |
| `tx-person-he-zhizhang` | 人物 | 贺知章 | 9 | 0 | 2 | 谥号 |
| `tx-person-meng-haoran` | 人物 | 孟浩然 | 6 | 0 | 0 | 谥号 |
| `tx-person-wang-wei` | 人物 | 王维 | 7 | 0 | 2 | 谥号 |
| `tx-person-gao-shi` | 人物 | 高适 | 7 | 0 | 2 | — |
| `tx-person-cen-shen` | 人物 | 岑参 | 5 | 0 | 1 | 字、谥号 |
| `tx-person-wang-changling` | 人物 | 王昌龄 | 5 | 0 | 2 | 谥号 |
| `tx-work-tengwangge-xu` | 文献 | 《滕王阁序》 | 3 | 0 | 1 | — |
| `tx-work-heyue-yingling-ji` | 文献 | 《河岳英灵集》 | 4 | 0 | 2 | — |

### `tx-poetry22-v1`　中晚唐诗文与传奇

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-bai-juyi` | 人物 | 白居易 | 6 | 2 | 3 | 谥号 |
| `tx-person-yuan-zhen` | 人物 | 元稹 | 6 | 0 | 1 | 谥号 |
| `tx-person-liu-yuxi` | 人物 | 刘禹锡 | 7 | 0 | 1 | 谥号 |
| `tx-person-liu-zongyuan` | 人物 | 柳宗元 | 5 | 0 | 1 | 谥号 |
| `tx-person-li-he` | 人物 | 李贺 | 7 | 0 | 1 | 籍贯、谥号 |
| `tx-person-du-mu` | 人物 | 杜牧 | 6 | 0 | 1 | 籍贯、谥号 |
| `tx-person-li-shangyin` | 人物 | 李商隐 | 7 | 0 | 1 | 谥号 |
| `tx-person-wen-tingyun` | 人物 | 温庭筠 | 6 | 0 | 1 | 谥号 |
| `tx-work-changhen-ge` | 文献 | 《长恨歌》 | 3 | 0 | 1 | — |
| `tx-work-baishi-changqing-ji` | 文献 | 《白氏长庆集》 | 3 | 0 | 1 | — |
| `tx-work-yingying-zhuan` | 文献 | 《莺莺传》 | 3 | 0 | 0 | — |
| `tx-culture-guwen` | 文化 | 古文运动 | 5 | 0 | 1 | — |
| `tx-culture-xinyuefu` | 文化 | 新乐府 | 5 | 0 | 1 | — |
| `tx-culture-chuanqi` | 文化 | 唐传奇 | 4 | 0 | 0 | — |

### `tx-arts2-v1`　书画、乐舞与营造

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-person-sun-guoting` | 人物 | 孙过庭 | 6 | 0 | 2 | 字、籍贯、谥号 |
| `tx-person-li-yong` | 人物 | 李邕 | 10 | 0 | 1 | 谥号 |
| `tx-person-zhang-xu` | 人物 | 张旭 | 7 | 0 | 3 | 字、卒年、谥号 |
| `tx-person-huaisu` | 人物 | 怀素 | 6 | 0 | 0 | 籍贯、卒年、谥号 |
| `tx-person-li-yangbing` | 人物 | 李阳冰 | 8 | 0 | 1 | 卒年、谥号 |
| `tx-person-yan-liben` | 人物 | 阎立本 | 7 | 0 | 1 | 字、籍贯 |
| `tx-person-wu-daozi` | 人物 | 吴道子 | 7 | 0 | 4 | 籍贯、谥号 |
| `tx-person-li-sixun` | 人物 | 李思训 | 7 | 0 | 1 | 字、籍贯、谥号 |
| `tx-person-zhou-fang` | 人物 | 周昉 | 7 | 0 | 2 | 籍贯、卒年、谥号 |
| `tx-person-han-gan` | 人物 | 韩幹 | 9 | 0 | 2 | 字、卒年、谥号 |
| `tx-person-han-huang` | 人物 | 韩滉 | 8 | 0 | 2 | 籍贯、谥号 |
| `tx-person-zhang-yanyuan` | 人物 | 张彦远 | 6 | 0 | 2 | 字、籍贯、卒年、谥号 |
| `tx-work-shupu` | 文献 | 《书谱》 | 3 | 0 | 1 | — |
| `tx-work-lidai-minghua-ji` | 文献 | 《历代名画记》 | 3 | 0 | 5 | — |
| `tx-work-jizhi-wengao` | 文献 | 《祭侄文稿》 | 3 | 0 | 0 | — |
| `tx-institution-liyuan-jiaofang` | 制度 | 梨园与教坊 | 5 | 0 | 0 | — |
| `tx-place-daminggong` | 地点 | 大明宫 | 3 | 0 | 0 | — |
| `tx-place-zhaoling` | 地点 | 昭陵 | 2 | 0 | 0 | — |

### `tx-institutions2-v1`　律令、官制、选举与财政

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-institution-sansheng` | 制度 | 唐三省与政事堂 | 5 | 0 | 0 | — |
| `tx-institution-tanglv` | 制度 | 唐律 | 5 | 0 | 2 | — |
| `tx-institution-keju` | 制度 | 唐代科举 | 5 | 0 | 0 | — |
| `tx-institution-zuyongdiao` | 制度 | 均田与租庸调 | 6 | 0 | 0 | — |
| `tx-institution-liangshui` | 制度 | 两税法 | 6 | 0 | 1 | — |
| `tx-institution-fubing` | 制度 | 府兵制 | 6 | 0 | 0 | — |
| `tx-institution-jiedushi` | 制度 | 节度使 | 5 | 0 | 0 | — |
| `tx-institution-dao` | 制度 | 十道与十五道 | 5 | 0 | 0 | — |
| `tx-institution-duhufu` | 制度 | 都护府与羁縻州 | 5 | 0 | 1 | — |
| `tx-institution-queyan` | 制度 | 榷盐法 | 5 | 0 | 0 | — |
| `tx-institution-hanlin` | 制度 | 翰林学士院 | 5 | 0 | 3 | — |
| `tx-institution-shumi` | 制度 | 枢密使与神策中尉 | 5 | 0 | 0 | — |
| `tx-work-tanglv-shuyi` | 文献 | 《唐律疏议》 | 3 | 0 | 2 | — |
| `tx-work-tang-liudian` | 文献 | 《唐六典》 | 3 | 0 | 0 | — |
| `tx-work-tongdian` | 文献 | 《通典》 | 3 | 0 | 1 | — |
| `tx-work-yuanhe-junxian` | 文献 | 《元和郡县图志》 | 3 | 0 | 1 | — |
| `tx-person-liu-yan` | 人物 | 刘晏 | 7 | 0 | 1 | 籍贯、谥号 |
| `tx-person-du-you` | 人物 | 杜佑 | 7 | 0 | 2 | 籍贯、谥号 |
| `tx-person-li-jifu` | 人物 | 李吉甫 | 7 | 0 | 4 | 籍贯、谥号 |

### `tx-refine3-v1`　已有的臣僚、文人与安史、黄巢

这些对象在 `sui-tang.json` 等文件里，第一轮只补了对勘出来的几条。照 2.1 的清单再读本传；原文件不要改。

| id | 类型 | 名称 | 现有主张 | 带年 | 关系 | 没有的属性 |
| --- | --- | --- | --- | --- | --- | --- |
| `st-person-fang-xuanling` | 人物 | 房玄龄 | 7 | 1 | 3 | 籍贯、谥号 |
| `st-person-du-ruhui` | 人物 | 杜如晦 | 4 | 1 | 2 | 籍贯、谥号 |
| `st-person-wei-zheng` | 人物 | 魏徵 | 4 | 1 | 4 | 籍贯、谥号 |
| `st-person-li-jing` | 人物 | 李靖 | 5 | 1 | 3 | 籍贯 |
| `st-person-guo-ziyi` | 人物 | 郭子仪 | 4 | 2 | 4 | 字、谥号 |
| `st-person-yan-zhenqing` | 人物 | 颜真卿 | 8 | 0 | 3 | 籍贯、谥号 |
| `st-person-yang-yan` | 人物 | 杨炎 | 4 | 0 | 2 | 籍贯、谥号 |
| `st-person-han-yu` | 人物 | 韩愈 | 8 | 1 | 3 | — |
| `st-person-li-bai` | 人物 | 李白 | 7 | 0 | 1 | 谥号 |
| `st-person-du-fu` | 人物 | 杜甫 | 5 | 1 | 2 | 谥号 |
| `st-person-an-lushan` | 人物 | 安禄山 | 5 | 2 | 4 | 字、籍贯、卒年、谥号 |
| `st-person-an-qingxu` | 人物 | 安庆绪 | 2 | 1 | 4 | 字、籍贯、卒年、谥号 |
| `st-person-shi-siming` | 人物 | 史思明 | 6 | 2 | 4 | 字、籍贯、谥号 |
| `st-person-shi-chaoyi` | 人物 | 史朝义 | 4 | 1 | 4 | 字、籍贯、谥号 |
| `st-person-huang-chao` | 人物 | 黄巢 | 4 | 3 | 3 | 字、谥号 |
| `sc-person-ouyang-xun` | 人物 | 欧阳询 | 6 | 0 | 0 | 谥号 |
| `sc-person-liu-gongquan` | 人物 | 柳公权 | 8 | 1 | 0 | 籍贯、谥号 |
| `fd-person-zhu-wen` | 人物 | 朱温 | 2 | 2 | 7 | 字、籍贯、谥号 |

### `tx-neighbors-v1`　周边政权的君长

第一轮只收了松赞干布、皮逻阁、阁罗凤、异牟寻、骨力裴罗、大祚荣等几位。这一批照两《唐书》四夷传补各政权自身的世系与几件大事。名称用通行译名，唐书里的写法记作别名并引主张；册封、和亲、会盟、交战之年以唐书纪年为准。

| id | 类型 | 名称 | 出处提示 |
| --- | --- | --- | --- |
| `tx-person-lun-qinling` | 人物 | 论钦陵 | 《旧唐书》卷一百九十六上吐蕃传上、《新唐书》卷二百一十六上（禄东赞之子；大非川、素罗汗山；圣历二年自杀） |
| `tx-person-tride-tsugtsen` | 人物 | 赤德祖赞 | 同上（唐书作弃隶蹜赞；金城公主入蕃、开元间和战） |
| `tx-person-trisong-detsen` | 人物 | 赤松德赞 | 《旧唐书》卷一百九十六上下、《新唐书》卷二百一十六上下（唐书所记赞普名照录；广德元年入长安、清水会盟、平凉劫盟） |
| `tx-person-tritsug-detsen` | 人物 | 赤祖德赞 | 《旧唐书》卷一百九十六下、《新唐书》卷二百一十六下（唐书作可黎可足；长庆会盟） |
| `tx-person-langdarma` | 人物 | 朗达玛 | 《新唐书》卷二百一十六下（唐书作达磨；会昌二年卒后国内分立） |
| `tx-person-shang-jiezan` | 人物 | 尚结赞 | 《旧唐书》卷一百九十六下、《新唐书》卷二百一十六下；《旧唐书》卷一百三十四浑瑊传（平凉劫盟） |
| `tx-person-lun-kongre` | 人物 | 论恐热 | 《新唐书》卷二百一十六下（与尚婢婢相攻，大中间入朝） |
| `tx-person-quanfengyou` | 人物 | 劝丰祐 | 《旧唐书》卷一百九十七南诏蛮传、《新唐书》卷二百二十二中 |
| `tx-person-shilong` | 人物 | 世隆 | 《新唐书》卷二百二十二中（唐书作酋龙；称帝、攻安南与成都） |
| `tx-person-moyanchuo` | 人物 | 磨延啜 | 《旧唐书》卷一百九十五回纥传、《新唐书》卷二百一十七上（葛勒可汗；遣子助唐收复两京，宁国公主出降） |
| `tx-person-yidijian` | 人物 | 移地健 | 同上（牟羽可汗；宝应元年助唐击史朝义） |
| `tx-person-dunmohe` | 人物 | 顿莫贺 | 《旧唐书》卷一百九十五、《新唐书》卷二百一十七上（合骨咄禄毗伽可汗；请改称回鹘，两书所记之年不同则并列） |
| `tx-person-kul-tegin` | 人物 | 阙特勤 | 《旧唐书》卷一百九十四上突厥传上、《新唐书》卷二百一十五下（开元十九年卒，玄宗为立碑） |
| `tx-person-dae-muye` | 人物 | 大武艺 | 《旧唐书》卷一百九十九下渤海靺鞨传、《新唐书》卷二百一十九 |
| `tx-person-dae-heummu` | 人物 | 大钦茂 | 同上 |
| `tx-person-kim-beopmin` | 人物 | 金法敏 | 《旧唐书》卷一百九十九上新罗传、《新唐书》卷二百二十 |
| `tx-event-dengzhou-732` | 事件 | 渤海攻登州 | 《旧唐书》卷八玄宗纪上（开元二十年）、卷一百九十九下；《新唐书》卷二百一十九 |
| `tx-event-nanzhao-chengdu-829` | 事件 | 南诏入成都 | 《旧唐书》卷十七下文宗纪下（大和三年）、卷一百六十三杜元颖传；《新唐书》卷二百二十二中 |
| `tx-event-annan-866` | 事件 | 高骈收复安南 | 《旧唐书》卷十九上懿宗纪（咸通七年）、卷一百八十二高骈传；《新唐书》卷二百二十二中、卷二百二十四下 |

- 每位写 `ruled`（君长 → 其政权；大臣用 `served`）；材料明载继位的写 `succeeded_by`；与已有的松赞干布、禄东赞、金城公主、皮逻阁、阁罗凤、异牟寻、骨力裴罗、大祚荣、金春秋、高骈、韦皋等连 `kin`、`hostile`，并与已有事件（大非川之战、清水会盟、平凉劫盟、长庆会盟、收复两京、唐与新罗之战等）连 `participated`。
- 政权 id 见 `tang-expansion.md` 4.2。
- 两书所记赞普、可汗的名号与世次多有出入，各立主张并列，不裁定谁对。

### `tx-institutions2-v1` 与 `tx-dianzhi-v1`　制度与典制文献

`tx-institutions2-v1` 照上表把第一轮的制度、文献、人物做深，仍以两《唐书》的志与本传为主。

`tx-dianzhi-v1` 读第一轮没采的典制正文，给已有的制度对象补主张，不新建制度对象：

| 文献 | 页面 | 用来补什么 |
| --- | --- | --- |
| 《唐六典》 | `唐六典/卷01` 起（以维基文库实际标题为准） | 三省六部的员额与职掌（`tx-institution-sansheng`）、翰林（`tx-institution-hanlin`） |
| 《唐律疏议》 | `唐律疏議/卷第一` 起 | 唐律的篇目与名例（`tx-institution-tanglv`、`tx-work-tanglv-shuyi`） |
| 《通典》 | `通典/卷002`（田制）、`卷006`（赋税）、`卷015`（选举）、`卷029`（折冲府）、`卷032`（都督、都护）等 | 均田租庸调、科举、府兵、都护府 |
| 《唐会要》 | `唐會要/卷057`（翰林院）、`卷075`—`077`（选部、贡举）、`卷078`（节度使）、`卷083`—`088`（租税、盐铁、转运）等 | 各制度的沿革年月 |

- 新建一个文献对象 `tx-work-tang-huiyao`《唐会要》：成书与卷数据《宋史·王溥传》与《四库全书总目》提要。
- 关系：`evolved_into`（均田与租庸调 → 两税法之类，所引主张须写明更替）、`established` 与 `abolished`（杨炎与两税法、第五琦和刘晏与榷盐法之类）、`records`（文献 → 它所记的制度）。
- 员额、户数之类的数值主张，`value` 写 `{"valueType": "number", "number": 数, "unit": "员"}`。
- 各书所记设置之年不同的并列。

### `tx-geo2-v1`　点位与生卒

- 事件点位：事件有 `occurred_at`、所指地点已有坐标主张的，给事件对象加近似点位足迹，引用同一条坐标主张与 `occurred_at` 所据主张。地点是 `st-`、`js-`、`tk-` 等别的文件里的对象时，只在交接清单里列出可用的对象与坐标来源，不加足迹。
- 第一轮没查到 CBDB 生卒的 43 位人物（名单见 PR #100 的说明），用字、本名、法号、唐书里的异写再查一遍；仍查不到的不写。`tx-neighbors-v1` 的新人物同样处理。
- 马嵬驿、安市城仍无可用坐标的，不加。
