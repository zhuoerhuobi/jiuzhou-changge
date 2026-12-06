# 特展（Exhibition）板块重构方案

> 状态：**草案 / 前期方案（2026-12-06）**
>
> 关联文档：[安史之乱旗舰特展摸底与分幕脚本大纲](exhibition-an-shi-rebellion.md)
>
> 本文档依据 2026-12-06 架构访谈共识编写，用于指导「导览（Tour）」板块的彻底废弃与「特展（Exhibition）」板块的工程落地。在对应阶段合入主干前，本文档不代表已实现能力。

---

## 1. 定位、原则与板块边界

原「导览（Tour）」停留在地图左上角 400px 浮层里的步进卡片，既无法发挥 1,615 张分朝代人物画像的艺术表现力，也难以承载两《唐书》《资治通鉴》等典籍并置对质的思辨密度。本次重构彻底废弃 `Tour` 模型与界面，在其位置上建立全新的 **「特展（Exhibition）」** 板块：进入书口「特展」后先入独立的刻本画廊式 **「特展大厅」** 选剧，入剧后转为 **刻本宣纸长卷风（`#f6f0e2` 明亮纸面基调）多景别全屏沉浸剧场**。

### 1.1 六大板块分工矩阵

| 板块 | 核心回答 | 呈现形态 | 与「特展」的关系 |
| --- | --- | --- | --- |
| 地图 | 在哪里，如何分治 | 政权疆域、内部区划、地点印记与年份切换 | 特展的「舆图运镜景」直接复用 `HistoryMap.tsx` 引擎并叠加舞台增强 |
| 年表 | 何时发生 | 并立政权、事件与时间区间 | 特展每幕设置年份与焦点，退出特展后可带着当前年份回到地图或年表 |
| 人物 | 谁与谁有联系 | 朝代画像墙与卷宗关系栏 | 特展「人物群像/对峙景」与地图人物落点直接复用 `/portraits/{id}.webp` 资产 |
| 异说 | 凭什么这样说、何处存疑 | 按时期并列展示的争议主张 | 特展「史料案桌景」将库内 `certainty="disputed"` 主张编排为可翻牌对质的案桌 |
| 文明 | 一种文明现象怎样跨朝代演进 | 专题树与专题文章（器物、服饰、文字、制度、生活谱系） | 与特展严格分工，可通过 `topicId` 双向挂接但不重叠 |
| **特展** | **历史现场如何展开、人如何抉择、史书为何各执一词** | **独立特展大厅 + 5 景别手控翻幕沉浸剧场** | **全站艺术性、趣味性与思辨性的最高集成入口** |

### 1.2 「特展」与「文明」的明确边界

- **「特展」** 聚焦 **有起承转合的叙事现场与历史局势**：重大时代转折、人物群像与双雄交锋、历史悬案的史料对质，以及跨朝代的历史局势与政治地理抉择（例如《定都长安与洛阳的千年拉锯》）。
- **「文明」** 聚焦 **器物、生活、制度与文化本身的演进谱系**：分叉合流、材质形制、博物展陈与专题研究。等「文明」后续改版后，可为具体专题挂载延伸特展，互相导流。

### 1.3 入口收敛与产品红线

- **入口收敛**：本期仅做独立 **「特展大厅」**（由书口「特展」与底部移动导航「特展」进入），**不动现有扉页整体布局，也不改动常规卷宗结构**。仅因底层彻底废弃 `Tour`，`apps/web/src/features/shell/Cover.tsx` 原第 179–188 行 `cover-doors` 槽位中的 `tours` 须最小替换为 `exhibitions`（标签改写为「特展」），避免前端类型断链。
- **产品红线**：
  1. 不做架空历史推演、角色扮演、古人对话、强制过关式答题闯关。
  2. 不做黑色或深色电影院面板，严格保持纸墨朱赭的刻本宣纸长卷美学。
  3. 界面不写免责声明；史料层（`objectId` / `claimId` / `evidenceId`）保持 100% 可追溯，艺术层（画像、运镜、配乐）不冒充史料原文。
  4. 空间缺失不补造坐标或疆域；年份严禁公元 0 年。
  5. 浏览零在线大模型调用，所有剧本均为经机械校验与史料核查的确定性策展包。

---

## 2. 四类常设策展体裁

| 体裁标识 | 中文名称 | 核心抓手 | 5 景别推荐配比 | 建议规模 |
| --- | --- | --- | --- | --- |
| `turning_point` | 大事件 / 时代转折纪行 | 舆图大运镜、疆域变化、政局多方牵动与前后对比 | `cover`(1) + `map`(4–6) + `portraits`(2–4) + `desk`(2–4) + `juxtapose`(2) | 12–18 幕，单幕 120–240 字 |
| `figures` | 人物群像与双雄志 | 分朝代人物画像同台、关系张力、命运交错与原典引句 | `cover`(1) + `portraits`(5–7) + `map`(2–3) + `desk`(1–2) + `juxtapose`(1–2) | 10–15 幕，单幕 120–220 字 |
| `inquiry` | 历史悬案与异说录 | 小切口深挖，主打「史料案桌」原典翻牌对质 | `cover`(1) + `desk`(4–6) + `portraits`(2–3) + `map`(1–2) + `juxtapose`(1) | 8–12 幕，单幕 140–260 字 |
| `comparison` | 跨朝代历史局势命题对照 | 打破断代，将不同朝代面对同类困局的抉择并置照镜 | `cover`(1) + `juxtapose`(3–5) + `map`(2–3) + `portraits`(2–3) + `desk`(1–2) | 10–14 幕，单幕 140–240 字 |

所有四类体裁共用同一套 5 景别剧场引擎，前端不按体裁分叉页面代码。

---

## 3. 领域模型、数据契约与 SQLite 迁移

后端模型遵循 `apps/api/jiuzhou_api/domain.py` 现有规范：全部继承 `Contract`（Pydantic v2 `alias_generator=to_camel`, `populate_by_name=True`, `extra="forbid"`, `allow_inf_nan=False`），顶层实体 `Exhibition` 继承 `Record`。

### 3.1 枚举、主题与音频辅助模型

