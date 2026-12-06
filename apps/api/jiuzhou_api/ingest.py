"""Import existing atlas records and optional knowledge bundles, without network access.

Run: uv run --project apps/api python -m jiuzhou_api.ingest (PYTHONPATH=apps/api).
Repository inputs bootstrap a database. An online database must never be replaced.
"""

import argparse
import hashlib
import json
import os
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from jiuzhou_api.atlas import load_atlas
from jiuzhou_api.catalog import data_root, load_chronology, load_object_types, load_period_notes
from jiuzhou_api.china_divisions import geometry_path, load_all_divisions, load_division_index
from jiuzhou_api.domain import (
    Claim,
    Edition,
    Evidence,
    Footprint,
    HistoricalObject,
    ObjectName,
    Relation,
)
from jiuzhou_api.knowledge import ImportBatch, KnowledgeBundle, MapRecord, year_span
from jiuzhou_api.registry import load_sources
from jiuzhou_api.store import database_path, encode, open_store, previous_objects, rebuild
from jiuzhou_api.territories import data_directory, load_all_territories, load_territory_index

ROOT = Path(__file__).resolve().parents[3]


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def input_files(bundles: list[Path], without_divisions: bool) -> dict[str, Path]:
    atlas = Path(os.environ.get("ATLAS_DATA_PATH", str(ROOT / "data/atlas/places.json")))
    sources = Path(os.environ.get("SOURCE_REGISTER_PATH", str(ROOT / "data/sources.json")))
    inputs = {
        "sources.json": sources,
        "atlas/places.json": atlas,
        "object-types.json": data_root() / "object-types.json",
        "chronology.json": data_root() / "chronology.json",
        "periods.json": data_root() / "periods.json",
        "china-divisions/index.json": ROOT / "data/china-divisions/index.json",
        "territories/index.json": data_directory() / "index.json",
        "territories/territories.geojson.gz": data_directory() / "territories.geojson.gz",
        "territories/calibration.json": data_directory() / "calibration.json",
        "processor/ingest.py": Path(__file__),
        "processor/domain.py": Path(__file__).with_name("domain.py"),
        "processor/knowledge.py": Path(__file__).with_name("knowledge.py"),
        "processor/store.py": Path(__file__).with_name("store.py"),
    }
    for module in ("atlas", "catalog", "china_divisions", "registry", "territories"):
        inputs[f"processor/{module}.py"] = Path(__file__).with_name(f"{module}.py")
    if not without_divisions and geometry_path().exists():
        inputs["china-divisions/geometry"] = geometry_path()
    raw = atlas.parent / "raw" / "details"
    for path in sorted(raw.glob("*.json")):
        inputs[f"atlas/raw/details/{path.name}"] = path
    for index, path in enumerate(bundles):
        inputs[f"bundle/{index}/{path.name}"] = path
    raw_root = data_root() / "knowledge" / "raw"
    for path in sorted(raw_root.rglob("*.json")):
        inputs[f"knowledge/raw/{path.relative_to(raw_root)}"] = path
    return inputs


