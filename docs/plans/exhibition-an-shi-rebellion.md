# 1 号旗舰特展：《渔阳鼙鼓：安史之乱与大唐转向》全库摸底与分幕脚本大纲

> 状态：**摸底完成 · 待启动 E0 补采（2026-12-06）**
>
> 关联规范：[特展（Exhibition）板块重构方案](exhibition.md)
>
> 摸底基准：正式库 `/volume1/docker/JiuzhouChangge/storage/knowledge.sqlite3` 只读快照（`contentRevision = 536`，`lastEditedAt = 2026-12-05T17:04:39Z`）与服务端 `resources/portraits/` 实盘。

---

## 1. 摸底基准与总览结论

### 1.1 全库现存规模（实查）

| 集合 / 目录 | 数量 | 说明 |
| --- | --- | --- |
| `objects`（历史对象） | `11,133` | 含人、事、地、政权、区划、制度、文献、物、文化 |
| `claims`（主张） | `25,918` | 属性与关系主张，含大量两《唐书》与《通鉴》并列异说 |
| `evidence`（证据） | `31,492` | 原文摘录与版本卷次定位 |
| `relations`（关系） | `6,090` | 参与、发生地、隶属、交锋等 |
| `descriptions`（概述） | `3,613` | 经润色的人、事、制度等长短概述 |
| `editions` / `sources` | `2,535` / `529` | 典籍版本与来源 |
| `map_records` / `map_features` | `8,611` / `8,113` | Cliopatria 疆域与 CHGIS 区划几何 |
| `media` | `506` | 实物与文物图片 |
| `portraits/*.webp` | `1,615`（含 `default.webp` 共 `1,616`） | 九朝统一画风 300×400 WebP 人物绣像 |

### 1.2 安史之乱核心子集就绪度评估

- **人物与盛唐画像资产极其丰厚（100% 齐备）**：核心 42 位人物 **全员已入库且全员拥有 300×400 盛唐绢本重彩铁线描画像（`P=1`）**，绝大多数带有 `500–1,278` 字的完整概述与 10–23 条主张。
- **事件与制度骨架完备**：涵盖开元盛世隐患至两税法收束的 **18 件核心事件**、**7 项核心制度**、**6 部关键典籍与文艺作品** 全部在库。
- **异说弹药极其充足**：围绕 18 个事件、42 位人物、6 个政权、7 项制度与 6 部作品的核心集合中，实查共存在 **`128` 条 `certainty='disputed'` 现成异说主张**（含 S 级死因/身世/结局分歧、A 级兵数/盐利/改元口径分歧、B 级干支日期分歧），**无需重造即可撑起高密度「史料案桌」**。
- **当前明确短板（E0 必须解决）**：
  1. **P0 空间锚点缺口**：`st-place-fanyang`、`tx-place-mawei`、`st-place-lingwu` 三处核心地点无 `footprint` 坐标；`js-place-changan`、`tk-place-luoyang`、`tk-place-chengdu`、`sux-place-ye-cheng` 的 `footprint` 仅有魏晋南北朝/三国年份限制而无唐代或无界坐标；**凤翔、陕州、常山、平原、河南河阳**尚未独立建点。
  2. **P1 思辨加厚与修净缺口**：马嵬兵变太子李亨是否预谋、睢阳守城伦理与韩愈辩诬、天宝至乾元/广德户口断崖对比主张，尚待按 `AGENTS.md` 规范补入库内，以使 4 幕「史料案桌」与卷下并置对照达到极致锋芒。

---

## 2. 全量现存资产台账（均核自正式库 `contentRevision=536`）

> 表中标记说明：`P=1` 表示 `/portraits/{id}.webp` 实盘存在；`desc` 为 `ObjectDescription` 字数；`c` 为主张数；`d` 为 `certainty='disputed'` 异说数；`r` 为关系数；`fp` 为对象自身 `footprints` 数量。

### 2.1 核心事件（18 条）

| `objectId` | 名称 | 库内 `validTime`（`start` / `originalText`） | `desc` | `c` | `d` | `r` | `fp` / 坐标状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `tx-event-fengshan-725` | 开元十三年封禅 | `725`（开元十三年十一月） | `601` | `7` | `2` | `3` | `0` |
| `tx-event-kuohu` | 开元括户 | `721..724`（开元九年至十二年） | `319` | `6` | `0` | `2` | `0` |
| `tx-event-zhang-jiuling-dismissed` | 张九龄罢相 | `737`（开元二十四年十一月壬寅） | `527` | `7` | `0` | `3` | `0` |
| `tx-event-talas` | 怛罗斯之战 | `751`（天宝十载） | `1278` | `6` | `1` | `3` | `0` |
| `tx-event-nanzhao-tianbao-war` | 天宝征南诏 | `751`（天宝十载四月） | `562` | `10` | `2` | `2` | `0` |
| `st-event-an-lushan-rebellion` | 安禄山范阳起兵 | `755`（天宝十四载冬十一月） | `1253` | `2` | `0` | `2` | `0` |
| `tx-event-luoyang-fall-755` | 洛阳陷落与安禄山称帝 | `756`（天宝十四载十二月至十五载正月） | `519` | `7` | `1` | `2` | `0` |
| `tx-event-tongguan-fall` | 潼关失守 | `756`（天宝十五载六月） | `546` | `8` | `2` | `3` | `1` `(110.2860, 34.6060)` 无界 |
| `tx-event-mawei` | 马嵬驿之变 | `756`（天宝十五载六月） | `1142` | `7` | `3` | `4` | `0` |
| `tx-event-lingwu-accession` | 肃宗灵武即位 | `756`（至德元载七月） | `504` | `5` | `0` | `3` | `0` |
| `tx-event-suiyang` | 睢阳之战 | `757`（至德二载） | `1179` | `13` | `0` | `3` | `1` `(115.6136, 34.3835)` 无界 |
| `tx-event-two-capitals-recovered` | 收复两京 | `757`（至德二载九月至十月） | `541` | `10` | `2` | `6` | `0` |
| `tx-event-xiangzhou-759` | 相州之败 | `759`（乾元二年三月） | `511` | `6` | `0` | `4` | `0` |
| `tx-event-shi-chaoyi-end` | 史朝义败亡 | `762..763`（宝应元年十月至二年正月） | `563` | `5` | `2` | `3` | `0` |
| `tx-event-tibet-changan-763` | 吐蕃入长安 | `763`（广德元年十月） | `545` | `8` | `2` | `4` | `0` |
| `tx-event-heshuo-sanzhen` | 河朔三镇之立 | `763`（广德元年闰正月） | `1172` | `5` | `0` | `2` | `0` |
| `tx-event-pugu-huaien-revolt` | 仆固怀恩之叛 | `763..765`（广德元年至永泰元年） | `259` | `4` | `0` | `2` | `0` |
| `st-event-two-tax-law` | 初定两税 | `780`（建中元年二月丙申） | `1207` | `2` | `0` | `1` | `0` |

