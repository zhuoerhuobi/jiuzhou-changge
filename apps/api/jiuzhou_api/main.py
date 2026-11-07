"""Read-only historical atlas, source register and project overview endpoints."""

import sqlite3
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from jiuzhou_api.atlas import Atlas, load_atlas
from jiuzhou_api.catalog import (
    Chronology,
    PeriodNote,
    load_chronology,
    load_object_types,
    load_period_notes,
)
from jiuzhou_api.china_divisions import (
    DivisionCollection,
    DivisionFilter,
    DivisionIndex,
    load_division_index,
    load_divisions,
)
from jiuzhou_api.domain import Authoring, Contract, ObjectTypeRegistry, Source
from jiuzhou_api.knowledge_api import router as knowledge_router
from jiuzhou_api.registry import load_sources
from jiuzhou_api.store import open_store
from jiuzhou_api.territories import (
    TerritoryCollection,
    TerritoryEntity,
    TerritoryIndex,
    load_territories,
    load_territory_entity,
    load_territory_index,
)

app = FastAPI(
    title="九州长歌 API",
    version="0.1.0",
    description="统一对象与证据查询、历代年表和历史地图。原资料保留在版本化文件，知识查询使用可重建的本地索引。",
)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.include_router(knowledge_router)


@app.exception_handler(sqlite3.Error)
def knowledge_database_error(_request: Request, _exc: sqlite3.Error) -> JSONResponse:
    return JSONResponse(status_code=503, content={
        "detail": "知识查询库暂不可用，请运行 npm run import:knowledge 重建。",
    })


class Health(Contract):
    status: Literal["ok"] = "ok"


class Counts(Contract):
    events: int = 0
    people: int = 0
    places: int = 0
    claims: int = 0
    sources: int = 0
    objects: int = 0
    polities: int = 0
    divisions: int = 0
    relations: int = 0
    editions: int = 0
    evidence: int = 0


class Module(Contract):
    id: Literal["map", "timeline", "people", "sources", "civilization", "guide"]
    title: str
    status: Literal["available", "planned"] = "planned"


class Overview(Contract):
    project: Literal["九州长歌"] = "九州长歌"
    stage: Literal["foundation"] = "foundation"
    dataset_version: str
    counts: Counts
    modules: list[Module]
    knowledge_ready: bool = False
    knowledge_version: str | None = None


def registered_sources() -> list[Source]:
    try:
        return load_sources()
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="来源登记暂不可用，请检查配置与数据格式。"
        ) from exc


def current_atlas() -> Atlas:
    try:
        return load_atlas()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="历史地图数据尚未载入。") from exc
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="历史地图数据暂不可用，请检查配置与数据格式。"
        ) from exc


def current_territory_index() -> TerritoryIndex:
    try:
        return load_territory_index()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="历史疆域索引尚未载入。") from exc
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="历史疆域索引暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/health", response_model=Health, tags=["运行状态"])
def health() -> Health:
    """Liveness only; does not assert database availability or content readiness."""
    return Health()


@app.get("/api/v1/overview", response_model=Overview, tags=["项目概况"])
def overview() -> Overview:
    atlas = current_atlas()
    counts = Counts(places=len(atlas.places), sources=len(registered_sources()))
    knowledge_ready = False
    knowledge_version = None
    try:
        with open_store() as store:
            metadata = store.metadata()
        totals, types = metadata["counts"], metadata["objectTypes"]
        counts = Counts(
            places=types.get("place", 0), sources=totals.get("sources", 0),
            events=types.get("event", 0), people=types.get("person", 0),
            objects=totals.get("objects", 0), claims=totals.get("claims", 0),
            polities=types.get("polity", 0), divisions=types.get("division", 0),
            relations=totals.get("relations", 0), editions=totals.get("editions", 0),
            evidence=totals.get("evidence", 0),
        )
        knowledge_ready = True
        knowledge_version = metadata["inputFingerprint"]
    except (OSError, sqlite3.Error, ValueError):
        pass  # Existing map endpoints remain usable before the knowledge index is imported.
    return Overview(
        dataset_version=atlas.dataset.id,
        counts=counts, knowledge_ready=knowledge_ready, knowledge_version=knowledge_version,
        modules=[
            Module(id="map", title="历史地图", status="available"),
            Module(id="timeline", title="历史时间轴"),
            Module(id="people", title="人物关系"),
            Module(id="sources", title="史料考据"),
            Module(id="civilization", title="文明演进"),
            Module(id="guide", title="AI 历史导览"),
        ],
    )


@app.get("/api/v1/atlas", response_model=Atlas, tags=["历史地图"])
def atlas() -> Atlas:
    """Return dated historical place points with their source references."""
    return current_atlas()


@app.get("/api/v1/sources", response_model=list[Source], tags=["史料考据"])
def sources() -> list[Source]:
    return registered_sources()


