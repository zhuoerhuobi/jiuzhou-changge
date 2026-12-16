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
    summary: str | None = Field(default=None, min_length=1, pattern=r"\S")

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


ExhibitionGenre = Literal["turning_point", "figures", "inquiry", "comparison"]


class DynastyTheme(Contract):
    """Visual accent and motif for an exhibition stage, preserving bright paper ground."""

    era_key: str = Field(min_length=1)
    accent: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    accent_soft: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    paper_tint: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    seal_text: str = Field(min_length=1, max_length=6)
    motif: Literal["tang-scroll", "ming-woodcut", "qing-court", "ink-stele", "plain"] = "plain"


class AudioTrack(Contract):
    """Ambient instrumental track served under /audio/."""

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


class DeskEntry(Contract):
    id: Identifier
    claim_id: Identifier
    evidence_id: Identifier | None = None
    stance_label: str = Field(min_length=1)
    source_meta: str = Field(min_length=1)
    highlight_spans: list[str] = Field(default_factory=list)
    gloss: str = Field(min_length=1)


class DeskCase(Contract):
    id: Identifier
    label: str = Field(min_length=1)
    entries: list[DeskEntry] = Field(min_length=2, max_length=4)


class ReadingNote(Contract):
    """A contextual gloss, or a shared account of one of this object's relations."""

    object_id: Identifier
    aliases: list[Identifier] = Field(default_factory=list)
    text: str | None = Field(default=None, min_length=1, pattern=r"\S")
    relation_id: Identifier | None = None
    related_ids: list[Identifier] = Field(default_factory=list)
    claim_ids: list[Identifier] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_note(self) -> Self:
        if bool(self.text) == bool(self.relation_id):
            raise ValueError("Provide text or relationId for a reading note")
        return self


class SceneDate(Contract):
    paragraph: int = Field(ge=1, description="切换纪年的段落，从 0 起算")
    year: int
    label: str = Field(min_length=1)


class SceneBase(Contract):
    id: Identifier
    act: str | None = None
    label: str | None = None
    title: str = Field(min_length=1)
    year: int | None = Field(default=None, description="页面纪年：公元前为负数，无公元0年")
    year_label: str | None = None
    lead: str | None = None
    text: str = Field(min_length=1, description="整理文字，只串联所引主张，不新增史实")
    focus_id: Identifier | None = None
    object_ids: list[Identifier] = Field(min_length=1)
    claim_ids: list[Identifier] = Field(min_length=1)
    hero_media: str | None = Field(
        default=None, pattern=r"^(media|portraits)/[a-z0-9][a-z0-9/_-]*\.webp$",
    )
    next_date: SceneDate | None = None
    former_ids: list[Identifier] = Field(default_factory=list)
    notes: list[ReadingNote] = Field(default_factory=list)
    cases: list[DeskCase] = Field(default_factory=list, max_length=2)
    audio_cue: SceneAudioCue | None = None
    reading_seconds: int | None = Field(default=None, ge=10, le=600)

    @model_validator(mode="after")
    def validate_year(self) -> Self:
        check_page_year(self.year)
        if self.next_date:
            check_page_year(self.next_date.year)
            if self.next_date.paragraph >= len(self.text.split("\n\n")):
                raise ValueError("nextDate must refer to a paragraph in the scene")
        return self


class CoverScene(SceneBase):
    kind: Literal["cover"] = "cover"
    kicker: str = Field(min_length=1)
    subtitle: str = Field(min_length=1)
    question: str = Field(min_length=1)
    seal_chars: list[str] = Field(min_length=2, max_length=4)
    cast_ids: list[Identifier] = Field(default_factory=list)
    reading_minutes: int = Field(ge=1, le=120)
    sources_note: str = Field(min_length=1)


class MapCameraSpec(Contract):
    bounds: tuple[float, float, float, float] | None = None
    center: tuple[float, float] | None = None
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
    id: Identifier
    label: str = Field(min_length=1)
    waypoints: list[Identifier] = Field(min_length=2)
    curve: Literal["straight", "arc_left", "arc_right"] = "arc_right"
    approximate: bool = True
    start_at: float = Field(default=0, ge=0, lt=1)
    end_at: float = Field(default=1, gt=0, le=1)
    style: Literal["advance", "retreat", "expedition", "envoy"] = "advance"
    color_role: Literal["zhu", "ink", "ochre", "polity"] = "zhu"
    order: int = Field(default=1, ge=1)
    claim_ids: list[Identifier] = Field(min_length=1)

    @model_validator(mode="after")
    def check_interval(self) -> Self:
        if self.end_at <= self.start_at:
            raise ValueError("endAt must follow startAt")
        return self


class MapPin(Contract):
    object_id: Identifier
    anchor_id: Identifier
    style: Literal["portrait", "event", "city"] = "city"
    label: str | None = None
    sublabel: str | None = None
    emphasis: Literal["primary", "secondary"] = "primary"


class MapScene(SceneBase):
    kind: Literal["map"] = "map"
    year: int = Field(description="舆图景必须指定纪年，公元前为负数，无公元0年")
    camera: MapCameraSpec
    start_camera: MapCameraSpec | None = None
    mobile_camera: MapCameraSpec | None = None
    highlight_polities: list[HighlightPolity] = Field(default_factory=list)
    dim_other_polities: bool = True
    show_divisions: bool = False
    show_places: bool = True
    routes: list[MapRoute] = Field(default_factory=list)
    pins: list[MapPin] = Field(default_factory=list)
    caption_position: Literal["left", "right", "bottom"] = "left"
    transition_from_prev: Literal["fly", "cut"] = "fly"