### 2.2 核心人物（42 位 · 全员 `P=1`）

| 阵营/角色 | `objectId` | 姓名 | `desc` | `c` | `d` | `r` |
| --- | --- | --- | --- | --- | --- | --- |
| 盛唐中枢 | `st-person-li-longji` | 李隆基 | `1261` | `21` | `6` | `10` |
| 盛唐中枢 | `tx-person-yang-guifei` | 杨贵妃 | `1233` | `14` | `0` | `2` |
| 盛唐中枢 | `tx-person-yang-guozhong` | 杨国忠 | `1273` | `23` | `10` | `4` |
| 盛唐中枢 | `tx-person-li-linfu` | 李林甫 | `1030` | `13` | `2` | `4` |
| 盛唐中枢 | `tx-person-gao-lishi` | 高力士 | `569` | `14` | `2` | `2` |
| 开元名相 | `tx-person-zhang-jiuling` | 张九龄 | `1184` | `13` | `2` | `3` |
| 开元名相 | `tx-person-yao-chong` | 姚崇 | `1196` | `15` | `2` | `2` |
| 开元名相 | `tx-person-song-jing` | 宋璟 | `1085` | `14` | `0` | `2` |
| 开元名相 | `tx-person-pei-yaoqing` | 裴耀卿 | `565` | `15` | `2` | `3` |
| 边将守臣 | `tx-person-wang-zhongsi` | 王忠嗣 | `567` | `21` | `9` | `1` |
| 边将守臣 | `tx-person-gao-xianzhi` | 高仙芝 | `583` | `11` | `0` | `2` |
| 边将守臣 | `tx-person-geshu-han` | 哥舒翰 | `611` | `19` | `8` | `3` |
| 安史叛军 | `st-person-an-lushan` | 安禄山 | `1165` | `13` | `4` | `6` |
| 安史叛军 | `st-person-an-qingxu` | 安庆绪 | `308` | `12` | `3` | `7` |
| 安史叛军 | `st-person-shi-siming` | 史思明 | `1246` | `14` | `4` | `7` |
| 安史叛军 | `st-person-shi-chaoyi` | 史朝义 | `285` | `8` | `4` | `7` |
| 平叛诸将 | `st-person-guo-ziyi` | 郭子仪 | `1225` | `10` | `0` | `6` |
| 平叛诸将 | `tx-person-li-guangbi` | 李光弼 | `1191` | `14` | `2` | `2` |
| 平叛诸将 | `tx-person-pugu-huaien` | 仆固怀恩 | `590` | `15` | `4` | `6` |
| 忠义死节 | `st-person-yan-zhenqing` | 颜真卿 | `1162` | `14` | `4` | `4` |
| 忠义死节 | `tx-person-yan-gaoqing` | 颜杲卿 | `290` | `18` | `8` | `3` |
| 忠义死节 | `tx-person-zhang-xun` | 张巡 | `1181` | `14` | `2` | `2` |
| 忠义死节 | `tx-person-xu-yuan` | 许远 | `276` | `12` | `3` | `3` |
| 肃代中枢 | `st-person-li-heng` | 李亨 | `1278` | `21` | `6` | `6` |
| 肃代中枢 | `st-person-li-yu-daizong` | 李豫 | `634` | `21` | `4` | `7` |
| 肃代中枢 | `tx-person-li-mi-changyuan` | 李泌 | `536` | `17` | `2` | `1` |
| 肃代中枢 | `tx-person-li-fuguo` | 李辅国 | `627` | `16` | `0` | `3` |
| 肃代中枢 | `tx-person-yu-chaoen` | 鱼朝恩 | `301` | `13` | `2` | `3` |
| 河北藩镇 | `tx-person-tian-chengsi` | 田承嗣 | `640` | `15` | `5` | `2` |
| 周边政权 | `tx-person-moyanchuo` | 磨延啜 | `476` | `3` | `0` | `4` |
| 周边政权 | `tx-person-yidijian` | 移地健 | `256` | `6` | `0` | `9` |
| 周边政权 | `tx-person-trisong-detsen` | 赤松德赞 | `1185` | `2` | `0` | `1` |
| 周边政权 | `tx-person-geluofeng` | 阁罗凤 | `575` | `9` | `2` | `4` |
| 诗史见证 | `st-person-du-fu` | 杜甫 | `1180` | `12` | `0` | `2` |
| 诗史见证 | `st-person-li-bai` | 李白 | `1056` | `13` | `0` | `1` |
| 诗史见证 | `tx-person-wang-wei` | 王维 | `1190` | `12` | `3` | `2` |
| 诗史见证 | `tx-person-gao-shi` | 高适 | `569` | `11` | `0` | `3` |
| 诗史见证 | `tx-person-cen-shen` | 岑参 | `519` | `11` | `0` | `1` |
| 诗史见证 | `tx-person-bai-juyi` | 白居易 | `1143` | `13` | `3` | `3` |
| 战后理财 | `tx-person-liu-yan` | 刘晏 | `1160` | `16` | `3` | `2` |
| 战后理财 | `st-person-yang-yan` | 杨炎 | `1237` | `10` | `0` | `4` |
| 战后理财 | `tx-person-du-you` | 杜佑 | `579` | `16` | `0` | `2` |

### 2.3 核心政权与 Cliopatria 疆域切片

- **入库政权对象**：
  - `cliopatria-8f74f33d4c9968fc`（唐朝，`desc=1504`，`31` 条疆域切片）
  - `st-polity-an-shi-yan`（安史燕政权，`desc=1318`，`fp=0`，**无多边形面**，按“诚实空间”原则不补造疆域）
  - `cliopatria-b4b6a3c77b926751`（回鹘汗国，`desc=1382`，`8` 条疆域切片）
  - `cliopatria-6dc1c99e37810975`（吐蕃，`desc=1349`，`25` 条疆域切片）
  - `cliopatria-297cfc436a8191ea`（南诏，`desc=1547`，`9` 条疆域切片）
  - `tx-polity-dashi`（大食，`desc=685`，`fp=0`）
- **唐朝 `cliopatria-8f74f33d4c9968fc` 关键疆域切片与包围盒实查**（格式：`[west, south, east, north]`）：
  - `cliopatria-v0.2.1-02642-705`（`705..749`）：`[73.08, 17.77, 122.71, 42.76]`（`466` 点）
  - `cliopatria-v0.2.1-02790-751`（`751..754`）：`[72.11, 17.77, 122.71, 47.07]`（`522` 点）
  - `cliopatria-v0.2.1-02827-755`（`755..756`）：`[73.10, 17.77, 122.71, 47.07]`（`505` 点）
  - `cliopatria-v0.2.1-02835-757`（`757..762`）：`[100.92, 17.77, 122.71, 41.52]`（`361` 点）——**西界自 `73.10°E` 骤退至 `100.92°E`**，极具视觉冲击力。
  - `cliopatria-v0.2.1-02854-763`（`763..767`）：`[100.92, 17.77, 122.71, 41.52]`（`374` 点）
  - `cliopatria-v0.2.1-02870-768`（`768..829`）：`[100.92, 17.77, 122.71, 41.52]`（`357` 点）
