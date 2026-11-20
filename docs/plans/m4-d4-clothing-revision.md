# M4 · D4 服饰专题改版：补充采集说明（交 GPT）

> 状态：**已完成并合并**（PR #80、#83—#88）。
> 制定：2026-11-10 · Claude。接 `m4-d3-clothing.md`；字段见 SCHEMA.md“专题树”“图片”两段，采集做法、句式、许可规则与 D3 相同，本文只写这一轮不同的地方。

## 1 为什么改

服饰专题上线后读起来松散，看不出衣服怎样变：

- 35 个节点只有 6 条连线，26 个节点谁也不连。
- 顺读的主干把形制、等级制度、政治事件轮着排，每一步都在换话题。
- 例证集中在清代：入库带图的实物 63 件，清代 39 件；补服挂了 30 件，圆领袍衫、胡服、幞头、品色服、裤褶等 21 个节点一件也没有。
- 现有图片多是补子、织物残片这类单件，几乎没有“人穿着衣服”的样子。

改版方向：主线只讲**身上的样子**，每个时代都要有看得清衣服结构的人物图像；列的含义固定；织造一列本轮不动。

## 2 改版后的树（草稿）

列与节点由 Claude 排定，下面只为说明这一轮要补什么。“新建”的对象由 GPT 建，其余是库里已有的对象。

| 列 | 含义 | 节点（按时间） |
| --- | --- | --- |
| 0 | 衣（主干） | 上衣下裳 `cl-culture-yishang` → 深衣 `cl-culture-shenyi` → 袍服 `cl-culture-paofu` → 圆领袍衫 `cl-culture-yuanlingpao`（北朝、唐、宋、明各有例证）→ 袍褂（清，新建） |
| 1 | 自北方来 | 裤 `cl-culture-ku` → 裤褶 `cl-culture-kuzhe` → 胡服 `cl-culture-hufu`（汇入圆领袍衫）；辽国服与汉服并行 `cl-institution-liao-dual-dress`、质孙服 `cl-institution-zhisun`、辫线袄 `cl-culture-bianxianao`、曳撒（明，新建） |
| 2 | 女子衣着 | 裙襦 `cl-culture-qunru` → 唐代妇人胡服男装 `cl-culture-tang-women-hufu` → 褙子（宋，新建）→ 袄裙（明，新建）→ 旗装 `cl-culture-qizhuang` |
| 3 | 首服与发式 | 冠礼 `cl-institution-guanli` → 进贤冠 `cl-culture-jinxianguan`、武冠 `cl-culture-wuguan` → 巾帻 `cl-culture-jinze` → 幞头 `cl-culture-futou` → 乌纱帽 `cl-culture-wushamao` → 清代顶戴 `cl-institution-qing-dingdai`；辫发（新建） |
| 4 | 服制 | 冕服 `cl-institution-mianfu`（十二章并入）→ 品色服 `cl-institution-pinse`（鱼袋、带銙并入）→ 补服 `cl-institution-bufu` → 清代朝服 `cl-institution-qing-chaofu`（朝珠并入） |
| — | 转折 | 胡服骑射 `cl-event-hufu-qishe`、孝文帝改服 `cl-event-xiaowen-clothing`、复衣冠如唐制 `cl-event-hongwu-restore`、剃发易服 `cl-event-tifa-yifu` |

蚕丝、织锦、缂丝、棉布、《天工开物》与纹样各节点本轮不采新资料。

## 3 交给 GPT：按清单入库（2026-11-10 改）

首批（PR #80）做得规矩，但只回来 23 件、连上 2 条线。原因在原来的说明：每张图要同时满足全身、许可、著录写明衣着三项；候选多是许可不明的国内馆藏；连线要研究明说而指定的书读不到。这一版把难的部分收回 Claude 手里，GPT 只做入库。原第 3 节的形制要素、演变连线、通行年代三项暂停，已交的资料保留。

### 3.1 做什么

照 `m4-d4-clothing-figures-list.md` 的清单，把每一件收成图像对象。清单已具体到馆藏号，许可在检索时确认过。

每件只要四样：

1. **对象**：`type: artifact`，名称用平实的中文（如“西汉彩绘女立俑”），`externalIds` 记馆藏号与馆方对象编号，`validTime` 照馆方年代。有出土地著录的加足迹，没有的不加。
2. **一条著录主张**：照馆方页面写明是什么、年代、材质、藏处与馆藏号。馆方说明里提到衣着的，把要点并进这一句或另写一条；没提的不补，**不必为了衣着另找出处，也不自己看图描述**。
3. **图片**：一张主图，另可加至多两张其他角度或细部（馆方有就取）。说明与许可照 D3 的写法。
4. **批次记录**：来源页、取图地址、许可原文。

不做的：

- **不建例见关系。** 一件图像归到哪个节点由 Claude 看图判定，记为整理判断并注明方法，随专题改版一起入库。
- 不建演变、影响关系，不补 `validTime` 给形制对象，不写形制要素。
- 清单里馆方页面打不开、图不是公有领域、或实物与题名对不上的，跳过并写进交接清单，不找替代。

### 3.2 取图

- 大都会：`https://collectionapi.metmuseum.org/public/collection/v1/objects/{objectID}`，objectID 即清单链接末尾的数字；取 `isPublicDomain: true` 的 `primaryImage` 与 `additionalImages`。旧的检索接口已停用，网页会限流，不要抓网页。
- 克利夫兰：`https://openaccess-api.clevelandart.org/api/artworks/{馆藏号}`，取 `images.print` 或 `images.full`。
- 芝加哥：`https://api.artic.edu/api/v1/artworks/{id}`，图片 `https://www.artic.edu/iiif/2/{image_id}/full/1686,/0/default.jpg`，须 `is_public_domain: true`。
- 明尼阿波利斯：`https://search.artsmia.org/id/{id}`，`rights_type` 为 Public Domain 才收。
- 维基共享资源：会限流，请求放慢；清单末尾列了已确认的文件名和还没着落的名作。

### 3.3 一批一个时期

清单分六批：先秦两汉、魏晋南北朝隋、唐、宋辽金元、明、清。**一批一个 PR**，按这个次序交；每批一个资料包 `data/knowledge/clothing-figures-<时期>.json`，id 前缀沿用 `cl-fg-`，图片存 `media/clothing/`。清单之外自己遇到合适的同类图像可以加收，规则相同。

## 4 交接清单

每个 PR 的说明里附：

1. 本批清单里已入库的件数、跳过的件数与每件的原因；
2. 清单之外加收的件（名称、藏处、馆藏号）；
3. 图片张数与总大小；
4. 馆方说明里写到衣着的有哪几件。

导入校验必须通过：`npm run import:knowledge` 与 `npm run check`。
