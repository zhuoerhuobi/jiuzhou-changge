"""Knowledge-model contracts: objects, claims, relations and a type registry.

Everything the project describes is a HistoricalObject whose kind comes from the
object type registry (data/object-types.json). Attributes are recorded as Claims and
links between objects as Relations, each carrying time and evidence.
"""

from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

Identifier = Annotated[str, Field(min_length=1, pattern=r"^\S(?:.*\S)?$")]
Permission = Literal["unknown", "allowed", "forbidden"]
Certainty = Literal["certain", "approximate", "disputed", "unknown"]
ReviewStatus = Literal["draft", "in_review", "published", "withdrawn"]


class Contract(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        allow_inf_nan=False,
    )


class HistoricalYear(Contract):
    """Civil BCE/CE notation deliberately has no year zero."""

    era: Literal["BCE", "CE"]
    year: int = Field(gt=0, strict=True)

    @property
    def order(self) -> int:
        return 1 - self.year if self.era == "BCE" else self.year

    @property
    def signed(self) -> int:
        return -self.year if self.era == "BCE" else self.year

    @classmethod
    def from_signed(cls, year: int) -> "HistoricalYear":
        if isinstance(year, bool) or not isinstance(year, int) or year == 0:
            raise ValueError("Historical year must be a nonzero integer")
        return cls(era="BCE" if year < 0 else "CE", year=abs(year))


class HistoricalTime(Contract):
    """Year-level bounds do not claim a month/day or an inferred calendar conversion."""

    original_text: str = Field(min_length=1)
    start: HistoricalYear | None = None
    end: HistoricalYear | None = None
    precision: Literal["year", "range", "unknown"] = "unknown"
    certainty: Certainty = "unknown"
    conversion_basis: str | None = None

    @model_validator(mode="after")
    def validate_bounds(self) -> Self:
        if self.precision == "unknown" and (self.start is not None or self.end is not None):
            raise ValueError("Unknown precision cannot carry normalized year bounds")
        if self.precision == "year" and (self.start is None or self.end is not None):
            raise ValueError("Year precision requires a start year and no end bound")
        if self.precision == "range" and self.start is None and self.end is None:
            raise ValueError("Range precision requires at least one known bound")
        if self.start and self.end and self.start.order > self.end.order:
            raise ValueError("Historical time starts after it ends")
        return self


class UsageRights(Contract):
    """Unknown is not permission. Rights are recorded per concrete source/edition."""

    acquisition: Permission = "unknown"
    local_processing: Permission = "unknown"
    external_model: Permission = "unknown"
    public_display: Permission = "unknown"
    redistribution: Permission = "unknown"
    commercial_use: Permission = "unknown"
    terms_url: str | None = None
    checked_at: datetime | None = None
    notes: str = ""

    @model_validator(mode="after")
    def validate_time(self) -> Self:
        if self.checked_at is not None and self.checked_at.tzinfo is None:
            raise ValueError("Rights check timestamps must include a timezone")
        return self


class Record(Contract):
    id: Identifier
    created_at: datetime
    updated_at: datetime
    revision: int = Field(default=1, ge=1)
    revision_note: str = ""
    import_batch_id: Identifier | None = None

    @model_validator(mode="after")
    def validate_record_time(self) -> Self:
        if self.created_at.tzinfo is None or self.updated_at.tzinfo is None:
            raise ValueError("System timestamps must include a timezone")
        if self.updated_at < self.created_at:
            raise ValueError("updatedAt cannot precede createdAt")
        return self


# Type registry -------------------------------------------------------------------------

ValueType = Literal["text", "number", "time", "object"]
SpatialForm = Literal["point", "region", "route"]


class PropertyDefinition(Contract):
    id: Identifier
    label: str = Field(min_length=1)
    value_type: ValueType
    object_types: list[Identifier] = Field(default_factory=list)
    description: str = ""


class ObjectTypeDefinition(Contract):
    """One kind of object. New kinds are added to the registry, not to code."""

    id: Identifier
    label: str = Field(min_length=1)
    seal: str = Field(min_length=1, max_length=1, description="类型印：一个汉字")
    description: str = Field(min_length=1)
    temporal: Literal["none", "instant", "span"]
    spatial: list[SpatialForm] = Field(default_factory=list)
    properties: list[PropertyDefinition] = Field(default_factory=list)


class RelationTypeDefinition(Contract):
    id: Identifier
    label: str = Field(min_length=1)
    inverse_label: str = Field(min_length=1)
    from_types: list[Identifier] = Field(min_length=1)
    to_types: list[Identifier] = Field(min_length=1)
    symmetric: bool = False
    description: str = ""


