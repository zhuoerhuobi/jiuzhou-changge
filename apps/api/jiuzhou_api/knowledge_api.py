"""Read APIs shared by the map, dossiers, chronology and future knowledge lenses."""

import math
import sqlite3
from collections.abc import Iterator
from contextlib import ExitStack
from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import AfterValidator

from jiuzhou_api.atlas import nonzero_year
from jiuzhou_api.domain import (
    Claim,
    Contract,
    DynastyTheme,
    Edition,
    Evidence,
    Exhibition,
    ExhibitionGenre,
    HistoricalObject,
    HistoricalTime,
    Media,
    ObjectDescription,
    ObjectName,
    Relation,
    ReviewStatus,
    Source,
    Topic,
)
from jiuzhou_api.knowledge import ImportBatch, MapRecord
from jiuzhou_api.reading import Reading, reading
from jiuzhou_api.store import KnowledgeStore, open_store

router = APIRouter(prefix="/api/v1", tags=["历史知识"])
Year = Annotated[int, AfterValidator(nonzero_year)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


def current_store() -> Iterator[KnowledgeStore]:
    with ExitStack() as stack:
        try:
            store = stack.enter_context(open_store())
        except (OSError, sqlite3.Error, ValueError) as exc:
            raise HTTPException(
                status_code=503,
                detail="历史数据库暂不可用。",
            ) from exc
        yield store


Store = Annotated[KnowledgeStore, Depends(current_store)]


def bounds(bbox: Annotated[str | None, Query(description="west,south,east,north")] = None
           ) -> tuple[float, float, float, float] | None:
    if bbox is None:
        return None
    try:
        west, south, east, north = map(float, bbox.split(","))
        if not all(math.isfinite(value) for value in (west, south, east, north)):
            raise ValueError("Nonfinite bounds")
        if not -180 <= west <= east <= 180 or not -90 <= south <= north <= 90:
            raise ValueError("Invalid bounds")
    except ValueError as exc:
        raise HTTPException(
            status_code=422, detail="bbox 应为有效的 west,south,east,north。"
        ) from exc
    return west, south, east, north


def record(store: KnowledgeStore, collection: str, ident: str) -> dict[str, Any]:
    result = store.get(collection, ident)
    if result is None:
        raise HTTPException(status_code=404, detail="本库尚未收录这条记录。")
    return result


class Page[T](Contract):
    items: list[T]
    total: int
    limit: int
    offset: int


class ObjectSummary(Contract):
    id: str
    type: str
    name: str
    names: list[ObjectName]
    valid_time: HistoricalTime | None
    birth_year: int | None = None
    start_year: int | None = None
    end_year: int | None = None
    span_basis: Literal["own", "records"] | None = None


class TopicPlacement(Contract):
    """Where an object sits in a topic tree: as a node, or as an exemplar of a node's object."""

    topic_id: str
    title: str
    node_id: str
    node_name: str
    via: str | None = None


class ExhibitionPlacement(Contract):
    exhibition_id: str
    title: str
    scene_id: str
    heading: str
    year: int | None = None
    year_label: str | None = None
    text: str


class Dossier(Contract):
    object: HistoricalObject
    reading: Reading
    claims: list[Claim]
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]
    references: list[HistoricalObject] = []
    description: ObjectDescription | None = None
    topics: list[TopicPlacement] = []
    exhibitions: list[ExhibitionPlacement] = []
    media: list[Media] = []


class ClaimProvenance(Contract):
    claim: Claim
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]


class ObjectLabel(Contract):
    subject_id: str
    property: str
    text: str
    valid_time: HistoricalTime | None = None


class RelatedObjects(Page[Relation]):
    objects: list[HistoricalObject]
    labels: list[ObjectLabel] = []


class PointGeometry(Contract):
    type: Literal["Point"] = "Point"
    coordinates: tuple[float, float]


class PointProperties(Contract):
    object_id: str
    type: str
    name: str
    precision: Literal["exact", "approximate", "schematic"]
    nature: Literal["territory", "influence", "administration", "seat", "location"]
    start_year: int | None
    end_year: int | None
    valid_time: HistoricalTime
    claim_ids: list[str]
    source_id: str | None


class PointFeature(Contract):
    type: Literal["Feature"] = "Feature"
    id: str
    geometry: PointGeometry
    properties: PointProperties


