"""M0 data contracts; persistence and publication workflows are not implemented yet."""

from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

Identifier = Annotated[str, Field(min_length=1)]
Permission = Literal["unknown", "allowed", "forbidden"]
Certainty = Literal["certain", "approximate", "disputed", "unknown"]
ReviewStatus = Literal["draft", "in_review", "published", "withdrawn"]


class Contract(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )


class HistoricalYear(Contract):
    """Civil BCE/CE notation deliberately has no year zero."""

    era: Literal["BCE", "CE"]
    year: int = Field(gt=0, strict=True)

    @property
    def order(self) -> int:
        return 1 - self.year if self.era == "BCE" else self.year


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


class Entity(Record):
    name: str = Field(min_length=1)
    aliases: list[str] = Field(default_factory=list)
    external_ids: dict[str, str] = Field(default_factory=dict)
    claim_ids: list[Identifier] = Field(default_factory=list)


class Person(Entity):
    kind: Literal["person"] = "person"
    birth: HistoricalTime | None = None
    death: HistoricalTime | None = None


class Position(Contract):
    longitude: float = Field(ge=-180, le=180)
    latitude: float = Field(ge=-90, le=90)
    precision: Literal["exact", "approximate"]
    claim_ids: list[Identifier] = Field(min_length=1)
    valid_time: HistoricalTime | None = None


class PlaceName(Contract):
    name: str = Field(min_length=1)
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(default_factory=list)


class Place(Entity):
    kind: Literal["place"] = "place"
    names: list[PlaceName] = Field(default_factory=list)
    positions: list[Position] = Field(default_factory=list)


class Organization(Entity):
    kind: Literal["organization"] = "organization"
    organization_type: Literal["polity", "institution", "other"]
    valid_time: HistoricalTime | None = None


class Event(Entity):
    kind: Literal["event"] = "event"
    time: HistoricalTime
    participant_ids: list[Identifier] = Field(default_factory=list)
    place_ids: list[Identifier] = Field(default_factory=list)
    categories: list[str] = Field(default_factory=list)
    parent_event_id: Identifier | None = None


class Concept(Entity):
    kind: Literal["concept"] = "concept"
    concept_type: Literal["institution", "technology", "idea", "economy", "society", "other"]


class Claim(Record):
    statement: str = Field(min_length=1)
    kind: Literal["fact", "source_record", "interpretation"]
    entity_ids: list[Identifier] = Field(min_length=1)
    valid_time: HistoricalTime | None = None
    place_ids: list[Identifier] = Field(default_factory=list)
    qualifiers: str = ""
    evidence_ids: list[Identifier] = Field(default_factory=list)
    certainty: Certainty = "unknown"
    review_status: ReviewStatus = "draft"
    review_note: str = ""
    reviewed_at: datetime | None = None
    rights: UsageRights = Field(default_factory=UsageRights)

    @model_validator(mode="after")
    def validate_published_claim(self) -> Self:
        if self.review_status == "published":
            if not self.evidence_ids or not self.review_note.strip() or self.reviewed_at is None:
                raise ValueError("Published claims require evidence and a recorded review")
            if self.reviewed_at.tzinfo is None:
                raise ValueError("Review timestamps must include a timezone")
        return self


class Source(Record):
    """Work-level identity; each concrete edition is recorded independently."""

    title: str = Field(min_length=1)
    creators: list[str] = Field(default_factory=list)
    source_type: Literal["text", "archaeology", "research", "dataset", "other"]
    url: str | None = None
    coverage: str = ""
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


class Relationship(Record):
    from_entity_id: Identifier
    to_entity_id: Identifier
    relationship_type: str = Field(min_length=1)
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(min_length=1)


class Topic(Entity):
    kind: Literal["topic"] = "topic"
    research_question: str = Field(min_length=1)
    entity_ids: list[Identifier] = Field(default_factory=list)


class TourStep(Contract):
    title: str = Field(min_length=1)
    entity_ids: list[Identifier] = Field(default_factory=list)
    claim_ids: list[Identifier] = Field(min_length=1)


class Tour(Entity):
    kind: Literal["tour"] = "tour"
    topic_id: Identifier | None = None
    steps: list[TourStep] = Field(default_factory=list)
    review_status: ReviewStatus = "draft"