class ObjectTypeRegistry(Contract):
    version: str = Field(min_length=1)
    note: str = ""
    types: list[ObjectTypeDefinition] = Field(min_length=1)
    relation_types: list[RelationTypeDefinition] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_references(self) -> Self:
        ids = [item.id for item in self.types]
        seals = [item.seal for item in self.types]
        if len(set(ids)) != len(ids) or len(set(seals)) != len(seals):
            raise ValueError("Object type ids and seals must be unique")
        known = set(ids)
        for definition in self.types:
            property_ids = [prop.id for prop in definition.properties]
            if len(set(property_ids)) != len(property_ids):
                raise ValueError(f"Duplicate properties in object type {definition.id}")
            for prop in definition.properties:
                if not set(prop.object_types) <= known:
                    raise ValueError(f"Property {prop.id} references an unknown object type")
                if prop.object_types and prop.value_type != "object":
                    raise ValueError("Only object-valued properties can restrict object types")
        relation_ids = [item.id for item in self.relation_types]
        if len(set(relation_ids)) != len(relation_ids):
            raise ValueError("Relation type ids must be unique")
        for relation in self.relation_types:
            if not set(relation.from_types + relation.to_types) <= known:
                raise ValueError(f"Relation {relation.id} references an unknown object type")
        return self


# Objects, claims and relations -----------------------------------------------------------


class ObjectName(Contract):
    """Names change over time (建业 → 建康); a name never serves as identity."""

    name: str = Field(min_length=1)
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(default_factory=list)


class Footprint(Contract):
    """Where an object was, for some time. Missing space stays empty; nothing is inferred."""

    form: SpatialForm
    precision: Literal["exact", "approximate", "schematic"]
    longitude: float | None = Field(default=None, ge=-180, le=180)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    geometry_ref: Identifier | None = Field(
        default=None, description="区域或路线几何所在的数据集与记录，例如 cliopatria:<id>"
    )
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(default_factory=list)
    source_id: Identifier | None = None
    nature: Literal["territory", "influence", "administration", "seat", "location"] = "location"

    @model_validator(mode="after")
    def validate_shape(self) -> Self:
        if self.form == "point" and (self.longitude is None or self.latitude is None):
            raise ValueError("Point footprints require longitude and latitude")
        if self.form != "point" and self.geometry_ref is None:
            raise ValueError("Region and route footprints require a geometry reference")
        if self.form != "point" and (self.longitude is not None or self.latitude is not None):
            raise ValueError("Region and route footprints do not carry a substitute point")
        if not self.claim_ids and self.source_id is None:
            raise ValueError("Footprints need a claim or a source")
        return self


class HistoricalObject(Record):
    type: Identifier = Field(description="对象类型登记表中的 id")
    name: str = Field(min_length=1)
    names: list[ObjectName] = Field(default_factory=list)
    external_ids: dict[str, str] = Field(default_factory=dict)
    valid_time: HistoricalTime | None = None
    footprints: list[Footprint] = Field(default_factory=list)
    claim_ids: list[Identifier] = Field(default_factory=list)


class ClaimValue(Contract):
    value_type: ValueType
    text: str | None = None
    number: float | None = None
    unit: str | None = None
    time: HistoricalTime | None = None
    object_id: Identifier | None = None

    @model_validator(mode="after")
    def validate_value(self) -> Self:
        present = {
            "text": self.text is not None,
            "number": self.number is not None,
            "time": self.time is not None,
            "object": self.object_id is not None,
        }
        if not present[self.value_type] or sum(present.values()) != 1:
            raise ValueError("A claim value carries exactly the field named by valueType")
        if self.value_type == "number" and (not self.unit or not self.unit.strip()):
            raise ValueError("Numeric claims require an explicit unit")
        if self.value_type != "number" and self.unit is not None:
            raise ValueError("Only numeric claims carry a unit")
        return self


class Claim(Record):
    """One checkable statement about an object, optionally as a typed property value."""

    statement: str = Field(min_length=1)
    kind: Literal["fact", "source_record", "interpretation"]
    subject_id: Identifier
    property: Identifier | None = None
    value: ClaimValue | None = None
    related_ids: list[Identifier] = Field(default_factory=list)
    valid_time: HistoricalTime | None = None
    qualifiers: str = ""
    evidence_ids: list[Identifier] = Field(default_factory=list)
    certainty: Certainty = "unknown"
    review_status: ReviewStatus = "draft"
    review_note: str = ""
    reviewed_at: datetime | None = None
    rights: UsageRights = Field(default_factory=UsageRights)

    @model_validator(mode="after")
    def validate_claim(self) -> Self:
        if (self.property is None) != (self.value is None):
            raise ValueError("A property claim needs both property and value")
        if self.reviewed_at is not None and self.reviewed_at.tzinfo is None:
            raise ValueError("Review timestamps must include a timezone")
        if self.review_status == "published":
            if not self.evidence_ids or not self.review_note.strip() or self.reviewed_at is None:
                raise ValueError("Published claims require evidence and a recorded review")
        return self