```python
ExhibitionGenre = Literal["turning_point", "figures", "inquiry", "comparison"]


class DynastyTheme(Contract):
    """剧场视觉点缀色与纹样主题。只调点缀色与版框气质，底色保持宣纸明亮基调。"""

    era_key: str = Field(min_length=1)         # 例如 "tang", "late-yuan-early-ming"
    accent: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    accent_soft: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    paper_tint: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    seal_text: str = Field(min_length=1, max_length=6)
    motif: Literal["tang-scroll", "ming-woodcut", "qing-court", "ink-stele", "plain"] = "plain"


class AudioTrack(Contract):
    """特展配套氛围配乐，资源经 Nginx /audio/ 映射。"""

    id: Identifier
    title: str = Field(min_length=1)
    file: str = Field(pattern=r"^audio/[a-z0-9][a-z0-9/_-]*\.(mp3|ogg|opus|m4a)$")
    mood: str = Field(min_length=1)
    loop: bool = True
    default_volume: float = Field(default=0.35, ge=0.0, le=1.0)
    attribution: str = Field(min_length=1)
    license: str = Field(min_length=1)


class SceneAudioCue(Contract):
    mode: Literal["inherit", "play", "silence"] = "inherit"
    track_id: Identifier | None = None
    fade_ms: int = Field(default=1200, ge=0, le=5000)

    @model_validator(mode="after")
    def check_track(self) -> Self:
        if self.mode == "play" and not self.track_id:
            raise ValueError("play audio cue requires track_id")
        return self
```

### 3.2 五种景别（Discriminated Union）

```python
class SceneBase(Contract):
    id: Identifier
    act: str | None = None                     # 分卷名称，如 "序幕" / "卷上 · 盛极而暗"
    label: str | None = None                   # 幕次短签，如 "第一幕"
    title: str = Field(min_length=1)
    year: int | None = None                    # 页面纪年：公元前为负数，禁 0
    year_label: str | None = None              # 呈现纪年，如 "天宝十四载十一月（755）"
    lead: str | None = None                    # 一句话引语或纲领
    text: str = Field(min_length=1)            # 整理文字，严守白话史论规范
    focus_id: Identifier | None = None
    object_ids: list[Identifier] = Field(min_length=1)
    claim_ids: list[Identifier] = Field(min_length=1)
    audio_cue: SceneAudioCue | None = None
    reading_seconds: int | None = Field(default=None, ge=10, le=600)

    @model_validator(mode="after")
    def check_year(self) -> Self:
        check_page_year(self.year)
        return self
```

#### 景别 1：`CoverScene` (`kind = "cover"`)

```python
class CoverScene(SceneBase):
    kind: Literal["cover"] = "cover"
    kicker: str = Field(min_length=1)          # 题签短语，如 "特展 · 盛唐之折"
    subtitle: str = Field(min_length=1)
    question: str = Field(min_length=1)        # 全剧核心思辨命题
    seal_chars: list[str] = Field(min_length=2, max_length=4)
    hero_media: str | None = Field(
        default=None, pattern=r"^(media|portraits)/[a-z0-9][a-z0-9/_-]*\.webp$"
    )
    cast_ids: list[Identifier] = Field(default_factory=list)   # 领衔人物 ID
    reading_minutes: int = Field(ge=1, le=120)
    sources_note: str = Field(min_length=1)    # 所据主要典籍范围说明
```

#### 景别 2：`MapScene` (`kind = "map"`)

```python
class MapCameraSpec(Contract):
    bounds: tuple[float, float, float, float] | None = None    # [west, south, east, north]
    center: tuple[float, float] | None = None                  # [lng, lat]
    zoom: float | None = Field(default=None, ge=2.0, le=10.0)
    max_zoom: float | None = Field(default=None, ge=2.0, le=10.0)

    @model_validator(mode="after")
    def check_target(self) -> Self:
        if self.bounds is None and (self.center is None or self.zoom is None):
            raise ValueError("MapCameraSpec requires either bounds or center+zoom")
        return self


class HighlightPolity(Contract):
    object_id: Identifier
    role: Literal["primary", "ally", "rival"] = "primary"
    color_override: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")


class MapRoute(Contract):
    """动态墨线路径：所有路点必须严格引用带 footprint 坐标的库内对象，严禁裸经纬度。"""

    id: Identifier
    label: str = Field(min_length=1)
    waypoints: list[Identifier] = Field(min_length=2)
    curve: Literal["straight", "arc_left", "arc_right"] = "arc_right"
    approximate: bool = True
    style: Literal["advance", "retreat", "expedition", "envoy"] = "advance"
    color_role: Literal["zhu", "ink", "ochre", "polity"] = "zhu"
    order: int = Field(default=1, ge=1)
    claim_ids: list[Identifier] = Field(min_length=1)


class MapPin(Contract):
    object_id: Identifier                      # 点击打开卷宗的对象（可为人物或事件）
    anchor_id: Identifier                      # 提供坐标落点的地点/事件对象 ID
    style: Literal["portrait", "event", "city"] = "city"
    label: str | None = None
    sublabel: str | None = None
    emphasis: Literal["primary", "secondary"] = "primary"


class MapScene(SceneBase):
    kind: Literal["map"] = "map"
    year: int                                  # 舆图景必须指定纪年，且非 0
    camera: MapCameraSpec
    highlight_polities: list[HighlightPolity] = Field(default_factory=list)
    dim_other_polities: bool = True
    show_divisions: bool = False
    show_places: bool = True
    routes: list[MapRoute] = Field(default_factory=list)
    pins: list[MapPin] = Field(default_factory=list)
    caption_position: Literal["left", "right", "bottom"] = "left"
    transition_from_prev: Literal["fly", "cut"] = "fly"
```

#### 景别 3：`PortraitsScene` (`kind = "portraits"`)

```python
class StageQuote(Contract):
    text: str = Field(min_length=1)            # 简短原典引句或史传评语
    claim_id: Identifier
    source_label: str = Field(min_length=1)


class StageFigure(Contract):
    object_id: Identifier                      # 校验 type == "person"
    role_tag: str = Field(min_length=1)        # 身份/站位短签，如 "朔方节度使"
    side: Literal["left", "right", "center"] | None = None
    life_label: str | None = None              # 显式指定生卒展示口径，规避存疑 CBDB 冲突
    stance: str = Field(min_length=1)          # 本幕此人处境或抉择
    quote: StageQuote | None = None
    emphasis: bool = False


class FigureTension(Contract):
    from_id: Identifier
    to_id: Identifier
    label: str = Field(min_length=1)
    kind: Literal["alliance", "conflict", "kin", "hierarchy", "echo"]
    claim_id: Identifier


class PortraitsScene(SceneBase):
    kind: Literal["portraits"] = "portraits"
    arrangement: Literal["solo", "duel", "triad", "ensemble"]
    figures: list[StageFigure] = Field(min_length=1, max_length=4)
    tensions: list[FigureTension] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_arrangement_count(self) -> Self:
        expected = {"solo": 1, "duel": 2, "triad": 3, "ensemble": 4}[self.arrangement]
        if len(self.figures) != expected:
            raise ValueError(f"arrangement={self.arrangement} requires {expected} figures")
        return self
```

