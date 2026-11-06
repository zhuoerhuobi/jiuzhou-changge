"""File-backed historical gazetteer records for the first interactive atlas."""

import os
from pathlib import Path
from typing import Annotated, Self

from pydantic import AfterValidator, Field, computed_field, model_validator

from jiuzhou_api.domain import Contract


def nonzero_year(value: int) -> int:
    if value == 0:
        raise ValueError("Historical year notation has no year zero")
    return value


AtlasYear = Annotated[int, Field(strict=True), AfterValidator(nonzero_year)]


class AtlasDataset(Contract):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    source_url: str = Field(min_length=1)
    attribution: str = Field(min_length=1)
    record_count: int = Field(ge=0)
    min_year: AtlasYear
    max_year: AtlasYear
    coverage: str | None = None
    query_years: list[AtlasYear] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.min_year > self.max_year:
            raise ValueError("Dataset minYear must not exceed maxYear")
        return self


class AtlasPlace(Contract):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    romanized_name: str | None = None
    kind: str = Field(min_length=1)
    level: str | None = None
    start_year: AtlasYear
    end_year: AtlasYear
    longitude: float = Field(ge=-180, le=180)
    latitude: float = Field(ge=-90, le=90)
    source_url: str = Field(min_length=1)
    parent_name: str | None = None
    note: str | None = None

    @computed_field
    @property
    def object_id(self) -> str:
        return f"chgis-tgaz-{self.id}"

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.start_year > self.end_year:
            raise ValueError("Place startYear must not exceed endYear")
        return self


class Atlas(Contract):
    dataset: AtlasDataset
    places: list[AtlasPlace]

    @model_validator(mode="after")
    def validate_records(self) -> Self:
        if self.dataset.record_count != len(self.places):
            raise ValueError("Dataset recordCount must match the number of places")
        ids = [place.id for place in self.places]
        if len(ids) != len(set(ids)):
            raise ValueError("Atlas place identifiers must be unique")
        return self


def load_atlas() -> Atlas:
    default_path = Path(__file__).resolve().parents[3] / "data" / "atlas" / "places.json"
    path = Path(os.environ.get("ATLAS_DATA_PATH", str(default_path)))
    return Atlas.model_validate_json(path.read_text(encoding="utf-8"))