class PointCollection(Contract):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[PointFeature]


class TimelineEntry(Contract):
    object: ObjectSummary
    start_year: int | None
    end_year: int | None
    precision: Literal["year", "range"]
    certainty: Literal["certain", "approximate", "disputed", "unknown"]
    original_text: str
    claim_ids: list[str]


def object_types(store: Store, types: Annotated[str | None, Query(max_length=200)] = None
                 ) -> list[str] | None:
    if types is None:
        return None
    result = list(dict.fromkeys(item.strip() for item in types.split(",")))
    if not set(result) <= {item.id for item in store.object_types().types}:
        raise HTTPException(status_code=422, detail="types 应为逗号分隔的已登记对象类型。")
    return result


@router.get("/footprints", response_model=PointCollection)
def footprints(
    store: Store, year: Year,
    types: Annotated[list[str] | None, Depends(object_types)],
    bbox: Annotated[tuple[float, float, float, float] | None, Depends(bounds)] = None,
) -> dict[str, Any]:
    return store.point_features(year, types, bbox)


@router.get("/timeline", response_model=Page[TimelineEntry])
def timeline(
    store: Store, start: Year, end: Year,
    types: Annotated[list[str] | None, Depends(object_types)],
    limit: Limit = 30, offset: Offset = 0,
) -> dict[str, Any]:
    if start > end:
        raise HTTPException(status_code=422, detail="start 不得晚于 end。")
    return store.timeline_page(start, end, types, limit, offset)


class TimelineIndexEntry(Contract):
    id: str
    type: str
    name: str
    start_year: int
    end_year: int | None
    certainty: Literal["certain", "approximate", "disputed", "unknown"]
    original_text: str
    described: bool


class TimelineIndex(Contract):
    items: list[TimelineIndexEntry]


@router.get("/timeline/index", response_model=TimelineIndex)
def timeline_index(
    store: Store, types: Annotated[list[str] | None, Depends(object_types)],
) -> dict[str, Any]:
    return store.timeline_index(types)


class KnowledgeStatus(Contract):
    online_authoring: bool = False
    content_revision: int = 0
    last_edited_at: str | None = None
    schema_version: int
    input_fingerprint: str
    built_at: datetime
    counts: dict[str, int]
    object_types: dict[str, int]
    division_geometry_included: bool
    bundle_files: list[str]
    batch_ids: list[str]
    note: str


@router.get("/knowledge/status", response_model=KnowledgeStatus)
def knowledge_status(store: Store) -> dict[str, Any]:
    metadata = store.metadata()
    metadata["batchIds"] = [item["id"] for item in metadata.pop("batches")]
    return metadata


@router.get("/import-batches/{batch_id}", response_model=ImportBatch)
def import_batch(batch_id: str, store: Store) -> dict[str, Any]:
    for batch in store.metadata()["batches"]:
        if batch["id"] == batch_id:
            return batch
    raise HTTPException(status_code=404, detail="没有这个资料导入批次。")


@router.get("/objects", response_model=Page[ObjectSummary])
def objects(
    store: Store,
    q: Annotated[str, Query(max_length=100)] = "",
    object_type: Annotated[str | None, Query(alias="type")] = None,
    year: Annotated[Year | None, Query(description="按有记录的历史年份筛选；公元前为负数")] = None,
    start: Annotated[Year | None, Query(description="与 end 同用：区间内有时间记录")] = None,
    end: Year | None = None,
    bbox: Annotated[tuple[float, float, float, float] | None, Depends(bounds)] = None,
    source_id: Annotated[str | None, Query(alias="sourceId")] = None,
    sort_by: Annotated[Literal["name", "birth"], Query(alias="sort")] = "name",
    limit: Limit = 30,
    offset: Offset = 0,
) -> dict[str, Any]:
    if object_type and object_type not in {item.id for item in store.object_types().types}:
        raise HTTPException(status_code=422, detail="对象类型未登记。")
    if (start is None) != (end is None) or (start is not None and end is not None and start > end):
        raise HTTPException(status_code=422,
                            detail="start 与 end 须同时给出，且 start 不得晚于 end。")
    if year is not None and start is not None:
        raise HTTPException(status_code=422, detail="year 与 start/end 不可同用。")
    span = (start, end) if start is not None and end is not None else None
    return store.object_page(query=q.strip(), object_type=object_type, year=year, span=span,
                             bbox=bbox, source_id=source_id, limit=limit, offset=offset,
                             sort_by=sort_by)