- **755 年 CHGIS 内部区划**：`125` 条几何（`province` 4 条、`prefecture` 121 条），可按需在剧场宏观幕开启或关闭。

### 2.4 核心地点与坐标实查表

| `objectId` | 名称 | 经纬度 `(lng, lat)` | `footprint.validTime` | 剧场可用性 |
| --- | --- | --- | --- | --- |
| `tx-place-daminggong` | 大明宫 | `(108.9594, 34.2914)` | 无界（`null`） | ✅ 直接可用 |
| `sux-place-yuyang` | 渔阳 | `(117.4014, 40.0443)` | 无界（`null`） | ✅ 直接可用 |
| `tx-place-yingzhou` | 营州 | `(120.4486, 41.5757)` | 无界（`null`） | ✅ 直接可用 |
| `tx-place-tongguan` | 潼关 | `(110.2860, 34.6060)` | 无界（`null`） | ✅ 直接可用 |
| `tx-place-suiyang` | 睢阳 | `(115.6136, 34.3835)` | 无界（`null`） | ✅ 直接可用 |
| `fd-place-taiyuan` | 太原 | `(112.4712, 37.7147)` | `604..979` | ✅ 覆盖 755–763 |
| `tx-place-qiuci` | 龟兹 | `(82.9000, 41.6500)` | 无界（`null`） | ✅ 直接可用 |
| `tx-place-shazhou` | 沙州 | `(94.6639, 40.1411)` | 无界（`null`） | ✅ 直接可用 |
| `tx-place-luoxie` | 逻些 | `(91.1408, 29.6458)` | 无界（`null`） | ✅ 直接可用 |
| `st-place-liyang` | 黎阳 | `(114.5440, 35.6716)` | 仅 `613` | ⚠️ 若用须补唐代/无界 |
| `chgis-tgaz-hvd_111220` | 京兆府 | `(108.9070, 34.2464)` | `713..755` | ⚠️ 756 年后不可用 |
| `chgis-tgaz-hvd_111181` | 河南府 | `(112.3826, 34.6653)` | `742..755` | ⚠️ 756 年后不可用 |
| `chgis-tgaz-hvd_87850` | 博陵郡 | `(114.9750, 38.5201)` | `742..757` | ✅ 覆盖 755–757 |
| `chgis-tgaz-hvd_94213` | 太原府 | `(112.5171, 37.7565)` | `723..978` | ✅ 覆盖 755–763 |
| `js-place-changan` | 长安 | `(108.9372, 34.3180)` | 仅 `316`、`417` | ⚠️ **需补唐代/无界参照** |
| `tk-place-luoyang` | 洛阳 | `(112.5963, 34.7316)` | 仅 `25..220`、`249`、`265` | ⚠️ **需补唐代/无界参照** |
| `tk-place-chengdu` | 成都 | `(104.0780, 30.6504)` | 仅 `221..263` | ⚠️ **需补唐代/无界参照** |
| `sux-place-ye-cheng` | 邺城 | `(114.4002, 36.2748)` | 仅 `204`、`580` | ⚠️ **需补唐代或新建相州安阳** |
| `st-place-fanyang` | 范阳 | — | `nfp=0` | ❌ **P0 必补坐标** |
| `tx-place-mawei` | 马嵬驿 | — | `nfp=0` | ❌ **P0 必补坐标** |
| `st-place-lingwu` | 灵武 | — | `nfp=0` | ❌ **P0 必补坐标** |
| `chgis-tgaz-hvd_80146` | 河阳郡 | `(102.9004, 24.6653)` | `765..1096` | 🚫 **云南澄江同名陷阱，严禁选用** |

### 2.5 核心制度、典籍与文学作品

| 类型 | `objectId` | 名称 | `desc` | `c` | `d` | `r` | 说明 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `institution` | `tx-institution-fubing` | 府兵制 | `1050` | `16` | `1` | `1` | 含天宝八载停折冲府主张 |
| `institution` | `tx-institution-jiedushi` | 节度使 | `1408` | `11` | `1` | `1` | 含《旧唐书·职官志》节度使数异说 |
| `institution` | `tx-institution-zuyongdiao` | 均田与租庸调 | `1456` | `19` | `1` | `3` | 盛唐税役底座 |
| `institution` | `tx-institution-liangshui` | 两税法 | `1097` | `12` | `0` | `4` | 建中元年财政转向核心 |
| `institution` | `tx-institution-queyan` | 榷盐法 | `539` | `12` | `2` | `1` | 含刘晏盐利四十万/六十万缗异说 |
| `institution` | `institution` `tx-institution-shumi` | 枢密使与神策中尉 | `531` | `7` | `0` | `0` | 战后宦官典禁军体制 |
| `institution` | `tx-institution-hanlin` | 翰林学士院 | `534` | `9` | `0` | `4` | 皇权中枢变迁参照 |
| `work` | `tx-work-jizhi-wengao` | 《祭侄文稿》 | `490` | `5` | `0` | `2` | 乾元元年九月祭侄季明（缺开放许可实物图，见 P2） |
| `work` | `tx-work-changhen-ge` | 《长恨歌》 | `515` | `4` | `0` | `1` | 含渔阳鼙鼓、马嵬花钿原文摘录 |
| `work` | `tx-work-tongdian` | 《通典》 | `553` | `7` | `1` | `5` | 杜佑制度史总结 |
| `work` | `st-work-jiutangshu` / `st-work-xintangshu` | 《旧唐书》/《新唐书》 | `604` / `645` | `1` / `1` | `5` / `1` | 两书史观对读基石 |

### 2.6 高价值异说（`certainty='disputed'`）分级精选表

#### S 级：死因、身世、结局与重大叙事分歧（案桌主力弹药）