#### 景别 4：`DeskScene` (`kind = "desk"`)

```python
class DeskEntry(Contract):
    id: Identifier
    claim_id: Identifier
    evidence_id: Identifier | None = None      # 若指定则校验属于该 claim_id
    stance_label: str = Field(min_length=1)    # 如 "旧唐书 · 纪传" / "新唐书 · 编年" / "资治通鉴"
    source_meta: str = Field(min_length=1)     # 简明卷次与成书背景，如 "后晋修撰 · 卷九"
    highlight_spans: list[str] = Field(default_factory=list)
    gloss: str = Field(min_length=1)           # 翻牌可见的编者注疏（只析异同，严禁裁定真伪）


class DeskCase(Contract):
    id: Identifier
    label: str = Field(min_length=1)           # 案宗小标题，如 "其一 · 战败日期之异"
    entries: list[DeskEntry] = Field(min_length=2, max_length=4)


class DeskScene(SceneBase):
    kind: Literal["desk"] = "desk"
    question: str = Field(min_length=1)        # 案桌核心追问
    context: str | None = None
    cases: list[DeskCase] = Field(min_length=1, max_length=2)
    witness_ids: list[Identifier] = Field(default_factory=list)   # 相关证人头像
    afterthought: str | None = None            # 读后余思，不替代读者判断
    verdict_policy: Literal["parallel_only"] = "parallel_only"
```

#### 景别 5：`JuxtaposeScene` (`kind = "juxtapose"`)

```python
class JuxtaposeMetric(Contract):
    label: str = Field(min_length=1)
    value: str = Field(min_length=1)
    unit: str | None = None
    note: str | None = None                    # 统计口径注明
    claim_id: Identifier


class JuxtaposeColumn(Contract):
    label: str = Field(min_length=1)           # 如 "开元天宝 · 盛世极境"
    year: int | None = None
    year_label: str = Field(min_length=1)
    tone: Literal["flourish", "rupture", "neutral"] = "neutral"
    summary: str = Field(min_length=1)
    metrics: list[JuxtaposeMetric] = Field(default_factory=list)
    portrait_ids: list[Identifier] = Field(default_factory=list)
    object_ids: list[Identifier] = Field(default_factory=list)
    show_locator: bool = False

    @model_validator(mode="after")
    def check_year(self) -> Self:
        check_page_year(self.year)
        return self


class NextLink(Contract):
    kind: Literal["map", "object", "exhibition", "topic", "lens"]
    target_id: Identifier | None = None
    lens: Literal["map", "chronicle", "people", "culture", "variants"] | None = None
    year: int | None = None
    label: str = Field(min_length=1)
    note: str | None = None

    @model_validator(mode="after")
    def check_year(self) -> Self:
        check_page_year(self.year)
        return self


class JuxtaposeScene(SceneBase):
    kind: Literal["juxtapose"] = "juxtapose"
    mode: Literal["split", "coda"]
    columns: list[JuxtaposeColumn] = Field(default_factory=list, max_length=2)
    synthesis: str = Field(min_length=1)
    next_links: list[NextLink] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_columns(self) -> Self:
        if self.mode == "split" and len(self.columns) != 2:
            raise ValueError("split mode requires exactly 2 columns")
        return self
```

#### 顶层实体：`Exhibition`

```python
ExhibitionScene = Annotated[
    Union[CoverScene, MapScene, PortraitsScene, DeskScene, JuxtaposeScene],
    Field(discriminator="kind"),
]


class Exhibition(Record):
    title: str = Field(min_length=1)
    subtitle: str = Field(min_length=1)
    genre: ExhibitionGenre
    era_label: str = Field(min_length=1)       # 如 "唐 · 天宝至广德"
    year_start: int
    year_end: int
    research_question: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    order: int = Field(default=100, ge=0)
    cover_image: str | None = Field(
        default=None, pattern=r"^(media|portraits)/[a-z0-9][a-z0-9/_-]*\.webp$"
    )
    featured_object_ids: list[Identifier] = Field(default_factory=list)
    theme: DynastyTheme
    audio_tracks: list[AudioTrack] = Field(default_factory=list)
    default_track_id: Identifier | None = None
    topic_id: Identifier | None = None
    scenes: list[ExhibitionScene] = Field(min_length=2)
    review_status: ReviewStatus = "draft"
    authoring: Authoring

    @model_validator(mode="after")
    def check_years_and_scenes(self) -> Self:
        check_page_year(self.year_start)
        check_page_year(self.year_end)
        if self.year_start > self.year_end:
            raise ValueError("year_start must not exceed year_end")
        if self.scenes[0].kind != "cover":
            raise ValueError("First scene of an Exhibition must have kind='cover'")
        return self
```

### 3.3 SQLite 迁移规范（`SCHEMA_VERSION = 6 -> 7`）

- 在 `apps/api/jiuzhou_api/store.py` 中将 `SCHEMA_VERSION` 升至 `7`，将 `COLLECTIONS` 元组中的 `"tours"` 替换为 `"exhibitions"`。
- 迁移逻辑在 `ensure_schema` 内幂等执行：
  1. 清理历史遗留导览记录：`DELETE FROM records WHERE kind = 'tours'`。
  2. 更新版本：`PRAGMA user_version = 7`。
  3. **严禁触碰** `objects`、`claims`、`evidence`、`relations`、`descriptions`、`editions`、`sources`、`media`、`topics`、`map_records`、`map_features`、`users` 等其余所有存量表与记录。
- **生产库升级前置要求**：对 `/volume1/docker/JiuzhouChangge/storage/knowledge.sqlite3` 执行迁移前，必须先执行 WAL checkpoint（`PRAGMA wal_checkpoint(TRUNCATE)`）并保留完整只读冷备份。