@router.get("/objects/resolve", response_model=HistoricalObject)
def resolve_object(
    store: Store, layer: Literal["territories", "china-divisions", "atlas"],
    record_id: Annotated[str, Query(alias="recordId", min_length=1)],
) -> dict[str, Any]:
    row = store.connection.execute(
        "SELECT object_id FROM map_records WHERE layer=? AND record_id=?", (layer, record_id)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="本库尚未关联这条地图记录。")
    return record(store, "objects", row[0])


@router.get("/objects/{object_id}", response_model=HistoricalObject)
def historical_object(object_id: str, store: Store) -> dict[str, Any]:
    return record(store, "objects", object_id)


@router.get("/objects/{object_id}/dossier", response_model=Dossier)
def dossier(object_id: str, store: Store) -> dict[str, Any]:
    result = store.dossier(object_id)
    if result is None:
        raise HTTPException(status_code=404, detail="本库尚未收录这个对象。")
    result["reading"] = reading(store.connection, result["object"])
    return result


@router.get("/objects/{object_id}/relations", response_model=RelatedObjects)
def object_relations(
    object_id: str, store: Store, year: Year | None = None,
    relation_type: Annotated[str | None, Query(alias="relationType")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 30, offset: Offset = 0,
) -> dict[str, Any]:
    record(store, "objects", object_id)
    if relation_type and relation_type not in {
        item.id for item in store.object_types().relation_types
    }:
        raise HTTPException(status_code=422, detail="关系类型未登记。")
    return store.related_page(object_id, year=year, relation_type=relation_type,
                              limit=limit, offset=offset)


@router.get("/objects/{object_id}/map-records", response_model=Page[MapRecord])
def object_map_records(
    object_id: str, store: Store, year: Year | None = None,
    limit: Limit = 30, offset: Offset = 0,
) -> dict[str, Any]:
    record(store, "objects", object_id)
    return store.map_page(object_id, year=year, limit=limit, offset=offset)


class ClaimEntry(Contract):
    claim: Claim
    subject: ObjectSummary
    start_year: int | None
    end_year: int | None


@router.get("/claims", response_model=Page[ClaimEntry])
def claims(
    store: Store, types: Annotated[list[str] | None, Depends(object_types)],
    start: Year | None = None, end: Year | None = None,
    properties: Annotated[str | None, Query(max_length=200)] = None,
    certainty: Literal["certain", "approximate", "disputed", "unknown"] | None = None,
    limit: Limit = 30, offset: Offset = 0,
) -> dict[str, Any]:
    if start is not None and end is not None and start > end:
        raise HTTPException(status_code=422, detail="start 不得晚于 end。")
    names = [item for item in (properties or "").split(",") if item] or None
    known = {prop.id for kind in store.object_types().types for prop in kind.properties}
    if names and not set(names) <= known:
        raise HTTPException(status_code=422, detail="属性未登记。")
    return store.claim_page(start=start, end=end, types=types, properties=names,
                            certainty=certainty, limit=limit, offset=offset)


class VariantGroup(Contract):
    property: str | None
    claims: list[Claim]


class VariantSubject(Contract):
    subject: ObjectSummary
    groups: list[VariantGroup]


class Variants(Page[VariantSubject]):
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]


@router.get("/variants", response_model=Variants)
def variants(store: Store, start: Year, end: Year,
             limit: Limit = 30, offset: Offset = 0) -> dict[str, Any]:
    if start > end:
        raise HTTPException(status_code=422, detail="start 不得晚于 end。")
    return store.variants(start, end, limit, offset)


@router.get("/claims/{claim_id}", response_model=Claim)
def claim(claim_id: str, store: Store) -> dict[str, Any]:
    return record(store, "claims", claim_id)


@router.get("/claims/{claim_id}/provenance", response_model=ClaimProvenance)
def claim_provenance(claim_id: str, store: Store) -> dict[str, Any]:
    item = record(store, "claims", claim_id)
    evidence = store.many("evidence", item["evidenceIds"])
    editions = store.many("editions", [entry["editionId"] for entry in evidence])
    return {"claim": item, "evidence": evidence, "editions": editions,
            "sources": store.many("sources", [entry["sourceId"] for entry in editions])}