| 归属对象 | `claimId` | 书名与定位 | 核心分歧与原文摘要 |
| --- | --- | --- | --- |
| `tx-person-geshu-han` | `tx-kaiyuan-claim-gsh-death` | 《旧唐书·卷一百四·哥舒翰传》 | 称“遂閉翰於苑中，潛殺之”（安禄山囚杀于洛阳苑中） |
| `tx-person-geshu-han` | `tx-kaiyuan-claim-gsh-death-new` | 《新唐书·卷一百三十五·哥舒翰传》 | 称“東京平，安慶緒以翰度河。及敗，乃殺之”（安庆绪渡河败退时方杀） |
| `tx-person-yang-guozhong` | `tx-kaiyuan-claim-ygz-wife-old` | 《旧唐书·卷一百六·杨国忠传》 | 记杨国忠死后妻裴柔与虢国夫人“皆自剄死” |
| `tx-person-yang-guozhong` | `tx-kaiyuan-claim-ygz-wife-new` | 《新唐书·卷二百六·杨国忠传》 | 记裴柔与其子晞“同奔陳倉，為追兵所斬” |
| `tx-person-xu-yuan` | `tx-anshi-claim-xu-yuan-death` | 《旧唐书·卷一百八十七下·许远传》 | 记被送洛阳，“及安慶緒敗，渡河北走，使嚴莊皆害之” |
| `tx-person-xu-yuan` | `tx-anshi-claim-cross-xu-yuan-death-new` | 《新唐书·卷一百九十二·张巡传》 | 记“乃送遠洛陽，至偃師，亦以不屈死” |
| `tx-person-xu-yuan` | `tx-anshi2-v1-part01-claim-xuyuan-death-benji` | 《旧唐书·卷十·肃宗纪》 | 记睢阳城破当日“賊將尹子奇陷睢陽，害張巡、姚訚、許遠” |
| `st-person-an-lushan` | `tx-refine2-claim-an-lushan-surname-old` / `-new` | 两《唐书·安禄山传》 | 旧书称“本無姓氏，名軋犖山”；新书称“本姓康。母阿史德” |
| `st-person-an-lushan` | `tx-refine3-v1-part02-claim-an-death-old-benji` / `tx-refine3-v1-part02-claim-an-death` | 《旧唐书·肃宗纪》 vs 《新唐书·安禄山传》 | 旧纪简作“為其子慶緒所殺”；新传详写“豬兒入帳下，以大刀斫其腹” |
| `st-person-shi-chaoyi` | `tx-refine2-claim-shi-chaoyi-death-old` / `-new` | 两《唐书·史思明传》 | 旧书称“李懷仙于莫州生擒之……梟首至闕下”；新书称“自漁陽回止幽州，縊死醫巫閭祠下” |

#### A 级：口径、兵数、盐利与改元分歧

| 归属对象 | `claimId` | 书名与定位 | 核心分歧与原文摘要 |
| --- | --- | --- | --- |
| `st-person-an-qingxu` | `tx-refine3-v1-part02-claim-qingxu-tiancheng` / `tianhe` / `zhicheng` | 《通鉴》《新唐书》《考异》引《蓟门纪乱》 | 安庆绪年号三说并列：**天成** vs **天和** vs **至成** |
| `tx-event-suiyang` | `tx-anshi-claim-suiyang-collate-population-old` / `-new` | 两《唐书·张巡传》 | 睢阳围城所食人数：“二三萬” vs “三萬” |
| `tx-institution-queyan` | `tx-institutions2-v1-part01-claim-queyan-income-old` / `-new` | 两《唐书·食货志》 | 刘晏掌盐务初年与末年岁入：“初年入錢六十萬，季年則十倍其初” vs “歲纔四十萬緡，至大曆末，六百餘萬緡” |
| `tx-event-nanzhao-tianbao-war` | `tx-tibet-claim-final-lmi-seven` / `tx-tibet-claim-final-lmi-ten` | 《旧唐书·杨国忠传》 vs 《南蛮传》 | 李宓征南诏兵力：“七萬” vs “十餘萬，輦餉者在外” |

#### B 级：干支日期与纪年差一日/数日分歧

| 归属对象 | `claimId` | 书名与定位 | 核心分歧 |
| --- | --- | --- | --- |
| `tx-event-tongguan-fall` | `tx-anshi-claim-tongguan-collate-day-old` / `-new` | 《旧唐书·玄宗纪》 vs 《新唐书·玄宗纪》 | 灵宝西原交战日：`庚寅` vs `丙戌` |
| `tx-event-mawei` | `tx-anshi-claim-tj-collate-mawei-day-old` / `-new` / `-tj` | 旧书 / 新书 / 通鉴 | 玄宗次马嵬日：`丙辰` vs `丁酉` vs `丙申` |
| `tx-event-two-capitals-recovered` | `tx-anshi-claim-capitals-collate-east-day-old` / `-new` | 《旧唐书·肃宗纪》 vs 《新唐书·肃宗纪》 | 复东京日：`壬戌`（广平王入） vs `壬子`（复东京） |
| `tx-event-tibet-changan-763` | `tx-anshi-claim-collate-third-tibet-recovery-old` / `-new` | 《旧唐书·代宗纪》 vs 《新唐书·代宗纪》 | 郭子仪收京师日：`庚寅` vs `癸巳` |

---

## 3. 实查发现的库内异常与高危陷阱（5 项）

编剧与前端开发必须明确规避以下 5 处实查发现的数据陷阱：

1. **同名坐标陷阱（高危）**：`chgis-tgaz-hvd_80146`（河阳郡，`765..1096`）的坐标为 `(102.9004, 24.6653)`，实为 **云南澄江（南诏河阳郡）**，绝非安史战局的 **河南孟州河阳三城**。E0 必须单独新建河南河阳地点对象。
2. **CBDB 生卒年代冲突**：
   - `tx-person-wang-zhongsi`：库内存在 CBDB 记录 `731–775`（`tx-geo-claim-wang-zhongsi-birth` / `-death`），但《旧唐书·王忠嗣传》（`tx-kaiyuan-claim-wzs-death-year`）明载其天宝八载（`749`）暴卒、年四十五。剧场 `StageFigure` 必须通过 `lifeLabel` 显式标出“卒于 749 年（CBDB 另作 731–775）”，避免直接显示自相矛盾的 `731–775`。
   - `tx-person-yuwen-rong`：CBDB `YearDeath` 记 `802`（且原备注带问号），不可作事实引用。
3. **跨年事件纪年口径**：
   - `tx-event-luoyang-fall-755` 虽 ID 含 `755`，因涵盖“天宝十四载十二月至十五载正月”，库内 `validTime.start.year` 为 **`756`**（安禄山正月称帝）；地图若需展示天宝十四载十一月起兵至十二月陷洛阳，年表坐标须区分 `755` 与 `756`。
   - `tx-event-shi-chaoyi-end` 的 `validTime` 为 `762..763`（宝应元年十月至二年正月）。
4. **证据 locator 文本 OCR 瑕疵**：`tx-kaiyuan2-v1-part01-claim-yang-guifei-waidi` 与 `tx-kaiyuan2-v1-part01-claim-yang-guifei-jianfa` 共用的 `evidence.locator` 中存有 `"皇場五載七月"`（原典为“天宝”或“开元”误字），案桌与引文若引用此两处须先在 E0 校正或避开该 locator 字符串。
5. **Cliopatria 757 年西域多边形骤缩**：757 年起唐朝多边形西界突然缩回 `100.92°E`（河西以东），但史实上安西、北庭四镇仍孤悬坚守至贞元年间；在卷下地图幕（757–763）旁白与注记中应诚实说明疆域轮廓的近似口径。

---

## 4. E0 补采与修复缺口清单（可直接派发 Codex 三步流水线）

