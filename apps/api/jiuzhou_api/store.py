"""Persistent SQLite storage for knowledge, catalogs and historical map geometry."""

import json
import os
import sqlite3
import tempfile
from collections.abc import Callable, Iterator
from contextlib import closing, contextmanager
from pathlib import Path
from typing import Any

from jiuzhou_api.china_divisions import select_divisions
from jiuzhou_api.domain import HistoricalObject, HistoricalTime, ObjectTypeRegistry
from jiuzhou_api.knowledge import KnowledgeBundle, time_bounds
from jiuzhou_api.territories import TerritoryEntity, build_territory_entity

SCHEMA_VERSION = 7
LABEL_PROPERTIES = ("templeName", "eraName", "imperialTitle", "nobleTitle", "title")
COLLECTIONS = ("objects", "claims", "relations", "sources", "editions", "evidence", "map_records",
               "topics", "exhibitions", "descriptions", "media")
SCHEMA = """
CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE records (
  kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);
CREATE TABLE objects (id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, search TEXT);
CREATE INDEX objects_type ON objects(type, id);
CREATE TABLE claims (id TEXT PRIMARY KEY, subject_id TEXT NOT NULL REFERENCES objects(id));
CREATE INDEX claims_subject ON claims(subject_id);
CREATE TABLE relations (
  id TEXT PRIMARY KEY, from_id TEXT NOT NULL REFERENCES objects(id),
  to_id TEXT NOT NULL REFERENCES objects(id), relation_type TEXT NOT NULL,
  start_year INTEGER, end_year INTEGER
);
CREATE INDEX relations_from ON relations(from_id, relation_type);
CREATE INDEX relations_to ON relations(to_id, relation_type);
CREATE TABLE descriptions (
  id TEXT PRIMARY KEY, object_id TEXT NOT NULL UNIQUE REFERENCES objects(id)
);
CREATE TABLE editions (id TEXT PRIMARY KEY, source_id TEXT NOT NULL);
CREATE TABLE evidence (id TEXT PRIMARY KEY, claim_id TEXT NOT NULL, edition_id TEXT NOT NULL);
CREATE INDEX evidence_claim ON evidence(claim_id);
CREATE INDEX evidence_edition ON evidence(edition_id);
CREATE TABLE observations (
  object_id TEXT NOT NULL REFERENCES objects(id), start_year INTEGER, end_year INTEGER,
  west REAL, south REAL, east REAL, north REAL, source_id TEXT
);
CREATE INDEX observations_object ON observations(object_id, start_year, end_year);
CREATE TABLE map_records (
  id TEXT PRIMARY KEY, object_id TEXT NOT NULL REFERENCES objects(id),
  layer TEXT NOT NULL, record_id TEXT NOT NULL,
  start_year INTEGER NOT NULL, end_year INTEGER NOT NULL,
  UNIQUE(layer, record_id)
);
CREATE INDEX maps_object ON map_records(object_id, start_year, end_year);
CREATE TABLE catalogs (name TEXT PRIMARY KEY, payload TEXT NOT NULL);
CREATE TABLE map_features (
  layer TEXT NOT NULL, record_id TEXT NOT NULL, position INTEGER NOT NULL,
  entity_id TEXT NOT NULL REFERENCES objects(id),
  start_year INTEGER NOT NULL, end_year INTEGER NOT NULL,
  level TEXT, snapshot_year INTEGER, payload TEXT NOT NULL,
  PRIMARY KEY (layer, record_id),
  FOREIGN KEY (layer, record_id) REFERENCES map_records(layer, record_id)
);
CREATE INDEX features_year ON map_features(layer, start_year, end_year);
CREATE INDEX features_entity ON map_features(layer, entity_id, start_year);
"""

ACCOUNT_SCHEMA = """
CREATE TABLE users (
  id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','editor')),
  active INTEGER NOT NULL CHECK(active IN (0,1)),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
  csrf_token TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE login_attempts (
  username TEXT PRIMARY KEY, started_at INTEGER NOT NULL, failures INTEGER NOT NULL
);
"""


def migrate(path: Path | None = None, *, online: bool = True) -> None:
    """Upgrade in place; never rebuild historical data to add application tables."""
    target = path or database_path()
    connection = sqlite3.connect(target.as_uri() + "?mode=rw", uri=True, timeout=5)
    try:
        with connection:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("BEGIN IMMEDIATE")
            version = connection.execute("PRAGMA user_version").fetchone()[0]
            if version == 3:
                for statement in ACCOUNT_SCHEMA.split(";"):
                    if statement.strip():
                        connection.execute(statement)
                connection.execute("PRAGMA user_version=4")
                version = 4
            if version == 4:
                connection.execute("""CREATE TABLE change_log (
                    id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id),
                    object_id TEXT NOT NULL REFERENCES objects(id), created_at TEXT NOT NULL,
                    note TEXT NOT NULL, changes TEXT NOT NULL
                )""")
                connection.execute(
                    "CREATE INDEX changes_object ON change_log(object_id,created_at)",
                )
                connection.execute("PRAGMA user_version=5")
                version = 5
            if version == 5:
                connection.execute("""CREATE TABLE import_jobs (
                    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
                    filename TEXT NOT NULL, sha256 TEXT NOT NULL, size INTEGER NOT NULL,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                    status TEXT NOT NULL CHECK(status IN
                        ('uploaded','invalid','preview','committed','cancelled')),
                    preview TEXT NOT NULL, result TEXT
                )""")
                connection.execute(
                    "CREATE INDEX imports_user ON import_jobs(user_id,created_at)",
                )
                connection.execute("PRAGMA user_version=6")
                version = 6
            if version == 6:
                connection.execute("DELETE FROM records WHERE kind='tours'")
                connection.execute("PRAGMA user_version=7")
                version = 7
            if version != SCHEMA_VERSION:
                raise ValueError(f"Unsupported database schema: {version}")
            if online:
                connection.execute(
                    "INSERT INTO metadata VALUES ('onlineAuthoring','true') "
                    "ON CONFLICT(key) DO UPDATE SET value='true'",
                )
            connection.commit()
    finally:
        connection.close()


@contextmanager
def write_store(path: Path | None = None) -> Iterator["KnowledgeStore"]:
    target = path or database_path()
    connection = sqlite3.connect(
        target.as_uri() + "?mode=rw", uri=True, timeout=5, check_same_thread=False,
    )
    try:
        connection.execute("PRAGMA foreign_keys=ON")
        with connection:
            connection.execute("BEGIN IMMEDIATE")
            yield KnowledgeStore(connection)
    finally:
        connection.close()



Span = tuple[int | None, int | None]


