# /// script
# requires-python = ">=3.12"
# dependencies = ["pyogrio==0.13.0", "pyproj==3.8.0", "shapely==2.2.0"]
# ///
"""Import official CHGIS historical divisions for local research.

Run: uv run scripts/import_china_divisions.py
Requires bsdtar (libarchive) to read the official RAR/MapInfo packages.
Geometry and source archives remain under .local; only metadata is committed.
"""

from __future__ import annotations

import colorsys
import gzip
import hashlib
import json
import math
import shutil
import subprocess
import tempfile
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import pyogrio
import pyproj
import shapely
from pyogrio.raw import read
from pyproj import Transformer
from shapely import from_wkb, make_valid, set_precision
from shapely.geometry import MultiPolygon, Polygon, mapping
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".local" / "chgis-divisions"
LOCAL_OUTPUT = ROOT / ".local" / "china-divisions"
METADATA = ROOT / "data" / "china-divisions"
SOURCE_PAGE = "https://yugong.fudan.edu.cn/CHGIS/sjxz.htm"
TERMS_URL = "https://yugong.fudan.edu.cn/CHGIS/bqsm.htm"
BASE_URL = "https://yugong.fudan.edu.cn/"
TOLERANCE = 0.002
LEVEL_LABELS = {
    "polity": "政权/势力",
    "province": "州/路/省",
    "prefecture": "府/州/郡",
    "county": "县",
}
SOURCES = [
    ("ts-polity", "polity", None, "V4_TimeSeries_Regime_Bou.rar"),
    ("ts-province", "province", None, "V4_TimeSeries_Province_Bou.rar"),
    ("ts-prefecture", "prefecture", None, "V4_Prefecture_Bou_TimeSeries.rar"),
    ("1820-province", "province", 1820, "V4_Layer1820_Province_Bou.rar"),
    ("1820-prefecture", "prefecture", 1820, "V4_Layer1820_Prefecture_Bou.rar"),
    ("1911-province", "province", 1911, "V4_Layer1911_Province_Bou.rar"),
    ("1911-prefecture", "prefecture", 1911, "V4_Layer1911_Prefecture_Bou.rar"),
    ("1911-county", "county", 1911, "V4_Layer1911_County_Bou.rar"),
]
# Source romanizations copied from a neighbouring record: (NAME_CH, NAME_PY) -> corrected pinyin.
ROMANIZATION_FIXES = {("汝宁府", "Guide Fu"): "Runing Fu"}


def text(value) -> str | None:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    result = str(value).replace("\x00", "").strip()
    return result or None


def integer(value) -> int:
    return int(value) if value is not None else 0


def polygon_parts(geometry) -> list[Polygon]:
    if isinstance(geometry, Polygon):
        return [] if geometry.is_empty else [geometry]
    if hasattr(geometry, "geoms"):
        return [part for child in geometry.geoms for part in polygon_parts(child)]
    return []


def polygonal(geometry):
    parts = polygon_parts(geometry)
    return parts[0] if len(parts) == 1 else MultiPolygon(parts) if parts else None


def rounded(value):
    return [rounded(x) for x in value] if isinstance(value, (tuple, list)) else round(value, 5)


def color_for(key: str) -> str:
    digest = hashlib.sha256(key.encode()).digest()
    rgb = colorsys.hls_to_rgb(int.from_bytes(digest[:2], "big") / 65535, 0.63, 0.42)
    return "#" + "".join(f"{round(value * 255):02x}" for value in rgb)


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def download(filename: str) -> Path:
    path = CACHE / filename
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".download")
        with urllib.request.urlopen(BASE_URL + filename, timeout=90) as response:
            temporary.write_bytes(response.read())
        temporary.replace(path)
    return path