@router.get("/relations/{relation_id}", response_model=Relation)
def relation(relation_id: str, store: Store) -> dict[str, Any]:
    return record(store, "relations", relation_id)


@router.get("/evidence/{evidence_id}", response_model=Evidence)
def evidence_record(evidence_id: str, store: Store) -> dict[str, Any]:
    return record(store, "evidence", evidence_id)


class EditionCitation(Contract):
    edition: Edition
    evidence: int
    claims: int


class SourceCitations(Contract):
    source: Source
    editions: list[EditionCitation]


class CitedClaim(Contract):
    claim: Claim
    subject: ObjectSummary
    evidence: list[Evidence]


@router.get("/citations", response_model=list[SourceCitations])
def citations(store: Store) -> list[dict[str, Any]]:
    return store.citations()


@router.get("/editions/{edition_id}/claims", response_model=Page[CitedClaim])
def edition_claims(edition_id: str, store: Store, limit: Limit = 30, offset: Offset = 0
                   ) -> dict[str, Any]:
    record(store, "editions", edition_id)
    return store.edition_claims(edition_id, limit, offset)


@router.get("/editions/{edition_id}", response_model=Edition)
def edition_record(edition_id: str, store: Store) -> dict[str, Any]:
    return record(store, "editions", edition_id)


@router.get("/sources/{source_id}", response_model=Source)
def source_record(source_id: str, store: Store) -> dict[str, Any]:
    return record(store, "sources", source_id)


class FeaturedObjectRef(Contract):
    id: str
    name: str


class ExhibitionListing(Contract):
    continuous: bool = False
    id: str
    title: str
    subtitle: str
    genre: ExhibitionGenre
    era_label: str
    year_start: int
    year_end: int
    research_question: str
    summary: str
    order: int
    cover_image: str | None = None
    theme: DynastyTheme
    scene_count: int
    reading_minutes: int
    has_audio: bool
    acts: list[str]
    featured_object_ids: list[str]
    featured_objects: list[FeaturedObjectRef] = []
    review_status: ReviewStatus


class ExhibitionView(Contract):
    exhibition: Exhibition
    objects: list[HistoricalObject]
    claims: list[Claim]
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]
    media: list[Media]
    relations: list[Relation]


def _can_view_drafts(request: Request, store: KnowledgeStore, include_drafts: bool) -> bool:
    if not include_drafts:
        return False
    from jiuzhou_api.accounts import session_for

    session, _ = session_for(request, store)
    return session.user is not None


@router.get("/exhibitions", response_model=list[ExhibitionListing])
def exhibitions(
    request: Request, store: Store, include_drafts: bool = False,
) -> list[dict[str, Any]]:
    return store.exhibition_listing(
        include_drafts=_can_view_drafts(request, store, include_drafts),
    )


@router.get("/exhibitions/{exhibition_id}", response_model=ExhibitionView)
def exhibition(
    exhibition_id: str, request: Request, store: Store, include_drafts: bool = False,
) -> dict[str, Any]:
    result = store.exhibition_view(
        exhibition_id,
        include_drafts=_can_view_drafts(request, store, include_drafts),
    )
    if result is None:
        raise HTTPException(status_code=404, detail="本库尚未收录这个特展。")
    return result



class TopicListing(Topic):
    node_count: int
    start_year: int | None
    end_year: int | None


class TopicCrossing(Contract):
    topic_id: str
    title: str
    node_id: str


class TopicView(Contract):
    topic: Topic
    years: dict[str, int | None]
    objects: list[HistoricalObject]
    relations: list[Relation]
    claims: list[Claim]
    evidence: list[Evidence]
    editions: list[Edition]
    sources: list[Source]
    media: list[Media]
    also_in: dict[str, list[TopicCrossing]]


@router.get("/topics", response_model=list[TopicListing])
def topics(store: Store) -> list[dict[str, Any]]:
    return store.topic_listing()


@router.get("/topics/{topic_id}", response_model=TopicView)
def topic(topic_id: str, store: Store) -> dict[str, Any]:
    result = store.topic_view(topic_id)
    if result is None:
        raise HTTPException(status_code=404, detail="本库尚未收录这个专题。")
    return result
