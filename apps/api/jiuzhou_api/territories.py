"""Cached, file-backed historical polity polygons and inclusive year slices."""

import gzip
import json
import os
from functools import lru_cache
from pathlib import Path
from threading import RLock
from typing import Annotated, Any, Literal, Self

from pydantic import AfterValidator, ConfigDict, Field, model_validator

from jiuzhou_api.domain import Contract


def nonzero_year(value: int) -> int:
    if value == 0:
        raise ValueError("Historical year notation has no year zero")
    return value


TerritoryYear = Annotated[int, Field(strict=True), AfterValidator(nonzero_year)]
FileVersion = tuple[str, int, int]


class TerritoryDataset(Contract):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    source_url: str = Field(min_length=1)
    attribution: str = Field(min_length=1)
    license: str = Field(min_length=1)
    min_year: TerritoryYear
    max_year: TerritoryYear
    record_count: int = Field(ge=0)
    entity_count: int = Field(ge=0)

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.min_year > self.max_year:
            raise ValueError("Dataset minYear must not exceed maxYear")
        return self


class TerritoryPeriod(Contract):
    year: TerritoryYear
    label: str = Field(min_length=1)


class TerritoryCoverageGap(Contract):
    name: str = Field(min_length=1)
    start_year: TerritoryYear
    end_year: TerritoryYear


class TerritoryIndex(Contract):
    dataset: TerritoryDataset
    change_years: list[TerritoryYear]
    periods: list[TerritoryPeriod]
    region_bounds: tuple[float, float, float, float] | None = None
    coverage_gaps: list[TerritoryCoverageGap] = Field(default_factory=list)
    coverage_note: str | None = None


class TerritoryProperties(Contract):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    entity_id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    native_name: str | None = None
    kind: Literal["polity", "relation"]
    start_year: TerritoryYear
    end_year: TerritoryYear
    color: str = Field(min_length=1)
    label_point: tuple[float, float]
    bbox: tuple[float, float, float, float]
    source_url: str = Field(min_length=1)
    wikipedia_url: str | None = None
    wikidata_id: str | None = None

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.start_year > self.end_year:
            raise ValueError("Territory startYear must not exceed endYear")
        return self


class TerritoryGeometry(Contract):
    type: Literal["Polygon", "MultiPolygon"]
    coordinates: list[Any]


class TerritoryFeature(Contract):
    type: Literal["Feature"] = "Feature"
    id: str
    properties: TerritoryProperties
    geometry: TerritoryGeometry


class TerritoryCollection(Contract):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    year: TerritoryYear
    features: list[TerritoryFeature]


_load_lock = RLock()


def data_directory() -> Path:
    default = Path(__file__).resolve().parents[3] / "data" / "territories"
    return Path(os.environ.get("TERRITORIES_DATA_DIR", str(default))).resolve()


def file_version(path: Path) -> FileVersion:
    stat = path.stat()
    return str(path), stat.st_mtime_ns, stat.st_size


@lru_cache(maxsize=1)
def _read_index(version: FileVersion) -> TerritoryIndex:
    return TerritoryIndex.model_validate_json(Path(version[0]).read_text(encoding="utf-8"))


def load_territory_index() -> TerritoryIndex:
    with _load_lock:
        return _read_index(file_version(data_directory() / "index.json"))


def calibration_version() -> FileVersion | None:
    path = data_directory() / "calibration.json"
    return file_version(path) if path.exists() else None


@lru_cache(maxsize=1)
def _read_features(
    version: FileVersion, calibration: FileVersion | None,
) -> tuple[dict[str, Any], ...]:
    with gzip.open(version[0], "rt", encoding="utf-8") as source:
        collection = json.load(source)
    if not isinstance(collection, dict) or collection.get("type") != "FeatureCollection":
        raise ValueError("Territory data must be a GeoJSON FeatureCollection")
    features = collection.get("features")
    if not isinstance(features, list):
        raise ValueError("Territory features must be an array")
    periods: list[dict[str, Any]] = []
    if calibration:
        periods = _read_calibration(calibration).get("periods", [])
    identifiers: set[str] = set()
    for feature in features:
        if not isinstance(feature, dict) or feature.get("type") != "Feature":
            raise ValueError("Territory data contains a non-Feature record")
        properties = TerritoryProperties.model_validate(feature.get("properties"))
        if feature.get("id") != properties.id or properties.id in identifiers:
            raise ValueError("Territory feature identifiers must match and be unique")
        identifiers.add(properties.id)
        TerritoryGeometry.model_validate(feature.get("geometry"))
        # Normalize only the small metadata; retain the parsed coordinate arrays in memory.
        feature["properties"] = properties.model_dump(mode="json", by_alias=True, exclude_none=True)
        feature["properties"]["objectId"] = properties.entity_id
        index = feature["properties"].get("calibrationPeriod")
        if isinstance(index, int) and 0 <= index < len(periods):
            period = periods[index]
            feature["properties"]["period"] = {
                "name": period["name"],
                "startYear": period["startYear"],
                "endYear": period["endYear"],
            }
    _year_slice.cache_clear()
    return tuple(features)


