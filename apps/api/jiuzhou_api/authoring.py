"""Object revisions: one transaction for domain records, indexes and attribution."""

import json
from datetime import UTC, datetime
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from fastapi.exceptions import RequestValidationError
from pydantic import Field, HttpUrl, ValidationError

from jiuzhou_api.accounts import SignedIn, WriteAccess
from jiuzhou_api.domain import (
    Authoring,
    Certainty,
    Claim,
    ClaimValue,
    Contract,
    Edition,
    Evidence,
    Footprint,
    HistoricalObject,
    HistoricalTime,
    Identifier,
    Media,
    ObjectDescription,
    ObjectName,
    Participation,
    Passage,
    Relation,
    Source,
    UsageRights,
)
from jiuzhou_api.knowledge import ImportBatch, KnowledgeBundle
from jiuzhou_api.knowledge_api import Store
from jiuzhou_api.store import KnowledgeStore
from jiuzhou_api.writing import MODELS, persist_records

router = APIRouter(prefix="/api/v1", tags=["资料修订"])
OWNED = ("claims", "evidence", "relations", "descriptions", "media")


class ObjectInput(Contract):
    type: Identifier
    name: str = Field(min_length=1, pattern=r"\S")
    names: list[ObjectName] = Field(default_factory=list)
    external_ids: dict[str, str] = Field(default_factory=dict)
    valid_time: HistoricalTime | None = None
    footprints: list[Footprint] = Field(default_factory=list)
    claim_ids: list[Identifier] = Field(default_factory=list)


class ClaimInput(Contract):
    subject_id: Identifier
    statement: str = Field(min_length=1, pattern=r"\S")
    kind: Literal["fact", "source_record", "interpretation"]
    property: Identifier | None = None
    value: ClaimValue | None = None
    related_ids: list[Identifier] = Field(default_factory=list)
    valid_time: HistoricalTime | None = None
    qualifiers: str = ""
    evidence_ids: list[Identifier] = Field(default_factory=list)
    certainty: Certainty = "unknown"


class EvidenceInput(Contract):
    claim_id: Identifier
    edition_id: Identifier
    locator: str = Field(min_length=1, pattern=r"\S")
    relation: Literal["supports", "refutes", "qualifies"]
    excerpt: str | None = None
    interpretation: str = ""
    url: HttpUrl | None = None


class RelationInput(Contract):
    relation_type: Identifier
    from_id: Identifier
    to_id: Identifier
    valid_time: HistoricalTime | None = None
    claim_ids: list[Identifier] = Field(min_length=1)
    participation: Participation | None = None
    summary: str | None = Field(default=None, min_length=1, pattern=r"\S")


class DescriptionInput(Contract):
    object_id: Identifier
    text: str = Field(min_length=1, pattern=r"\S")
    claim_ids: list[Identifier] = Field(min_length=1)
    passages: list[Passage] = Field(default_factory=list)
    authoring: Authoring


class SourceInput(Contract):
    title: str = Field(min_length=1, pattern=r"\S")
    creators: list[str] = Field(default_factory=list)
    source_type: Literal["text", "archaeology", "research", "dataset", "other"]
    url: HttpUrl | None = None
    coverage: str = ""
    object_id: Identifier | None = None
    rights: UsageRights = Field(default_factory=UsageRights)


class EditionInput(Contract):
    source_id: Identifier
    label: str = Field(min_length=1, pattern=r"\S")
    publisher: str | None = None
    publication: str | None = None
    url: HttpUrl | None = None
    rights: UsageRights = Field(default_factory=UsageRights)


class MediaInput(Contract):
    object_id: Identifier
    kind: Literal["photo", "rubbing", "drawing", "scan", "map", "other", "article", "gallery"]
    file: str | None = None
    source_url: str | None = None
    page_url: str = Field(min_length=1)
    caption: str = Field(min_length=1, pattern=r"\S")
    creator: str = ""
    license: str = ""
    primary: bool = False
    source_id: Identifier | None = None
    rights: UsageRights = Field(default_factory=UsageRights)


class Change[T](Contract):
    id: Identifier
    expected_revision: int | None = Field(default=None, ge=1)
    data: T


class Removal(Contract):
    kind: Literal["claims", "evidence", "relations", "descriptions", "media"]
    id: Identifier
    expected_revision: int = Field(ge=1)


class EditorSave(Contract):
    object: Change[ObjectInput]
    claims: list[Change[ClaimInput]] = Field(default_factory=list)
    evidence: list[Change[EvidenceInput]] = Field(default_factory=list)
    relations: list[Change[RelationInput]] = Field(default_factory=list)
    descriptions: list[Change[DescriptionInput]] = Field(default_factory=list)
    sources: list[Change[SourceInput]] = Field(default_factory=list)
    editions: list[Change[EditionInput]] = Field(default_factory=list)
    media: list[Change[MediaInput]] = Field(default_factory=list)
    removed: list[Removal] = Field(default_factory=list)
    note: str = Field(default="", max_length=1000)