### 4.1 P0 · 上线硬阻断（空间坐标与地点对象）

按 `exhibition.md` §3.4 第 5–6 条门禁，`MapRoute` 与 `MapPin` 禁止无坐标引用，因此 P0 必须全部落地：

1. **补齐 3 个现有核心地点的 Wikidata/CHGIS 近似 `footprint`**（取无界 `validTime: null` 城市级参照）：
   - `st-place-fanyang`（范阳 / 幽州城，今北京西南广安门一带，约 `116.35, 39.89`）
   - `tx-place-mawei`（马嵬驿，今陕西兴平西马嵬街道，约 `108.38, 34.28`）
   - `st-place-lingwu`（灵武，今宁夏灵武市一带，约 `106.33, 38.09`）
2. **为 4 个既有古都补充唐代/无界参照 `footprint`**（现有 `footprint` 仅限三国/魏晋时段）：
   - `js-place-changan`（长安）
   - `tk-place-luoyang`（洛阳）
   - `tk-place-chengdu`（成都）
   - `sux-place-ye-cheng`（邺城；若安史相州之战重点在安阳相州城，建议同步新建相州对象或补充说明）
3. **新建 5 个唐代关键地点对象**（均附 150–300 字概述 + 《旧唐书·地理志》/《元和郡县图志》主张 + Wikidata 近似坐标）：
   - 凤翔（至德二载肃宗驻跸、收复两京前进基地）
   - 陕州（陕郡，潼关东门户、广德元年吐蕃入长安时唐代宗出奔之地）
   - 常山（恒州/真定，颜杲卿起兵抗贼处）
   - 平原（颜真卿起兵抗贼处）
   - 河阳（孟州/河阳三城，李光弼中潬城破史思明处，切勿混同云南 `chgis-tgaz-hvd_80146`）

### 4.2 P1 · 思辨跃升（案桌核心原典与盛衰指标）

1. **马嵬兵变主谋之疑（用于幕 9 案桌二）**：补采太子李亨、陈玄礼、李辅国在马嵬兵变前后动向的《资治通鉴·卷二百一十八》（及《新唐书·李辅国传》/《玄宗纪》）记载，与《旧唐书·玄宗纪下》“诸卫驻军不前”并列对质。
2. **潼关逼战责任（用于幕 7 案桌一）**：补采《旧唐书·哥舒翰传》/《资治通鉴》所记哥舒翰奏请“宜固守以挫其锐”而杨国忠疑其谋己、促诏出关的原文主张，与两《唐书》战败日期异说组成双案宗。
3. **睢阳守城伦理与许远辩诬（用于幕 12 案桌三）**：补采韩愈《张中丞传后叙》（`全唐文` 已在库内作来源）中关于“两家子弟各欲自高其父”与为许远辩白“城陷而虏，与巡死先后异耳”的关键段落，补足 `tx-event-suiyang` 与 `tx-person-xu-yuan`。
4. **天宝与乾元/广德户口断崖对比主张（用于幕 15 并置对照）**：补采《通典·食货七》/《旧唐书·地理志》天宝十四载（`755`）户约 `891` 万、`5,291` 万口，与《通典》/《新唐书·食货志》乾元三年（`760`）或广德二年（`764`）户 `193` 万 / `293` 万的明确 `Claim`，并在 `note` 写明“含大量流亡、隐漏与藩镇不申籍口径”。
5. **关系与数据顺手修净**：
   - 修正 `tx-kaiyuan2-v1-part01-claim-yang-guifei-waidi` / `jianfa` 证据 locator 中的 `"皇場五載七月"` OCR 误字；
   - 为 `st-event-an-lushan-rebellion`、`tx-event-luoyang-fall-755`、`tx-event-tongguan-fall` 补齐关键人物关联 `Relation`（如封常清/高仙芝、颜真卿、颜杲卿、哥舒翰），方便在剧场点击人物或事件跳转卷宗时关系网更完整。

### 4.3 P2 · 锦上添花（配角画像、文物图与 2 首唐风配乐）

- **可选补录人物（按盛唐锚图生成 300×400 WebP 画像）**：陈玄礼、封常清、房琯、南霁云、李宝臣、李怀仙、严庄。
- **开放许可文物图（`Media`）**：台北故宫藏《祭侄文稿》（`tx-work-jizhi-wengao`）开放授权高清图。
- **2 首唐风氛围配乐（`/audio/`）**：
  - `tang-neishang-dusk.mp3`（曲 A《霓裳暗流》：琵琶、筝与洞箫，雍容渐转微寒，用于序幕 + 卷上）；
  - `tang-embers.mp3`（曲 B《山河余烬》：古琴、尺八与埙，苍凉沉郁，用于卷中 + 卷下）。

---

## 5. 3 卷 16 幕完整分幕脚本大纲

- **特展 ID（拟）**：`ex-tang-anshi-rebellion`
- **标题**：《渔阳鼙鼓：安史之乱与大唐转向》
- **副题**：`天宝十四载至建中元年 · 从开元极境到藩镇两税`
- **体裁**：`turning_point`（大事件 / 时代转折纪行）
- **核心命题**：`一个在版图与文化上臻于极盛的帝国，如何因边镇失衡而在八年间彻底改写了政治、财政与人心的活法？`

### 5.1 16 幕全景节奏总表

| 幕号 | `sceneId` | 分卷 (`act`) | 景别 (`kind`) | 纪年 (`year`) | 配乐 (`audioCue`) | 预计时长 | 现成就绪度 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `scene-01-cover` | 序幕 | `cover` | `755` | `play: tang-neishang-dusk` | 30s | ✅ 100% 就绪 |
| 2 | `scene-02-empire-751` | 卷上 · 盛极而暗 | `map` | `751` | `inherit` | 45s | ⚠️ 需长安/范阳/灵武坐标 |
| 3 | `scene-03-court-shift` | 卷上 · 盛极而暗 | `portraits` (`ensemble`) | `737` | `inherit` | 50s | ✅ 100% 就绪 |
| 4 | `scene-04-fanyang-knot` | 卷上 · 盛极而暗 | `portraits` (`duel`) | `754` | `inherit` | 45s | ✅ 100% 就绪 |
| 5 | `scene-05-fanyang-march` | 卷中 · 山河崩解 | `map` | `755` | `play: tang-embers` | 55s | ⚠️ 需范阳/洛阳/常山/平原坐标 |
| 6 | `scene-06-tongguan-gate` | 卷中 · 山河崩解 | `map` | `756` | `inherit` | 45s | ⚠️ 需洛阳/陕州/长安坐标（潼关✅） |
| 7 | `scene-07-desk-tongguan` | 卷中 · 山河崩解 | `desk` | `756` | `inherit` | 70s | ✅ 现成两案（P1 加厚逼战） |
| 8 | `scene-08-mawei-court` | 卷中 · 山河崩解 | `portraits` (`ensemble`) | `756` | `inherit` | 50s | ✅ 100% 就绪 |
| 9 | `scene-09-desk-mawei` | 卷中 · 山河崩解 | `desk` | `756` | `inherit` | 75s | ✅ 现成三说（P1 加厚太子密谋） |
| 10 | `scene-10-two-roads` | 卷中 · 山河崩解 | `map` | `756` | `inherit` | 50s | ⚠️ 需马嵬/成都/灵武坐标 |
| 11 | `scene-11-war-witnesses` | 卷中 · 山河崩解 | `portraits` (`ensemble`) | `758` | `inherit` | 55s | ✅ 100% 就绪 |
| 12 | `scene-12-desk-suiyang` | 卷中 · 山河崩解 | `desk` | `757` | `inherit` | 75s | ✅ 现成三说（P1 补韩愈辩诬） |
| 13 | `scene-13-long-war-763` | 卷下 · 余烬新局 | `map` | `763` | `inherit` | 60s | ⚠️ 需长安/洛阳/河阳/相州坐标 |
| 14 | `scene-14-desk-yan` | 卷下 · 余烬新局 | `desk` | `763` | `inherit` | 70s | ✅ 100% 现成就绪 |
| 15 | `scene-15-two-tangs` | 卷下 · 余烬新局 | `juxtapose` (`split`) | `780` | `inherit` | 65s | ✅ 制度就绪（P1 补户口主张） |
| 16 | `scene-16-coda` | 尾声 | `juxtapose` (`coda`) | `780` | `silence` (或淡留) | 40s | ✅ 100% 就绪 |

