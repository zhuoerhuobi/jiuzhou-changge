"""Historical atlas, knowledge and authoring APIs backed by persistent SQLite."""

import sqlite3
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from jiuzhou_api.accounts import router as accounts_router
from jiuzhou_api.atlas import Atlas
from jiuzhou_api.authoring import router as authoring_router
from jiuzhou_api.catalog import (
    Chronology,
    PeriodNote,
    PeriodNotes,
)
from jiuzhou_api.china_divisions import (
    DivisionCollection,
    DivisionFilter,
    DivisionIndex,
)
from jiuzhou_api.domain import Authoring, Contract, ObjectTypeRegistry, Source
from jiuzhou_api.imports import router as imports_router
from jiuzhou_api.knowledge_api import Store
from jiuzhou_api.knowledge_api import router as knowledge_router
from jiuzhou_api.store import migrate
from jiuzhou_api.territories import (
    TerritoryCollection,
    TerritoryEntity,
    TerritoryIndex,
)
from jiuzhou_api.uploads import router as uploads_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    migrate()
    yield


app = FastAPI(
    title="九州长歌 API",
    version="0.1.0",
    description="统一对象与证据查询、历代年表和历史地图。业务数据存储在独立持久化的 SQLite 中。",
    lifespan=lifespan,
)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.include_router(knowledge_router)
app.include_router(accounts_router)
app.include_router(authoring_router)
app.include_router(uploads_router)
app.include_router(imports_router)


@app.exception_handler(sqlite3.Error)
def knowledge_database_error(_request: Request, _exc: sqlite3.Error) -> JSONResponse:
    return JSONResponse(status_code=503, content={
        "detail": "历史数据库暂不可用。",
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


@app.get("/api/health", response_model=Health, tags=["运行状态"])
def health() -> Health:
    """Liveness only; does not assert database availability or content readiness."""
    return Health()


@app.get("/api/ready", response_model=Health, tags=["运行状态"])
def ready(store: Store) -> Health:
    """The database schema and runtime catalogs must be available."""
    store.catalog("chronology")
    return Health()


@app.get("/api/v1/overview", response_model=Overview, tags=["项目概况"])
def overview(store: Store) -> Overview:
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
    return Overview(
        dataset_version=store.catalog("atlas")["dataset"]["id"],
        counts=counts, knowledge_ready=True, knowledge_version=metadata["inputFingerprint"],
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
def atlas(store: Store) -> Atlas:
    """Return dated historical place points with their source references."""
    return Atlas.model_validate(store.catalog("atlas"))


@app.get("/api/v1/sources", response_model=list[Source], tags=["史料考据"])
def sources(store: Store) -> list[dict]:
    return store.listing("sources")


@app.get("/api/v1/territories/index", response_model=TerritoryIndex, tags=["历史疆域"])
def territory_index(store: Store) -> TerritoryIndex:
    """Dataset provenance, available years, change years and navigation periods."""
    return TerritoryIndex.model_validate(store.catalog("territory-index"))


@app.get("/api/v1/territories", response_model=TerritoryCollection, tags=["历史疆域"])
def territories(
    store: Store,
    year: int = Query(description="历史年份：公元前用负数，不含公元0年"),
) -> JSONResponse:
    """Return all global polities and relations whose inclusive year interval contains year."""
    index = TerritoryIndex.model_validate(store.catalog("territory-index"))
    if year == 0 or not index.dataset.min_year <= year <= index.dataset.max_year:
        raise HTTPException(status_code=422, detail="年份超出数据范围，或使用了不存在的公元0年。")
    return JSONResponse(content=store.map_frame("territories", year))


@app.get("/api/v1/china-divisions/index", response_model=DivisionIndex, tags=["中国行政区划"])
def china_division_index(store: Store) -> DivisionIndex:
    """Coverage by administrative level, source layers and available snapshot years."""
    return DivisionIndex.model_validate(store.catalog("division-index"))


@app.get("/api/v1/china-divisions", response_model=DivisionCollection, tags=["中国行政区划"])
def china_divisions(
    store: Store,
    year: Annotated[int, Query(description="历史年份：公元前用负数，不含公元0年")],
    level: Annotated[DivisionFilter, Query(description="行政层级，默认返回全部层级")] = "all",
) -> JSONResponse:
    """Use same-year snapshots per level, falling back independently to time-series records."""
    if year == 0:
        raise HTTPException(status_code=422, detail="历史纪年不存在公元0年。")
    try:
        return JSONResponse(content=store.divisions(year, level))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail="本地中国行政区划数据尚未载入。") from exc


@app.get("/api/v1/object-types", response_model=ObjectTypeRegistry, tags=["对象模型"])
def object_types(store: Store) -> ObjectTypeRegistry:
    """Registered object kinds (政权、人物、事件……) and relation kinds with their properties."""
    return store.object_types()


@app.get("/api/v1/chronology", response_model=Chronology, tags=["历史时间轴"])
def chronology(store: Store) -> Chronology:
    """Era segments and regime spans used by the time spine, with their cited sources."""
    return Chronology.model_validate(store.catalog("chronology"))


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
def periods(store: Store) -> PeriodCatalog:
    """Each time-spine era with its written scope and what the knowledge index holds for it."""
    catalog = Chronology.model_validate(store.catalog("chronology"))
    notes = PeriodNotes.model_validate(store.catalog("periods"))
    written = {item.era: item for item in notes.periods}
    anchors = {entry.object_id: (entry.start_year, entry.end_year)
               for entry in catalog.entries if entry.kind == "regime" and entry.object_id}
    coverage = [PeriodCoverage.model_validate(item) for item in store.period_coverage(
        [(era.start_year, era.end_year) for era in catalog.eras], anchors)]
    return PeriodCatalog(
        note=notes.note, authoring=notes.authoring, knowledge_ready=True,
        periods=[Period(era=era.name, start_year=era.start_year, end_year=era.end_year,
                        note=written.get(era.name), coverage=coverage[index])
                 for index, era in enumerate(catalog.eras)],
    )


@app.get(
    "/api/v1/territories/entities/{entity_id}",
    response_model=TerritoryEntity,
    tags=["历史疆域"],
)
def territory_entity(entity_id: str, store: Store) -> TerritoryEntity:
    """All dated source records of one polity (without geometry) and its calibrated periods."""
    entity = store.territory_entity(entity_id)
    if entity is None:
        raise HTTPException(status_code=404, detail="没有这个政权或势力的疆域记录。")
    return entity
