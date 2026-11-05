# /// script
# requires-python = ">=3.12"
# dependencies = ["shapely==2.2.0"]
# ///
"""Build dated territories for China and its neighbours from a pinned release.

Run: uv run scripts/import_territories.py
Source downloads are cached in .local/cliopatria and excluded from Git.
"""

from __future__ import annotations

import colorsys
import gzip
import hashlib
import json
import urllib.parse
import urllib.request
import zipfile
from collections import Counter
from pathlib import Path

import shapely
from shapely import make_valid, set_precision
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon, box, mapping, shape

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "territories"
CACHE = ROOT / ".local" / "cliopatria"
VERSION = "v0.2.1"
COMMIT = "5f433377139a6eeaeacbdc894b70f8805b72c8b5"
REPOSITORY = "https://github.com/Seshat-Global-History-Databank/cliopatria"
SOURCE_URL = f"{REPOSITORY}/tree/{COMMIT}"
DOWNLOAD_URL = (
    "https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/"
    f"{COMMIT}/cliopatria.geojson.zip"
)
MIN_YEAR = -3400
MAX_YEAR = 1912
REGION_BOUNDS = (60, 0, 150, 65)
REGION = box(*REGION_BOUNDS)
SIMPLIFICATION = 0.003
COORDINATE_GRID = 0.00001

PERIODS = [
    (-1600, "商"),
    (-1000, "周"),
    (-500, "春秋"),
    (-350, "战国"),
    (-215, "秦"),
    (-100, "汉"),
    (100, "东汉"),
    (250, "三国"),
    (300, "晋"),
    (450, "南北朝"),
    (610, "隋"),
    (750, "唐"),
    (950, "五代十国"),
    (1100, "宋辽夏"),
    (1200, "宋金夏"),
    (1300, "元"),
    (1400, "明"),
    (1645, "明清之际"),
    (1820, "清"),
    (1911, "清末"),
    (1912, "民初"),
]


def polygon_parts(geometry) -> list[Polygon]:
    if isinstance(geometry, Polygon):
        return [] if geometry.is_empty else [geometry]
    if hasattr(geometry, "geoms"):
        return [part for child in geometry.geoms for part in polygon_parts(child)]
    return []


def polygonal(geometry):
    parts = polygon_parts(geometry)
    if not parts:
        return None
    return parts[0] if len(parts) == 1 else MultiPolygon(parts)


def line_parts(geometry):
    if isinstance(geometry, LineString):
        return [] if geometry.is_empty else [geometry]
    if hasattr(geometry, "geoms"):
        return [part for child in geometry.geoms for part in line_parts(child)]
    return []


def color_for(entity_id: str, name: str) -> str:
    # Keep Song distinguishable from the adjacent ochre Liao/Jin territories.
    if name in {"Northern Song", "Southern Song"}:
        return "#5b9fca"
    digest = hashlib.sha256(entity_id.encode()).digest()
    hue = int.from_bytes(digest[:2], "big") / 65535
    saturation = 0.46 + digest[2] / 255 * 0.15
    lightness = 0.47 + digest[3] / 255 * 0.10
    rgb = colorsys.hls_to_rgb(hue, lightness, saturation)
    return "#" + "".join(f"{round(channel * 255):02x}" for channel in rgb)


def round_coordinates(value):
    if isinstance(value, (tuple, list)):
        return [round_coordinates(item) for item in value]
    return round(value, 5)


def split_names(value: str | None) -> list[str]:
    return [name.strip() for name in (value or "").split(";") if name.strip()]