def life_clipper(bundle: KnowledgeBundle) -> Callable[[str, int | None, int | None], Span | None]:
    """Clip an object's time observations to its recorded birth and death years.

    A title or posthumous honour recorded as "from 1370, end unknown" must not
    list the person in later periods. Objects without birth or death claims are unchanged.
    """
    births: dict[str, int] = {}
    deaths: dict[str, int] = {}
    for claim in bundle.claims:
        if claim.property not in ("birth", "death") or not claim.value or not claim.value.time:
            continue
        start, end = time_bounds(claim.value.time)
        if claim.property == "birth" and start is not None:
            births[claim.subject_id] = min(births.get(claim.subject_id, start), start)
        elif claim.property == "death" and (end if end is not None else start) is not None:
            last = end if end is not None else start
            deaths[claim.subject_id] = max(deaths.get(claim.subject_id, last), last)

    def clip(object_id: str, start: int | None, end: int | None) -> Span | None:
        birth, death = births.get(object_id), deaths.get(object_id)
        if start is None and end is None:
            return start, end
        if birth is not None and death is not None and birth > death:
            return start, end
        if birth is not None:
            start = birth if start is None else max(start, birth)
            if end is not None and end < birth:
                return None
        if death is not None:
            end = death if end is None else min(end, death)
            if start is not None and start > death:
                return None
        return start, end

    return clip

def _signed(path: str) -> str:
    return (f"CASE json_extract(r.payload, '{path}.era') "
            f"WHEN 'BCE' THEN -json_extract(r.payload, '{path}.year') "
            f"WHEN 'CE' THEN json_extract(r.payload, '{path}.year') END")


# Earliest recorded birth year and latest recorded death year of one person.
LIFE_YEARS = f"""
SELECT MIN(CASE WHEN json_extract(r.payload, '$.property')='birth'
                THEN {_signed('$.value.time.start')} END),
       MAX(CASE WHEN json_extract(r.payload, '$.property')='death'
                THEN COALESCE({_signed('$.value.time.end')}, {_signed('$.value.time.start')}) END)
FROM claims c INDEXED BY claims_subject
CROSS JOIN records r ON r.kind='claims' AND r.id=c.id
WHERE c.subject_id=? AND json_extract(r.payload, '$.property') IN ('birth', 'death')
  AND json_extract(r.payload, '$.value.time.precision') IN ('year', 'range')
"""


def database_path() -> Path:
    default = Path(__file__).resolve().parents[3] / ".local" / "knowledge.sqlite3"
    return Path(os.environ.get("KNOWLEDGE_DB_PATH", str(default))).resolve()


def encode(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def named_at(obj: dict[str, Any], year: int) -> str:
    for name in obj["names"]:
        time = HistoricalTime.model_validate(name["validTime"]) if name.get("validTime") else None
        start, end = time_bounds(time)
        if (start is not None or end is not None) and (
            start is None or start <= year
        ) and (end is None or year <= end):
            return name["name"]
    return obj["name"]


def rebuild(
    bundle: KnowledgeBundle, registry: ObjectTypeRegistry, metadata: dict[str, Any],
    path: Path | None = None,
    *, catalogs: dict[str, Any], layers: dict[str, tuple[dict[str, Any], ...]],
) -> None:
    """Validate first, then publish a complete index with one atomic rename."""
    bundle.validate_graph(registry)
    path = path or database_path()
    if path.exists():
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as existing:
            if existing.execute(
                "SELECT value FROM metadata WHERE key='onlineAuthoring' AND value='true'",
            ).fetchone():
                raise ValueError("数据库已启用在线维护，不能整库重建。请使用增量资料包。")
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, name = tempfile.mkstemp(prefix=".knowledge-", suffix=".sqlite3", dir=path.parent)
    os.close(descriptor)
    temporary = Path(name)
    connection = None
    try:
        with sqlite3.connect(temporary) as connection:
            connection.execute("PRAGMA foreign_keys=ON")
            connection.executescript(SCHEMA)
            connection.execute("PRAGMA user_version=3")
            connection.executemany(
                "INSERT INTO metadata VALUES (?, ?)",
                [(key, encode(value)) for key, value in metadata.items()],
            )
            connection.execute("INSERT INTO metadata VALUES (?, ?)", ("batches", encode([
                item.model_dump(mode="json", by_alias=True) for item in bundle.batches
            ])))
            for collection in COLLECTIONS:
                connection.executemany(
                    "INSERT INTO records VALUES (?, ?, ?)",
                    [(collection, item.id, item.model_dump_json(by_alias=True))
                     for item in getattr(bundle, collection)],
                )
            maps = {item.id: item for item in bundle.map_records}
            clip = life_clipper(bundle)
            for obj in bundle.objects:
                search = " ".join([obj.id, obj.name, *[name.name for name in obj.names],
                                   *obj.external_ids.values()]).casefold()
                connection.execute("INSERT INTO objects VALUES (?, ?, ?, ?)",
                                   (obj.id, obj.type, obj.name, search))
                observations = []
                if obj.valid_time:
                    observations.append(
                        (*time_bounds(obj.valid_time), None, None, None, None, None)
                    )
                for footprint in obj.footprints:
                    record = maps.get(footprint.geometry_ref or "")
                    bbox = record.bbox if record else (
                        footprint.longitude, footprint.latitude,
                        footprint.longitude, footprint.latitude,
                    )
                    start, end = time_bounds(footprint.valid_time)
                    if record:
                        start = (max(record.start_year, start) if start is not None
                                 else record.start_year)
                        end = min(record.end_year, end) if end is not None else record.end_year
                    observations.append((start, end, *bbox, footprint.source_id))
                connection.executemany(
                    "INSERT INTO observations VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    [(obj.id, *span, *item[2:]) for item in observations
                     if (span := clip(obj.id, item[0], item[1]))],
                )
            for claim in bundle.claims:
                connection.execute("INSERT INTO claims VALUES (?, ?)", (claim.id, claim.subject_id))
                if claim.valid_time and (
                    span := clip(claim.subject_id, *time_bounds(claim.valid_time))
                ):
                    connection.execute(
                        "INSERT INTO observations VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL)",
                        (claim.subject_id, *span),
                    )
            connection.executemany("INSERT INTO relations VALUES (?, ?, ?, ?, ?, ?)", [
                (item.id, item.from_id, item.to_id, item.relation_type,
                 *time_bounds(item.valid_time))
                for item in bundle.relations
            ])
            for relation in bundle.relations:
                if relation.valid_time:
                    connection.executemany(
                        "INSERT INTO observations VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL)",
                        [(ident, *span) for ident in {relation.from_id, relation.to_id}
                         if (span := clip(ident, *time_bounds(relation.valid_time)))],
                    )
            connection.executemany("INSERT INTO descriptions VALUES (?, ?)", [
                (item.id, item.object_id) for item in bundle.descriptions
            ])
            connection.executemany("INSERT INTO editions VALUES (?, ?)", [
                (item.id, item.source_id) for item in bundle.editions
            ])
            connection.executemany("INSERT INTO evidence VALUES (?, ?, ?)", [
                (item.id, item.claim_id, item.edition_id) for item in bundle.evidence
            ])
            connection.executemany("INSERT INTO map_records VALUES (?, ?, ?, ?, ?, ?)", [
                (item.id, item.object_id, item.layer, item.record_id,
                 item.start_year, item.end_year)
                for item in bundle.map_records
            ])
            connection.executemany("INSERT INTO catalogs VALUES (?, ?)", [
                (name, encode(payload)) for name, payload in catalogs.items()
            ])
            for layer, features in layers.items():
                connection.executemany(
                    "INSERT INTO map_features VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
                    (layer, item["id"], position, item["properties"]["objectId"],
                     item["properties"]["startYear"], item["properties"]["endYear"],
                     item["properties"].get("level"), item["properties"].get("snapshotYear"),
                     encode(item))
                    for position, item in enumerate(features)
                ])
        # Close before rename so existing readers finish on their consistent old snapshot.
        connection.close()
        migrate(temporary, online=False)
        os.replace(temporary, path)
    finally:
        if connection is not None:
            connection.close()
        temporary.unlink(missing_ok=True)


