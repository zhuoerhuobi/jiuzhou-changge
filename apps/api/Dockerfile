FROM python:3.13-slim

COPY --from=ghcr.io/astral-sh/uv:0.9.28 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/apps/api/.venv/bin:$PATH" \
    KNOWLEDGE_DB_PATH=/app/storage/knowledge.sqlite3

WORKDIR /app/apps/api
COPY apps/api/pyproject.toml apps/api/uv.lock ./
RUN uv sync --frozen --no-dev

COPY apps/api/jiuzhou_api ./jiuzhou_api

RUN useradd --create-home --uid 1000 jiuzhou
USER jiuzhou
EXPOSE 8000
CMD ["uvicorn", "jiuzhou_api.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