@lru_cache(maxsize=64)
def _year_slice(version: FileVersion, year: int, calibration: FileVersion | None) -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "year": year,
        "features": [
            feature
            for feature in _read_features(version, calibration)
            if feature["properties"]["startYear"] <= year <= feature["properties"]["endYear"]
        ],
    }


def load_territories(year: int) -> dict[str, Any]:
    with _load_lock:
        version = file_version(data_directory() / "territories.geojson.gz")
        return _year_slice(version, year, calibration_version())


def load_all_territories() -> tuple[dict[str, Any], ...]:
    with _load_lock:
        version = file_version(data_directory() / "territories.geojson.gz")
        return _read_features(version, calibration_version())


class TerritoryRecord(Contract):
    id: str
    start_year: TerritoryYear
    end_year: TerritoryYear
    raw_from_year: int | None = None
    raw_to_year: int | None = None


class CalibrationReference(Contract):
    title: str
    url: str | None = None


class CalibrationPeriod(Contract):
    name: str
    start_year: TerritoryYear
    end_year: TerritoryYear
    note: str | None = None
    sources: list[CalibrationReference] = Field(default_factory=list)


class TerritoryEntity(Contract):
    entity_id: str
    name: str
    kind: Literal["polity", "relation"]
    records: list[TerritoryRecord]
    periods: list[CalibrationPeriod] = Field(default_factory=list)


@lru_cache(maxsize=1)
def _read_calibration(version: FileVersion) -> dict[str, Any]:
    return json.loads(Path(version[0]).read_text(encoding="utf-8"))


def load_territory_entity(entity_id: str) -> TerritoryEntity | None:
    """All dated source records of one polity, without geometry, plus its calibrated periods."""
    with _load_lock:
        features = load_all_territories()
        calibration_path = data_directory() / "calibration.json"
        calibration: dict[str, Any] = {}
        if calibration_path.exists():
            calibration = _read_calibration(file_version(calibration_path))
    matches = [
        feature["properties"]
        for feature in features
        if feature["properties"]["entityId"] == entity_id
    ]
    return build_territory_entity(entity_id, matches, calibration)


def build_territory_entity(
    entity_id: str, matches: list[dict[str, Any]], calibration: dict[str, Any],
) -> TerritoryEntity | None:
    if not matches:
        return None
    matches.sort(key=lambda item: item["startYear"])
    catalog = calibration.get("periods", [])
    references = calibration.get("sources", {})
    indexes = {
        item["calibrationPeriod"]
        for item in matches
        if isinstance(item.get("calibrationPeriod"), int)
    }
    periods: list[CalibrationPeriod] = []
    for index in sorted(indexes):
        if not 0 <= index < len(catalog):
            continue
        period = catalog[index]
        periods.append(
            CalibrationPeriod(
                name=period["name"],
                start_year=period["startYear"],
                end_year=period["endYear"],
                note=period.get("note"),
                sources=[
                    CalibrationReference(**references[key])
                    for key in period.get("sources", [])
                    if key in references
                ],
            )
        )
    first = matches[0]
    return TerritoryEntity(
        entity_id=entity_id,
        name=first["name"],
        kind=first["kind"],
        records=[
            TerritoryRecord(
                id=item["id"],
                start_year=item["startYear"],
                end_year=item["endYear"],
                raw_from_year=item.get("rawFromYear"),
                raw_to_year=item.get("rawToYear"),
            )
            for item in matches
        ],
        periods=periods,
    )