### 3.4 图完整性与剧本机械校验（14 条硬门禁）

在 `KnowledgeBundle.validate_graph`（`apps/api/jiuzhou_api/knowledge.py`）及离线校验工具 `scripts/collect/check.py` 中统一实施以下校验：

1. **批号与专题引用**：`exhibition.import_batch_id` 存在于 `batches`；若设 `topic_id`，须存在于 `topics`。
2. **幕 ID 唯一**：同一 `Exhibition` 内所有 `scene.id` 不重复。
3. **对象与主张存在性**：`featured_object_ids`、`CoverScene.cast_ids`、每幕 `focus_id` / `object_ids` / `claim_ids` 均须在库内或同包内存在。
4. **年份合规**：`year_start`、`year_end`、所有 `scene.year`、`column.year`、`next_link.year` 均非 `0`。
5. **地图坐标门禁（路径）**：`MapRoute.waypoints` 每项至少 2 个 ID，且对应 `HistoricalObject` 在 `scene.year`（或无界 `validTime == null`）必须拥有可解析的 `longitude`/`latitude`（或点状 `geometry`）`footprint`，**缺坐标直接报错阻断导入**；`route.claim_ids` 全部存在。
6. **地图坐标门禁（落点）**：`MapPin.object_id` 与 `MapPin.anchor_id` 均须存在，且 `anchor_id` 在 `scene.year`（或无界）必须有可用坐标 `footprint`；`highlight_polities[].object_id` 须存在且 `type == "polity"`。
7. **人物景类型与人数门禁**：`PortraitsScene.figures[].object_id` 必须为 `type == "person"`；`len(figures)` 与 `arrangement` 严格匹配（1/2/3/4）；`tensions` 的 `from_id` / `to_id` 须在本幕 `figures` 中出现且 `claim_id` 存在。
8. **引句主张门禁**：`StageQuote.claim_id`、`JuxtaposeMetric.claim_id` 均须存在。
9. **案桌对质门禁**：`DeskEntry.claim_id` 须存在；若指定 `evidence_id`，必须确实存在且 `evidence.claim_id == entry.claim_id`；`witness_ids` 须为人物或关联对象；`verdict_policy` 必须为 `"parallel_only"`。
10. **高亮子串软告警**：校验 `DeskEntry.highlight_spans` 中的每一段文本是否能在对应 `evidence.excerpt`（或 `claim.statement`）中精确匹配；若未命中，输出告警（避免编剧手误漏字导致前端高亮失效）。
11. **并置栏与尾声引用门禁**：`JuxtaposeColumn.portrait_ids` 须为人物；`JuxtaposeColumn.object_ids` 须存在；`NextLink` 若 `kind` 为 `object` / `exhibition` / `topic`，`target_id` 须存在（支持同包新入）。
12. **音频轨道与 Cue 门禁**：`default_track_id` 与每幕 `audio_cue.track_id` 均须存在于 `exhibition.audio_tracks`；`audio_tracks[].file` 匹配正则表达式。
13. **静态媒体文件校验**：在 `KnowledgeBundle` 校验或 `scripts/collect/check` 阶段，检查 `cover_image` / `hero_media` 是否能在正式媒体/画像目录中解析。
14. **删除保护**：禁止外部直接引用不存在的 `tours` 集合，导入工具 `ingest.py` / `writing.py` / `imports.py` 全部切换至 `exhibitions`。

---

## 4. API 契约、URL 状态与静态资源映射

### 4.1 后端接口（`apps/api/jiuzhou_api/knowledge_api.py`）

- **废弃移除**：移除 `GET /api/v1/tours` 与 `GET /api/v1/tours/{tour_id}`。
- **状态统计**：`GET /api/v1/knowledge/status` 返回的集合计数中将 `tours` 替换为 `exhibitions`。
- **列表接口**：`GET /api/v1/exhibitions`
  - 返回 `list[ExhibitionListing]`（包含 `id`, `title`, `subtitle`, `genre`, `eraLabel`, `yearStart`, `yearEnd`, `researchQuestion`, `summary`, `order`, `coverImage`, `theme`, `sceneCount`, `readingMinutes`, `reviewStatus`）。
  - **可见性过滤**：默认仅返回 `review_status == "published"`（或未设草稿屏蔽的历史兼容逻辑按需求明确：v1 建议默认返回 `published`，支持 `?include_drafts=true` 仅对已登录 `editor`/`admin` 返回草稿，便于线上预览未发布剧目）。
- **详情水合接口**：`GET /api/v1/exhibitions/{exhibition_id}`
  - 返回 `ExhibitionView`：

```python
class ExhibitionView(Contract):
    exhibition: Exhibition
    objects: list[HistoricalObject]
    claims: list[Claim]
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]
    media: list[Media]
    relations: list[Relation]
```

  - **一次性全量水合**：后端遍历 `exhibition.featured_object_ids` 与所有幕的 `focus_id` / `object_ids` / `cast_ids` / `waypoints` / `pins` / `figures` / `witness_ids` / `claim_ids` / `evidence_id` / `relations`，一次打包返回。前端切幕时 **零额外知识库请求**（仅当用户点开某对象的完整卷宗且需要补全该对象全量外部关联时，按需复用 `useDossier`）。

### 4.2 URL 坐标状态（`apps/web/src/app/state.ts`）

- `lensIds` 调整为：`['map', 'chronicle', 'people', 'culture', 'variants', 'exhibition', 'sources', 'periods']`。
- 移除 `AtlasState.tour` 与 `AtlasState.step`，新增 `exhibition: string` 与 `scene: string`。
- URL 约定：
  - `?lens=exhibition` → 打开 **「特展大厅」**。
  - `?lens=exhibition&exhibition=ex-tang-anshi&scene=scene-07` → 打开 **「特展剧场」** 并定位于指定幕。
  - 在剧场内点击人物或案桌对象打开卷宗时，追加 `&focus=<objectId>`；关闭卷宗清除 `focus`。
  - 保留底层的 `year` / `lng` / `lat` / `z` 参数，确保观众退展时能无缝回到进场前的时空坐标（除非观众主动在尾声点击「带着此年回到地图」跳转至新坐标）。

### 4.3 Nginx 与 Vite 静态资源映射

