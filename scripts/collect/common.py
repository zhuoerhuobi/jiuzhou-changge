"""File contracts and existing knowledge models shared by the collection tools."""

import hashlib
import json
import os
import sqlite3
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps/api"))

from jiuzhou_api.domain import ObjectTypeRegistry as ObjectTypeRegistry  # noqa: E402
from jiuzhou_api.knowledge import ImportBatch as ImportBatch  # noqa: E402
from jiuzhou_api.knowledge import KnowledgeBundle as KnowledgeBundle  # noqa: E402
from jiuzhou_api.writing import MODELS  # noqa: E402

FIELDS = {kind: "mapRecords" if kind == "map_records" else kind for kind in MODELS}
FIELDS["batches"] = "batches"
HEADERS = {"id", "createdAt", "updatedAt", "revision", "revisionNote", "importBatchId"}


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_json(path: str | Path) -> dict:
    text = sys.stdin.read() if str(path) == "-" else Path(path).read_text(encoding="utf-8-sig")
    value = json.loads(text)
    if not isinstance(value, dict):
        raise ValueError(f"{path}: expected a JSON object")
    return value


def write_json(value: dict, path: str | Path = "-") -> None:
    text = json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    if str(path) == "-":
        sys.stdout.write(text)
        return
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=target.parent, prefix=target.name + ".")
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as output:
            output.write(text)
        os.replace(temporary, target)
    finally:
        Path(temporary).unlink(missing_ok=True)


def run(action: Callable[[], int | None]) -> None:
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    try:
        result = action()
    except (OSError, ValueError, sqlite3.Error) as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1) from exc
    raise SystemExit(result or 0)


def index_bundle(bundle: dict) -> dict[str, dict[str, dict]]:
    result = {}
    for kind, field in FIELDS.items():
        items = bundle.get(field, [])
        records = {item["id"]: item for item in items}
        if len(items) != len(records):
            raise ValueError(f"Duplicate {field} identifiers")
        result[kind] = records
    return result


def snapshot(path: str) -> tuple[dict, dict[str, dict[str, dict]]]:
    value = read_json(path)
    if value.get("format") != "jiuzhou.snapshot.v1":
        raise ValueError("Expected a jiuzhou.snapshot.v1 file")
    return value, index_bundle(value["bundle"])


def business(raw: dict) -> dict:
    return {key: value for key, value in raw.items() if key not in HEADERS}


def comparable(kind: str, raw: dict) -> dict:
    raw = MODELS[kind].model_validate(raw).model_dump(mode="json", by_alias=True)
    result = business(raw)
    if kind == "objects":
        result.pop("claimIds", None)
    if kind == "claims":
        result.pop("evidenceIds", None)
    return result


def model_record(kind: str, raw: dict, old: dict | None, now: str, batch: str, note: str):
    """Preserve existing fields for explicit partial updates, with one generated header."""
    base = old or {}
    values = {**base, **raw, "createdAt": base.get("createdAt", now), "updatedAt": now,
              "revision": base.get("revision", 0) + 1, "revisionNote": note,
              "importBatchId": batch}
    return MODELS[kind].model_validate(values)


def source_index(paths: list[str]) -> dict[str, dict]:
    result = {}
    for path in paths:
        item = read_json(path)
        if item.get("format") != "jiuzhou.source.v1":
            raise ValueError(f"{path}: expected a source document, not a search result")
        ident = item["editionId"]
        if ident in result:
            previous = result[ident]
            if (previous["sha256"], previous["textSha256"]) != (
                item["sha256"], item["textSha256"],
            ):
                raise ValueError(f"{ident}: different source versions share an edition ID")
            paragraphs = {part["id"]: part for part in previous["paragraphs"]}
            for part in item["paragraphs"]:
                if part["id"] in paragraphs and paragraphs[part["id"]] != part:
                    raise ValueError(f"{ident}/{part['id']}: conflicting paragraph text")
                paragraphs[part["id"]] = part
            previous["paragraphs"] = sorted(paragraphs.values(), key=lambda part: part["id"])
        else:
            result[ident] = item
    return result


def compact(text: str) -> str:
    """Quote verification ignores whitespace, never punctuation or character variants."""
    return "".join(text.split())


def relink(records: dict[str, dict[str, dict]]) -> None:
    """Rebuild derived reverse links while preserving the order of surviving references."""
    for parent_kind, child_kind, field, owner in (
        ("objects", "claims", "claimIds", "subjectId"),
        ("claims", "evidence", "evidenceIds", "claimId"),
    ):
        children = {}
        for child in records[child_kind].values():
            children.setdefault(child[owner], set()).add(child["id"])
        for ident, parent in records[parent_kind].items():
            actual = children.get(ident, set())
            order = [ref for ref in parent.get(field, []) if ref in actual]
            parent[field] = order + sorted(actual - set(order))


def merged(base: dict, incoming: dict) -> dict:
    return {kind: {ident: dict(item) for ident, item in (base[kind] | incoming[kind]).items()}
            for kind in FIELDS}