def prepare_geometry(geometry, transformer: Transformer | None, stats: Counter):
    if geometry is None or geometry.is_empty:
        stats["emptyGeometry"] += 1
        return None
    if transformer is not None:
        geometry = shapely.transform(geometry, transformer.transform, interleaved=False)
    if not geometry.is_valid:
        geometry = make_valid(geometry)
        stats["repairedGeometry"] += 1
    geometry = polygonal(geometry)
    if geometry is None:
        stats["nonPolygonGeometry"] += 1
        return None
    geometry = geometry.simplify(TOLERANCE, preserve_topology=True)
    geometry = polygonal(set_precision(geometry, 0.00001, mode="valid_output"))
    if geometry is None:
        stats["collapsedGeometry"] += 1
    return geometry


def feature(properties: dict, geometry) -> dict:
    largest = max(polygon_parts(geometry), key=lambda part: part.area)
    label = largest.representative_point()
    properties.update({
        "bbox": [round(value, 5) for value in geometry.bounds],
        "labelPoint": [round(label.x, 5), round(label.y, 5)],
        "color": color_for(properties.get("provinceName") or properties["name"]),
    })
    mapped = mapping(geometry)
    mapped["coordinates"] = rounded(mapped["coordinates"])
    return {"type": "Feature", "id": properties["id"],
            "properties": properties, "geometry": mapped}


def layer_metadata(layer_id: str, level: str, snapshot: int | None, records: list[dict]) -> dict:
    bounds = [f["properties"]["bbox"] for f in records]
    return {
        "id": layer_id,
        "level": level,
        "snapshotYear": snapshot,
        "recordCount": len(records),
        "minYear": min((f["properties"]["startYear"] for f in records), default=None),
        "maxYear": max((f["properties"]["endYear"] for f in records), default=None),
        "bbox": [min(b[0] for b in bounds), min(b[1] for b in bounds),
                 max(b[2] for b in bounds), max(b[3] for b in bounds)] if bounds else None,
        "sourceLabel": records[0]["properties"]["sourceLabel"] if records else None,
    }


