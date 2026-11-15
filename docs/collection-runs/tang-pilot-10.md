# 唐代十人试采交接

本次以 NAS 正式 SQLite 的只读快照（contentRevision 6，2026-11-15 18:41:04，Asia/Shanghai）为基线，使用 gpt-6.1-terra、medium 阅读两《唐书》固定修订。试采结束后，经用户明确要求，已于 2026-11-15 21:11:28（Asia/Shanghai）通过主应用正式入库，contentRevision 更新为 7，详见[入库收据](../../data/knowledge-candidates/tang-pilot-10.import.json)。费用和 token 未测，不能据此计算成本。采集批次为 `tx-founding2-pilot10-v1`；完整文本与检查报告保留在 `.local/collection/tang-pilot-10/`。

统计以史书等 `sourceType=text` 的人物主张为准，排除 CBDB 等 dataset；时间按主张 `validTime` 或 `value.time` 有明确年份计算。关系数包含基线和本批以该人物为任一端的关系。候选有 37 条新主张、44 条新证据、1 条亲属关系，另给 7 条已有主张补 `validTime`；候选没有新增对象、来源、版本或概述。

| 人物 | 原有史书主张 | 新增 | 合计 | 带年史书主张 原有→补后 | 关系 原有→补后 | 本次新增示例 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 长孙无忌 | 8 | 4 | 12 | 0→5 | 4→4 | 司空、司徒、监修国史、追复官爵 |
| 李勣 | 7 | 4 | 11 | 0→4 | 6→6 | 讨辅公祏、封英国公、太常卿、司空 |
| 李孝恭 | 7 | 4 | 11 | 0→4 | 3→3 | 信州总管、襄州行台、进军九江、去世 |
| 侯君集 | 7 | 3 | 10 | 0→4 | 3→3 | 鄯州建议、陈州刺史、吏部尚书 |
| 褚遂良 | 8 | 3 | 11 | 0→4 | 2→2 | 黄门侍郎、检校大理卿、吏部尚书与监修国史 |
| 虞世南 | 6 | 5 | 11 | 0→4 | 1→1 | 秘书监、进封、灾后议论、致仕、文集 |
| 马周 | 5 | 5 | 10 | 0→5 | 1→1 | 为常何陈事、监察御史、中书舍人、中书令、去世 |
| 长孙皇后 | 8 | 2 | 10 | 0→4 | 2→3 | 崩于立政殿、改上尊号；新连承乾母子关系 |
| 李建成 | 8 | 3 | 11 | 0→4 | 3→3 | 讨祝山海、讨刘仚成、追赠皇太子 |
| 李承乾 | 8 | 4 | 12 | 0→3 | 1→2 | 封恒山王／常山郡王异文、字高明、文德皇后生承乾 |