- `apps/web/nginx.conf` 第 35 行由 `location ~ ^/(media|portraits|atlas)/` 扩充为：
  ```nginx
  location ~ ^/(media|portraits|atlas|audio)/ {
      root /srv/resources;
      try_files $uri =404;
      expires 1h;
  }
  ```
  Nginx 对静态音频文件原生支持 `Accept-Ranges: bytes`（206 Partial Content），可保证长音频 seek 与淡入淡出流畅。
- `apps/web/vite.config.ts` 本地开发代理同步补充 `/audio`（或由本地资源目录服务提供），保证开发态与容器态路径一致。

---

## 5. 视觉语言、大厅版式、剧场壳层与 5 景别交互详规

### 5.1 视觉基调与王朝主题色

- **底色不妥协**：延续 `apps/web/src/styles/tokens.css` 的 `--paper: #eee4cd`、`--sheet: #f6f0e2`、`--sheet-strong: #fbf7ec`、`--ink: #221c15`、`--zhu: #b73a2a`、`--ochre: #a07b40`。
- **人物画像无缝融合**：1,615 张人物画像底色均已校准至 `#f6f0e2`，在 `--sheet` 舞台底面上可不加厚重暗框、仅以极细刻本线框或淡墨阴影自然浮现，呈现“人物自古籍长卷走上舞台”的质感。
- **王朝点缀色示例（唐代旗舰展）**：主点缀取盛唐朱丹 `--zhu (#b73a2a)`，辅点缀取石青/黛赭 `#3a6278` 与 `#a07b40`，文本与纸面对比度维持 $\ge 4.5:1$。

### 5.2 特展大厅（Exhibition Hall）自适应版式

书口点击「特展」后，右侧透镜区铺满全屏工作区（保留左侧书口以便切回其他透镜，时间脊收起）。大厅依据已收录特展数量自动切换版式，杜绝空洞感：

1. **只有 1 部特展时（v1 首发期）**：采用 **全幅对开主展海报版式**——左侧展示特展封面意象、朱印、核心命题与领衔人物群像小传；右侧展示时代跨度、幕数、分卷提纲、所据典籍目录与醒目的朱色「入卷观展」按钮。页面视觉饱满而克制，绝不出现“3 列网格里孤零零 1 张卡片”。
2. **2–3 部特展时**：采用双列或三列大版刻本展签，每格配封面图版、体裁印、年代跨度、幕数与核心问题。
3. **4+ 部特展时**：顶部「主打特展」横幅 + 下方自适应图版墙；仅当库内已有 $\ge 2$ 种体裁时，显示「全部 / 大事件 / 人物 / 悬案 / 对照」体裁筛选条。

### 5.3 剧场壳层（Stage Shell）

进入某部特展后，书口、时间脊、题签、搜索浮层退场，全屏进入沉浸剧场（`100dvh`）：

- **顶部极简纸雾栏（48px）**：左端「‹ 退展」（返回大厅或进场前地图坐标）；居中写 `剧名 · 当前分卷 · 纪年`；右端两枚小印——「乐」（音频开关/状态）与「目录」（弹出分卷幕次抽屉，支持跨幕直跳）。
- **底部刻本进度尺（52px）**：按 `act` 分卷分段；每幕为一枚细长刻本刻度（当前幕为朱色加高，`desk` 案桌幕额外缀一枚赭色菱点提示此处有史料对质）；支持悬停显示幕题与景别图标；两端配「上一幕」「下一幕」克制按钮。
- **手控翻幕交互**：
  - 键盘：`→` / `Space` / `PgDn` 下一幕，`←` / `PgUp` 上一幕，`Esc` 先关卷宗/目录再退展。
  - 鼠标滚轮：单幕内无内部纵向溢出时，防抖（`420ms` 冷却）滚轮切幕；若单幕正文或案桌有局部滚动条，滚轮优先滚动局部内容，到达边界后再次轻推才切幕。
- **随时查证原典（卷宗抽屉）**：在任意一幕点击台上人物画像、地图落点、证人印章或引句出处，右侧滑出标准卷宗覆盖层（桌面宽 `408px`—`620px`，盖在舞台右侧但不挤压舞台重排；手机端复用现有三态手势卷宗抽屉）。关上卷宗后无缝留在当前幕继续观展。

### 5.4 五种景别详规与入场动效时序（Choreography）

全部动效遵循 `tokens.css` 与 `DESIGN.md` 的六字动效规范（应/墨/纸/印/化/移），并在 `@media (prefers-reduced-motion: reduce)` 下自动降级为直接淡入（无位移动画、无路径逐帧绘制、镜头直接切换）：

| 景别 | 舞台构图 | 入场动效时序 | 核心交互 |
| --- | --- | --- | --- |
| `cover`（幕启扉页） | 中轴对称刻本大字：题名、副题、朱红印章、核心命题（楷体）、领衔人物一字排开、阅读时长与所据典籍、「配乐启幕 / 展卷第一幕」 | 纸面静展 → 朱印 `240ms` 压下 → 题名与命题 `160ms` 淡入 → 人物画像错峰 `40ms` 浮现 | 可一键开乐并进入第 1 幕，或点领衔人物先看卷宗 |
| `map`（舆图运镜） | 全屏历史地图 + 侧边克制纸雾叙事卡（360px 宽，置于 `caption_position` 一侧，含纪年、标题、2–3 段整理文字、引证展开按钮、可选“重绘路径”键） | **相邻两幕同为 `map` 时不卸载底图**，直接触发 `700ms` `flyTo` 运镜接力与 `400ms` 疆域溶解；镜头落定后逐条绘制动态墨线路径，最后亮起城池人物落点 | 可自由拖拽缩放地图（右下提供“镜头复位”），点落点或人物微型头像即开卷宗 |
| `portraits`（人物群像/对峙） | `solo`（左画右传）、`duel`（左右双雄对峙，中间画张力线与交锋标签）、`triad`（品字/三栏）、`ensemble`（四柱阵或主次群像） | 画像自宣纸底温和淡入（`220ms`）→ 关系张力线由中向两端展开 → 身份标签与原典引句依次落位 | 点任意人物画像即拉出其完整卷宗；点张力线可展开所据主张与出处 |
| `desk`（史料案桌） | 顶部核心追问 + 最多 2 组案宗切换；主体为 **2–4 栏并排原典纸页**，每栏标明书名立场、成书背景、原典摘录（精确高亮分歧词句）；页底附“编者注疏”翻牌区与相关证人头像 | 案桌纸页展开（`220ms`）→ 高亮词句以淡朱/淡赭底色 `300ms` 扫过标注 | **核心玩法「异说翻牌」**：点击任意一栏或「翻看注疏」，该页平滑掀翻/展开编者辨析（只析史源口径与异同，绝不替读者裁定），也可点「原文出处」展开完整 `Edition`/`Source`；右上或底栏始终支持直接切下一幕（无强制答题阻断） |
| `juxtapose`（并置对照/尾声） | `split` 模式：左右双栏分置两个时代/阵营（含纪年、基调印、概要、硬指标对照表、代表人物头像组），底部收束综合论断；`coda` 模式：居中余思长文 + 下方 3–4 张去往全站各板块的延伸卡片 | 左右双栏同步由外向内推入（`220ms`），硬指标数字逐行淡入 | 点击指标可展开其所引 `claimId` 与口径；尾声卡片支持“带着此年回到地图”、“打开相关文明专题”或“重观本展” |

