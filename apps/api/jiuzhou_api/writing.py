"""Shared record, index and revision writes for editing and package imports."""

import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException

from jiuzhou_api.domain import (
    Claim,
    Edition,
    Evidence,
    Exhibition,
    HistoricalObject,
    Media,
    ObjectDescription,
    Record,
    Relation,
    Source,
    Topic,
)
from jiuzhou_api.knowledge import KnowledgeBundle, MapRecord, time_bounds
from jiuzhou_api.store import KnowledgeStore, encode, life_clipper

MODELS = {
    "objects": HistoricalObject, "claims": Claim, "evidence": Evidence,
    "relations": Relation, "descriptions": ObjectDescription, "media": Media,
    "sources": Source, "editions": Edition, "map_records": MapRecord,
    "topics": Topic, "exhibitions": Exhibition,
}
Key = tuple[str, str]


def business(record: Record) -> dict[str, Any]:
    return record.model_dump(mode="json", by_alias=True, exclude=set(Record.model_fields))


def stamp_record(
    kind: str, ident: str, values: dict, old: dict | None, now: str, note: str,
    batch_id: str | None = None,
) -> Record:
    header = old or {"createdAt": now, "revision": 0}
    data = {**header, **values, "id": ident, "updatedAt": now,
            "revision": header["revision"] + 1, "revisionNote": note}
    if batch_id:
        data["importBatchId"] = batch_id
    return MODELS[kind].model_validate(data)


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
        store.connection.execute(
            "INSERT INTO editions VALUES (?,?) ON CONFLICT(id) DO UPDATE SET "
            "source_id=excluded.source_id", (item.id, item.source_id),
        )
    elif kind == "evidence":
        store.connection.execute(
            "INSERT INTO evidence VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET "
            "claim_id=excluded.claim_id,edition_id=excluded.edition_id",
            (item.id, item.claim_id, item.edition_id),
        )



def persist_records(
    store: KnowledgeStore, pending: dict[Key, Record], originals: dict[Key, dict | None],
    removed: set[Key], actor_id: str, note: str, *, primary_object_id: str | None = None,
) -> list[dict[str, Any]]:
    """The caller validates references and revisions inside the same write transaction."""
    def owners(kind: str, item: dict, *, previous: bool) -> set[str]:
        if kind == "objects":
            return {item["id"]}
        if kind == "claims":
            return {item["subjectId"]}
        if kind == "relations":
            return {item["fromId"], item["toId"]}
        if kind in {"descriptions", "media"}:
            return {item["objectId"]}
        if kind == "evidence":
            key = ("claims", item["claimId"])
            claim = (originals.get(key) if previous else None) or (
                pending[key].model_dump(mode="json", by_alias=True) if key in pending else None
            ) or store.get(*key)
            return {claim["subjectId"]}
        return set()

    record_owners: dict[Key, set[str]] = {}
    for key in pending.keys() | removed:
        old = originals.get(key)
        targets = owners(key[0], old, previous=True) if old else set()
        if key in pending:
            targets |= owners(key[0], pending[key].model_dump(mode="json", by_alias=True),
                              previous=False)
        record_owners[key] = targets
    changes = []
    for kind, ident in removed:
        if kind in {"claims", "evidence", "relations", "descriptions"}:
            store.connection.execute(f"DELETE FROM {kind} WHERE id=?", (ident,))
        store.connection.execute("DELETE FROM records WHERE kind=? AND id=?", (kind, ident))
        changes.append({"kind": kind, "id": ident,
                        "before": originals[kind, ident]["revision"], "after": None})
    # Objects precede all foreign-key indexes, including cross-object relations.
    for (kind, ident), item in pending.items():
        if kind == "objects":
            store.connection.execute(
                "INSERT INTO objects(id,type,name,search) VALUES (?,?,?,'') "
                "ON CONFLICT(id) DO NOTHING", (ident, item.type, item.name),
            )
    # Descriptions may exchange owners in one valid batch; clear their unique index rows first.
    store.connection.executemany("DELETE FROM descriptions WHERE id=?", [
        (ident,) for kind, ident in pending if kind == "descriptions"
    ])
    for (kind, ident), item in pending.items():
        old = originals.get((kind, ident))
        store.connection.execute(
            "INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) "
            "DO UPDATE SET payload=excluded.payload",
            (kind, ident, item.model_dump_json(by_alias=True)),
        )
        index_record(store, kind, item)
        changes.append({"kind": kind, "id": ident,
                        "before": old["revision"] if old else None, "after": item.revision})
    for kind, ident in removed:
        field = "claimIds" if kind == "claims" else "evidenceIds" if kind == "evidence" else None
        if field:
            reference = store.connection.execute(
                "SELECT r.kind,r.id FROM records r,json_tree(r.payload) j "
                "WHERE j.value=? AND j.fullkey LIKE ? LIMIT 1", (ident, f"%.{field}[%"),
            ).fetchone()
            if reference:
                raise HTTPException(422, f"这条资料仍被 {reference[0]} / {reference[1]} 引用。")
    affected = set().union(*record_owners.values()) if record_owners else set()
    for ident in affected:
        refresh_object_index(store, ident)
    if changes:
        now = datetime.now(UTC).isoformat()
        revision = store.connection.execute(
            "SELECT value FROM metadata WHERE key='contentRevision'",
        ).fetchone()
        store.connection.executemany(
            "INSERT INTO metadata VALUES (?,?) ON CONFLICT(key) "
            "DO UPDATE SET value=excluded.value", [
                ("contentRevision", encode(int(revision[0]) + 1 if revision else 1)),
                ("lastEditedAt", encode(now)),
            ],
        )
        groups = ({primary_object_id: changes} if primary_object_id else {
            ident: [change for change in changes
                    if ident in record_owners[change["kind"], change["id"]]]
            for ident in affected
        })
        store.connection.executemany("INSERT INTO change_log VALUES (?,?,?,?,?,?)", [
            (str(uuid.uuid4()), actor_id, ident, now, note, encode(entries))
            for ident, entries in groups.items()
        ])
    return changes