class EditingView(Contract):
    object: HistoricalObject
    claims: list[Claim]
    evidence: list[Evidence]
    relations: list[Relation]
    descriptions: list[ObjectDescription]
    sources: list[Source]
    editions: list[Edition]
    media: list[Media]
    references: list[HistoricalObject]
    reference_claims: list[Claim]


def editing_view(store: KnowledgeStore, ident: str) -> dict[str, Any]:
    dossier = store.dossier(ident)
    if dossier is None:
        raise HTTPException(404, "没有这个对象。")
    relations = store.many("relations", [row[0] for row in store.connection.execute(
        "SELECT id FROM relations WHERE from_id=? OR to_id=? ORDER BY id", (ident, ident),
    )])
    media = dossier["media"]
    referenced = {other for relation in relations for other in (
        relation["fromId"], relation["toId"],
        *([relation["participation"]["sideId"]]
          if relation.get("participation") and relation["participation"].get("sideId") else []),
    )} | {other for claim in dossier["claims"] for other in (
        *claim["relatedIds"],
        *([claim["value"]["objectId"]]
          if claim.get("value") and claim["value"].get("objectId") else []),
    )}
    return {
        "object": dossier["object"], "claims": dossier["claims"],
        "evidence": dossier["evidence"], "editions": dossier["editions"],
        "sources": store.many("sources", [
            *[item["id"] for item in dossier["sources"]],
            *[item["sourceId"] for item in media if item.get("sourceId")],
        ]),
        "relations": relations, "media": media,
        "descriptions": [dossier["description"]] if dossier["description"] else [],
        "references": store.many("objects", sorted(referenced - {ident})),
        "referenceClaims": store.many("claims", sorted({
            *[claim_id for relation in relations for claim_id in relation["claimIds"]],
            *((dossier["description"] or {}).get("claimIds", [])),
            *[claim_id for name in dossier["object"]["names"] for claim_id in name["claimIds"]],
            *[claim_id for footprint in dossier["object"]["footprints"]
              for claim_id in footprint["claimIds"]],
        } - set(dossier["object"]["claimIds"]))),
    }


@router.get("/objects/{ident}/editing", response_model=EditingView)
def get_editing(ident: str, store: Store, _session: SignedIn, response: Response) -> dict[str, Any]:
    response.headers["Cache-Control"] = "no-store"
    return editing_view(store, ident)


@router.get("/authoring/sources", response_model=list[Source])
def find_sources(store: Store, _session: SignedIn, q: str = Query(default="", max_length=100)):
    return [item for item in store.listing("sources")
            if q.strip().casefold() in item["title"].casefold()][:50]


@router.get("/authoring/editions", response_model=list[Edition])
def find_editions(source_id: str, store: Store, _session: SignedIn):
    return store.many("editions", [row[0] for row in store.connection.execute(
        "SELECT id FROM editions WHERE source_id=? ORDER BY id", (source_id,),
    )])


def check_revision(kind: str, ident: str, expected: int | None, current: dict | None) -> None:
    actual = current["revision"] if current else None
    if actual != expected:
        raise HTTPException(409, {
            "message": "资料已被更新，请重新载入后比较。",
            "records": [{"kind": kind, "id": ident, "expectedRevision": expected,
                         "currentRevision": actual}],
        })


