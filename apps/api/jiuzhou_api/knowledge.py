"""Validated interchange format for the shared historical knowledge store."""

from collections.abc import Callable
from datetime import datetime
from typing import Any, Literal, Self

from pydantic import Field, model_validator

from jiuzhou_api.atlas import AtlasYear
from jiuzhou_api.domain import (
    Claim,
    Contract,
    Edition,
    Evidence,
    HistoricalObject,
    HistoricalTime,
    HistoricalYear,
    Identifier,
    Media,
    ObjectDescription,
    ObjectTypeRegistry,
    Relation,
    Source,
    Topic,
    Tour,
)


def year_span(start: int, end: int, original: str | None = None) -> HistoricalTime:
    """A source record's inclusive coverage, never an inferred object lifespan."""
    return HistoricalTime(
        original_text=original or f"{start}—{end}（来源记录覆盖年代，无公元0年）",
        start=HistoricalYear.from_signed(start),
        end=HistoricalYear.from_signed(end) if start != end else None,
        precision="range" if start != end else "year",
        certainty="approximate",
        conversion_basis="沿用已导入记录的纪年，不作新的历法换算。",
    )


def time_bounds(time: HistoricalTime | None) -> tuple[int | None, int | None]:
    if time is None or time.precision == "unknown":
        return None, None
    start = time.start.signed if time.start else None
    end = time.end.signed if time.end else (start if time.precision == "year" else None)
    return start, end


class ImportBatch(Contract):
    id: Identifier
    imported_at: datetime
    method: str = Field(min_length=1)
    inputs: dict[str, str] = Field(description="输入文件标识 → SHA-256，不保存机器绝对路径")
    note: str = ""

    @model_validator(mode="after")
    def validate_time(self) -> Self:
        if self.imported_at.tzinfo is None:
            raise ValueError("Import timestamps must include a timezone")
        return self


class MapRecord(Contract):
    id: Identifier
    object_id: Identifier
    layer: Literal["territories", "china-divisions", "atlas"]
    record_id: Identifier
    dataset_id: Identifier
    source_id: Identifier
    edition_id: Identifier
    original_id: str | None = Field(default=None, min_length=1)
    start_year: AtlasYear
    end_year: AtlasYear
    snapshot_year: AtlasYear | None = None
    bbox: tuple[float, float, float, float]
    source_url: str
    properties: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_bounds(self) -> Self:
        west, south, east, north = self.bbox
        if not -180 <= west <= east <= 180 or not -90 <= south <= north <= 90:
            raise ValueError("Map record bounding box is invalid")
        if self.start_year > self.end_year:
            raise ValueError("Map record starts after it ends")
        if self.snapshot_year is not None and (
            self.start_year != self.snapshot_year or self.end_year != self.snapshot_year
        ):
            raise ValueError("A snapshot only covers its recorded year")
        return self