class KnowledgeStore:
    def __init__(self, connection: sqlite3.Connection):
        self.connection = connection

    def catalog(self, name: str) -> Any:
        row = self.connection.execute(
            "SELECT payload FROM catalogs WHERE name=?", (name,),
        ).fetchone()
        if row is None:
            raise sqlite3.DatabaseError(f"Missing catalog: {name}")
        return json.loads(row[0])

    def object_types(self) -> ObjectTypeRegistry:
        return ObjectTypeRegistry.model_validate(self.catalog("object-types"))

    def map_frame(self, layer: str, year: int) -> dict[str, Any]:
        rows = self.connection.execute(
            "SELECT payload FROM map_features WHERE layer=? AND start_year<=? "
            "AND end_year>=? AND (snapshot_year IS NULL OR snapshot_year=?) ORDER BY position",
            (layer, year, year, year),
        )
        return {"type": "FeatureCollection", "year": year,
                "features": [json.loads(row[0]) for row in rows]}

    def divisions(self, year: int, level: str) -> dict[str, Any]:
        included = self.connection.execute(
            "SELECT value FROM metadata WHERE key='divisionGeometryIncluded'",
        ).fetchone()
        if not json.loads(included[0]):
            raise FileNotFoundError("Division geometry has not been imported")
        return select_divisions(self.map_frame("china-divisions", year)["features"], year, level)

    def territory_entity(self, entity_id: str) -> TerritoryEntity | None:
        rows = self.connection.execute(
            "SELECT json_extract(payload, '$.properties') FROM map_features "
            "WHERE layer='territories' AND entity_id=? ORDER BY start_year, position",
            (entity_id,),
        )
        return build_territory_entity(
            entity_id, [json.loads(row[0]) for row in rows], self.catalog("territory-calibration"),
        )

    def get(self, kind: str, ident: str) -> dict[str, Any] | None:
        row = self.connection.execute(
            "SELECT payload FROM records WHERE kind=? AND id=?", (kind, ident)
        ).fetchone()
        return json.loads(row[0]) if row else None

    def many(self, kind: str, identifiers: list[str]) -> list[dict[str, Any]]:
        return [item for ident in dict.fromkeys(identifiers) if (item := self.get(kind, ident))]

    def metadata(self) -> dict[str, Any]:
        result = {row[0]: json.loads(row[1]) for row in self.connection.execute(
            "SELECT key,value FROM metadata"
        )}
        result["counts"] = {row[0]: row[1] for row in self.connection.execute(
            "SELECT kind,COUNT(*) FROM records GROUP BY kind"
        )}
        result["objectTypes"] = {row[0]: row[1] for row in self.connection.execute(
            "SELECT type,COUNT(*) FROM objects GROUP BY type"
        )}
        return result

    def spatial_objects(self, types: list[str] | None, *, timeline: bool = False
                        ) -> Iterator[dict[str, Any]]:
        condition = ("json_extract(r.payload, '$.validTime.precision') IN ('year','range')"
                     if timeline else "EXISTS (SELECT 1 FROM "
                     "json_each(r.payload, '$.footprints') f "
                     "WHERE json_extract(f.value, '$.form')='point')")
        values: list[Any] = []
        if types:
            condition += " AND o.type IN (" + ",".join("?" for _ in types) + ")"
            values.extend(types)
        for row in self.connection.execute(
            "SELECT r.payload FROM records r JOIN objects o ON o.id=r.id "
            f"WHERE r.kind='objects' AND {condition} ORDER BY o.id", values,
        ):
            yield json.loads(row[0])

    def point_features(
        self, year: int, types: list[str] | None,
        bbox: tuple[float, float, float, float] | None,
    ) -> dict[str, Any]:
        features = []
        for obj in self.spatial_objects(types):
            for index, footprint in enumerate(obj["footprints"]):
                if footprint["form"] != "point":
                    continue
                # A footprint's own time governs location; no lifespan or neighbor-year fallback.
                time = (HistoricalTime.model_validate(footprint["validTime"])
                        if footprint.get("validTime") else None)
                start, end = time_bounds(time)
                if start is None and end is None:
                    continue
                if (start is not None and start > year) or (end is not None and end < year):
                    continue
                lon, lat = footprint["longitude"], footprint["latitude"]
                if bbox and not (bbox[0] <= lon <= bbox[2] and bbox[1] <= lat <= bbox[3]):
                    continue
                features.append({
                    "type": "Feature", "id": f"{obj['id']}:point:{index}",
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                    "properties": {"objectId": obj["id"], "type": obj["type"],
                                   "name": named_at(obj, year), "precision": footprint["precision"],
                                   "nature": footprint["nature"],
                                   "startYear": start, "endYear": end,
                                   "validTime": footprint["validTime"],
                                   "claimIds": footprint["claimIds"],
                                   "sourceId": footprint["sourceId"]},
                })
        return {"type": "FeatureCollection", "features": features}

    def timeline_page(self, start: int, end: int, types: list[str] | None,
                      limit: int, offset: int) -> dict[str, Any]:
        items = []
        for obj in self.spatial_objects(types, timeline=True):
            time = HistoricalTime.model_validate(obj["validTime"])
            first, last = time_bounds(time)
            if (first is not None and first > end) or (last is not None and last < start):
                continue
            items.append({
                "object": {key: obj[key] for key in ("id", "type", "name", "names", "validTime")},
                "startYear": first, "endYear": last, "precision": time.precision,
                "certainty": time.certainty, "originalText": time.original_text,
                "claimIds": obj["claimIds"],
            })
        items.sort(key=lambda item: (
            item["startYear"] if item["startYear"] is not None else float("-inf"),
            item["endYear"] if item["endYear"] is not None else float("inf"),
            item["object"]["id"],
        ))
        return {"items": items[offset:offset + limit], "total": len(items),
                "limit": limit, "offset": offset}

    def timeline_index(self, types: list[str] | None) -> dict[str, Any]:
        """Every dated entry in one compact list, so the client can step between them."""
        described = {row[0] for row in self.connection.execute(
            "SELECT object_id FROM descriptions"
        )}
        items = []
        for obj in self.spatial_objects(types, timeline=True):
            time = HistoricalTime.model_validate(obj["validTime"])
            first, last = time_bounds(time)
            if first is None:
                continue
            items.append({
                "id": obj["id"], "type": obj["type"], "name": obj["name"],
                "startYear": first, "endYear": last, "certainty": time.certainty,
                "originalText": time.original_text, "described": obj["id"] in described,
            })
        items.sort(key=lambda item: (item["startYear"], item["id"]))
        return {"items": items}

    def object_page(
        self, *, query: str = "", object_type: str | None = None, year: int | None = None,
        span: tuple[int, int] | None = None,
        bbox: tuple[float, float, float, float] | None = None, source_id: str | None = None,
        limit: int = 30, offset: int = 0, sort_by: str = "name",
    ) -> dict[str, Any]:
        conditions = ["1=1"]
        values: list[Any] = []
        if query:
            conditions.append("instr(o.search, ?) > 0")
            values.append(query.casefold())
        if object_type:
            conditions.append("o.type=?")
            values.append(object_type)
        if year is not None:
            span = (year, year)
        if span is not None or bbox:
            where = ["v.object_id=o.id"]
            if span is not None:
                where.extend(["(v.start_year IS NOT NULL OR v.end_year IS NOT NULL)",
                              "(v.start_year IS NULL OR v.start_year<=?)",
                              "(v.end_year IS NULL OR v.end_year>=?)"])
                values.extend([span[1], span[0]])
            if bbox:
                west, south, east, north = bbox
                where.extend(["v.west<=?", "v.east>=?", "v.south<=?", "v.north>=?"])
                values.extend([east, west, north, south])
            conditions.append("EXISTS (SELECT 1 FROM observations v WHERE "
                              + " AND ".join(where) + ")")
        if source_id:
            conditions.append("""(EXISTS (
              SELECT 1 FROM observations v WHERE v.object_id=o.id AND v.source_id=?
            ) OR EXISTS (
              SELECT 1 FROM claims c JOIN evidence e ON e.claim_id=c.id
              JOIN editions d ON d.id=e.edition_id WHERE c.subject_id=o.id AND d.source_id=?
            ))""")
            values.extend([source_id, source_id])
        where = " AND ".join(conditions)
        total = self.connection.execute(
            f"SELECT COUNT(*) FROM objects o WHERE {where}", values
        ).fetchone()[0]
        if sort_by == "birth":
            birth_year = """(
                SELECT MIN(CASE json_extract(r.payload, '$.value.time.start.era')
                    WHEN 'BCE' THEN -json_extract(r.payload, '$.value.time.start.year')
                    WHEN 'CE' THEN json_extract(r.payload, '$.value.time.start.year')
                END)
                FROM claims c INDEXED BY claims_subject
                CROSS JOIN records r ON r.kind='claims' AND r.id=c.id
                WHERE c.subject_id=o.id AND json_extract(r.payload, '$.property')='birth'
                  AND json_extract(r.payload, '$.value.time.precision') IN ('year', 'range')
            )"""
            selection = f"o.id, {birth_year} AS birth_year"
            ordering = "birth_year IS NULL, birth_year, o.id"
        else:
            selection = "o.id"
            ordering = "o.name,o.id"
        rows = self.connection.execute(
            f"SELECT {selection} FROM objects o WHERE {where} ORDER BY {ordering} LIMIT ? OFFSET ?",
            [*values, limit, offset],
        )
        items = []
        for row in rows:
            obj = self.get("objects", row[0])
            item = {key: obj[key] for key in ("id", "type", "name", "names", "validTime")}
            if sort_by == "birth":
                item["birthYear"] = row[1]
            item["startYear"], item["endYear"], item["spanBasis"] = self.object_span(obj)
            items.append(item)
        return {"items": items, "total": total, "limit": limit, "offset": offset}

    def object_span(self, obj: dict[str, Any]) -> tuple[int | None, int | None, str | None]:
        """An object's own years for listings: a person's birth and death, otherwise validTime.

        Falls back to the span this library holds records for, flagged "records":
        record coverage is not the object's lifetime.
        """
        if obj["type"] == "person":
            start, end = self.connection.execute(LIFE_YEARS, (obj["id"],)).fetchone()
        else:
            time = HistoricalTime.model_validate(obj["validTime"]) if obj.get("validTime") else None
            start, end = time_bounds(time)
        if start is not None or end is not None:
            return start, end, "own"
        start, end = self.connection.execute(
            "SELECT MIN(start_year), MAX(end_year) FROM observations WHERE object_id=?",
            (obj["id"],),
        ).fetchone()
        return start, end, "records" if start is not None or end is not None else None

    def related_page(
        self, object_id: str, *, year: int | None = None, relation_type: str | None = None,
        limit: int = 30, offset: int = 0,
    ) -> dict[str, Any]:
        where = ["(from_id=? OR to_id=?)"]
        values: list[Any] = [object_id, object_id]
        if year is not None:
            where.extend(["(start_year IS NOT NULL OR end_year IS NOT NULL)",
                          "(start_year IS NULL OR start_year<=?)",
                          "(end_year IS NULL OR end_year>=?)"])
            values.extend([year, year])
        if relation_type:
            where.append("relation_type=?")
            values.append(relation_type)
        clause = " AND ".join(where)
        total = self.connection.execute(
            f"SELECT COUNT(*) FROM relations WHERE {clause}", values
        ).fetchone()[0]
        identifiers = [row[0] for row in self.connection.execute(
            f"SELECT id FROM relations WHERE {clause} ORDER BY id LIMIT ? OFFSET ?",
            [*values, limit, offset],
        )]
        items = self.many("relations", identifiers)
        neighbors = [item["toId"] if item["fromId"] == object_id else item["fromId"]
                     for item in items]
        neighbors.extend(item["participation"]["sideId"] for item in items
                         if item.get("participation") and item["participation"].get("sideId"))
        return {"items": items, "objects": self.many("objects", neighbors),
                "labels": self.labels(neighbors),
                "total": total, "limit": limit, "offset": offset}

    def labels(self, identifiers: list[str]) -> list[dict[str, Any]]:
        """Short text properties (temple names, era names, titles) of neighbouring objects."""
        if not identifiers:
            return []
        unique = list(dict.fromkeys(identifiers))
        marks = ",".join("?" * len(unique))
        claim_ids = [row[0] for row in self.connection.execute(
            f"SELECT id FROM claims WHERE subject_id IN ({marks}) ORDER BY id", unique
        )]
        return [
            {"subjectId": claim["subjectId"], "property": claim["property"],
             "text": claim["value"]["text"], "validTime": claim.get("validTime")}
            for claim in self.many("claims", claim_ids)
            if claim.get("property") in LABEL_PROPERTIES and claim["value"].get("text")
        ]

    def map_page(
        self, object_id: str, *, year: int | None = None, limit: int = 30, offset: int = 0,
    ) -> dict[str, Any]:
        clause = "object_id=?"
        values: list[Any] = [object_id]
        if year is not None:
            clause += " AND start_year<=? AND end_year>=?"
            values.extend([year, year])
        total = self.connection.execute(
            f"SELECT COUNT(*) FROM map_records WHERE {clause}", values
        ).fetchone()[0]
        identifiers = [row[0] for row in self.connection.execute(
            f"SELECT id FROM map_records WHERE {clause} "
            "ORDER BY start_year,end_year,id LIMIT ? OFFSET ?", [*values, limit, offset],
        )]
        return {"items": self.many("map_records", identifiers), "total": total,
                "limit": limit, "offset": offset}

    def dossier(self, object_id: str) -> dict[str, Any] | None:
        obj = self.get("objects", object_id)
        if obj is None:
            return None
        claims = self.many("claims", obj["claimIds"])
        evidence = self.many("evidence", [
            ident for claim in claims for ident in claim["evidenceIds"]
        ])
        row = self.connection.execute(
            "SELECT id FROM descriptions WHERE object_id=?", (object_id,)
        ).fetchone()
        description = self.get("descriptions", row[0]) if row else None
        editions = self.many("editions", [
            *[item["editionId"] for item in evidence],
            *[item["editionId"] for item in (description or {}).get("passages", [])],
        ])
        source_ids = [item["sourceId"] for item in editions]
        source_ids.extend(item["sourceId"] for item in obj["footprints"] if item.get("sourceId"))
        references = [claim["value"]["objectId"] for claim in claims
                      if claim.get("value") and claim["value"].get("objectId")]
        return {"object": obj, "claims": claims, "evidence": evidence, "editions": editions,
                "sources": self.many("sources", source_ids),
                "references": self.many("objects", references),
                "description": description, "topics": self.placements(object_id),
                "exhibitions": self.exhibition_placements(object_id),
                "media": [json.loads(row[0]) for row in self.connection.execute(
                    "SELECT payload FROM records WHERE kind='media' "
                    "AND json_extract(payload,'$.objectId')=? ORDER BY id", (object_id,),
                )]}

    def exhibitions_using(self, ids: set[str]) -> list[str]:
        """Revalidate the referring scenes when a shared record is removed or retargeted."""
        if not ids:
            return []
        return [row[0] for row in self.connection.execute(
            "SELECT id FROM records WHERE kind='exhibitions' AND EXISTS ("
            "SELECT 1 FROM json_tree(payload,'$.scenes') t WHERE t.type='text' "
            "AND t.atom IN (SELECT value FROM json_each(?))) ORDER BY id",
            (json.dumps(sorted(ids)),),
        )]

    def exhibition_placements(self, object_id: str) -> list[dict[str, Any]]:
        """Read the published notes in narrative order, without duplicating their prose."""
        result = []
        for row in self.connection.execute(
            "SELECT payload FROM records WHERE kind='exhibitions' AND instr(payload,?)>0 "
            "AND json_extract(payload,'$.reviewStatus')='published' ORDER BY id", (object_id,),
        ):
            exhibition = json.loads(row[0])
            for scene in exhibition["scenes"]:
                for note in scene.get("notes", []):
                    if note["objectId"] != object_id:
                        continue
                    text = note.get("text")
                    if note.get("relationId"):
                        relation = self.get("relations", note["relationId"])
                        text = relation["summary"]
                    result.append({
                        "exhibitionId": exhibition["id"], "title": exhibition["title"],
                        "sceneId": scene["id"], "heading": scene["title"],
                        "year": scene.get("year"), "yearLabel": scene.get("yearLabel"),
                        "text": text,
                    })
        return result

    def placements(self, object_id: str) -> list[dict[str, Any]]:
        """Topic tree nodes holding this object, directly or through an exemplified_by relation."""
        hosts = {row[0] for row in self.connection.execute(
            "SELECT from_id FROM relations WHERE relation_type='exemplified_by' AND to_id=?",
            (object_id,),
        )}
        result = []
        for topic in self.listing("topics"):
            for node in topic.get("nodes", []):
                target = node.get("objectId")
                if target == object_id or target in hosts:
                    host = self.get("objects", target) or {}
                    result.append({"topicId": topic["id"], "title": topic["title"],
                                   "nodeId": node["id"], "nodeName": host.get("name", target),
                                   "via": None if target == object_id else target})
        return result


    def claim_page(self, *, start: int | None, end: int | None, types: list[str] | None,
                   properties: list[str] | None, certainty: str | None,
                   limit: int, offset: int) -> dict[str, Any]:
        """Claims filtered by subject type and by their own time (a time value, else validTime)."""
        clause = f" WHERE s.type IN ({','.join('?' * len(types))})" if types else ""
        rows = self.connection.execute(
            "SELECT r.payload, o.payload FROM claims c "
            "JOIN records r ON r.kind='claims' AND r.id=c.id "
            "JOIN records o ON o.kind='objects' AND o.id=c.subject_id "
            "JOIN objects s ON s.id=c.subject_id" + clause, types or [],
        )
        items = []
        for claim_json, subject_json in rows:
            claim = json.loads(claim_json)
            if properties and claim.get("property") not in properties:
                continue
            if certainty and claim["certainty"] != certainty:
                continue
            value_time = (claim.get("value") or {}).get("time")
            raw = value_time or claim.get("validTime")
            first, last = time_bounds(HistoricalTime.model_validate(raw)) if raw else (None, None)
            if start is not None or end is not None:
                if first is None and last is None:
                    continue
                if (end is not None and first is not None and first > end) or (
                    start is not None and last is not None and last < start
                ):
                    continue
            subject = json.loads(subject_json)
            summary = ("id", "type", "name", "names", "validTime")
            items.append({"claim": claim, "startYear": first, "endYear": last,
                          "subject": {key: subject[key] for key in summary}})
        items.sort(key=lambda item: (
            item["startYear"] if item["startYear"] is not None else float("inf"),
            item["subject"]["id"], item["claim"]["id"],
        ))
        return {"items": items[offset:offset + limit], "total": len(items),
                "limit": limit, "offset": offset}

    def variants(self, start: int, end: int, limit: int, offset: int) -> dict[str, Any]:
        """Objects with disputed claims whose years meet [start, end], claims grouped by property.

        An object is placed by its own years, else by the years this library holds records for,
        else at the middle of the earliest related object's own years; objects with no years
        anywhere are left out. Evidence, editions and sources cover the returned page only.
        """
        by_subject: dict[str, list[dict[str, Any]]] = {}
        for (payload,) in self.connection.execute(
            "SELECT r.payload FROM claims c JOIN records r ON r.kind='claims' AND r.id=c.id "
            "WHERE json_extract(r.payload, '$.certainty')='disputed' ORDER BY c.id"
        ):
            claim = json.loads(payload)
            by_subject.setdefault(claim["subjectId"], []).append(claim)
        items = []
        for ident, claims in by_subject.items():
            obj = self.get("objects", ident)
            own = self.object_span(obj)
            first, last = own[0], own[1]
            if own[2] is None:
                # Undated: stand at the middle of the earliest related object's own years.
                near = [(low, high) for (neighbor,) in self.connection.execute(
                    "SELECT CASE WHEN from_id=? THEN to_id ELSE from_id END FROM relations "
                    "WHERE from_id=? OR to_id=?", (ident, ident, ident),
                ) for low, high, basis in [self.object_span(self.get("objects", neighbor))]
                    if basis == "own"]
                if near:
                    low, high = min(near, key=lambda span: span[0] if span[0] is not None
                                    else span[1])
                    first = last = ((low if low is not None else high)
                                    + (high if high is not None else low)) // 2
            if first is None and last is None:
                continue
            low = first if first is not None else last
            high = last if last is not None else first
            if low > end or high < start:
                continue
            groups: dict[str | None, list[dict[str, Any]]] = {}
            for claim in claims:
                groups.setdefault(claim.get("property"), []).append(claim)
            subject = {key: obj[key] for key in ("id", "type", "name", "names", "validTime")}
            subject["startYear"], subject["endYear"], subject["spanBasis"] = own
            items.append({"subject": subject, "placed": low, "groups": [
                {"property": name, "claims": group} for name, group in groups.items()]})
        items.sort(key=lambda item: (item.pop("placed"), item["subject"]["id"]))
        total = len(items)
        items = items[offset:offset + limit]
        evidence = [record for item in items for group in item["groups"]
                    for claim in group["claims"]
                    for record in self.many("evidence", claim["evidenceIds"])]
        editions = self.many("editions", [item["editionId"] for item in evidence])
        sources = self.many("sources", [item["sourceId"] for item in editions])
        return {"items": items, "total": total, "limit": limit, "offset": offset,
                "evidence": evidence, "editions": editions, "sources": sources}

    def citations(self) -> list[dict[str, Any]]:
        """Every source with its editions and how many evidence records and claims cite each."""
        counts = {row[0]: (row[1], row[2]) for row in self.connection.execute(
            "SELECT edition_id, COUNT(*), COUNT(DISTINCT claim_id) FROM evidence "
            "GROUP BY edition_id"
        )}
        editions: dict[str, list[dict[str, Any]]] = {}
        for edition in self.listing("editions"):
            evidence, claims = counts.get(edition["id"], (0, 0))
            if evidence:
                editions.setdefault(edition["sourceId"], []).append(
                    {"edition": edition, "evidence": evidence, "claims": claims})
        return [{"source": source, "editions": editions[source["id"]]}
                for source in self.listing("sources") if source["id"] in editions]

    def period_coverage(
        self, eras: list[tuple[int, int]], anchors: dict[str, tuple[int, int]] | None = None,
    ) -> list[dict[str, Any]]:
        """What the library holds for each era, counting only text-sourced records.

        An object belongs to an era when one of its text-sourced claims (by the claim's own
        time) or relations meets the era; map coverage does not count. An open end is read as
        the known year, not as lasting forever. Eras share boundary years, so a boundary year
        belongs to the later era, and the last era is closed.

        Records with no known year (such as Xia and Shang kings) fall back to anchors: the
        time-spine span of a regime object. An undated anchor, and an undated object linked to
        one by a text-sourced relation, count in the era holding the midpoint of that span.
        """
        texts = {row[0] for row in self.connection.execute(
            "SELECT id FROM records WHERE kind='sources' "
            "AND json_extract(payload, '$.sourceType')='text'")}
        cited: dict[str, set[str]] = {}
        for claim_id, source_id in self.connection.execute(
            "SELECT e.claim_id, ed.source_id FROM evidence e JOIN editions ed ON ed.id=e.edition_id"
        ):
            if source_id in texts:
                cited.setdefault(claim_id, set()).add(source_id)
        claims: dict[str, list[dict[str, Any]]] = {}
        spans: dict[str, list[tuple[int, int]]] = {}

        def note_span(ident: str, first: int | None, last: int | None) -> None:
            if first is not None or last is not None:
                first = first if first is not None else last
                last = last if last is not None else first
                spans.setdefault(ident, []).append((first, last))  # type: ignore[arg-type]

        for (payload,) in self.connection.execute(
            "SELECT payload FROM records WHERE kind='claims'"
        ):
            claim = json.loads(payload)
            if claim["id"] not in cited:
                continue
            claims.setdefault(claim["subjectId"], []).append(claim)
            raw = (claim.get("value") or {}).get("time") or claim.get("validTime")
            note_span(claim["subjectId"],
                      *(time_bounds(HistoricalTime.model_validate(raw)) if raw else (None, None)))
        linked: list[tuple[str, str]] = []
        for (payload,) in self.connection.execute(
            "SELECT payload FROM records WHERE kind='relations'"
        ):
            relation = json.loads(payload)
            if not any(item in cited for item in relation["claimIds"]):
                continue
            linked.append((relation["fromId"], relation["toId"]))
            if relation.get("validTime"):
                bounds = time_bounds(HistoricalTime.model_validate(relation["validTime"]))
                note_span(relation["fromId"], *bounds)
                note_span(relation["toId"], *bounds)
        midpoints = {ident: (first + last) // 2 for ident, (first, last) in (anchors or {}).items()}
        fallback: dict[str, int] = {}
        for ident in midpoints:
            if ident not in spans and ident in claims:
                fallback[ident] = midpoints[ident]
        for left, right in linked:
            for ident, anchor in ((left, right), (right, left)):
                if ident not in spans and anchor in midpoints:
                    fallback.setdefault(ident, midpoints[anchor])
        for ident, year in fallback.items():
            spans[ident] = [(year, year)]
        types = dict(self.connection.execute("SELECT id, type FROM objects").fetchall())
        result = []
        for index, (start, end) in enumerate(eras):
            closed = index == len(eras) - 1
            members = [ident for ident, items in spans.items() if any(
                first <= end - (0 if closed else 1) and last >= start for first, last in items)]
            counts: dict[str, int] = {}
            works: dict[str, int] = {}
            total = disputed = 0
            for ident in members:
                counts[types[ident]] = counts.get(types[ident], 0) + 1
                for claim in claims.get(ident, []):
                    total += 1
                    disputed += claim["certainty"] == "disputed"
                    for source_id in cited[claim["id"]]:
                        works[source_id] = works.get(source_id, 0) + 1
            result.append({
                "objectTypes": counts, "claims": total, "disputedClaims": disputed,
                "works": [{"source": self.get("sources", key), "claims": count}
                          for key, count in sorted(works.items(), key=lambda item: -item[1])],
            })
        return result

    def edition_claims(self, edition_id: str, limit: int, offset: int) -> dict[str, Any]:
        """Claims supported, refuted or qualified by one edition, with that edition's evidence."""
        rows = self.connection.execute(
            "SELECT claim_id, GROUP_CONCAT(id, char(31)) FROM evidence WHERE edition_id=? "
            "GROUP BY claim_id ORDER BY claim_id", (edition_id,),
        ).fetchall()
        summary = ("id", "type", "name", "names", "validTime")
        items = []
        for claim_id, evidence_ids in rows[offset:offset + limit]:
            claim = self.get("claims", claim_id)
            if claim is None:
                continue
            subject = self.get("objects", claim["subjectId"]) or {}
            evidence = self.many("evidence", evidence_ids.split("\x1f"))
            items.append({"claim": claim, "evidence": evidence,
                          "subject": {key: subject.get(key) for key in summary}})
        return {"items": items, "total": len(rows), "limit": limit, "offset": offset}

    def listing(self, kind: str) -> list[dict[str, Any]]:
        return [json.loads(row[0]) for row in self.connection.execute(
            "SELECT payload FROM records WHERE kind=? ORDER BY id", (kind,)
        )]

    def exhibition_listing(self, *, include_drafts: bool = False) -> list[dict[str, Any]]:
        """Published exhibitions (or drafts for signed-in editors), sorted by order and span."""
        items: list[dict[str, Any]] = []
        for ex in self.listing("exhibitions"):
            if not include_drafts and ex.get("reviewStatus", "draft") != "published":
                continue
            scenes = ex.get("scenes", [])
            acts: list[str] = []
            for scene in scenes:
                act = scene.get("act")
                if act and act not in acts:
                    acts.append(act)
            cover_scene = scenes[0] if scenes and scenes[0].get("kind") == "cover" else {}
            featured_ids = ex.get("featuredObjectIds", [])
            featured_objs = [
                {"id": obj["id"], "name": obj["name"]}
                for obj in self.many("objects", featured_ids)
            ]
            items.append({
                "id": ex["id"],
                "title": ex["title"],
                "subtitle": ex["subtitle"],
                "genre": ex["genre"],
                "eraLabel": ex["eraLabel"],
                "yearStart": ex["yearStart"],
                "yearEnd": ex["yearEnd"],
                "researchQuestion": ex["researchQuestion"],
                "summary": ex["summary"],
                "order": ex.get("order", 100),
                "coverImage": ex.get("coverImage"),
                "theme": ex["theme"],
                "continuous": ex.get("continuous", False),
                "sceneCount": len(scenes),
                "readingMinutes": cover_scene.get("readingMinutes") or max(3, len(scenes)),
                "hasAudio": bool(ex.get("audioTracks")),
                "acts": acts,
                "featuredObjectIds": featured_ids,
                "featuredObjects": featured_objs,
                "reviewStatus": ex.get("reviewStatus", "draft"),
            })
        return sorted(items, key=lambda item: (item["order"], item["yearStart"], item["id"]))

    def exhibition_view(self, ident: str, *, include_drafts: bool = False) -> dict[str, Any] | None:
        """An exhibition with every object, claim, provenance, media and relation it references."""
        ex = self.get("exhibitions", ident)
        if ex is None:
            return None
        if not include_drafts and ex.get("reviewStatus", "draft") != "published":
            return None
        object_ids: list[str] = [*ex.get("featuredObjectIds", [])]
        claim_ids: list[str] = []
        note_relations: list[str] = []
        evidence_ids: list[str] = []
        for scene in ex.get("scenes", []):
            if scene.get("focusId"):
                object_ids.append(scene["focusId"])
            object_ids.extend(scene.get("objectIds", []))
            claim_ids.extend(scene.get("claimIds", []))
            for note in scene.get("notes", []):
                object_ids.append(note["objectId"])
                object_ids.extend(note.get("relatedIds", []))
                claim_ids.extend(note.get("claimIds", []))
                if note.get("relationId"):
                    note_relations.append(note["relationId"])
            for case in scene.get("cases", []):
                for entry in case.get("entries", []):
                    claim_ids.append(entry["claimId"])
                    if entry.get("evidenceId"):
                        evidence_ids.append(entry["evidenceId"])
            kind = scene.get("kind")
            if kind == "plate" and scene.get("verse"):
                claim_ids.append(scene["verse"]["claimId"])
            elif kind == "cover":
                object_ids.extend(scene.get("castIds", []))
            elif kind == "map":
                for hp in scene.get("highlightPolities", []):
                    object_ids.append(hp["objectId"])
                for route in scene.get("routes", []):
                    object_ids.extend(route.get("waypoints", []))
                    claim_ids.extend(route.get("claimIds", []))
                for pin in scene.get("pins", []):
                    object_ids.append(pin["objectId"])
                    object_ids.append(pin["anchorId"])
            elif kind == "portraits":
                for fig in scene.get("figures", []):
                    object_ids.append(fig["objectId"])
                    if fig.get("quote"):
                        claim_ids.append(fig["quote"]["claimId"])
                for tension in scene.get("tensions", []):
                    claim_ids.append(tension["claimId"])
            elif kind == "desk":
                object_ids.extend(scene.get("witnessIds", []))
            elif kind == "juxtapose":
                for col in scene.get("columns", []):
                    object_ids.extend(col.get("portraitIds", []))
                    object_ids.extend(col.get("objectIds", []))
                    for metric in col.get("metrics", []):
                        claim_ids.append(metric["claimId"])
                for link in scene.get("nextLinks", []):
                    if link.get("kind") == "object" and link.get("targetId"):
                        object_ids.append(link["targetId"])

        for relation in self.many("relations", note_relations):
            object_ids.extend([relation["fromId"], relation["toId"]])
            claim_ids.extend(relation["claimIds"])
        claims = self.many("claims", claim_ids)
        object_ids.extend(claim["subjectId"] for claim in claims)
        for claim in claims:
            object_ids.extend(claim.get("relatedIds", []))
            if claim.get("value") and claim["value"].get("objectId"):
                object_ids.append(claim["value"]["objectId"])
        evidence = self.many("evidence", [
            *evidence_ids,
            *[eid for claim in claims for eid in claim["evidenceIds"]],
        ])
        editions = self.many("editions", [entry["editionId"] for entry in evidence])
        unique_obj_ids = list(dict.fromkeys(object_ids))
        obj_set = set(unique_obj_ids)
        if unique_obj_ids:
            marks = ",".join("?" * len(unique_obj_ids))
            sql = (
                f"SELECT id FROM relations WHERE from_id IN ({marks}) "
                f"AND to_id IN ({marks}) ORDER BY id"
            )
            rel_ids = [
                row[0]
                for row in self.connection.execute(sql, [*unique_obj_ids, *unique_obj_ids])
            ]
        else:
            rel_ids = []
        return {
            "exhibition": ex,
            "objects": self.many("objects", unique_obj_ids),
            "claims": claims,
            "evidence": evidence,
            "editions": editions,
            "sources": self.many("sources", [entry["sourceId"] for entry in editions]),
            "media": [item for item in self.listing("media") if item["objectId"] in obj_set],
            "relations": self.many("relations", rel_ids),
        }

    def node_year(self, node: dict[str, Any]) -> int | None:
        if node.get("year") is not None:
            return node["year"]
        obj = self.get("objects", node["objectId"]) if node.get("objectId") else None
        if obj and obj.get("validTime"):
            return time_bounds(HistoricalTime.model_validate(obj["validTime"]))[0]
        return None

    def topic_listing(self) -> list[dict[str, Any]]:
        """Topics for the civilisation plates, with node count and the years the tree spans."""
        result = []
        for topic in self.listing("topics"):
            nodes = topic.get("nodes", [])
            if not nodes and not topic["sections"]:
                continue
            years = [year for node in nodes if (year := self.node_year(node)) is not None]
            result.append({**topic, "nodes": nodes, "nodeCount": len(nodes),
                           "startYear": min(years, default=None),
                           "endYear": max(years, default=None)})
        return sorted(result, key=lambda item: (
            item.get("order") is None, item.get("order") or 0, item.get("year") or 0, item["id"]))

    def topic_view(self, ident: str) -> dict[str, Any] | None:
        """A topic with its objects, the tree edges among them, exemplars, images and provenance."""
        topic = self.get("topics", ident)
        if topic is None:
            return None
        nodes = topic.get("nodes", [])
        if not nodes and not topic["sections"]:
            return None
        node_ids = list(dict.fromkeys(n["objectId"] for n in nodes if n.get("objectId")))
        marks = ",".join("?" * len(node_ids))
        edges = [row[0] for row in self.connection.execute(
            f"SELECT id FROM relations WHERE relation_type IN ('evolved_into','influenced') "
            f"AND from_id IN ({marks}) AND to_id IN ({marks}) ORDER BY id", [*node_ids, *node_ids],
        )] if node_ids else []
        examples = [row[0] for row in self.connection.execute(
            f"SELECT id FROM relations WHERE relation_type='exemplified_by' "
            f"AND from_id IN ({marks}) ORDER BY id", node_ids,
        )] if node_ids else []
        relations = self.many("relations", [*edges, *examples])
        exemplar_ids = [item["toId"] for item in relations
                        if item["relationType"] == "exemplified_by"]
        claims = self.many("claims", [
            *[cid for part in [*topic["sections"], *nodes] for cid in part["claimIds"]],
            *[cid for item in relations for cid in item["claimIds"]],
        ])
        evidence = self.many("evidence", [eid for claim in claims for eid in claim["evidenceIds"]])
        editions = self.many("editions", [entry["editionId"] for entry in evidence])
        figure_ids = [n["figure"] for n in nodes if n.get("figure")]
        pictured = {*node_ids, *exemplar_ids, *figure_ids}
        others: dict[str, list[dict[str, str]]] = {}
        for other in self.listing("topics"):
            if other["id"] == ident:
                continue
            for node in other.get("nodes", []):
                if node.get("objectId") in pictured:
                    others.setdefault(node["objectId"], []).append(
                        {"topicId": other["id"], "title": other["title"], "nodeId": node["id"]})
        return {
            "topic": {**topic, "nodes": nodes},
            "years": {node["id"]: self.node_year(node) for node in nodes},
            "objects": self.many("objects", [
                *topic["objectIds"], *node_ids, *exemplar_ids, *figure_ids,
                *[claim["subjectId"] for claim in claims]]),
            "relations": relations, "claims": claims, "evidence": evidence, "editions": editions,
            "sources": self.many("sources", [entry["sourceId"] for entry in editions]),
            "media": [item for item in self.listing("media") if item["objectId"] in pictured],
            "alsoIn": others,
        }

@contextmanager
def open_store(path: Path | None = None) -> Iterator[KnowledgeStore]:
    target = path or database_path()
    # FastAPI may run the dependency and the endpoint on different worker threads; the
    # connection is per request, read-only and used sequentially, so sharing it is safe.
    connection = sqlite3.connect(target.as_uri() + "?mode=ro", uri=True, check_same_thread=False)
    try:
        connection.execute("PRAGMA query_only=ON")
        connection.execute("BEGIN")
        if connection.execute("PRAGMA user_version").fetchone()[0] != SCHEMA_VERSION:
            raise ValueError("Database schema changed; run the application migration")
        yield KnowledgeStore(connection)
    finally:
        connection.close()


def previous_objects(path: Path) -> dict[str, HistoricalObject]:
    if not path.exists():
        return {}
    try:
        with open_store(path) as store:
            return {row[0]: HistoricalObject.model_validate_json(row[1]) for row in
                    store.connection.execute("SELECT id,payload FROM records WHERE kind='objects'")}
    except (sqlite3.Error, ValueError):
        # The index is derived data; an obsolete/corrupt index can be reconstructed from inputs.
        return {}
