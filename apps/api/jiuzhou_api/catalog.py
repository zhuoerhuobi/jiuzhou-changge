"""Small version-controlled catalogs: the object type registry and the chronology table."""

import os
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, Field, model_validator

from jiuzhou_api.domain import Contract, ObjectTypeRegistry


def nonzero_year(value: int) -> int:
    if value == 0:
        raise ValueError("Historical year notation has no year zero")
    return value


SignedYear = Annotated[int, Field(strict=True), AfterValidator(nonzero_year)]
FileVersion = tuple[str, int, int]


def data_root() -> Path:
    default = Path(__file__).resolve().parents[3] / "data"
    return Path(os.environ.get("CATALOG_DATA_DIR", str(default))).resolve()


def file_version(path: Path) -> FileVersion:
    stat = path.stat()
    return str(path), stat.st_mtime_ns, stat.st_size


@lru_cache(maxsize=1)
def _read_registry(version: FileVersion) -> ObjectTypeRegistry:
    return ObjectTypeRegistry.model_validate_json(Path(version[0]).read_text(encoding="utf-8"))


def load_object_types() -> ObjectTypeRegistry:
    return _read_registry(file_version(data_root() / "object-types.json"))


class ChronologySource(Contract):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    url: str | None = None
    path: str | None = None


class ChronologyEra(Contract):
    name: str = Field(min_length=1)
    start_year: SignedYear
    end_year: SignedYear
    weight: float = Field(gt=0, le=3)


class ChronologyEntry(Contract):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    start_year: SignedYear
    end_year: SignedYear
    kind: Literal["regime", "period"]
    approx_start: bool = False
    approx_end: bool = False
    sources: list[str] = Field(min_length=1)
    note: str | None = None
    object_id: str | None = Field(default=None, min_length=1)

    @model_validator(mode="after")
    def validate_years(self) -> Self:
        if self.start_year > self.end_year:
            raise ValueError(f"{self.id} starts after it ends")
        return self


class Chronology(Contract):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    note: str = ""
    sources: list[ChronologySource]
    eras: list[ChronologyEra] = Field(min_length=1)
    entries: list[ChronologyEntry]

    @model_validator(mode="after")
    def validate_catalog(self) -> Self:
        for previous, current in zip(self.eras, self.eras[1:], strict=False):
            if previous.end_year != current.start_year:
                raise ValueError("Chronology eras must be contiguous")
        known = {source.id for source in self.sources}
        ids = [entry.id for entry in self.entries]
        if len(set(ids)) != len(ids):
            raise ValueError("Chronology entry ids must be unique")
        for entry in self.entries:
            if not set(entry.sources) <= known:
                raise ValueError(f"{entry.id} cites an unregistered source")
        return self


@lru_cache(maxsize=1)
def _read_chronology(version: FileVersion) -> Chronology:
    return Chronology.model_validate_json(Path(version[0]).read_text(encoding="utf-8"))


def load_chronology() -> Chronology:
    return _read_chronology(file_version(data_root() / "chronology.json"))
