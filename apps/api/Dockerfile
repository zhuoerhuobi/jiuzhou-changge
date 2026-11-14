FROM python:3.13-slim AS sqlite-build

# Debian's SQLite 3.46 predates the WAL-reset fix. Pin the official amalgamation.
WORKDIR /build
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev
RUN python -c "import hashlib,io,urllib.request,zipfile; from pathlib import Path; \
    data=urllib.request.urlopen('https://www.sqlite.org/2026/sqlite-amalgamation-3540100.zip').read(); \
    assert hashlib.sha3_256(data).hexdigest() == '92281c86e2957f9b9305890f9ac04204caa7b677cc868dc326d942689df28e30'; \
    Path('sqlite3.c').write_bytes(zipfile.ZipFile(io.BytesIO(data)).read('sqlite-amalgamation-3540100/sqlite3.c'))"
RUN gcc -O2 -fPIC -shared -DSQLITE_THREADSAFE=1 -DSQLITE_ENABLE_FTS5 \
    -DSQLITE_ENABLE_RTREE -DSQLITE_ENABLE_COLUMN_METADATA \
    -Wl,-soname,libsqlite3.so.0 sqlite3.c -o libsqlite3.so.0 -ldl -lpthread -lm

FROM python:3.13-slim

COPY --from=sqlite-build /build/libsqlite3.so.0 /usr/local/lib/libsqlite3.so.0
RUN ldconfig && python -c "import sqlite3; assert sqlite3.sqlite_version == '3.54.1'; \
    assert sqlite3.connect(':memory:').execute('SELECT json_array_length(json_array(1,2))').fetchone()[0] == 2"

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