例：旧书记马周“六年，授監察御史”（[卷七十四固定修订](https://zh.wikisource.org/w/index.php?oldid=2428100)）；新书记虞世南“貞觀八年，進封縣公”（[卷一百二固定修订](https://zh.wikisource.org/w/index.php?oldid=5042944)）。李孝恭征讨事见[旧书卷六十](https://zh.wikisource.org/w/index.php?oldid=2612199)和[新书卷七十八](https://zh.wikisource.org/w/index.php?oldid=7905252)。

逐人对勘（卷号链接见下，段号为缓存原段号；“相符”仅指表中事项）：

| 人物 | 旧书本传 | 新书本传 | 对照 |
| --- | --- | --- | --- |
| 长孙无忌 | 卷六十五 p000011 “冊拜司空” | 卷一百五 p000006 “進冊司空” | 均记拜司空 |
| 李勣 | 卷六十七 p000023 “曹州離狐人也” | 卷九十三 p000024 “曹州離狐人” | 籍贯相符 |
| 李孝恭 | 卷六十 p000027 “授信州總管” | 卷七十八 p000047 “拜信州總管” | 均记任信州总管 |
| 侯君集 | 卷六十九 p000003 “遷兵部尚書” | 卷九十四 p000004 “遷兵部尚書” | 贞观四年迁兵部尚书相符 |
| 褚遂良 | 卷八十 p000002 “散騎常侍亮之子” | 卷一百五 p000025 “通直散騎常侍亮子” | 均记为褚亮子 |
| 虞世南 | 卷七十二 p000004 “恐有冤獄，宜省繫囚” | 卷一百二 p000019 “恐有冤獄枉系，宜省錄累囚” | 均记灾后建议审察囚徒 |
| 马周 | 卷七十四 p000011 “六年，授監察御史” | 卷九十八 p000029 “明年，拜監察御史” | 接贞观五年，均记次年任监察御史 |
| 长孙皇后 | 卷五十一 p000011 “九年，冊拜皇太子妃” | 卷七十六 p000013 “尋為皇太子妃” | 均记册为太子妃；旧书有纪年 |
| 李建成 | 卷六十四 p000003 “率將軍桑顯和進擊山海” | 卷七十九 p000008 “率將軍桑顯和擊司竹群盜” | 均记征讨司竹，旧书明确祝山海 |
| 李承乾 | 卷七十六 p000006 “武德三年，封恆山王” | 卷八十 p000005 “武德三年，始王常山郡” | 爵号字样不同，两条各标 disputed，不裁定原因 |

长孙无忌玄武门同行者的郑仁泰／郑仁恭、长孙皇后籍贯长安／河南洛阳及《女则》十卷／十篇，基线已各保留两书的独立记载，本批不再重复；李承乾之死，基线已有旧书本传贞观十九年与本纪贞观十八年十二月两说，本批只给本传说补年，不对本纪十二月强行换算。李建成传中新旧书记玄武门东宫、齐府兵数分别为二千和三千，涉及事件军数而非本次人物补深，未新建主张，供后续核对。

旧主张补时间的 ID：`tx-founding-claim-rich-zswj-shangshu`、`tx-founding-claim-rich-hjj-bingbu`、`tx-founding-claim-rich-csl-qiju`、`tx-founding-claim-rich-zshh-crown`、`tx-founding-claim-rich-zshh-qin`、`tx-founding-claim-a-ljc-taizi`、`tx-founding-claim-rich-lcq-death-chuan`。这些记录在候选检查中显示为 7 条冲突，含义是相同 ID 的内容与基线不同，正式导入前必须比较选择；原 statement、qualifiers 和旧证据不变。

《旧唐书》阅读卷次及固定修订：[五十一](https://zh.wikisource.org/w/index.php?oldid=2646536)、[六十](https://zh.wikisource.org/w/index.php?oldid=2612199)、[六十四](https://zh.wikisource.org/w/index.php?oldid=2573897)、[六十五](https://zh.wikisource.org/w/index.php?oldid=1768276)、[六十七](https://zh.wikisource.org/w/index.php?oldid=2296327)、[六十九](https://zh.wikisource.org/w/index.php?oldid=2610556)、[七十二](https://zh.wikisource.org/w/index.php?oldid=2588719)、[七十四](https://zh.wikisource.org/w/index.php?oldid=2428100)、[七十六](https://zh.wikisource.org/w/index.php?oldid=2606315)、[八十](https://zh.wikisource.org/w/index.php?oldid=2588763)。

《新唐书》：[七十六](https://zh.wikisource.org/w/index.php?oldid=2574495)、[七十八](https://zh.wikisource.org/w/index.php?oldid=7905252)、[七十九](https://zh.wikisource.org/w/index.php?oldid=2611199)、[八十](https://zh.wikisource.org/w/index.php?oldid=2606300)、[九十三](https://zh.wikisource.org/w/index.php?oldid=2175677)、[九十四](https://zh.wikisource.org/w/index.php?oldid=2693689)、[九十八](https://zh.wikisource.org/w/index.php?oldid=2693694)、[一百二](https://zh.wikisource.org/w/index.php?oldid=5042944)、[一百五](https://zh.wikisource.org/w/index.php?oldid=1313076)。各原始修订哈希和节点记录见同批 run.json。

缺口：李承乾只有三条史书主张带年，其中两条为同一封爵的异文，未为数量目标重复已有废黜和改封主张，也没有从不含纪年的旧引句或定位强补时间；本纪十二月的公历换算未核朔闰表。对勘中尚有未系统覆盖的迁官、言论和异说，不能以达到条数目标视为穷尽本传。候选的引用图与缓存段落引句已用 `scripts.collect.check` 检查，不能替代逐条史义审查或正式库导入验证。

过程纠错：执行者曾误以为基线李孝恭的一条新书证据误指卷九十三；复核后该证据明确引用《李靖传》，不是把它标成李孝恭传，故撤回误判，未修改旧证据。这是本次模型试采的实际失误记录。

## 父侧验收

子 agent 完成后，父侧独立重跑原文检查，44 条新引句及其版本通过核对，最长引句 28 字；检查了 41 条带年记载的年号锚点及序数计算，并确认相对纪年的原文保留和转换说明。7 条旧主张的业务变化仅为 validTime，旧 statement、qualifiers 和证据未改。另抽查了语义、结构化属性、两书异文和母子关系；这不代表对所有原文做了穷尽的独立考据。

以同一 NAS 快照在本地建立隔离库，用现有主应用的 prepare_package / build_preview 实际预检：82 条新增记录（37 主张、44 证据、1 关系）、7 条时间修订冲突、10 个关联对象更新；默认保留及选择这 7 项修订的两种预览均无引用问题。预检未向正式数据库写入。npm run check、npm run build 和 git diff --check 通过。

本次 JSON workflow 由指定模型的 agent 执行，各确定性节点调用既有脚本。中间原文、草稿与结果可复用；该配置不是新增的通用 workflow 调度程序。相同模型保持 medium 完成了提取与返修，父侧提供了三轮语义审查反馈；详细修正记录见 run.json。

## 后续正式入库

主应用导入任务 `3db2d268-9ffb-48fb-a415-01e059a7372b` 已 committed，操作者 zehb。实际新增 82 条记录，更新 17 条：37 条新主张、44 条新证据、1 条新关系，以及 7 条旧主张补时间、10 个对象反向关联更新；未跳过记录。82/17 是数据库记录数，不是新增人物数。

已逐人从正式卷宗和关系接口读回，合计 109 条史书主张、41 条带年史书主张；外网浏览器打开李孝恭卷宗已显示“卒 640 年”，无 JS 异常。正式库对象仍为 9,335 个。后续采集必须以导入后的正式数据为基线，不再重导本包或仅据 Git 中旧资料判断缺项。