class StageQuote(Contract):
    text: str = Field(min_length=1)
    claim_id: Identifier
    source_label: str = Field(min_length=1)


class StageFigure(Contract):
    object_id: Identifier
    role_tag: str = Field(min_length=1)
    side: Literal["left", "right", "center"] | None = None
    life_label: str | None = None
    stance: str = Field(min_length=1)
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


class DeskScene(SceneBase):
    kind: Literal["desk"] = "desk"
    question: str = Field(min_length=1)
    context: str | None = None
    cases: list[DeskCase] = Field(min_length=1, max_length=2)
    witness_ids: list[Identifier] = Field(default_factory=list)
    afterthought: str | None = None
    verdict_policy: Literal["parallel_only"] = "parallel_only"


class JuxtaposeMetric(Contract):
    label: str = Field(min_length=1)
    value: str = Field(min_length=1)
    unit: str | None = None
    note: str | None = None
    claim_id: Identifier


class JuxtaposeColumn(Contract):
    label: str = Field(min_length=1)
    year: int | None = None
    year_label: str = Field(min_length=1)
    tone: Literal["flourish", "rupture", "neutral"] = "neutral"
    summary: str = Field(min_length=1)
    metrics: list[JuxtaposeMetric] = Field(default_factory=list)
    portrait_ids: list[Identifier] = Field(default_factory=list)
    object_ids: list[Identifier] = Field(default_factory=list)
    show_locator: bool = False

    @model_validator(mode="after")
    def validate_column_year(self) -> Self:
        check_page_year(self.year)
        return self


class NextLink(Contract):
    kind: Literal["map", "object", "exhibition", "topic", "lens"]
    target_id: Identifier | None = None
    lens: Literal["map", "chronicle", "people", "culture", "variants", "exhibition"] | None = None
    year: int | None = None
    label: str = Field(min_length=1)
    note: str | None = None

    @model_validator(mode="after")
    def validate_link_year(self) -> Self:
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


class PlateLine(Contract):
    text: str = Field(min_length=1)
    label: str | None = None
    highlight: str | None = None


class PlateScene(SceneBase):
    """A continuously read illustration, collection image or typeset source leaf."""

    kind: Literal["plate"] = "plate"
    media_id: Identifier | None = None
    lines: list[PlateLine] = Field(default_factory=list)
    heading: str | None = None
    byline: str | None = None
    verse: StageQuote | None = None

    @model_validator(mode="after")
    def check_plate(self) -> Self:
        if sum(map(bool, (self.media_id, self.hero_media, self.lines))) != 1:
            raise ValueError("A plate needs exactly one image, media record or text selection")
        if self.lines and not self.byline:
            raise ValueError("Provide the source for a typeset selection")
        for line in self.lines:
            if line.highlight and line.highlight not in line.text:
                raise ValueError("The highlighted text must occur in the source line")
        return self


ExhibitionScene = Annotated[
    CoverScene | MapScene | PortraitsScene | DeskScene | JuxtaposeScene | PlateScene,
    Field(discriminator="kind"),
]


class Exhibition(Record):
    continuous: bool = False
    title: str = Field(min_length=1)
    subtitle: str = Field(min_length=1)
    genre: ExhibitionGenre
    era_label: str = Field(min_length=1)
    year_start: int
    year_end: int
    research_question: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    order: int = Field(default=100, ge=0)
    cover_image: str | None = Field(
        default=None, pattern=r"^(media|portraits)/[a-z0-9][a-z0-9/_-]*\.webp$",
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
        if self.continuous:
            for scene in self.scenes:
                if scene.kind not in {"cover", "map", "portraits", "plate"}:
                    raise ValueError("Use cases or a plate for a continuous reading")
                targets = {note.object_id for note in scene.notes}
                if scene.kind == "portraits" and any(
                    f.object_id not in targets for f in scene.figures
                ):
                    raise ValueError(f"{scene.id}: each portrait needs a reading note")
                if scene.kind == "map" and any(p.object_id not in targets for p in scene.pins):
                    raise ValueError(f"{scene.id}: each pin needs a reading note")
        if not self.continuous and any(s.kind == "plate" for s in self.scenes):
            raise ValueError("A plate requires the continuous reader")
        if self.scenes[0].kind != "cover":
            raise ValueError("First scene of an Exhibition must have kind='cover'")
        return self


# Media and topic trees --------------------------------------------------------------------------


class Media(Record):
    """An image or an outbound picture-rich page about an object.

    Images use resource-relative paths. Offline assets live under apps/web/public, while
    online uploads live in the independent Nginx resource volume. Articles remain links.
    """

    object_id: Identifier
    kind: Literal["photo", "rubbing", "drawing", "scan", "map", "other", "article", "gallery"]
    file: str | None = Field(
        default=None, pattern=r"^media/[a-z0-9][a-z0-9/_-]*\.webp$",
        description="资源相对路径，正式部署由 Nginx 映射；为空时本条是外部链接",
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