@app.get("/api/v1/territories/index", response_model=TerritoryIndex, tags=["历史疆域"])
def territory_index() -> TerritoryIndex:
    """Dataset provenance, available years, change years and navigation periods."""
    return current_territory_index()


@app.get("/api/v1/territories", response_model=TerritoryCollection, tags=["历史疆域"])
def territories(
    year: int = Query(description="历史年份：公元前用负数，不含公元0年"),
) -> JSONResponse:
    """Return all global polities and relations whose inclusive year interval contains year."""
    index = current_territory_index()
    if year == 0 or not index.dataset.min_year <= year <= index.dataset.max_year:
        raise HTTPException(status_code=422, detail="年份超出数据范围，或使用了不存在的公元0年。")
    try:
        return JSONResponse(content=load_territories(year))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="历史疆域数据尚未载入。") from exc
    except (OSError, EOFError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="历史疆域数据暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/v1/china-divisions/index", response_model=DivisionIndex, tags=["中国行政区划"])
def china_division_index() -> DivisionIndex:
    """Coverage by administrative level, source layers and available snapshot years."""
    try:
        return load_division_index()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="中国行政区划索引尚未载入。") from exc
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="中国行政区划索引暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/v1/china-divisions", response_model=DivisionCollection, tags=["中国行政区划"])
def china_divisions(
    year: Annotated[int, Query(description="历史年份：公元前用负数，不含公元0年")],
    level: Annotated[DivisionFilter, Query(description="行政层级，默认返回全部层级")] = "all",
) -> JSONResponse:
    """Use same-year snapshots per level, falling back independently to time-series records."""
    if year == 0:
        raise HTTPException(status_code=422, detail="历史纪年不存在公元0年。")
    try:
        return JSONResponse(content=load_divisions(year, level))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="本地中国行政区划数据尚未载入。") from exc
    except (OSError, EOFError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="中国行政区划数据暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/v1/object-types", response_model=ObjectTypeRegistry, tags=["对象模型"])
def object_types() -> ObjectTypeRegistry:
    """Registered object kinds (政权、人物、事件……) and relation kinds with their properties."""
    try:
        return load_object_types()
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="对象类型登记表暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/v1/chronology", response_model=Chronology, tags=["历史时间轴"])
def chronology() -> Chronology:
    """Era segments and regime spans used by the time spine, with their cited sources."""
    try:
        return load_chronology()
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="历代年表暂不可用，请检查配置与数据格式。"
        ) from exc


class PeriodWork(Contract):
    source: Source
    claims: int


class PeriodCoverage(Contract):
    object_types: dict[str, int]
    claims: int
    disputed_claims: int
    works: list[PeriodWork]


class Period(Contract):
    era: str
    start_year: int
    end_year: int
    note: PeriodNote | None
    coverage: PeriodCoverage | None


class PeriodCatalog(Contract):
    note: str
    authoring: Authoring
    knowledge_ready: bool
    periods: list[Period]


@app.get("/api/v1/periods", response_model=PeriodCatalog, tags=["历史时间轴"])
def periods() -> PeriodCatalog:
    """Each time-spine era with its written scope and what the knowledge index holds for it."""
    try:
        catalog = load_chronology()
        notes = load_period_notes(catalog)
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="时期目录暂不可用，请检查配置与数据格式。"
        ) from exc
    written = {item.era: item for item in notes.periods}
    coverage: list[PeriodCoverage | None] = [None] * len(catalog.eras)
    ready = False
    try:
        with open_store() as store:
            anchors = {entry.object_id: (entry.start_year, entry.end_year)
                       for entry in catalog.entries if entry.kind == "regime" and entry.object_id}
            coverage = [PeriodCoverage.model_validate(item) for item in store.period_coverage(
                [(era.start_year, era.end_year) for era in catalog.eras], anchors)]
        ready = True
    except (OSError, sqlite3.Error, ValueError):
        coverage = [None] * len(catalog.eras)
    return PeriodCatalog(
        note=notes.note, authoring=notes.authoring, knowledge_ready=ready,
        periods=[Period(era=era.name, start_year=era.start_year, end_year=era.end_year,
                        note=written.get(era.name), coverage=coverage[index])
                 for index, era in enumerate(catalog.eras)],
    )


@app.get(
    "/api/v1/territories/entities/{entity_id}",
    response_model=TerritoryEntity,
    tags=["历史疆域"],
)
def territory_entity(entity_id: str) -> TerritoryEntity:
    """All dated source records of one polity (without geometry) and its calibrated periods."""
    try:
        entity = load_territory_entity(entity_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="历史疆域数据尚未载入。") from exc
    except (OSError, EOFError, ValidationError, ValueError, KeyError) as exc:
        raise HTTPException(
            status_code=503, detail="历史疆域数据暂不可用，请检查配置与数据格式。"
        ) from exc
    if entity is None:
        raise HTTPException(status_code=404, detail="没有这个政权或势力的疆域记录。")
    return entity
