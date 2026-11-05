"""The source register is a small, version-controlled catalog, not a history database."""

import os
from pathlib import Path

from pydantic import TypeAdapter

from jiuzhou_api.domain import Source

SOURCE_LIST = TypeAdapter(list[Source])


def load_sources() -> list[Source]:
    default_path = Path(__file__).resolve().parents[3] / "data" / "sources.json"
    path = Path(os.environ.get("SOURCE_REGISTER_PATH", str(default_path)))
    sources = SOURCE_LIST.validate_json(path.read_text(encoding="utf-8"))
    ids = [source.id for source in sources]
    if len(ids) != len(set(ids)):
        raise ValueError("Source register contains duplicate identifiers")
    return sources
