"""Local historical Chinese divisions, retaining each source's temporal coverage."""

import gzip
import json
import os
import re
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


DivisionYear = Annotated[int, Field(strict=True), AfterValidator(nonzero_year)]
DivisionLevel = Literal["polity", "province", "prefecture", "county"]
DivisionFilter = Literal["all", "polity", "province", "prefecture", "county"]
FileVersion = tuple[str, int, int]
PLACEHOLDER_SOURCE_ID = re.compile(r"-?0|-\d+")


class DivisionDataset(Contract):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    source_url: str = Field(min_length=1)
    attribution: str = Field(min_length=1)


class DivisionLevelSummary(Contract):
    model_config = ConfigDict(extra="allow")

    id: DivisionLevel
    label: str = Field(min_length=1)
    record_count: int = Field(ge=0)
    min_year: DivisionYear
    max_year: DivisionYear

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.min_year > self.max_year:
            raise ValueError("Division level minYear must not exceed maxYear")
        return self


class DivisionIndex(Contract):
    model_config = ConfigDict(extra="allow")

    dataset: DivisionDataset
    change_years: list[DivisionYear]
    levels: list[DivisionLevelSummary]
    snapshots: list[DivisionYear]


class DivisionProperties(Contract):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    level: DivisionLevel
    start_year: DivisionYear
    end_year: DivisionYear
    source_url: str = Field(min_length=1)
    source_label: str = Field(min_length=1)
    parent_name: str | None = None
    label_point: tuple[float, float]
    bbox: tuple[float, float, float, float]
    snapshot_year: DivisionYear | None = None

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.start_year > self.end_year:
            raise ValueError("Division startYear must not exceed endYear")
        if self.snapshot_year is not None:
            if not self.start_year <= self.snapshot_year <= self.end_year:
                raise ValueError("Division snapshotYear must lie within its year bounds")
        return self


class DivisionGeometry(Contract):
    type: Literal["Polygon", "MultiPolygon"]
    coordinates: list[Any]


class DivisionFeature(Contract):
    type: Literal["Feature"] = "Feature"
    id: str
    properties: DivisionProperties
    geometry: DivisionGeometry


class DivisionCollection(Contract):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    year: DivisionYear
    features: list[DivisionFeature]


_load_lock = RLock()


def repository_directory() -> Path:
    return Path(__file__).resolve().parents[3]


def file_version(path: Path) -> FileVersion:
    stat = path.stat()
    return str(path), stat.st_mtime_ns, stat.st_size


@lru_cache(maxsize=1)
def _read_index(version: FileVersion) -> DivisionIndex:
    return DivisionIndex.model_validate_json(Path(version[0]).read_text(encoding="utf-8"))


def load_division_index() -> DivisionIndex:
    with _load_lock:
        path = repository_directory() / "data" / "china-divisions" / "index.json"
        return _read_index(file_version(path))


@lru_cache(maxsize=1)
def _read_features(version: FileVersion) -> tuple[dict[str, Any], ...]:
    with gzip.open(version[0], "rt", encoding="utf-8") as source:
        collection = json.load(source)
    if not isinstance(collection, dict) or collection.get("type") != "FeatureCollection":
        raise ValueError("Division data must be a GeoJSON FeatureCollection")
    features = collection.get("features")
    if not isinstance(features, list):
        raise ValueError("Division features must be an array")
    identifiers: set[str] = set()
    for feature in features:
        if not isinstance(feature, dict) or feature.get("type") != "Feature":
            raise ValueError("Division data contains a non-Feature record")
        properties = DivisionProperties.model_validate(feature.get("properties"))
        if feature.get("id") != properties.id or properties.id in identifiers:
            raise ValueError("Division feature identifiers must match and be unique")
        identifiers.add(properties.id)
        DivisionGeometry.model_validate(feature.get("geometry"))
        # Keep coordinate arrays shared by every requested year and level.
        feature["properties"] = properties.model_dump(mode="json", by_alias=True, exclude_none=True)
        entity_id = feature["properties"].get("entityId")
        if not isinstance(entity_id, str) or not entity_id:
            raise ValueError("Division records require their source entityId")
        if PLACEHOLDER_SOURCE_ID.fullmatch(str(feature["properties"].get("sourceId", ""))):
            # Placeholder source ids (e.g. -9999) are shared by unrelated records.
            entity_id = properties.id
            feature["properties"]["entityId"] = entity_id
        feature["properties"]["objectId"] = entity_id
    _year_slice.cache_clear()
    return tuple(features)


@lru_cache(maxsize=64)
def _year_slice(version: FileVersion, year: int, level: DivisionFilter) -> dict[str, Any]:
    return select_divisions(_read_features(version), year, level)


def select_divisions(
    records: tuple[dict[str, Any], ...] | list[dict[str, Any]], year: int, level: str,
) -> dict[str, Any]:
    features = []
    for feature in records:
        properties = feature["properties"]
        if not properties["startYear"] <= year <= properties["endYear"]:
            continue
        if properties.get("snapshotYear") not in (None, year):
            continue
        if level != "all" and properties["level"] != level:
            continue
        features.append(feature)
    prefer_v6_prefecture = year == 1911 and any(
        feature["properties"]["level"] == "prefecture"
        and feature["properties"]["id"].startswith("chgis-v6-")
        for feature in features
    )
    snapshot_levels = {
        feature["properties"]["level"]
        for feature in features
        if feature["properties"].get("snapshotYear") == year
        and not (prefer_v6_prefecture and feature["properties"]["level"] == "prefecture")
    }
    selected = [
        feature
        for feature in features
        if (prefer_v6_prefecture and feature["properties"]["level"] == "prefecture"
            and feature["properties"]["id"].startswith("chgis-v6-"))
        or (not (prefer_v6_prefecture and feature["properties"]["level"] == "prefecture")
            and (feature["properties"]["level"] not in snapshot_levels
                 or feature["properties"].get("snapshotYear") == year))
    ]
    return {"type": "FeatureCollection", "year": year, "features": selected}


def geometry_path() -> Path:
    default_path = repository_directory() / ".local" / "china-divisions" / "divisions.geojson.gz"
    return Path(os.environ.get("CHINA_DIVISIONS_PATH", str(default_path))).resolve()


def load_all_divisions() -> tuple[dict[str, Any], ...]:
    with _load_lock:
        return _read_features(file_version(geometry_path()))


def load_divisions(year: int, level: DivisionFilter = "all") -> dict[str, Any]:
    with _load_lock:
        return _year_slice(file_version(geometry_path()), year, level)