class Participation(Contract):
    """An event participant's sourced role and side; a side is not a permanent alliance."""

    role: str = Field(min_length=1)
    side_id: Identifier | None = None


class Relation(Record):
    relation_type: Identifier = Field(description="关系类型登记表中的 id")
    from_id: Identifier
    to_id: Identifier
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(min_length=1)
    participation: Participation | None = None

    @model_validator(mode="after")
    def validate_participation(self) -> Self:
        if self.participation is not None and self.relation_type != "participated":
            raise ValueError("Only participated relations carry participation details")
        return self


# Sources and evidence --------------------------------------------------------------------


class Source(Record):
    """Work-level identity; each concrete edition is recorded independently."""

    title: str = Field(min_length=1)
    creators: list[str] = Field(default_factory=list)
    source_type: Literal["text", "archaeology", "research", "dataset", "other"]
    url: str | None = None
    coverage: str = ""
    object_id: Identifier | None = Field(default=None, description="作为文献对象时的对象 id")
    rights: UsageRights = Field(default_factory=UsageRights)


class Edition(Record):
    source_id: Identifier
    label: str = Field(min_length=1)
    publisher: str | None = None
    publication: str | None = None
    url: str | None = None
    rights: UsageRights = Field(default_factory=UsageRights)


class Evidence(Record):
    claim_id: Identifier
    edition_id: Identifier
    locator: str = Field(min_length=1, description="卷、篇、页、段或稳定的记录标识")
    relation: Literal["supports", "refutes", "qualifies"]
    excerpt: str | None = None
    interpretation: str = ""
    url: str | None = None


# Curated compositions ----------------------------------------------------------------------


class Authoring(Contract):
    """How a composition was written; AI-assisted text is labelled, never passed off as a source."""

    method: str = Field(min_length=1)
    ai_assisted: bool
    note: str = ""


class Passage(Contract):
    """A chapter or section a curated text draws on, located in a registered edition."""

    edition_id: Identifier
    locator: str = Field(min_length=1)


class ObjectDescription(Record):
    """A curated account of an object, written from the cited claims and source passages."""

    object_id: Identifier
    text: str = Field(min_length=1, description="整理文字，依所引主张与所据篇章撰写")
    claim_ids: list[Identifier] = Field(min_length=1)
    passages: list[Passage] = Field(default_factory=list)
    authoring: Authoring


class TopicSection(Contract):
    """Curated prose that summarises the cited claims; it is not source text."""

    title: str = Field(min_length=1)
    text: str = Field(min_length=1)
    claim_ids: list[Identifier] = Field(min_length=1)


def check_page_year(year: int | None) -> None:
    if year == 0:
        raise ValueError("Historical year notation has no year zero")


class TourStep(Contract):
    """A step sets the shared coordinate (year, focus) and cites the claims it relies on."""

    title: str = Field(min_length=1)
    text: str = Field(min_length=1, description="整理文字，只串联所引主张，不新增史实")
    year: int | None = Field(default=None, description="页面纪年：公元前为负数，无公元0年")
    focus_id: Identifier | None = None
    object_ids: list[Identifier] = Field(default_factory=list)
    claim_ids: list[Identifier] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_year(self) -> Self:
        check_page_year(self.year)
        return self


class Tour(Record):
    title: str = Field(min_length=1)
    summary: str = ""
    topic_id: Identifier | None = None
    steps: list[TourStep] = Field(min_length=1)
    review_status: ReviewStatus = "draft"
    authoring: Authoring


# Media and topic trees --------------------------------------------------------------------------