class KnowledgeBundle(Contract):
    """Import format: validate an entire graph before atomically replacing the query index."""

    schema_version: Literal[1] = 1
    objects: list[HistoricalObject] = Field(default_factory=list)
    claims: list[Claim] = Field(default_factory=list)
    relations: list[Relation] = Field(default_factory=list)
    sources: list[Source] = Field(default_factory=list)
    editions: list[Edition] = Field(default_factory=list)
    evidence: list[Evidence] = Field(default_factory=list)
    map_records: list[MapRecord] = Field(default_factory=list)
    topics: list[Topic] = Field(default_factory=list)
    tours: list[Tour] = Field(default_factory=list)
    descriptions: list[ObjectDescription] = Field(default_factory=list)
    media: list[Media] = Field(default_factory=list)
    batches: list[ImportBatch] = Field(default_factory=list)

    def validate_graph(
        self, registry: ObjectTypeRegistry,
        resolve: Callable[[str, str], Any | None] | None = None,
    ) -> None:
        # Online revisions validate the edited graph against records already in SQLite.
        collections: dict[int, tuple[str, dict[str, Any]]] = {}
        def index(items: list[Any], name: str) -> dict[str, Any]:
            result = {item.id: item for item in items}
            if len(result) != len(items):
                raise ValueError(f"Duplicate {name} identifiers")
            kind = {
                "map record": "map_records", "evidence": "evidence", "media": "media",
                "batch": "batches",
            }.get(name, name + "s")
            collections[id(result)] = (kind, result)
            return result

        objects = index(self.objects, "object")
        claims = index(self.claims, "claim")
        sources = index(self.sources, "source")
        editions = index(self.editions, "edition")
        evidence = index(self.evidence, "evidence")
        maps = index(self.map_records, "map record")
        batches = index(self.batches, "batch")
        index(self.relations, "relation")
        topics = index(self.topics, "topic")
        index(self.tours, "tour")
        index(self.descriptions, "description")
        index(self.media, "media")
        types = {item.id: item for item in registry.types}
        relation_types = {item.id: item for item in registry.relation_types}

        def require(ident: str, collection: dict[str, Any], context: str) -> Any:
            if ident not in collection and resolve and id(collection) in collections:
                value = resolve(collections[id(collection)][0], ident)
                if value is not None:
                    collection[ident] = value
            if ident not in collection:
                raise ValueError(f"{context}: unknown reference {ident}")
            return collection[ident]

        for collection in (objects, claims, sources, editions, evidence, topics):
            for item in collection.values():
                if item.import_batch_id:
                    require(item.import_batch_id, batches, item.id)
        for obj in self.objects:
            definition = require(obj.type, types, obj.id)
            for claim_id in obj.claim_ids:
                claim = require(claim_id, claims, obj.id)
                if claim.subject_id != obj.id:
                    raise ValueError(f"{obj.id} lists another object's claim")
            for name in obj.names:
                for claim_id in name.claim_ids:
                    require(claim_id, claims, obj.id)
            for footprint in obj.footprints:
                if footprint.form not in definition.spatial:
                    raise ValueError(f"{obj.id}: unsupported spatial form {footprint.form}")
                if footprint.source_id:
                    require(footprint.source_id, sources, obj.id)
                for claim_id in footprint.claim_ids:
                    require(claim_id, claims, obj.id)
                if footprint.geometry_ref:
                    record = require(footprint.geometry_ref, maps, obj.id)
                    if record.object_id != obj.id:
                        raise ValueError(f"{obj.id} references another object's geometry")
                    start, end = time_bounds(footprint.valid_time)
                    if (start is not None and start < record.start_year) or (
                        end is not None and end > record.end_year
                    ):
                        raise ValueError(f"{obj.id} extends geometry beyond its source coverage")
        for claim in self.claims:
            obj = require(claim.subject_id, objects, claim.id)
            if claim.id not in obj.claim_ids:
                raise ValueError(f"{claim.id} is absent from its subject's claimIds")
            for ident in claim.related_ids:
                require(ident, objects, claim.id)
            for ident in claim.evidence_ids:
                item = require(ident, evidence, claim.id)
                if item.claim_id != claim.id:
                    raise ValueError(f"{claim.id} lists another claim's evidence")
            if claim.property:
                properties = {item.id: item for item in types[obj.type].properties}
                prop = require(claim.property, properties, claim.id)
                if claim.value is None or claim.value.value_type != prop.value_type:
                    raise ValueError(f"{claim.id}: property value type does not match registry")
                if claim.value.object_id:
                    target = require(claim.value.object_id, objects, claim.id)
                    if prop.object_types and target.type not in prop.object_types:
                        raise ValueError(f"{claim.id}: invalid property target type")
        for item in self.evidence:
            claim = require(item.claim_id, claims, item.id)
            require(item.edition_id, editions, item.id)
            if item.id not in claim.evidence_ids:
                raise ValueError(f"{item.id} is absent from its claim's evidenceIds")
        for edition in self.editions:
            require(edition.source_id, sources, edition.id)
        for source in self.sources:
            if source.object_id:
                obj = require(source.object_id, objects, source.id)
                if obj.type != "work":
                    raise ValueError(f"{source.id} must reference a work object")
        for record in self.map_records:
            require(record.object_id, objects, record.id)
            require(record.source_id, sources, record.id)
            edition = require(record.edition_id, editions, record.id)
            if edition.source_id != record.source_id:
                raise ValueError(f"{record.id}: edition and source do not match")
        for relation in self.relations:
            definition = require(relation.relation_type, relation_types, relation.id)
            left = require(relation.from_id, objects, relation.id)
            right = require(relation.to_id, objects, relation.id)
            if relation.participation and relation.participation.side_id:
                side = require(relation.participation.side_id, objects, relation.id)
                if side.type not in {"person", "group", "polity"}:
                    raise ValueError(f"{relation.id}: invalid participation side type")
            if left.type not in definition.from_types or right.type not in definition.to_types:
                raise ValueError(f"{relation.id}: invalid relation endpoint types")
            if relation.import_batch_id:
                require(relation.import_batch_id, batches, relation.id)
            for ident in relation.claim_ids:
                claim = require(ident, claims, relation.id)
                mentioned = {claim.subject_id, *claim.related_ids}
                if claim.value and claim.value.object_id:
                    mentioned.add(claim.value.object_id)
                if not {relation.from_id, relation.to_id} <= mentioned:
                    raise ValueError(f"{relation.id}: claim does not reference both endpoints")
                if (relation.participation and relation.participation.side_id
                        and relation.participation.side_id not in mentioned):
                    raise ValueError(f"{relation.id}: claim does not reference participation side")
        for topic in self.topics:
            for ident in topic.object_ids:
                require(ident, objects, topic.id)
            for section in topic.sections:
                for ident in section.claim_ids:
                    require(ident, claims, topic.id)
        described: set[str] = set()
        for description in self.descriptions:
            if description.import_batch_id:
                require(description.import_batch_id, batches, description.id)
            require(description.object_id, objects, description.id)
            if description.object_id in described:
                raise ValueError(f"{description.object_id} has more than one description")
            described.add(description.object_id)
            for ident in description.claim_ids:
                require(ident, claims, description.id)
            for passage in description.passages:
                require(passage.edition_id, editions, description.id)
        for tour in self.tours:
            if tour.import_batch_id:
                require(tour.import_batch_id, batches, tour.id)
            if tour.topic_id:
                require(tour.topic_id, topics, tour.id)
            for step in tour.steps:
                for ident in [*([step.focus_id] if step.focus_id else []), *step.object_ids]:
                    require(ident, objects, tour.id)
                for ident in step.claim_ids:
                    require(ident, claims, tour.id)
        primaries: set[str] = set()
        for item in self.media:
            if item.import_batch_id:
                require(item.import_batch_id, batches, item.id)
            require(item.object_id, objects, item.id)
            if item.source_id:
                require(item.source_id, sources, item.id)
            if item.primary:
                if item.object_id in primaries:
                    raise ValueError(f"{item.object_id} has more than one primary image")
                primaries.add(item.object_id)
        orders = [topic.order for topic in self.topics if topic.order is not None]
        if len(set(orders)) != len(orders):
            raise ValueError("Topics need distinct orders")
        for topic in self.topics:
            nodes = {node.id: node for node in topic.nodes}
            if len(nodes) != len(topic.nodes):
                raise ValueError(f"{topic.id}: duplicate node identifiers")
            placed = [node.object_id for node in topic.nodes if node.object_id]
            if len(set(placed)) != len(placed):
                raise ValueError(f"{topic.id}: an object appears twice in one tree")
            for node in topic.nodes:
                context = f"{topic.id}/{node.id}"
                if node.object_id:
                    require(node.object_id, objects, context)
                for ident in node.claim_ids:
                    require(ident, claims, context)
                if node.figure:
                    require(node.figure, objects, context)
                for ident in node.attach:
                    if ident not in nodes or ident == node.id:
                        raise ValueError(f"{context}: attachment must be another node in this tree")