---

### 5.2 分幕明细脚本（含真 ID 绑定与保底/满血双方案）

#### 第 1 幕 · `scene-01-cover`（`cover`）
- **标题**：《渔阳鼙鼓：安史之乱与大唐转向》
- **领衔人物 (`castIds`)**：`st-person-li-longji`、`st-person-an-lushan`、`tx-person-yang-guifei`、`st-person-guo-ziyi`、`st-person-yan-zhenqing`、`st-person-du-fu`
- **核心命题**：`开元天宝的繁华为何在四十日内土崩瓦解？乱平之后，大唐又靠什么换了一套活法？`
- **引用主张 (`claimIds`)**：`st-claim-late-an-rebellion-event`、`tx-poetry2-claim-more-changhen-ge-yuyang`
- **交互**：提供「配乐启幕 · 入第一幕」按钮；点任一领衔头像先看人物卷宗。

#### 第 2 幕 · `scene-02-empire-751`（`map` · `year: 751`）
- **主旨**：展卷先看天宝十载极盛表象下的三道裂痕：东面范阳三镇节度合一，西面高仙芝兵败怛罗斯（`tx-event-talas`），西南鲜于仲通丧师南诏（`tx-event-nanzhao-tianbao-war`），而折冲府已无兵可校。
- **政权高亮**：`cliopatria-8f74f33d4c9968fc`（唐朝 `primary`），辅显 `cliopatria-6dc1c99e37810975`（吐蕃 `rival`）、`cliopatria-b4b6a3c77b926751`（回鹘汗国）、`cliopatria-297cfc436a8191ea`（南诏 `rival`）。
- **路径与落点**：`tx-place-yingzhou` ✅、`tx-place-qiuci` ✅、`tx-place-daminggong` ✅、`st-place-fanyang`（P0 补）。人物落点：安禄山挂范阳、高仙芝挂龟兹、李隆基挂大明宫。
- **引用主张**：`tx-dianzhi-text-part03-claim-army-stop`（天宝八载停折冲府）、`tx-west2-v1-part02-claim-talas-force-tongjian`、`tx-tibet-claim-final-lmi-seven`。

#### 第 3 幕 · `scene-03-court-shift`（`portraits` · `ensemble` · `year: 737`）
- **主旨**：庙堂气象的十年暗转：张九龄罢相之后，李林甫以“兼领蕃将”筑起权相壁垒，杨国忠以聚敛与南诏战功接手朝局，君臣之间的制衡逐渐崩坏。
- **四人阵容**：`st-person-li-longji`、`tx-person-zhang-jiuling`、`tx-person-li-linfu`、`tx-person-yang-guozhong`。
- **张力连线**：张九龄 —[`conflict` 政见水火]→ 李林甫（引 `tx-kaiyuan-claim-zhang-jiuling-dismissed-counsel`）。
- **引用主张**：`tx-kaiyuan-claim-zhang-jiuling-dismissed-benji`、`tx-kaiyuan-claim-zhang-jiuling-tongjian`、`tx-kaiyuan-claim-ygz-xianyu-new`。

#### 第 4 幕 · `scene-04-fanyang-knot`（`portraits` · `duel` · `year: 754`）
- **主旨**：范阳与长安的死结：杨国忠屡言安禄山必反，安禄山则于天宝十三载亲入长安以哭诉自保，两相猜忌将“清君侧”的引信越拧越紧。
- **双雄对峙**：`st-person-an-lushan`（左 · 兼范阳平卢河东三镇） vs `tx-person-yang-guozhong`（右 · 兼剑南节度与相权）。
- **引用主张**：`st-claim-late-an-rebellion-event`、`tx-refine1b-claim-anlushan-troops`、`tx-kaiyuan-claim-ygz-zhangkuan`。

#### 第 5 幕 · `scene-05-fanyang-march`（`map` · `year: 755`）
- **主旨**：天宝十四载十一月甲子，安禄山发蕃汉兵十余万南下；十二月陷东京洛阳，次年正月僭号大燕、改元圣武；河北二十四郡望风而降，唯颜杲卿常山、颜真卿平原起兵掣肘其后。
- **动态墨线**：`st-place-fanyang` → `tk-place-luoyang`（`advance`, `zhu`）；两侧亮起常山（`tx-person-yan-gaoqing`）与平原（`st-person-yan-zhenqing`）守望落点。
- **引用主张**：`st-claim-late-an-rebellion-event`、`tx-refine1b-claim-anlushan-troops`、`tx-anshi-claim-luoyang-fall-date`、`tx-anshi-claim-luoyang-fall-yan`、`tx-geo-claim-yan-gaoqing-capture-year`。

#### 第 6 幕 · `scene-06-tongguan-gate`（`map` · `year: 756` · 与幕 5 无缝 `flyTo` 推镜接力）
- **主旨**：高仙芝、封常清退保潼关后被诬斩杀，朝廷起用老病在床的哥舒翰守关；至德元载/天宝十五载六月，兵出潼关，全军覆没于灵宝西原，长安门户洞开。
- **动态墨线**：`tk-place-luoyang` → 陕州 → `tx-place-tongguan` ✅ → `js-place-changan`（或 `tx-place-daminggong` ✅）。
- **引用主张**：`tx-anshi-claim-tongguan-battle`、`tx-anshi-claim-tongguan-capture`、`tx-anshi-claim-tongguan-retreat`。