class Media(Record):
    """An image or an outbound picture-rich page about an object.

    Images shown in the app live in the repository (apps/web/public/<file>, processed by
    scripts/fetch_media.py from sourceUrl). Long articles and galleries stay outside as links.
    """

    object_id: Identifier
    kind: Literal["photo", "rubbing", "drawing", "scan", "map", "other", "article", "gallery"]
    file: str | None = Field(
        default=None, pattern=r"^media/[a-z0-9][a-z0-9/_-]*\.webp$",
        description="仓库内图片，相对 apps/web/public；为空时本条是外部链接",
    )
    source_url: str | None = Field(default=None, description="原图文件地址")
    page_url: str = Field(min_length=1, description="来源页：文件说明页、馆藏条目或外部文章")
    caption: str = Field(min_length=1, description="平实说明：是什么、何时、何地、藏于何处")
    creator: str = ""
    license: str = Field(default="", description="许可，照来源页原样记录")
    primary: bool = Field(default=False, description="对象的主图")
    source_id: Identifier | None = None
    rights: UsageRights = Field(default_factory=UsageRights)

    @model_validator(mode="after")
    def validate_media(self) -> Self:
        urls = [self.page_url, *([self.source_url] if self.source_url else [])]
        if not all(url.startswith("https://") for url in urls):
            raise ValueError("Media URLs must use https")
        if self.file:
            if not self.source_url or not self.license.strip():
                raise ValueError("Stored images need the original file URL and a licence")
            if self.kind in {"article", "gallery"}:
                raise ValueError("Articles and galleries are links, not stored images")
            if self.file.count("..") or "//" in self.file:
                raise ValueError("Media file paths stay inside the media directory")
        elif self.primary or self.source_url:
            raise ValueError("A primary image or an original file URL needs a stored file")
        return self


class TopicNode(Contract):
    """A node on a topic tree: a recorded object with curated text, or an open question."""

    id: Identifier
    kind: Literal["object", "question"] = "object"
    object_id: Identifier | None = None
    title: str = Field(default="", description="问题节点的问题")
    text: str = Field(default="", description="整理文字；对象节点依所引主张撰写，不新增史实")
    lane: int = Field(ge=0, le=12, description="所在列，0 为主干")
    main: bool = Field(default=False, description="是否在主干上，顺读沿主干前进")
    year: int | None = Field(
        default=None, description="纵向位置的页面纪年；对象节点缺省取对象起年，无公元0年"
    )
    attach: list[Identifier] = Field(default_factory=list, description="问题节点所追问的节点")
    figure: Identifier | None = Field(
        default=None, description="代表图像所属的对象，树上的小图取它的主图")
    plate: str | None = Field(default=None, description="立像图片路径；艺术层的再创作，不是例证")
    claim_ids: list[Identifier] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_node(self) -> Self:
        check_page_year(self.year)
        if self.kind == "object":
            if not self.object_id or not self.text.strip() or not self.claim_ids:
                raise ValueError("Object nodes need an object, curated text and cited claims")
            if self.title or self.attach:
                raise ValueError("Only question nodes carry a title or attachments")
        else:
            if not self.title.strip():
                raise ValueError("Question nodes need a question")
            if self.object_id or self.main:
                raise ValueError("Question nodes do not carry an object or the main line")
        return self


class TopicFilm(Contract):
    """A short film made for a topic: art layer, played from the topic header."""

    title: str = Field(min_length=1)
    src: str = Field(min_length=1, description="视频文件路径")
    subtitles: str | None = Field(default=None, description="WebVTT 字幕路径")
    poster: str | None = Field(default=None, description="未播放时的静帧路径")


class Topic(Record):
    """A topic under the civilisation lens. Its tree edges are the evolved_into / influenced
    relations between its nodes' objects, so the tree is a curated view over the shared graph;
    sections hold article-style prose."""

    title: str = Field(min_length=1)
    research_question: str = Field(min_length=1)
    summary: str = ""
    scope: str = Field(default="", description="地域、年代与统计口径的总说明")
    year: int | None = Field(default=None, description="打开专题时的页面纪年，无公元0年")
    order: int | None = Field(default=None, ge=0, description="文明首页排列顺序")
    plate: str | None = Field(default=None, description="图版图片路径")
    film: TopicFilm | None = Field(default=None, description="专题短片，点图版播放")
    object_ids: list[Identifier] = Field(default_factory=list)
    sections: list[TopicSection] = Field(default_factory=list)
    nodes: list[TopicNode] = Field(default_factory=list)
    lanes: list[str] = Field(
        default_factory=list, description="各列的名称，按列号排列；有名称的树画出列线")
    authoring: Authoring

    @model_validator(mode="after")
    def validate_topic(self) -> Self:
        check_page_year(self.year)
        if not self.sections and not self.nodes:
            raise ValueError("A topic needs sections or tree nodes")
        if self.lanes and any(node.lane >= len(self.lanes) for node in self.nodes):
            raise ValueError("Every node lane needs a lane name once lanes are named")
        return self
