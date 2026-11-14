"""Object revisions: one transaction for domain records, indexes and attribution."""

import json
import uuid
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
from jiuzhou_api.knowledge import ImportBatch, KnowledgeBundle, MapRecord, time_bounds
from jiuzhou_api.knowledge_api import Store
from jiuzhou_api.store import KnowledgeStore, encode, life_clipper

router = APIRouter(prefix="/api/v1", tags=["资料修订"])
MODELS = {
    "objects": HistoricalObject, "claims": Claim, "evidence": Evidence,
    "relations": Relation, "descriptions": ObjectDescription, "media": Media,
    "sources": Source, "editions": Edition, "map_records": MapRecord,
}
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


def refresh_object_index(store: KnowledgeStore, ident: str) -> None:
    obj = HistoricalObject.model_validate(store.get("objects", ident))
    claims = [Claim.model_validate(item) for item in store.many("claims", obj.claim_ids)]
    clip = life_clipper(KnowledgeBundle(claims=claims))
    search = " ".join([obj.id, obj.name, *[item.name for item in obj.names],
                       *obj.external_ids.values()]).casefold()
    store.connection.execute(
        "INSERT INTO objects VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET "
        "type=excluded.type,name=excluded.name,search=excluded.search",
        (ident, obj.type, obj.name, search),
    )
    store.connection.execute("DELETE FROM observations WHERE object_id=?", (ident,))
    observations = []
    if obj.valid_time:
        observations.append((*time_bounds(obj.valid_time), None, None, None, None, None))
    for footprint in obj.footprints:
        record = (MapRecord.model_validate(store.get("map_records", footprint.geometry_ref))
                  if footprint.geometry_ref else None)
        bbox = record.bbox if record else (
            footprint.longitude, footprint.latitude, footprint.longitude, footprint.latitude,
        )
        start, end = time_bounds(footprint.valid_time)
        if record:
            start = max(start, record.start_year) if start is not None else record.start_year
            end = min(end, record.end_year) if end is not None else record.end_year
        observations.append((start, end, *bbox, footprint.source_id))
    times = [claim.valid_time for claim in claims]
    for row in store.connection.execute(
        "SELECT r.payload FROM relations x JOIN records r ON r.kind='relations' AND r.id=x.id "
        "WHERE x.from_id=? OR x.to_id=?", (ident, ident),
    ):
        times.append(Relation.model_validate_json(row[0]).valid_time)
    observations.extend((*time_bounds(value), None, None, None, None, None)
                        for value in times if value is not None)
    store.connection.executemany("INSERT INTO observations VALUES (?,?,?,?,?,?,?,?)", [
        (ident, *span, *item[2:]) for item in observations
        if (span := clip(ident, item[0], item[1])) is not None
    ])


def index_record(store: KnowledgeStore, kind: str, item: Any) -> None:
    if kind == "claims":
        store.connection.execute(
            "INSERT INTO claims VALUES (?,?) ON CONFLICT(id) DO UPDATE SET "
            "subject_id=excluded.subject_id", (item.id, item.subject_id),
        )
    elif kind == "relations":
        store.connection.execute(
            "INSERT INTO relations VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET "
            "from_id=excluded.from_id,to_id=excluded.to_id,relation_type=excluded.relation_type,"
            "start_year=excluded.start_year,end_year=excluded.end_year",
            (item.id, item.from_id, item.to_id, item.relation_type, *time_bounds(item.valid_time)),
        )
    elif kind == "descriptions":
        store.connection.execute(
            "INSERT INTO descriptions VALUES (?,?) ON CONFLICT(id) DO UPDATE SET "
            "object_id=excluded.object_id", (item.id, item.object_id),
        )
    elif kind == "editions":
        store.connection.execute("INSERT INTO editions VALUES (?,?)", (item.id, item.source_id))
    elif kind == "evidence":
        store.connection.execute(
            "INSERT INTO evidence VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET "
            "claim_id=excluded.claim_id,edition_id=excluded.edition_id",
            (item.id, item.claim_id, item.edition_id),
        )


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
    bundle = KnowledgeBundle(
        objects=[pending["objects", ident]], **collections,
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

    changes = []
    affected = {ident}
    for kind, record_id in removed:
        if kind in {"claims", "evidence", "relations", "descriptions"}:
            store.connection.execute(f"DELETE FROM {kind} WHERE id=?", (record_id,))
        store.connection.execute("DELETE FROM records WHERE kind=? AND id=?", (kind, record_id))
        changes.append({"kind": kind, "id": record_id,
                        "before": originals[kind, record_id]["revision"], "after": None})
    # Insert the object before its claims and relations to satisfy foreign keys.
    for (kind, record_id), item in pending.items():
        old = originals[kind, record_id]
        new = item.model_dump(mode="json", by_alias=True)
        business = getattr(data, kind, None)
        fields = (type(data.object.data).model_fields if kind == "objects"
                  else next(type(entry.data).model_fields
                            for entry in business if entry.id == record_id))
        aliases = [type(item).model_fields[field].alias for field in fields]
        if old and kind != "objects" and all(old.get(key) == new.get(key) for key in aliases):
            continue
        store.connection.execute(
            "INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) "
            "DO UPDATE SET payload=excluded.payload", (kind, record_id, encode(new)),
        )
        if kind == "objects":
            store.connection.execute(
                "INSERT INTO objects(id,type,name,search) VALUES (?,?,?,'') "
                "ON CONFLICT(id) DO NOTHING", (ident, item.type, item.name),
            )
        index_record(store, kind, item)
        changes.append({"kind": kind, "id": record_id,
                        "before": old["revision"] if old else None, "after": item.revision})
        if kind == "relations":
            affected.update([item.from_id, item.to_id])
    for (kind, _), old in originals.items():
        if kind == "relations" and old:
            affected.update([old["fromId"], old["toId"]])
    # Deleting a cited claim/evidence is allowed only after every reference is removed.
    for kind, record_id in removed:
        field = "claimIds" if kind == "claims" else "evidenceIds" if kind == "evidence" else None
        if field:
            reference = store.connection.execute(
                "SELECT r.kind,r.id,r.payload FROM records r,json_tree(r.payload) j "
                "WHERE j.value=? AND j.fullkey LIKE ? LIMIT 1", (record_id, f"%.{field}[%"),
            ).fetchone()
            if reference:
                raise HTTPException(422, f"这条资料仍被 {reference[0]} / {reference[1]} 引用。")
    for object_id in affected:
        refresh_object_index(store, object_id)
    revision = store.connection.execute(
        "SELECT value FROM metadata WHERE key='contentRevision'",
    ).fetchone()
    store.connection.executemany(
        "INSERT INTO metadata VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [
            ("contentRevision", encode(int(revision[0]) + 1 if revision else 1)),
            ("lastEditedAt", encode(now)),
        ],
    )
    store.connection.execute("INSERT INTO change_log VALUES (?,?,?,?,?,?)", (
        str(uuid.uuid4()), session.user.id, ident, now, data.note, encode(changes),
    ))
    return editing_view(store, ident)


@router.put("/objects/{ident}/editing", response_model=EditingView)
def update_object(ident: str, data: EditorSave, access: WriteAccess) -> dict[str, Any]:
    if data.object.id != ident:
        raise HTTPException(422, "对象与当前卷宗不一致。")
    return save_editing(data, access, creating=False)


@router.post("/objects", response_model=EditingView, status_code=201)
def create_object(data: EditorSave, access: WriteAccess) -> dict[str, Any]:
    return save_editing(data, access, creating=True)