#### 第 7 幕 · `scene-07-desk-tongguan`（`desk` · `year: 756`）
- **核心追问**：`潼关败兵之日、哥舒翰死生之时，旧史、新史与通鉴为何各执一词？`
- **案宗 1（日期之异 · 现成）**：`tx-anshi-claim-tongguan-collate-day-old`（《旧唐书·玄宗纪》作“庚寅”） vs `tx-anshi-claim-tongguan-collate-day-new`（《新唐书·玄宗纪》作“丙戌”） vs `tx-anshi-claim-tj-collate-tong-exit` + `tx-anshi-claim-tj-collate-tong-battle`（《通鉴》调和为丙戌出关、庚寅交战）。
- **案宗 2（哥舒翰之死 · 现成）**：`tx-kaiyuan-claim-gsh-death`（旧书：“遂閉翰於苑中，潛殺之”） vs `tx-kaiyuan-claim-gsh-death-new`（新书：“安慶緒以翰度河。及敗，乃殺之”）。
- **满血增强（P1）**：若完成 P1 补采，可增设“出关逼战责任”注疏或第 3 组对照。

#### 第 8 幕 · `scene-08-mawei-court`（`portraits` · `ensemble` · `year: 756`）
- **主旨**：天宝十五载六月凌晨，延秋门仓皇出奔；次马嵬驿，六军不发，杨国忠死于乱兵，高力士劝谕，玄宗于仓促之间赐死杨贵妃。
- **四人阵容**：`st-person-li-longji`、`tx-person-yang-guifei`、`tx-person-yang-guozhong`、`tx-person-gao-lishi`。
- **引用主张**：`tx-kaiyuan2-v1-part01-claim-yang-guifei-exodus`、`tx-anshi-claim-mawei-place-event`、`tx-anshi-claim-mawei-guards`、`tx-kaiyuan-claim-ygf-death`。

#### 第 9 幕 · `scene-09-desk-mawei`（`desk` · `year: 756`）
- **核心追问**：`马嵬驿的一天一夜，为何连至马嵬的日期、贵妃死法、乃至杨妻裴柔的结局都有三套说法？`
- **案宗 1（至马嵬日期三说 · 现成）**：`tx-anshi-claim-tj-collate-mawei-day-old`（《旧唐书》“丙辰”） vs `tx-anshi-claim-tj-collate-mawei-day-new`（《新唐书》“丁酉”） vs `tx-anshi-claim-tj-collate-mawei-day-tj`（《通鉴》“丙申”）。
- **案宗 2（裴柔结局两说 · 现成）**：`tx-kaiyuan-claim-ygz-wife-old`（《旧唐书》“皆自剄死”） vs `tx-kaiyuan-claim-ygz-wife-new`（《新唐书》“同奔陳倉，為追兵所斬”）。
- **满血增强（P1）**：完成 P1 补采后，替换或增补为“太子李亨/陈玄礼是否预谋兵变”高思辨案宗。

#### 第 10 幕 · `scene-10-two-roads`（`map` · `year: 756`）
- **主旨**：马嵬驿父子分道：玄宗南入剑阁幸成都，皇太子李亨北上朔方，七月甲子于灵武即位、遥尊上皇、改元至德——大唐权力中枢在逃亡途中完成交接。
- **双线反向墨线**：`tx-place-mawei` → `tk-place-chengdu`（玄宗南行）；`tx-place-mawei` → `st-place-lingwu`（肃宗北上）。
- **引用主张**：`st-claim-late-li-longji-to-li-heng`、`tx-anshi-claim-lingwu-accession`、`tx-anshi-claim-lingwu-era`、`tx-anshi-claim-lingwu-report`。

#### 第 11 幕 · `scene-11-war-witnesses`（`portraits` · `ensemble` · `year: 758`）
- **主旨**：战火中的文人与忠臣：颜杲卿骂贼不屈而门户倾覆，颜真卿于乾元元年九月泪写《祭侄文稿》；王维被囚洛阳凝碧池，杜甫陷贼中写出《春望》并冒死奔赴凤翔。
- **四人阵容**：`st-person-yan-zhenqing`（关联 `tx-work-jizhi-wengao`）、`tx-person-yan-gaoqing`、`st-person-du-fu`、`tx-person-wang-wei`。
- **引用主张**：`tx-arts2-v1-part02-claim-jizhi-gaoqing`、`tx-arts-claim-jizhi-wengao-record`、`st-claim-late-fig-du-fu-shiyi`、`tx-poetry12-v1-part01-claim-wangwei-nining`。

#### 第 12 幕 · `scene-12-desk-suiyang`（`desk` · `year: 757`）
- **核心追问**：`睢阳十月孤城，为何成为唐代史论争执最烈的一座道德与军事谜题？`
- **案宗 1（孤城食人数字 · 现成）**：`tx-anshi-claim-suiyang-collate-population-old`（《旧唐书》“二三萬”） vs `tx-anshi-claim-suiyang-collate-population-new`（《新唐书》“三萬”） + `tx-anshi-claim-suiyang-collate-starvation`（“士日賦米一勺，龁樹皮、煮紙而食”）。
- **案宗 2（许远之死三说 · 现成）**：`tx-anshi2-v1-part01-claim-xuyuan-death-benji`（《旧唐书·肃宗纪》城陷当日被尹子奇害） vs `tx-anshi-claim-xu-yuan-death`（《旧唐书·许远传》安庆绪败走时严庄害之） vs `tx-anshi-claim-cross-xu-yuan-death-new`（《新唐书·张巡传》送洛阳至偃师不屈死）。
- **满血增强（P1）**：补入韩愈《张中丞传后叙》为许远辩诬段（保底版可先引库内现成《全唐文》兵数 `tx-anshi2-v1-part02-claim-suiyang-hanyu-troops`）。

#### 第 13 幕 · `scene-13-long-war-763`（`map` · `year: 763`）
- **主旨**：借回鹘兵收复两京、九节度相州六十万之溃、李光弼河阳转战、史朝义败亡于幽州；然而广德元年河朔三镇既立，同年十月吐蕃乘虚入长安十五日——Cliopatria 疆域图上，唐朝西界自 757 年起已骤缩回河西以东。
- **政权对比**：高亮 `cliopatria-8f74f33d4c9968fc`（唐朝 `primary`）、`cliopatria-6dc1c99e37810975`（吐蕃 `rival`）、`cliopatria-b4b6a3c77b926751`（回鹘汗国 `ally`）。
- **引用主张**：`tx-anshi-claim-capitals-collate-coalition`、`tx-anshi-claim-xiang-battle`、`tx-anshi-claim-tibet-enter`、`tx-fanzhen-claim-heshuo-sanzhen-initial`。