class AtlasImport:
    def __init__(self, timestamp: datetime, batch_id: str, previous: dict[str, HistoricalObject]):
        self.timestamp = timestamp
        self.batch_id = batch_id
        self.previous = previous
        self.bundle = KnowledgeBundle(sources=load_sources())
        self.objects: dict[str, HistoricalObject] = {}
        self.sources = {item.id: item for item in self.bundle.sources}

    def header(self, ident: str) -> dict[str, Any]:
        return {"id": ident, "created_at": self.timestamp, "updated_at": self.timestamp,
                "import_batch_id": self.batch_id}

    def edition(self, source_id: str, dataset: dict[str, Any]) -> str:
        ident = f"edition-{dataset['id']}"
        source = self.sources[source_id]
        self.bundle.editions.append(Edition(
            **self.header(ident), source_id=source_id, label=dataset["title"],
            url=dataset["sourceUrl"], rights=source.rights.model_copy(deep=True),
        ))
        return ident

    def add_record(
        self, *, object_id: str, object_type: str, name: str, aliases: list[str],
        layer: str, dataset_id: str, source_id: str, edition_id: str,
        record_id: str, original_id: str | None, start: int, end: int,
        bbox: tuple[float, float, float, float], source_url: str,
        properties: dict[str, Any], point: tuple[float, float] | None = None,
        nature: str,
    ) -> None:
        obj = self.objects.get(object_id)
        if obj is None:
            header = self.header(object_id)
            if old := self.previous.get(object_id):
                header.update(created_at=old.created_at, revision=old.revision + 1)
            obj = HistoricalObject(**header, type=object_type, name=name,
                                   external_ids={} if layer == "territories" or original_id is None
                                   else {source_id: original_id})
            self.objects[object_id] = obj
        elif obj.type != object_type:
            raise ValueError(f"Source identity {object_id} has conflicting object types")
        map_id = f"{layer}:{record_id}"
        claim_id = f"claim:{map_id}"
        evidence_id = f"evidence:{map_id}"
        time = year_span(start, end)
        for label in dict.fromkeys([name, *aliases]):
            if label:
                obj.names.append(ObjectName(name=label, valid_time=time, claim_ids=[claim_id]))
        obj.claim_ids.append(claim_id)
        footprint_args = {
            "form": "point" if point else "region", "nature": nature,
            "precision": "approximate" if point else "schematic",
            "valid_time": time, "claim_ids": [claim_id], "source_id": source_id,
        }
        if point:
            footprint_args.update(longitude=point[0], latitude=point[1])
        else:
            footprint_args["geometry_ref"] = map_id
        obj.footprints.append(Footprint(**footprint_args))
        self.bundle.claims.append(Claim(
            **self.header(claim_id), subject_id=object_id, kind="source_record",
            statement=f"{self.sources[source_id].title} 的记录 {original_id or record_id} "
                      f"将此对象记名为“{name}”。",
            valid_time=time, certainty="approximate", evidence_ids=[evidence_id],
            qualifiers="影响范围。" if nature == "influence" else "",
        ))
        self.bundle.evidence.append(Evidence(
            **self.header(evidence_id), claim_id=claim_id, edition_id=edition_id,
            locator=f"{dataset_id} / {record_id}"
                    + (f" / 原始编号 {original_id}" if original_id
                       else " / 项目派生记录，见生成方法"),
            relation="supports", url=source_url,
        ))
        self.bundle.map_records.append(MapRecord(
            id=map_id, object_id=object_id, layer=layer, record_id=record_id,
            dataset_id=dataset_id, source_id=source_id, edition_id=edition_id,
            original_id=original_id, start_year=start, end_year=end,
            snapshot_year=properties.get("snapshotYear"), bbox=bbox,
            source_url=source_url, properties={
                key: value for key, value in properties.items() if key != "borderGeometry"
            },
        ))

    def territories(self) -> None:
        dataset = load_territory_index().dataset.model_dump(mode="json", by_alias=True)
        edition = self.edition("cliopatria-v0.2.1", dataset)
        for feature in load_all_territories():
            p = feature["properties"]
            self.add_record(
                object_id=p["entityId"], object_type="polity", name=p["name"],
                aliases=[p.get("nativeName", "")], layer="territories", dataset_id=dataset["id"],
                source_id="cliopatria-v0.2.1", edition_id=edition, record_id=p["id"],
                original_id=str(p["sourceRow"]), start=p["startYear"], end=p["endYear"],
                bbox=tuple(p["bbox"]), source_url=p["sourceUrl"], properties=p,
                nature="influence" if p["kind"] == "relation" else "territory",
            )

    def divisions(self) -> None:
        dataset = load_division_index().dataset.model_dump(mode="json", by_alias=True)
        edition = self.edition("chgis-v4-china-divisions", dataset)
        v6_source = "chgis-v6-prefecture-polygons"
        v6_dataset = {"id": v6_source, "title": self.sources[v6_source].title,
                      "sourceUrl": self.sources[v6_source].url}
        v6_edition = self.edition(v6_source, v6_dataset)
        for feature in load_all_divisions():
            p = feature["properties"]
            is_v6 = p["id"].startswith("chgis-v6-")
            self.add_record(
                object_id=p["entityId"], object_type="polity" if p["level"] == "polity"
                else "division", name=p["name"], aliases=[p.get("romanizedName") or ""],
                layer="china-divisions", dataset_id=dataset["id"],
                source_id=v6_source if is_v6 else "chgis-v4-china-divisions",
                edition_id=v6_edition if is_v6 else edition, record_id=p["id"],
                original_id=None if p.get("derivation") else str(p["sourceId"]),
                start=p["startYear"], end=p["endYear"],
                bbox=tuple(p["bbox"]), source_url=p["sourceUrl"], properties=p,
                nature="administration",
            )

    def places(self, inputs: dict[str, Path]) -> None:
        atlas = load_atlas()
        dataset = atlas.dataset.model_dump(mode="json", by_alias=True)
        edition = self.edition("chgis-tgaz", dataset)
        raw_records: dict[str, dict[str, Any]] = {}
        for place in atlas.places:
            properties = place.model_dump(mode="json", by_alias=True)
            path = inputs.get(f"atlas/raw/details/{place.id}.json")
            if path:
                # The existing TGAZ importer accepts literal control characters in raw notes.
                raw = json.loads(path.read_text(encoding="utf-8"), strict=False)
                raw_records[place.id] = raw
                properties["rawTemporal"] = raw.get("temporal", {})
                properties["rawContext"] = raw.get("historical_context", {})
            self.add_record(
                object_id=place.object_id, object_type="place", name=place.name,
                aliases=[place.romanized_name or ""], layer="atlas", dataset_id=dataset["id"],
                source_id="chgis-tgaz", edition_id=edition, record_id=place.id,
                original_id=place.id, start=place.start_year, end=place.end_year,
                bbox=(place.longitude, place.latitude, place.longitude, place.latitude),
                source_url=place.source_url, properties=properties,
                point=(place.longitude, place.latitude), nature="seat",
            )
        places = {place.id: place for place in atlas.places}
        seen: set[str] = set()
        for ident, raw in raw_records.items():
            for parent in raw.get("historical_context", {}).get("part of", []):
                target = places.get(parent.get("parent id"))
                if not target:
                    continue  # Do not manufacture an object from a parent's name alone.
                try:
                    start, end = int(parent["begin year"]), int(parent["end year"])
                except (KeyError, TypeError, ValueError):
                    continue  # The unconverted source statement remains in rawContext.
                child = places[ident]
                # A place point's coverage is not its object's lifespan. Preserve the relation's
                # own dates even when they disagree with the saved point records.
                if start == 0 or end == 0 or start > end:
                    continue
                key = f"tgaz-parent:{ident}:{target.id}:{digest(encode(parent).encode())[:16]}"
                if key in seen:
                    continue
                seen.add(key)
                claim_id, evidence_id = f"claim:{key}", f"evidence:{key}"
                claim = Claim(
                    **self.header(claim_id), subject_id=child.object_id, kind="source_record",
                    related_ids=[target.object_id], valid_time=year_span(start, end),
                    statement=f"CHGIS 在 {ident} 的行政隶属记录中列出父记录 {target.id}"
                              f"（{parent.get('name', target.name)}）。",
                    evidence_ids=[evidence_id], certainty="approximate",
                )
                self.objects[child.object_id].claim_ids.append(claim_id)
                self.bundle.claims.append(claim)
                self.bundle.evidence.append(Evidence(
                    **self.header(evidence_id), claim_id=claim_id, edition_id=edition,
                    locator=f"{ident} / historical_context.part of / parent id={target.id}"
                            f" / 原记 {parent['begin year']}—{parent['end year']}",
                    relation="supports", url=child.source_url,
                ))
                self.bundle.relations.append(Relation(
                    **self.header(f"relation:{key}"), relation_type="recorded_under",
                    from_id=child.object_id, to_id=target.object_id,
                    valid_time=year_span(start, end), claim_ids=[claim_id],
                ))