---

## 6. `HistoryMap.tsx` 三项剧场舞台增强技术方案

为保持常规探索地图的零侵入与稳定性，在 [HistoryMap.tsx](file:///home/zehb/Projects/jiuzhou-changge/apps/web/src/features/map/HistoryMap.tsx) 新增可选属性 `theater?: MapTheaterOverlay`。常规地图不传此属性时，所有剧场图层不启用。

### 6.1 增强一：动态墨线行军 / 迁徙路径

- **坐标解析**：遍历 `route.waypoints`（`objectId[]`），按“优先覆盖 `scene.year` 的 `footprint`、其次无界 `footprint`（`validTime == null`）”规则提取 `[lng, lat]`；任一点缺失即由校验层拦截。
- **曲线采样**：`straight` 直接连线；`arc_left` / `arc_right` 在屏幕/经纬度平面计算中垂线偏移（取弦长 `12%` 作为控制点偏置），生成 32 段二次贝塞尔平滑折线，避免多条并行路线重叠。
- **双层笔触与逐帧绘制**：
  - 底层 `theater-route-wash`：宽 `6px`、半透明淡墨/淡朱晕染线；
  - 上层 `theater-route-ink`：宽 `2.2px`、实线（`expedition`/`envoy` 用虚线 `line-dasharray`）；
  - 镜头 `moveend` 后（或延迟 `350ms`），按 `route.order` 错峰启动 `requestAnimationFrame`（单条持续 `900ms`），动态截取 `[0..progress]` 顶点写入 GeoJSON Source；绘制完成瞬间在终点亮起 SVG 箭锋或朱墨落点 `Marker`，并在中点挂出微标签（`route.label`）。

### 6.2 增强二：城池微型人物画像落点

- 遍历 `scene.pins`：
  - `style === "portrait"` 时，渲染带刻本细边栏的 `34×34`（主落点 `42×42`）圆形/圆角矩形微型人物头像 DOM `Marker`，图像取 `/portraits/{objectId}.webp`（失败回落 `/portraits/default.webp`），下方附简短姓名小签。
  - `style === "event"` / `"city"` 时，渲染增强型刻本方印或地名签。
- **同城多人物防重叠算法**：若同一 `anchorId`（或经纬度距离 `< 0.05°`）挂载多个 `portrait` 落点（例如长安同时挂李隆基、杨国忠、高力士），自动在像素偏移（`MarkerOptions.offset`）上按环形/扇形展开（半径 `26px`），避免头像叠压遮挡。

### 6.3 增强三：焦点政权高亮与其余柔化

- 当 `theater.highlightPolities` 非空时，向 MapLibre `territories` 图层注入 `highlightRole` 属性（`primary` / `ally` / `rival` / `none`），扩展现有 `territoryOpacity` 表达式：
  - `primary`：填充透明度提升至 `0.24`、边线加粗至 `2.0px` 并保留高亮；
  - `ally` / `rival`：保持标准浓度（`0.15`）或采用 `colorOverride` 区分敌我态势；
  - `none`（当 `dimOtherPolities === true`）：填充降至 `0.04`，边线降至 `0.25`，自然退为背景底衬。
  - **换年溶解兼容**：同步向 `ghost-` 残影图层注入相同表达式逻辑，确保切幕同时跨年时，高亮/柔化过渡同样遵循 `400ms` “化”动效而不闪烁。
- **诚实空间约束**：对无疆域多边形的政权（如库内 `st-polity-an-shi-yan` 安史燕政权），不补造假疆域，改由核心据点落点与行军墨线表达控制态势。

---

## 7. 氛围配乐与音频引擎规范

### 7.1 双槽交叉淡化器（`apps/web/src/features/exhibition/audio.ts`）

- 维护两枚 HTML5 `Audio` 实例（Slot A / Slot B）实现无缝 `crossfade(nextTrack, fadeMs)`：
  - 新曲以 `volume = 0` 启动 `play()`，旧曲在 `fadeMs`（默认 `1200ms`）内线性/正弦降至 `0` 后暂停释放，新曲同步升至 `track.defaultVolume`。
  - 若 `cue.mode === "inherit"` 且当前曲目已在播，则保持不断奏；若 `cue.mode === "silence"`，柔和淡出至静音。

### 7.2 播放合规、容错与资源登记

- **浏览器自动播放合规**：默认初始为待启状态；仅在用户主动点击幕启扉页的「配乐启幕」或顶栏「乐」字小印（真实用户手势）后解锁播放。状态记入 `sessionStorage` 供同会话切幕沿用，不跨会话强行外放。
- **后台与退展礼仪**：监听 `visibilitychange`，切出标签页时淡出暂停、切回恢复；退出特展时以 `600ms` 淡出并销毁音频句柄。
- **静默降级**：若 `/audio/*.mp3` 尚未部署或加载失败，小印显示淡墨不可用态或静默忽略，绝不弹出报错框或阻塞观展。
- **版权与来源台账**：新建 `docs/art/exhibition-audio.json`，按项目现有 `docs/art/*.json` 风格记录每首曲目的 `id`、名称、乐器编配、适用场景、制作方式（如开源 CC0/CC-BY 民乐或自制合成）与许可协议。

---

## 8. 多端同步适配规范

剧场从 v1 起严格同步拉齐三个视口档位，与 `apps/web/src/app/layout.ts` 断点完全一致：

| 视口档位 | 顶栏与进度尺 | `map` 景别 | `portraits` 景别 | `desk` 景别 | `juxtapose` 景别 | 卷宗抽屉 |
| --- | --- | --- | --- | --- | --- | --- |
| 桌面宽屏（`>=900px`） | 48px 顶栏 + 52px 底栏 | 全屏地图 + 侧置 360px 叙事卡 | 1–4 人横向对称舞台 + 张力连线 | 2–4 栏并排摊开对质 + 底部翻牌注疏 | 左右双栏对称 + 底部论断 | 右侧覆盖滑出（408–620px） |
| 平板窄屏（`640–899px`） | 48px 顶栏 + 52px 底栏 | 地图铺满，叙事卡置底半高（38vh） | `duel` 左右并排；`triad`/`ensemble` 转为 2×2 格阵 | 双栏并排；3 栏及以上转为横滑卡 | 上下两段或双栏紧凑排 | 底部半高抽屉 |
| 手机竖屏（`<640px`） | 44px 顶栏（含 safe-area）+ 52px 底栏 | **底部两态折叠纸卡**（轻露题旨 vs 展开全文）；`fitBounds` 动态传入底部遮挡高度使地图重心上移 | `duel` 紧凑双人上下/左右错位；`ensemble` 采用 2×2 小像阵或横滑聚焦 | **顶部“分歧句速览条” + 主体 CSS `scroll-snap-type: x mandatory` 横滑对质卡**（配点位指示器与翻牌注疏） | 顶部两态切换签（「开元天宝」/「战后新局」）+ 底部共同核心对照指标 | 直接复用现有手机端三态手势抽屉（轻露/半屏/满屏） |

### 8.1 手势冲突隔离规则

- `MapScene` 中地图画布内部拖拽/双指缩放事件 `stopPropagation`，不触发外层左右滑幕。
- `DeskScene` 手机端横滑容器内滑动优先消费横向手势，仅当滚动到首/尾边缘再拉动时才提示或切幕，或由底栏「上一幕/下一幕」稳定翻幕。
- 任意景别内有局部纵向滚动条时，垂直滑动优先滚动文本，不误触翻幕。

---

## 9. 实时 AI 延伸接口预留（二期扩展位）

v1 浏览完全不依赖大模型；架构上在前后端预留两处干净的扩展边界，确保二期无需推翻重来：

1. **前端上下文导出器（`ExhibitionExtensionContext`）**：剧场状态层可随时导出当前 `{ exhibitionId, sceneId, year, focusId, activeClaimIds, visibleObjectIds }`，作为未来在任意一幕拉起“幕内追问”或“顺藤延展”的只读上下文。
2. **后端预留接口草案（v1 不注册路由，仅定契约）**：
   - `POST /api/v1/exhibitions/{id}/ask`：输入当前幕上下文与读者追问，仅检索库内关联对象与主张后生成带 `claimIds` 引用的回答（严禁新增无出处史实）。
   - `POST /api/v1/exhibitions/compose-draft`：根据读者指定人物/命题，基于库内现有主张与坐标即时编排一条临时草稿特展（`reviewStatus: "draft"`），沿用同一套 `ExhibitionView` 渲染引擎展示，不写入正式策展列表。

---

## 10. 旧 `Tour` 彻底退场与文件改动清单

以下基于仓库实查结果列出需要拆除旧 `Tour` 并接入 `Exhibition` 的全部文件：

### 10.1 后端与脚本（7 个文件）

| 文件 | 动作 | 说明 |
| --- | --- | --- |
| `apps/api/jiuzhou_api/domain.py` | 替换 | 删除 `TourStep`、`Tour`；新增 `Exhibition`、`ExhibitionGenre`、5 种景别模型及主题/音频契约 |
| `apps/api/jiuzhou_api/knowledge.py` | 替换 | `KnowledgeBundle.tours` → `exhibitions`；新增 §3.4 的 14 条特展图完整性校验 |
| `apps/api/jiuzhou_api/knowledge_api.py` | 替换 | 移除 `/tours` 路由与 `TourView`；新增 `/exhibitions`、`ExhibitionListing`、`ExhibitionView`；更新 `/knowledge/status` |
| `apps/api/jiuzhou_api/store.py` | 替换与迁移 | `SCHEMA_VERSION` 6→7；`COLLECTIONS` 替换；迁移清理 `kind='tours'`；`composition()` 升级为 `exhibition_view()` 全量水合 |
| `apps/api/jiuzhou_api/ingest.py` | 替换 | 合并集合 `tours` → `exhibitions` |
| `apps/api/jiuzhou_api/writing.py` | 替换 | `MODELS` 映射 `tours` → `exhibitions` |
| `scripts/collect/assemble.py` | 替换 | 批处理组包映射 `tours` → `exhibitions` |

### 10.2 前端与基础设施（13+ 个文件）

| 文件 | 动作 | 说明 |
| --- | --- | --- |
| `apps/web/src/features/tour/TourPage.tsx` | **删除** | 原 400px 侧边栏导览组件彻底删除 |
| `apps/web/src/features/exhibition/*` | **新建** | 新建 `ExhibitionHall.tsx`、`ExhibitionStage.tsx`、`audio.ts`、及 5 个景别组件 `scenes/{Cover,Map,Portraits,Desk,Juxtapose}Scene.tsx` |
| `apps/web/src/features/map/HistoryMap.tsx` | 增强 | 新增可选 `theater?: MapTheaterOverlay` 支撑动态墨线、微型人物落点、焦点政权高亮柔化 |
| `apps/web/src/app/App.tsx` | 替换 | 移除 `TourPage` 挂载与 `tour` 态判断，接入 `ExhibitionHall` / `ExhibitionStage` 全屏舞台与卷宗覆盖层 |
| `apps/web/src/app/state.ts` | 替换 | `lensIds` 增 `exhibition`；`tour`/`step` 替换为 `exhibition`/`scene` |
| `apps/web/src/app/layout.ts` | 清理 | 移除 `PageKind` 中的 `'tour'` 及 `tourSheetHeight` |
| `apps/web/src/features/shell/Rail.tsx` | 替换 | 书口与手机底栏按钮由「导览」改名「特展」，高亮逻辑接入 `lens === 'exhibition'` |
| `apps/web/src/features/shell/Cover.tsx` | 最小替换 | 仅替换第 179–188 行 `tours` 属性与「特展」入口，不动扉页整体布局 |
| `apps/web/src/lib/knowledge.ts` | 替换 | 移除 `Tour` / `useTours` / `useTour`；新增 `Exhibition` 类型族与 `useExhibitions` / `useExhibition` |
| `apps/web/src/lib/imports.ts` | 替换 | 资料包导入预览字段计数 `tours` → `exhibitions` |
| `apps/web/src/ui/marks.tsx` | 替换 | `TourIcon` 替换为特展印记图标 `ExhibitionIcon`（含静音/启乐印图标） |
| `apps/web/src/styles/pages.css` & `cover.css` | 清理与新增 | 清理旧 `.tour-*` 样式；新增 `apps/web/src/styles/exhibition.css` |
| `apps/web/nginx.conf` & `vite.config.ts` | 扩充 | 静态资源正则新增 `audio` 路径映射 |

> 注：以上工程改造实施时，须在同一 PR 内同步更新 `SCHEMA.md`、`DESIGN.md`、`PROJECT.md` 与 `README.md`；在前期方案阶段不提前修改上述四份总览文档。

---

## 11. 离线编剧与生产流水线

后续批量生产第 2、第 3 部特展时，直接复用 `AGENTS.md` 三步协作流水线：

1. **阶段 1（Codex 补硬锚点与缺口）**：依据策展提案导出最新只读库快照，补齐缺口地点的近似坐标 `footprint`、关键事件与补充异说 `Claim` / `Evidence`（严格按 `《书名·篇名》` 与 `卷X·篇名·段落` 规范），通过 `scripts/collect/check` 入库。
2. **阶段 2（策展主笔编剧）**：仅使用库内已核验的真 `objectId`、`claimId`、`evidenceId` 编写 `Exhibition` JSON（遵循白话史论规范：有厚度、重因果对照、不堆砌排比抒情、不替异说做裁定，并精确填写 `highlight_spans` 与翻牌 `gloss`）。
3. **阶段 3（机械校验与原子导入）**：使用 `scripts/collect/check` 跑通 §3.4 全部 14 条校验，经 `KnowledgeBundle` 上传预览确认零冲突后原子提交上线；正式发布前可先以 `reviewStatus: "draft"` 配合 `?include_drafts=true` 走查完毕再切为 `published`。

---

## 12. 分阶段落地路线图（E0–E5）与验收标准

| 阶段 | 目标与主要内容 | 完成标志 |
| --- | --- | --- |
| **E0 · 旗舰展数据补采** | 完成《安史之乱》P0 地点坐标与关键地点对象、P1 顶级案桌异说与户口主张、P2 可选人物画像与 2 首唐风配乐制作 | 全部 P0/P1 数据通过 `scripts/collect/check` 并增量入库；`audio/` 资源就绪 |
| **E1 · 后端契约与旧 Tour 退场** | `domain.py`、`knowledge.py`、`store.py`（v7 迁移）、`knowledge_api.py`、`ingest.py`、`writing.py`、`assemble.py` 改造与 Nginx/Vite `/audio/` 配置 | `npm run check:api` 通过；生产冷备后迁移测试通过；`/api/v1/exhibitions` 返回合规 |
| **E2 · 大厅、壳层与 5 景别基础** | 拆除 `TourPage.tsx`，实现 `ExhibitionHall`（含 1 部全幅海报版式）、`ExhibitionStage` 壳层、5 景别基础版面与卷宗覆盖层联动 | `npm run typecheck && npm run build` 通过；5 景别与卷宗双向跳转跑通 |
| **E3 · 地图舞台增强与案桌精修** | 实现 `HistoryMap.tsx` 动态墨线、城池微型人物落点（含同城防重叠）、政权高亮柔化；完成相邻地图幕 `flyTo` 接力与案桌翻牌圈点 | 地图路径/头像/高亮表现丝滑；`prefers-reduced-motion` 降级正常 |
| **E4 · 配乐引擎与多端适配** | 接入 `audio.ts` 双槽淡入淡出器；完成 `<640px` 手机端折叠底卡、横滑对质卡、手势冲突隔离与 `640–899px` 平板端精修 | 桌面/平板/手机三端走查无布局错位与手势卡死 |
| **E5 · 旗舰《安史之乱》入库与全量验收** | 16 幕完整 JSON 经 14 条机械校验导入正式库；按以下 12 项走查清单逐条验收 | **12 项验收全绿后正式上线** |

### E5 上线前 12 项强制走查清单

1. 书口「特展」入口进入全幅单展大厅，无空洞网格感；原扉页与常规卷宗结构保持完整未破损。
2. 键盘 `← → Space Esc`、鼠标滚轮与底栏刻度跳转全部响应灵敏。
3. 任意一幕点击人物画像、地图落点或证人头像均可打开卷宗，关闭卷宗后仍停留在当前幕与当前进度。
4. 相邻 `MapScene`（第 5 幕 → 第 6 幕）切换时不卸载地图容器，镜头平滑 `flyTo` 推近。
5. 所有 `MapRoute` 动态墨线起止点精确落于城池坐标，无漂移与硬折线。
6. 长安/洛阳同城多人物微型头像自动扇形错开，不互遮。
7. 755 年 → 757 年 → 763 年切幕时，唐朝与吐蕃/回鹘疆域呈 `400ms` 溶解，高亮与柔化无闪烁。
8. 四幕「史料案桌」每条 `highlight_spans` 精确圈中对应 `excerpt` 子串；翻牌注疏只析口径与异同，绝无裁判定论；可直接点击下一幕略过。
9. 1,615 张 `#f6f0e2` 宣纸人物画像在舞台上无缝融入，无黑框或色差割裂。
10. 幕启扉页「配乐启幕」点击后正常淡入唐风器乐，切卷交叉淡化无爆音，退展 `600ms` 淡出停止；缺失音频文件时静默降级。
11. 手机竖屏（`<640px`）下 `MapScene` 折叠底卡、`DeskScene` 横滑对质卡与三态手势卷宗抽屉无手势冲突。
12. 刷新页面或分享 `?lens=exhibition&exhibition=...&scene=...` 链接可直接精准直达对应剧目与幕次。
