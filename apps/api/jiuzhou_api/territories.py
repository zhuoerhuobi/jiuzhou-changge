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


@lru_cache(maxsize=1)
def _read_features(version: FileVersion) -> tuple[dict[str, Any], ...]:
    with gzip.open(version[0], "rt", encoding="utf-8") as source:
        collection = json.load(source)
    if not isinstance(collection, dict) or collection.get("type") != "FeatureCollection":
        raise ValueError("Territory data must be a GeoJSON FeatureCollection")
    features = collection.get("features")
    if not isinstance(features, list):
        raise ValueError("Territory features must be an array")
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
    _year_slice.cache_clear()
    return tuple(features)


@lru_cache(maxsize=64)
def _year_slice(version: FileVersion, year: int) -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "year": year,
        "features": [
            feature
            for feature in _read_features(version)
            if feature["properties"]["startYear"] <= year <= feature["properties"]["endYear"]
        ],
    }


def load_territories(year: int) -> dict[str, Any]:
    with _load_lock:
        version = file_version(data_directory() / "territories.geojson.gz")
        return _year_slice(version, year)