def next_year(year: int) -> int:
    return 1 if year == -1 else year + 1


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / f"cliopatria-{VERSION}.zip"
    if not archive.exists():
        temporary = archive.with_suffix(".download")
        with urllib.request.urlopen(DOWNLOAD_URL, timeout=120) as response:
            with temporary.open("wb") as output:
                while chunk := response.read(1024 * 1024):
                    output.write(chunk)
        temporary.replace(archive)
    source_sha = hashlib.sha256(archive.read_bytes()).hexdigest()
    with zipfile.ZipFile(archive) as zipped:
        entry = next(
            name for name in zipped.namelist()
            if name.endswith(".geojson") and not name.startswith("__MACOSX")
        )
        source = json.loads(zipped.read(entry))

    names_path = OUTPUT / "names-zh.json"
    chinese_names = json.loads(names_path.read_text()) if names_path.exists() else {}
    overrides_path = OUTPUT / "name-overrides.json"
    if overrides_path.exists():
        chinese_names.update(json.loads(overrides_path.read_text()))
    features = []
    names = set()
    entity_ids = set()
    changes = {MIN_YEAR, MAX_YEAR, 1}
    stats: Counter[str] = Counter()

    for source_row, original in enumerate(source["features"]):
        raw = original["properties"]
        raw_start_year, raw_end_year = int(raw["FromYear"]), int(raw["ToYear"])
        start_year = 1 if raw_start_year == 0 else raw_start_year
        end_year = -1 if raw_end_year == 0 else raw_end_year
        if (start_year, end_year) != (raw_start_year, raw_end_year):
            stats["zeroYearIntervalsNormalized"] += 1
        if start_year > MAX_YEAR or end_year < MIN_YEAR:
            stats["outsideWindow"] += 1
            continue
        if start_year > end_year:
            raise ValueError(f"Reversed source interval at row {source_row}")
        kind = str(raw["Type"]).lower()
        if kind not in {"polity", "relation"}:
            raise ValueError(f"Unexpected source kind at row {source_row}: {kind}")
        native_name = raw["Name"]
        display_name = chinese_names.get(native_name, native_name)
        if native_name == "Later Zhou":
            display_name = "东周" if start_year < 0 else "后周"
        elif native_name == "Western Jin":
            display_name = "晋朝"
        entity_key = f"{kind}:{native_name}"
        entity_id = "cliopatria-" + hashlib.sha256(entity_key.encode()).hexdigest()[:16]
        feature_id = f"cliopatria-{VERSION}-{source_row:05d}"

        geometry = shape(original["geometry"])
        west, south, east, north = geometry.bounds
        if east < REGION_BOUNDS[0] or west > REGION_BOUNDS[2] \
                or north < REGION_BOUNDS[1] or south > REGION_BOUNDS[3]:
            stats["outsideRegion"] += 1
            continue
        if not geometry.is_valid:
            geometry = make_valid(geometry)
            stats["repairedSourceGeometries"] += 1
        geometry = polygonal(geometry)
        if geometry is None:
            stats["nonAreaGeometries"] += 1
            continue
        original_boundary = geometry.boundary
        was_clipped = not REGION.covers(geometry)
        geometry = polygonal(geometry.intersection(REGION))
        if geometry is None:
            stats["outsideRegion"] += 1
            continue
        geometry = geometry.simplify(SIMPLIFICATION, preserve_topology=True)
        geometry = polygonal(set_precision(geometry, COORDINATE_GRID, mode="valid_output"))
        if geometry is None:
            stats["collapsedAtCoordinatePrecision"] += 1
            continue
        largest = max(polygon_parts(geometry), key=lambda part: part.area)
        label = largest.representative_point()
        west, south, east, north = geometry.bounds
        if east - west > 180:
            west, east = -180, 180
        bbox = [round(value, 5) for value in (west, south, east, north)]
        geojson_geometry = mapping(geometry)
        geojson_geometry["coordinates"] = round_coordinates(geojson_geometry["coordinates"])
        # Draw source borders only: the rectangular display crop is not a historical frontier.
        boundary = original_boundary.intersection(REGION).simplify(SIMPLIFICATION)
        border_geometry = mapping(MultiLineString(line_parts(boundary)))
        border_geometry["coordinates"] = round_coordinates(border_geometry["coordinates"])

        properties = {
            "id": feature_id,
            "entityId": entity_id,
            "name": display_name,
            "nativeName": native_name,
            "kind": kind,
            "startYear": start_year,
            "endYear": end_year,
            "rawFromYear": raw_start_year,
            "rawToYear": raw_end_year,
            "color": color_for(entity_id, native_name),
            "labelPoint": [round(label.x, 5), round(label.y, 5)],
            "bbox": bbox,
            "borderGeometry": border_geometry,
            "regionClipped": was_clipped,
            "sourceUrl": SOURCE_URL,
            "components": split_names(raw.get("Components")),
            "memberOf": split_names(raw.get("MemberOf")),
            "seshatIds": split_names(raw.get("SeshatID")),
            "sourceRow": source_row,
        }
        if raw.get("Wikipedia"):
            phrase = str(raw["Wikipedia"]).replace(" ", "_")
            properties["wikipediaUrl"] = (
                "https://en.wikipedia.org/wiki/" + urllib.parse.quote(phrase)
            )
        if raw.get("Wikidata"):
            properties["wikidataId"] = raw["Wikidata"]
        features.append({
            "type": "Feature",
            "id": feature_id,
            "properties": properties,
            "geometry": geojson_geometry,
        })
        entity_ids.add(entity_id)
        names.add(native_name)
        for boundary in (start_year, next_year(end_year)):
            if MIN_YEAR <= boundary <= MAX_YEAR and boundary != 0:
                changes.add(boundary)
        stats[kind] += 1
        if len(features) % 1000 == 0:
            print(f"Prepared {len(features)} dated territories", flush=True)

    collection = {"type": "FeatureCollection", "features": features}
    encoded = json.dumps(collection, ensure_ascii=False, separators=(",", ":")).encode()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    compressed = gzip.compress(encoded, compresslevel=9, mtime=0)
    temporary_archive = OUTPUT / "territories.geojson.gz.tmp"
    temporary_archive.write_bytes(compressed)
    temporary_archive.replace(OUTPUT / "territories.geojson.gz")
    write_json(OUTPUT / "index.json", {
        "dataset": {
            "id": f"cliopatria-{VERSION}-china-region",
            "title": "中国及周边历史疆域",
            "sourceUrl": SOURCE_URL,
            "attribution": "Cliopatria / Seshat Global History Databank · CC BY 4.0",
            "license": "CC BY 4.0",
            "minYear": MIN_YEAR,
            "maxYear": MAX_YEAR,
            "recordCount": len(features),
            "entityCount": len(entity_ids),
        },
        "regionBounds": list(REGION_BOUNDS),
        "changeYears": sorted(changes),
        "periods": [
            {"year": year, "label": label} for year, label in PERIODS
            if any(f["properties"]["startYear"] <= year <= f["properties"]["endYear"]
                   for f in features)
        ],
    })
    write_json(OUTPUT / "provenance.json", {
        "project": "Cliopatria / Seshat Global History Databank",
        "version": VERSION,
        "commit": COMMIT,
        "sourceUrl": SOURCE_URL,
        "downloadUrl": DOWNLOAD_URL,
        "sourceArchiveSha256": source_sha,
        "sourceArchiveBytes": archive.stat().st_size,
        "sourceEntry": entry,
        "sourceFeatureCount": len(source["features"]),
        "sourceLicense": "CC BY 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        "paperUrl": "https://www.nature.com/articles/s41597-025-04516-9",
        "dateSemantics": (
            "Inclusive bounds; negative years are BCE. For the no-year-zero display domain, "
            "source start 0 maps to 1 and source end 0 maps to -1, preserving membership of "
            "every nonzero year. Original values remain in rawFromYear and rawToYear."
        ),
        "window": {"minYear": MIN_YEAR, "maxYear": MAX_YEAR},
        "regionBounds": list(REGION_BOUNDS),
        "transformations": {
            "shapelyVersion": shapely.__version__,
            "simplificationToleranceDegrees": SIMPLIFICATION,
            "preserveTopology": True,
            "regionalClip": "Intersection with study region; original borders kept separately",
            "coordinateDecimalPlaces": 5,
            "labelPoint": "Interior representative point of the largest polygon component",
            "nameTranslations": (
                "names-zh.json then name-overrides.json; source names retained as nativeName"
            ),
            "periodNameOverrides": {
                "Later Zhou": "东周 for BCE periods, 后周 for CE periods",
                "Western Jin": "晋朝; the source periods also include Eastern Jin",
            },
            "entityKey": "SHA-256 of source Type and Name, independent of Wikidata identifiers",
        },
        "statistics": dict(stats),
        "output": {
            "file": "territories.geojson.gz",
            "featureCount": len(features),
            "entityCount": len(entity_ids),
            "uncompressedBytes": len(encoded),
            "compressedBytes": len(compressed),
            "sha256": hashlib.sha256(compressed).hexdigest(),
        },
    })
    write_json(CACHE / "names.json", sorted(names))
    print(json.dumps({"features": len(features), "entities": len(entity_ids),
                      "gzipBytes": len(compressed), "statistics": dict(stats)}))


if __name__ == "__main__":
    main()
