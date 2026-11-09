FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.9.28 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/apps/api/.venv/bin:$PATH" \
    SOURCE_REGISTER_PATH=/app/data/sources.json \
    ATLAS_DATA_PATH=/app/data/atlas/places.json \
    TERRITORIES_DATA_DIR=/app/data/territories \
    CATALOG_DATA_DIR=/app/data \
    KNOWLEDGE_DB_PATH=/app/.local/knowledge.sqlite3

WORKDIR /app/apps/api
COPY apps/api/pyproject.toml apps/api/uv.lock ./
RUN uv sync --frozen --no-dev

COPY apps/api/jiuzhou_api ./jiuzhou_api
COPY data/sources.json /app/data/sources.json
COPY data/atlas/places.json /app/data/atlas/places.json
COPY data/atlas/raw/details /app/data/atlas/raw/details
COPY data/object-types.json data/chronology.json /app/data/
COPY data/knowledge /app/data/knowledge
COPY apps/web/public/media /app/apps/web/public/media
COPY data/territories/index.json data/territories/territories.geojson.gz data/territories/calibration.json /app/data/territories/
COPY data/china-divisions/index.json /app/data/china-divisions/index.json

RUN useradd --create-home --uid 10001 jiuzhou && mkdir -p /app/.local && chown jiuzhou /app/.local
USER jiuzhou
EXPOSE 8000
CMD ["sh", "-c", "python -m jiuzhou_api.ingest && exec uvicorn jiuzhou_api.main:app --host 0.0.0.0 --port 8000"]
