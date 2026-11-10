#!/usr/bin/env python3
"""Import a bounded, attributed sample of CHGIS historical administrative seats.

Run from any directory: python3 scripts/import_chgis.py
The generated JSON files are the reproducible input of the atlas, not test fixtures.
This import preserves source records without claiming full geographic coverage.
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

BASE_URL = "https://chgis.hudci.org/tgaz/placename"
QUERY_YEARS = (-221, 100, 750, 1080, 1400, 1820, 1911)
FEATURE_TYPES = ("jun", "zhou", "fu", "sheng")
MAX_DETAIL_RECORDS = 600
PERIOD_DATE_RULES = {"1", "2", "3"}
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "atlas"
YEAR_RANGE = re.compile(r"^(-?\d+)\s*~\s*(-?\d+)$")
EXCLUDED_RECORDS = json.loads((OUTPUT / "excluded-records.json").read_text(encoding="utf-8"))
EXCLUDED_IDS = {record["id"] for record in EXCLUDED_RECORDS}
CORRECTED_RECORDS = json.loads(
    (OUTPUT / "corrected-records.json").read_text(encoding="utf-8")
)
CORRECTIONS = {record["id"]: record for record in CORRECTED_RECORDS}


def normalize(record: dict[str, str]) -> tuple[dict | None, str | None]:
    if record.get("object type") != "POINT":
        return None, "not_point"
    match = YEAR_RANGE.fullmatch(record.get("years", "").strip())
    if not match:
        return None, "invalid_year_range"
    start_year, end_year = (int(value) for value in match.groups())
    if start_year == 0 or end_year == 0 or start_year > end_year:
        return None, "unknown_or_invalid_year"
    try:
        longitude, latitude = (
            float(value.strip()) for value in record.get("xy coordinates", "").split(",")
        )
    except (TypeError, ValueError):
        return None, "invalid_coordinates"
    if not (
        math.isfinite(longitude)
        and math.isfinite(latitude)
        and -180 <= longitude <= 180
        and -90 <= latitude <= 90
        and longitude != 0
        and latitude != 0
    ):
        return None, "invalid_coordinates"
    source_id = record.get("sys_id", "")
    name = record.get("name", "").strip()
    if not source_id.startswith("hvd_") or not name:
        return None, "missing_identity"
    feature_type = record.get("feature type", "").strip()
    level = feature_type.split("(", 1)[0].strip() or None
    return {
        "id": source_id,
        "name": name,
        "romanizedName": record.get("transcription", "").strip() or None,
        "kind": "administrative_seat",
        "level": level,
        "startYear": start_year,
        "endYear": end_year,
        "longitude": longitude,
        "latitude": latitude,
        "sourceUrl": f"{BASE_URL}/{source_id}",
        "parentName": None,
        "note": None,
    }, None


def normalize_detail(detail: dict) -> tuple[dict | None, str | None]:
    if detail.get("sys_id") in EXCLUDED_IDS:
        return None, "documented_name_period_conflict"
    temporal = detail.get("temporal", {})
    date_rules = {str(temporal.get(key, "")) for key in ("begin rule", "end rule")}
    context = detail.get("historical_context", {})
    child_ranges = []
    for child in context.get("subordinate units", []):
        try:
            child_ranges.append((int(child["begin_year"]), int(child["end_year"])))
        except (KeyError, TypeError, ValueError):
            continue
    has_own_context = bool(
        str(detail.get("source note") or "").strip()
        or str(detail.get("source uri") or "").strip()
        or context.get("part of")
    )
    try:
        child_envelope_matches = bool(child_ranges) and (
            int(temporal.get("begin", "")) == min(start for start, _ in child_ranges)
            and int(temporal.get("end", "")) == max(end for _, end in child_ranges)
        )
    except (TypeError, ValueError):
        child_envelope_matches = False
    # Some parent-only records inherit the entire lifespan of their children.
    # Their label must not be projected over that combined period (e.g. Fengxiangfu).
    if date_rules <= PERIOD_DATE_RULES and not has_own_context and child_envelope_matches:
        return None, "aggregate_parent_time_envelope"
    spellings = detail.get("spellings", [])
    name = next((
        spelling.get("written form", "")
        for script in ("simplified Chinese", "traditional Chinese")
        for spelling in spellings
        if spelling.get("script") == script
    ), "")
    romanized = next((
        spelling.get("written form", "") for spelling in spellings
        if spelling.get("transcribed in") == "Pinyin"
    ), "")
    spatial = detail.get("spatial", {})
    feature = detail.get("feature_type", {})
    record, reason = normalize({
        "sys_id": detail.get("sys_id", ""),
        "name": name,
        "transcription": romanized,
        "years": f"{temporal.get('begin', '')} ~ {temporal.get('end', '')}",
        "xy coordinates": f"{spatial.get('longitude', '')}, {spatial.get('latitude', '')}",
        "object type": spatial.get("object_type", ""),
        "feature type": feature.get("name", ""),
    })
    if record is not None and date_rules & PERIOD_DATE_RULES:
        record["note"] = "起讫年代为约数，按来源所记时期范围展示。"
    if record is not None:
        # Documented year corrections; records that only flag a mismatched note keep their years.
        correction = CORRECTIONS.get(record["id"], {})
        for key in ("startYear", "endYear"):
            if key in correction:
                record[key] = correction[key]
    return record, reason


def fetch_json(url: str, path: Path) -> tuple[dict, bytes, bool]:
    """Existing source responses are immutable inputs until explicitly removed."""
    cached = path.exists()
    if cached:
        body = path.read_bytes()
    else:
        request = urllib.request.Request(
            url,
            headers={
                "User-Agent": "JiuzhouChangge/0.1 (bounded historical gazetteer import)",
                "Accept": "application/json",
            },
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            body = response.read()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        time.sleep(0.3)
    # TGAZ source notes can contain literal newlines inside JSON strings.
    # Preserve the exact response and permit those characters when reading it.
    return json.loads(body, strict=False), body, cached


def canonical_record(candidate: dict) -> tuple[dict | None, str | None, dict]:
    source_id = candidate["id"]
    url = f"{BASE_URL}/json/{source_id}"
    path = OUTPUT / "raw" / "details" / f"{source_id}.json"
    metadata = {"id": source_id, "url": url, "rawFile": f"raw/details/{source_id}.json"}
    try:
        detail, body, cached = fetch_json(url, path)
    except (OSError, ValueError, urllib.error.URLError) as exc:
        metadata["error"] = str(exc)
        return None, "canonical_unavailable", metadata
    metadata.update({
        "sha256": hashlib.sha256(body).hexdigest(),
        "cached": cached,
        "retrievedAt": datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
    })
    if detail.get("sys_id") != source_id:
        return None, "canonical_identity_mismatch", metadata
    record, reason = normalize_detail(detail)
    temporal = detail.get("temporal", {})
    metadata["beginRule"] = temporal.get("begin rule")
    metadata["endRule"] = temporal.get("end rule")
    if record is not None and not any(
        record["startYear"] <= year <= record["endYear"] for year in QUERY_YEARS
    ):
        return None, "canonical_outside_query_years", metadata
    return record, reason, metadata


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    queried_at = datetime.now(UTC).isoformat()
    query_results: list[list[dict]] = []
    provenance: list[dict] = []
    excluded: Counter[str] = Counter()
    for year in QUERY_YEARS:
        for feature_type in FEATURE_TYPES:
            params = {
                "n": "",
                "yr": str(year),
                "ftyp": feature_type,
                "src": "CHGIS",
                "fmt": "json",
            }
            url = f"{BASE_URL}?{urllib.parse.urlencode(params)}"
            raw_name = f"{year}_{feature_type}.json"
            raw_path = OUTPUT / "raw" / raw_name
            data, body, cached = fetch_json(url, raw_path)
            records = data.get("placenames", [])
            valid = []
            for record in records:
                item, reason = normalize(record)
                if item is None:
                    excluded[reason] += 1
                elif not item["startYear"] <= year <= item["endYear"]:
                    excluded["outside_query_year"] += 1
                else:
                    valid.append(item)
            query_results.append(valid)
            total = int(data.get("count of total results", len(records)))
            displayed = int(data.get("count of displayed results", len(records)))
            provenance.append({
                "url": url,
                "queryYear": year,
                "featureType": feature_type,
                "retrievedAt": datetime.fromtimestamp(raw_path.stat().st_mtime, UTC).isoformat(),
                "rawFile": f"raw/{raw_name}",
                "sha256": hashlib.sha256(body).hexdigest(),
                "sourceTotalCount": total,
                "displayedCount": displayed,
                "usablePointCount": len(valid),
                "truncated": displayed < total,
                "cached": cached,
            })
            print(
                f"{year:>5} {feature_type:5}: {displayed}/{total} returned, {len(valid)} usable",
                flush=True,
            )

    # Check a balanced, bounded selection of source records, not only early names.
    candidates: dict[str, dict] = {}
    max_length = max((len(records) for records in query_results), default=0)
    for index in range(max_length):
        for records in query_results:
            if index < len(records) and len(candidates) < MAX_DETAIL_RECORDS:
                item = records[index]
                candidates.setdefault(item["id"], item)
    places_by_id: dict[str, dict] = {}
    detail_provenance: list[dict] = []
    with ThreadPoolExecutor(max_workers=4) as executor:
        for index, (record, reason, metadata) in enumerate(
            executor.map(canonical_record, candidates.values()), start=1
        ):
            detail_provenance.append(metadata)
            if record is None:
                excluded[reason] += 1
            else:
                places_by_id[record["id"]] = record
            if index % 25 == 0:
                print(
                    f"Canonical records: {index}/{len(candidates)}, kept {len(places_by_id)}",
                    flush=True,
                )
    places = sorted(places_by_id.values(), key=lambda item: (item["startYear"], item["id"]))
    if not places:
        raise RuntimeError("No usable historical point records; atlas output was not replaced")
    truncated = sum(query["truncated"] for query in provenance)
    payload = {
        "dataset": {
            "id": "chgis-tgaz-administrative-seats-v2",
            "title": "CHGIS 历史行政地名 · 七时点抽样",
            "sourceUrl": "https://chgis.hudci.org/tgw/",
            "attribution": (
                "China Historical GIS · Harvard University & Fudan University · "
                "TGAZ API (CC BY-NC 4.0)"
            ),
            "recordCount": len(places),
            "minYear": min(place["startYear"] for place in places),
            "maxYear": max(place["endYear"] for place in places),
            "queryYears": list(QUERY_YEARS),
            "coverage": (
                "按七个时点与郡、州、府、省分类抽样，依据地名详情的有效时间展示。"
                f"收录 {len(places)} 条点位；28 次分面查询中 {truncated} 次触及 200 条上限。"
            ),
        },
        "places": places,
    }
    write_json(OUTPUT / "places.json", payload)
    write_json(OUTPUT / "provenance.json", {
        "importedAt": queried_at,
        "requestCount": sum(not row["cached"] for row in provenance)
        + sum(not row.get("cached", False) for row in detail_provenance),
        "queryCount": len(provenance),
        "detailRecordCount": len(detail_provenance),
        "maxDetailRecords": MAX_DETAIL_RECORDS,
        "recordCount": len(places),
        "excludedRecords": EXCLUDED_RECORDS,
        "correctedRecords": CORRECTED_RECORDS,
        "dateRules": {
            "periodBased": sorted(PERIOD_DATE_RULES),
            "definitionUrl": (
                "https://github.com/cga-harvard/tgaz/blob/master/tgw/tgw-lookup-ddl.sql"
            ),
            "reason": (
                "Rules 1–3 describe broad periods; these records remain with approximate labels. "
                "Rule 8 means the original rule field was blank; 0 and 9 are not defined. "
                "Exclude coarse parent records lacking their own source note or parent relation "
                "when both date bounds equal the envelope of subordinate records."
            ),
        },
        "exclusionsAcrossQueryResults": dict(excluded),
        "queries": provenance,
        "canonicalRecords": detail_provenance,
    })
    print(json.dumps({
        "recordCount": len(places),
        "minYear": payload["dataset"]["minYear"],
        "maxYear": payload["dataset"]["maxYear"],
        "truncatedQueries": truncated,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
