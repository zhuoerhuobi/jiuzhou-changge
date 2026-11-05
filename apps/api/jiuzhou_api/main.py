"""Read-only project foundation endpoints; no historical records are published at M0."""

from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import ValidationError

from jiuzhou_api.domain import Contract, Source
from jiuzhou_api.registry import load_sources

app = FastAPI(
    title="九州长歌 API",
    version="0.1.0",
    description="M0 基础工程：来源登记与项目概况。历史数据尚未发布，数据库尚未接入。",
)


class Health(Contract):
    status: Literal["ok"] = "ok"


class Counts(Contract):
    events: int = 0
    people: int = 0
    places: int = 0
    claims: int = 0
    sources: int = 0


class Module(Contract):
    id: Literal["map", "timeline", "people", "sources", "civilization", "guide"]
    title: str
    status: Literal["planned"] = "planned"


class Overview(Contract):
    project: Literal["九州长歌"] = "九州长歌"
    stage: Literal["foundation"] = "foundation"
    dataset_version: Literal["unpublished"] = "unpublished"
    counts: Counts
    modules: list[Module]


def registered_sources() -> list[Source]:
    try:
        return load_sources()
    except (OSError, ValidationError, ValueError) as exc:
        raise HTTPException(
            status_code=503, detail="来源登记暂不可用，请检查配置与数据格式。"
        ) from exc


@app.get("/api/health", response_model=Health, tags=["运行状态"])
def health() -> Health:
    """Liveness only; does not assert database availability or content readiness."""
    return Health()


@app.get("/api/v1/overview", response_model=Overview, tags=["项目概况"])
def overview() -> Overview:
    return Overview(
        counts=Counts(sources=len(registered_sources())),
        modules=[
            Module(id="map", title="历史地图"),
            Module(id="timeline", title="历史时间轴"),
            Module(id="people", title="人物关系"),
            Module(id="sources", title="史料考据"),
            Module(id="civilization", title="文明演进"),
            Module(id="guide", title="AI 历史导览"),
        ],
    )


@app.get("/api/v1/sources", response_model=list[Source], tags=["史料考据"])
def sources() -> list[Source]:
    return registered_sources()