#### 第 14 幕 · `scene-14-desk-yan`（`desk` · `year: 763`）
- **核心追问**：`看似势如破竹的“大燕”，为何从安禄山到史朝义三代内弑自溃？连它的年号与末主死状，史书都未能对齐。`
- **案宗 1（安庆绪改元三说 · 现成）**：`tx-refine3-v1-part02-claim-qingxu-tiancheng`（《通鉴》“改元天成”） vs `tx-refine3-v1-part02-claim-qingxu-tianhe`（《新唐书》“改元天和”） vs `tx-refine3-v1-part02-claim-qingxu-zhicheng`（《考异》引《蓟门纪乱》“至成”）。
- **案宗 2（史朝义终局两说 · 现成）**：`tx-refine2-claim-shi-chaoyi-death-old`（《旧唐书》“李懷仙于莫州生擒之”） vs `tx-refine2-claim-shi-chaoyi-death-new`（《新唐书》“自漁陽回止幽州，縊死醫巫閭祠下”）。

#### 第 15 幕 · `scene-15-two-tangs`（`juxtapose` · `mode: "split"` · `year: 780`）
- **主旨**：战后的大唐不是“恢复了旧日大唐”，而是被逼着换了一整套活法。
- **左栏（开元天宝 · 盛世结构）**：版图西极葱岭（`73.1°E`）、府兵制与折冲府（`tx-dianzhi-text-part03-claim-army-count`）、均田与租庸调（`tx-institution-zuyongdiao`）、开元二十八年计帐 `841.28` 万户（`tx-refine1a-claim-tang-households`）。
- **右栏（广德建中 · 战后新局）**：版图东退（`100.92°E`）、河朔三镇与外重内轻（`tx-institution-jiedushi`）、枢密使与神策中尉典禁军（`tx-institution-shumi`）、刘晏榷盐财源（`tx-institution-queyan`）、杨炎建中元年两税法（`tx-dianzhi-text-part04-claim-tax-conversion`）及 P1 战后户口。
- **代表人物**：左栏李隆基/张九龄/姚崇；右栏郭子仪/田承嗣/刘晏/杨炎。

#### 第 16 幕 · `scene-16-coda`（`juxtapose` · `mode: "coda"` · `year: 780`）
- **主旨**：八年乱离之后，元和《长恨歌》仍在坊间传唱，而帝国的筋骨已永久改变。
- **延伸入口 (`nextLinks`)**：
  1. 带着 `755` 年回到历史地图，查看天宝十四载全境政权与 125 个州道区划；
  2. 进入唐代「异说」透镜（`755–763`），浏览全部 237 条两《唐书》并列考据；
  3. 跳转至《唐朝》与《节度使》《两税法》卷宗；
  4. 跳转「文明 · 服饰专题」，看盛唐胡风与晚唐仪制变迁。

---

### 5.3 契约对齐样例（第 7 幕 `DeskScene` JSON 片段）

以下片段全部使用库内实查真 ID，可直接作为 E5 编写参考：

```json
{
  "id": "scene-07-desk-tongguan",
  "kind": "desk",
  "act": "卷中 · 山河崩解",
  "label": "第七幕",
  "title": "潼关败日与哥舒翰之死",
  "year": 756,
  "yearLabel": "天宝十五载六月（756）",
  "lead": "关门一破，长安失守。然而灵宝西原到底是哪一日交锋、哥舒翰究竟死于何人之手，两《唐书》与《资治通鉴》各有交代。",
  "text": "潼关之败是安史战局从相持跌入溃散的转折点。朝廷在急促催战中失去了最后的关中屏障，大军溃败后，主帅哥舒翰在关门内被部将执送洛阳。不过在纪日干支与哥舒翰的最终死地上，后人读到的并非同一份笔录。",
  "focusId": "tx-event-tongguan-fall",
  "objectIds": ["tx-event-tongguan-fall", "tx-person-geshu-han", "tx-place-tongguan"],
  "claimIds": [
    "tx-anshi-claim-tongguan-collate-day-old",
    "tx-anshi-claim-tongguan-collate-day-new",
    "tx-anshi-claim-tj-collate-tong-exit",
    "tx-anshi-claim-tj-collate-tong-battle",
    "tx-kaiyuan-claim-gsh-death",
    "tx-kaiyuan-claim-gsh-death-new"
  ],
  "question": "同写天宝十五载六月的潼关之败，各书为何连战日与主帅死地都记不到一处？",
  "cases": [
    {
      "id": "case-tongguan-day",
      "label": "其一 · 灵宝西原战日之异",
      "entries": [
        {
          "id": "entry-day-old",
          "claimId": "tx-anshi-claim-tongguan-collate-day-old",
          "stanceLabel": "《旧唐书 · 玄宗纪下》",
          "sourceMeta": "后晋刘昫等撰 · 卷九",
          "highlightSpans": ["庚寅", "與賊將崔乾祐戰於靈寶西原"],
          "gloss": "旧唐书本纪将交战直接系于六月庚寅日，未单列出关之日。"
        },
        {
          "id": "entry-day-new",
          "claimId": "tx-anshi-claim-tongguan-collate-day-new",
          "stanceLabel": "《新唐书 · 玄宗纪》",
          "sourceMeta": "北宋欧阳修等撰 · 卷五",
          "highlightSpans": ["丙戌", "戰于靈寶西原"],
          "gloss": "新唐书本纪记为丙戌日交战，较旧唐书早了四日。"
        },
        {
          "id": "entry-day-tongjian",
          "claimId": "tx-anshi-claim-tj-collate-tong-battle",
          "stanceLabel": "《资治通鉴 · 唐纪三十四》",
          "sourceMeta": "北宋司马光编撰 · 卷二百一十八",
          "highlightSpans": ["庚寅"],
          "gloss": "通鉴将丙戌系为哥舒翰“引兵出关”之日，四日后的庚寅方与崔乾祐交战，借时间差弥合了两书干支之歧。"
        }
      ]
    },
    {
      "id": "case-geshu-death",
      "label": "其二 · 哥舒翰死地与死时之异",
      "entries": [
        {
          "id": "entry-gsh-old",
          "claimId": "tx-kaiyuan-claim-gsh-death",
          "stanceLabel": "《旧唐书 · 哥舒翰传》",
          "sourceMeta": "后晋 · 卷一百四",
          "highlightSpans": ["閉翰於苑中，潛殺之"],
          "gloss": "旧传称哥舒翰被执至洛阳后，安禄山招降诸将不果，遂于禁苑秘密杀之，未等到安庆绪北逃。"
        },
        {
          "id": "entry-gsh-new",
          "claimId": "tx-kaiyuan-claim-gsh-death-new",
          "stanceLabel": "《新唐书 · 哥舒翰传》",
          "sourceMeta": "北宋 · 卷一百三十五",
          "highlightSpans": ["安慶緒以翰度河。及敗，乃殺之"],
          "gloss": "新传将其死期推后至至德二载东京收复之后，称安庆绪渡河北走失败时方才杀害。"
        }
      ]
    }
  ],
  "witnessIds": ["tx-person-geshu-han", "tx-person-gao-shi"],
  "verdictPolicy": "parallel_only"
}
```