def save_editing(data: EditorSave, access: tuple, *, creating: bool) -> dict[str, Any]:
    store, session = access
    ident = data.object.id
    current = store.get("objects", ident)
    if creating and current:
        raise HTTPException(409, "这个对象已存在，请打开卷宗核对。")
    if not creating and current is None:
        raise HTTPException(404, "没有这个对象。")
    check_revision("objects", ident, data.object.expected_revision, current)
    if current and data.object.data.type != current["type"]:
        raise HTTPException(422, "已有对象的类型不能在单条修订中更改。")
    before = editing_view(store, ident) if current else {kind: [] for kind in OWNED}
    owned = {kind: {item["id"] for item in before[kind]} for kind in OWNED}
    now = datetime.now(UTC).isoformat()
    pending: dict[tuple[str, str], Any] = {}
    originals: dict[tuple[str, str], dict | None] = {}
    removed = {(item.kind, item.id) for item in data.removed}
    batches = {item["id"]: item for item in json.loads(store.connection.execute(
        "SELECT value FROM metadata WHERE key='batches'",
    ).fetchone()[0])}
    if len(removed) != len(data.removed):
        raise HTTPException(422, "同一条资料不能重复删除。")
    for kind in ("objects", *OWNED, "sources", "editions"):
        entries = [data.object] if kind == "objects" else getattr(data, kind)
        for index, entry in enumerate(entries):
            key = kind, entry.id
            if key in pending or key in removed:
                raise HTTPException(422, "同一条资料不能重复提交或同时删除。")
            old = store.get(kind, entry.id)
            check_revision(kind, entry.id, entry.expected_revision, old)
            if old and kind in {"sources", "editions"}:
                raise HTTPException(422, "共享来源和版本只可选择，本次只能补建新条目。")
            if old and kind in OWNED and entry.id not in owned[kind]:
                raise HTTPException(422, "不能在这个卷宗中修改其他对象的资料。")
            values = entry.data.model_dump(mode="json", by_alias=True)
            if kind == "claims" and values["subjectId"] != ident:
                raise HTTPException(422, "记载须属于当前对象。")
            if kind in {"descriptions", "media"} and values["objectId"] != ident:
                raise HTTPException(422, "概述与图像须属于当前对象。")
            if kind == "relations" and ident not in {values["fromId"], values["toId"]}:
                raise HTTPException(422, "关系须连接当前对象。")
            if kind == "media" and values["file"] and (
                not old or values["file"] != old["file"]
            ):
                from jiuzhou_api.uploads import uploaded_image_exists
                if not uploaded_image_exists(values["file"]):
                    raise HTTPException(422, "图像文件不存在，请先上传。")
            header = old or {"createdAt": now, "revision": 0}
            record = {**header, **values, "id": entry.id, "updatedAt": now,
                      "revision": header["revision"] + 1, "revisionNote": data.note}
            try:
                pending[key] = MODELS[kind].model_validate(record)
            except ValidationError as exc:
                raise RequestValidationError([
                    {**issue, "loc": ("body", "object", *issue["loc"])
                     if kind == "objects" else ("body", kind, index, *issue["loc"])}
                    for issue in exc.errors()
                ]) from exc
            originals[key] = old
    for item in data.removed:
        old = store.get(item.kind, item.id)
        check_revision(item.kind, item.id, item.expected_revision, old)
        if item.id not in owned[item.kind]:
            raise HTTPException(422, "不能在这个卷宗中删除其他对象的资料。")
        originals[item.kind, item.id] = old

    def resolve(kind: str, record_id: str) -> Any | None:
        key = kind, record_id
        if key in removed:
            return None
        if key in pending:
            return pending[key]
        if kind == "batches":
            batch = batches.get(record_id)
            return ImportBatch.model_validate(batch) if batch else None
        raw = store.get(kind, record_id)
        return MODELS[kind].model_validate(raw) if raw else None

    collections = {}
    for kind in OWNED:
        keys = owned[kind] | {record_id for collection, record_id in pending if collection == kind}
        collections[kind] = [item for record_id in keys
                             if (item := resolve(kind, record_id)) is not None]
    # Evidence cannot be moved to a claim from another dossier through this form.
    claims = {item.id for item in collections["claims"]}
    if any(item.claim_id not in claims for item in collections["evidence"]):
        raise HTTPException(422, "出处须属于当前对象的记载。")
    shared = {key for kind, key in removed}
    shared.update(record_id for kind, record_id in pending
                  if kind in {"relations", "media", "evidence"} and originals[kind, record_id])
    bundle = KnowledgeBundle(
        objects=[pending["objects", ident]], **collections,
        exhibitions=[resolve("exhibitions", key) for key in store.exhibitions_using(shared)],
        sources=[item for (kind, _), item in pending.items() if kind == "sources"],
        editions=[item for (kind, _), item in pending.items() if kind == "editions"],
    )
    changed_claims = [record_id for kind, record_id in pending if kind == "claims"]
    if changed_claims:
        marks = ",".join("?" for _ in changed_claims)
        known = {item.id for item in bundle.relations}
        for row in store.connection.execute(
            "SELECT DISTINCT r.payload FROM records r,json_each(r.payload,'$.claimIds') c "
            f"WHERE r.kind='relations' AND c.value IN ({marks})", changed_claims,
        ):
            relation = Relation.model_validate_json(row[0])
            if relation.id not in known and ("relations", relation.id) not in removed:
                bundle.relations.append(relation)
                known.add(relation.id)
    try:
        bundle.validate_graph(store.object_types(), resolve)
    except ValueError as exc:
        raise HTTPException(422, f"资料引用不成立：{exc}") from exc

    changed = {}
    for (kind, record_id), item in pending.items():
        old = originals[kind, record_id]
        new = item.model_dump(mode="json", by_alias=True)
        entries = [data.object] if kind == "objects" else getattr(data, kind)
        fields = next(type(entry.data).model_fields for entry in entries if entry.id == record_id)
        aliases = [type(item).model_fields[field].alias for field in fields]
        if not old or kind == "objects" or any(old.get(key) != new.get(key) for key in aliases):
            changed[kind, record_id] = item
    persist_records(store, changed, originals, removed, session.user.id, data.note,
                    primary_object_id=ident)
    return editing_view(store, ident)


@router.put("/objects/{ident}/editing", response_model=EditingView)
def update_object(ident: str, data: EditorSave, access: WriteAccess) -> dict[str, Any]:
    if data.object.id != ident:
        raise HTTPException(422, "对象与当前卷宗不一致。")
    return save_editing(data, access, creating=False)


@router.post("/objects", response_model=EditingView, status_code=201)
def create_object(data: EditorSave, access: WriteAccess) -> dict[str, Any]:
    return save_editing(data, access, creating=True)