def import_knowledge(
    *, bundles: list[Path] | None = None, without_divisions: bool = False,
    path: Path | None = None, force: bool = False,
) -> dict[str, Any]:
    target = path or database_path()
    if target.exists():
        with closing(sqlite3.connect(target.as_uri() + "?mode=ro", uri=True)) as connection:
            online = connection.execute(
                "SELECT value FROM metadata WHERE key='onlineAuthoring' AND value='true'",
            ).fetchone()
        if online:
            if force:
                raise ValueError("数据库已启用在线维护，--force 不能覆盖账户与修订。")
            with open_store(target) as store:
                return {"changed": False, **store.metadata(),
                        "note": "数据库已启用在线维护，保留当前资料；仓库变更须增量导入。"}
    # Repository bundles always participate; explicit bundles add to, rather than replace, them.
    paths = list(dict.fromkeys(file.resolve() for file in [
        *sorted((data_root() / "knowledge").glob("*.json")), *(bundles or []),
    ]))
    inputs = input_files(paths, without_divisions)
    hashes = {key: digest(file.read_bytes()) for key, file in inputs.items()}
    fingerprint = digest(encode(hashes).encode())
    if target.exists():
        try:
            with open_store(target) as store:
                previous = store.metadata()
        except (sqlite3.Error, ValueError):
            previous = {}
        if set(previous.get("bundleFiles", [])) - {file.name for file in paths} and not force:
            raise ValueError(
                "上次导入的资料包有缺失，请提供完整列表；确认撤下时使用 --force。"
            )
        if not force and previous.get("inputFingerprint") == fingerprint:
            return {"changed": False, **previous}
    now = datetime.now(UTC)
    batch_id = f"atlas-import-{fingerprint[:20]}"
    builder = AtlasImport(now, batch_id, previous_objects(target))
    builder.territories()
    included_divisions = "china-divisions/geometry" in inputs
    if included_divisions:
        builder.divisions()
    builder.places(inputs)
    bundle = builder.bundle
    bundle.objects = list(builder.objects.values())
    bundle.batches.append(ImportBatch(
        id=batch_id, imported_at=now, inputs=hashes,
        method="atlas-normalization-v1：按来源身份归组；每条地图记录转录为 source_record 主张，"
               "保留原编号、源版本、足迹性质与原始年代；不按名称合并，不推定完整存续。",
        note="仅转录父子记录都已收录且年代可读的 TGAZ 隶属关系；其余保留在原始记录。"
             "未导入人物、事件或自动生成史实。",
    ))
    for file in paths:
        extra = KnowledgeBundle.model_validate_json(file.read_text(encoding="utf-8"))
        for collection in (*("objects", "claims", "relations", "sources", "editions", "evidence"),
                           "map_records", "topics", "exhibitions",
                           "descriptions", "media", "batches"):
            existing = {item.id: item for item in getattr(bundle, collection)}
            for item in getattr(extra, collection):
                if item.id in existing:
                    if existing[item.id] != item:
                        raise ValueError(
                            f"Conflicting {collection} record {item.id} in {file.name}"
                        )
                else:
                    getattr(bundle, collection).append(item)
                    existing[item.id] = item
    # Resolve backward links for additional source bundles; missing targets still fail validation.
    objects = {item.id: item for item in bundle.objects}
    claims = {item.id: item for item in bundle.claims}
    for claim in bundle.claims:
        if (obj := objects.get(claim.subject_id)) and claim.id not in obj.claim_ids:
            obj.claim_ids.append(claim.id)
    for evidence in bundle.evidence:
        if (claim := claims.get(evidence.claim_id)) and evidence.id not in claim.evidence_ids:
            claim.evidence_ids.append(evidence.id)
    public = Path(os.environ.get("MEDIA_ROOT", str(ROOT / "apps" / "web" / "public")))
    missing = [item.file for item in bundle.media
               if item.file and not (public / item.file).is_file()]
    if missing:
        raise ValueError(f"缺少图片文件 {missing[0]} 等 {len(missing)} 个，"
                         "请先运行 uv run scripts/fetch_media.py。")
    chronology = load_chronology()
    for entry in chronology.entries:
        if entry.object_id and entry.object_id not in objects:
            raise ValueError(f"Chronology {entry.id}: unknown object {entry.object_id}")
    registry = load_object_types()
    catalogs = {
        "atlas": load_atlas().model_dump(mode="json", by_alias=True, round_trip=True),
        "sources": [item.model_dump(mode="json", by_alias=True) for item in load_sources()],
        "object-types": registry.model_dump(mode="json", by_alias=True),
        "chronology": chronology.model_dump(mode="json", by_alias=True),
        "periods": load_period_notes(chronology).model_dump(mode="json", by_alias=True),
        "territory-index": load_territory_index().model_dump(mode="json", by_alias=True),
        "territory-calibration": json.loads(
            (data_directory() / "calibration.json").read_text(encoding="utf-8")),
        "division-index": load_division_index().model_dump(mode="json", by_alias=True),
    }
    layers = {"territories": load_all_territories()}
    if included_divisions:
        layers["china-divisions"] = load_all_divisions()
    metadata = {
        "schemaVersion": 1, "inputFingerprint": fingerprint,
        "builtAt": now.isoformat(), "divisionGeometryIncluded": included_divisions,
        "bundleFiles": [file.name for file in paths],
        "note": "记录覆盖年代不等于对象存续；缺少时间或空间时保持未知。查询库由源文件重建。",
    }
    rebuild(bundle, registry, metadata, target, catalogs=catalogs, layers=layers)
    with open_store(target) as store:
        return {"changed": True, **store.metadata()}


def main() -> None:
    parser = argparse.ArgumentParser(description="从已保存资料重建统一历史对象查询库，不联网")
    parser.add_argument("--bundle", type=Path, action="append", default=[],
                        help="追加 KnowledgeBundle JSON，可重复；"
                             "仓库 data/knowledge/*.json 默认导入")
    parser.add_argument("--without-divisions", action="store_true",
                        help="不读取本地区划几何，仅导入仓库内资料")
    parser.add_argument("--database", type=Path, help="查询库路径，默认 .local/knowledge.sqlite3")
    parser.add_argument("--force", action="store_true", help="输入未变时仍重建")
    args = parser.parse_args()
    result = import_knowledge(bundles=args.bundle, without_divisions=args.without_divisions,
                              path=args.database.resolve() if args.database else None,
                              force=args.force)
    print(encode({key: value for key, value in result.items() if key != "batches"}))


if __name__ == "__main__":
    main()