def main() -> None:
    extractor = shutil.which("bsdtar")
    if extractor is None:
        raise RuntimeError("Install libarchive/bsdtar to read the official CHGIS RAR files")
    features: list[dict] = []
    layers: list[dict] = []
    sources: list[dict] = []
    statistics: Counter[str] = Counter()
    prefecture_1820: list[tuple[dict, object]] = []
    need_1820_province = False

    for layer_id, level, snapshot, filename in SOURCES:
        archive = download(filename)
        source_metadata = {
            "id": layer_id,
            "archiveUrl": BASE_URL + filename,
            "sha256": hashlib.sha256(archive.read_bytes()).hexdigest(),
            "archiveBytes": archive.stat().st_size,
        }
        with tempfile.TemporaryDirectory(prefix="chgis-divisions-") as folder:
            extraction = subprocess.run(
                [extractor, "-xf", str(archive), "-C", folder], capture_output=True, text=True
            )
            if extraction.returncode:
                if layer_id != "1820-province":
                    raise RuntimeError(f"Cannot extract {filename}: {extraction.stderr}")
                source_metadata["conversionError"] = extraction.stderr.strip()
                need_1820_province = True
                sources.append(source_metadata)
                continue
            table = next(path for path in Path(folder).rglob("*") if path.suffix.lower() == ".tab")
            info = pyogrio.read_info(table)
            meta, _, geometries, columns = read(table)
            transformer = Transformer.from_crs(meta["crs"], "EPSG:4326", always_xy=True)
            source_metadata.update({
                "sourceCrs": meta["crs"],
                "sourceFeatureCount": len(geometries),
                "sourceFields": [str(name) for name in meta["fields"]],
                "sourceBounds": list(info["total_bounds"]),
            })
            layer_features = []
            for row_index, wkb in enumerate(geometries):
                raw = {
                    str(key): values[row_index]
                    for key, values in zip(meta["fields"], columns, strict=True)
                }
                name = text(raw.get("NAME_CH"))
                if not name:
                    statistics["missingName"] += 1
                    continue
                geometry = prepare_geometry(from_wkb(wkb) if wkb else None, transformer, statistics)
                if geometry is None:
                    continue
                raw_start, raw_end = integer(raw.get("BEG_YR")), integer(raw.get("END_YR"))
                if snapshot is not None:
                    start, end = snapshot, snapshot
                    if (raw_start, raw_end) != (start, end):
                        statistics["snapshotDateFromLayer"] += 1
                else:
                    start = 1 if raw_start == 0 else raw_start
                    end = -1 if raw_end == 0 else raw_end
                    if (raw_start, raw_end) != (start, end):
                        statistics["zeroYearNormalized"] += 1
                if start > end:
                    statistics["emptyTimeInterval"] += 1
                    continue
                source_id = str(integer(raw.get("SYS_ID")))
                province = text(raw.get("LEV1_CH"))
                parent = text(raw.get("LEV2_CH")) or province
                time_label = f"{snapshot}年截面" if snapshot is not None else "时间序列"
                record_id = f"chgis-v4-{layer_id}-{source_id}-{row_index}"
                # Placeholder ids such as -9999 are shared by unrelated records; they are no identity.
                entity_id = (f"chgis-v4-{level}-{source_id}" if integer(raw.get("SYS_ID")) > 0
                             else record_id)
                romanized = text(raw.get("NAME_PY"))
                romanized = ROMANIZATION_FIXES.get((name, romanized), romanized)
                properties = {
                    "id": record_id,
                    "entityId": entity_id,
                    "name": name,
                    "romanizedName": romanized,
                    "level": level,
                    "startYear": start,
                    "endYear": end,
                    "snapshotYear": snapshot,
                    "rawFromYear": raw_start,
                    "rawToYear": raw_end,
                    "sourceId": source_id,
                    "sourceUrl": SOURCE_PAGE,
                    "archiveUrl": BASE_URL + filename,
                    "sourceLabel": f"CHGIS V4 · {LEVEL_LABELS[level]} · {time_label}",
                    "typeName": text(raw.get("TYPE_CH")),
                    "parentName": parent,
                    "provinceName": province,
                    "noteId": integer(raw.get("NOTE_ID")),
                    "beginRule": text(raw.get("BEG_RULE")),
                    "endRule": text(raw.get("END_RULE", raw.get("EY_RULE"))),
                }
                current = feature(properties, geometry)
                layer_features.append(current)
                if layer_id == "1820-prefecture":
                    prefecture_1820.append((properties, geometry))
            features.extend(layer_features)
            layers.append(layer_metadata(layer_id, level, snapshot, layer_features))
            source_metadata["convertedFeatureCount"] = len(layer_features)
            source_metadata["coordinateOperation"] = transformer.description
            sources.append(source_metadata)
            print(f"{layer_id}: {len(layer_features)} polygon records", flush=True)

    if need_1820_province:
        groups: dict[str, list] = defaultdict(list)
        for properties, geometry in prefecture_1820:
            if properties["provinceName"]:
                groups[properties["provinceName"]].append(geometry)
        province_features = []
        for name, parts in sorted(groups.items()):
            geometry = prepare_geometry(unary_union(parts), None, statistics)
            if geometry is None:
                continue
            source_id = hashlib.sha256(name.encode()).hexdigest()[:12]
            properties = {
                "id": f"chgis-v4-1820-province-dissolve-{source_id}",
                "entityId": f"chgis-v4-province-dissolve-{source_id}",
                "name": name,
                "romanizedName": None,
                "level": "province",
                "startYear": 1820,
                "endYear": 1820,
                "snapshotYear": 1820,
                "sourceId": f"LEV1_CH:{name}",
                "sourceUrl": SOURCE_PAGE,
                "archiveUrl": BASE_URL + "V4_Layer1820_Prefecture_Bou.rar",
                "sourceLabel": "CHGIS V4 · 1820年省级 · 府界按原隶属合并",
                "typeName": None,
                "parentName": None,
                "provinceName": name,
                "derivation": "Union of 1820 prefecture polygons sharing the original LEV1_CH",
            }
            province_features.append(feature(properties, geometry))
        features.extend(province_features)
        layers.append(layer_metadata("1820-province-derived", "province", 1820, province_features))
        statistics["provinceGroupsDerivedFrom1820Prefectures"] = len(province_features)
        print(f"1820-province-derived: {len(province_features)} polygon records", flush=True)

    if not features:
        raise RuntimeError("No historical polygon geometry was imported")
    changes = set()
    for current in features:
        properties = current["properties"]
        changes.add(properties["startYear"])
        changes.add(1 if properties["endYear"] == -1 else properties["endYear"] + 1)
    changes.discard(0)
    minimum = min(f["properties"]["startYear"] for f in features)
    maximum = max(f["properties"]["endYear"] for f in features)
    levels = []
    for level, label in LEVEL_LABELS.items():
        selected = [f["properties"] for f in features if f["properties"]["level"] == level]
        levels.append({"id": level, "label": label, "recordCount": len(selected),
                       "minYear": min((f["startYear"] for f in selected), default=None),
                       "maxYear": max((f["endYear"] for f in selected), default=None)})

    encoded = json.dumps({"type": "FeatureCollection", "features": features},
                         ensure_ascii=False, separators=(",", ":")).encode()
    compressed = gzip.compress(encoded, compresslevel=9, mtime=0)
    LOCAL_OUTPUT.mkdir(parents=True, exist_ok=True)
    temporary = LOCAL_OUTPUT / "divisions.geojson.gz.tmp"
    temporary.write_bytes(compressed)
    temporary.replace(LOCAL_OUTPUT / "divisions.geojson.gz")
    write_json(METADATA / "index.json", {
        "dataset": {
            "id": "chgis-v4-china-divisions",
            "title": "CHGIS 中国历史行政区划",
            "sourceUrl": SOURCE_PAGE,
            "attribution": "中国历史地理信息系统（CHGIS V4）· 复旦大学 / 哈佛大学",
            "license": "CHGIS 非商业研究与教育用途条款；几何数据仅保存在本地",
            "licenseUrl": TERMS_URL,
            "minYear": minimum,
            "maxYear": maximum,
            "recordCount": len(features),
            "coverage": "时间序列以华南、东南部分区域为主；1820年省府层及1911年府县层另列截面。",
        },
        "changeYears": sorted(year for year in changes if minimum <= year <= maximum + 1),
        "levels": levels,
        "snapshots": [1820, 1911],
        "snapshotLayers": {"1820": ["province", "prefecture"],
                           "1911": ["province", "prefecture", "county"]},
        "layers": layers,
    })
    write_json(METADATA / "provenance.json", {
        "sourcePage": SOURCE_PAGE,
        "termsUrl": TERMS_URL,
        "sources": sources,
        "versions": {"pyogrio": pyogrio.__version__, "pyproj": pyproj.__version__,
                     "shapely": shapely.__version__},
        "geometryProcessing": {
            "targetCrs": "EPSG:4326",
            "simplificationToleranceDegrees": TOLERANCE,
            "preserveTopology": True,
            "coordinateDecimalPlaces": 5,
            "invalidGeometry": "make_valid; keep polygon components",
            "labels": "Representative interior point of largest polygon component",
        },
        "timeProcessing": {
            "timeSeries": "Inclusive source BEG_YR to END_YR, with raw values retained",
            "snapshot": "The official layer year is the valid year; never extended to other years",
            "zeroBoundary": (
                "Start 0 maps to 1, end 0 maps to -1 in the no-year-zero display domain"
            ),
        },
        "statistics": dict(statistics),
        "output": {"path": ".local/china-divisions/divisions.geojson.gz",
                   "recordCount": len(features), "compressedBytes": len(compressed),
                   "sha256": hashlib.sha256(compressed).hexdigest()},
    })
    print(json.dumps({"recordCount": len(features), "compressedBytes": len(compressed),
                      "levels": levels, "statistics": dict(statistics)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
