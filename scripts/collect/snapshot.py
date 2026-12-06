"""Export historical records only, from a read-only SQLite snapshot or repository bundles."""

import argparse
import json
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from .common import FIELDS, ROOT, digest, read_json, relink, run, write_json


def from_database(path: Path) -> tuple[dict, dict, dict]:
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as connection:
        connection.execute("BEGIN")
        bundle = {field: [] for field in FIELDS.values()}
        rows = connection.execute("SELECT kind,payload FROM records ORDER BY kind,id")
        for kind, payload in rows:
            if kind in FIELDS:
                bundle[FIELDS[kind]].append(json.loads(payload))
        metadata = dict(connection.execute(
            "SELECT key,value FROM metadata WHERE key IN ('batches','contentRevision')",
        ))
        bundle["batches"] = json.loads(metadata["batches"])
        registry = json.loads(connection.execute(
            "SELECT payload FROM catalogs WHERE name='object-types'",
        ).fetchone()[0])
    return bundle, registry, {"kind": "sqlite", "name": path.name,
                              "contentRevision": json.loads(metadata.get("contentRevision", "0"))}


def from_bundles(paths: list[str], registry_path: str) -> tuple[dict, dict, dict]:
    records = {kind: {} for kind in FIELDS}
    inputs = {}
    files = sorted({file for name in paths for file in (
        sorted(Path(name).glob("*.json")) if Path(name).is_dir() else [Path(name)])})
    if not files:
        raise ValueError("No bundle files found")
    for path in files:
        inputs[path.as_posix()] = digest(path.read_bytes())
        source = read_json(path)
        for kind, field in FIELDS.items():
            # Historical repository files may repeat identical declarations, as ingest allows.
            for item in source.get(field, []):
                ident = item["id"]
                if ident in records[kind] and records[kind][ident] != item:
                    raise ValueError(f"{path}: conflicting {kind}/{ident}")
                records[kind][ident] = item
    relink(records)
    bundle = {field: list(records[kind].values()) for kind, field in FIELDS.items()}
    return bundle, read_json(registry_path), {"kind": "bundles", "inputs": inputs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--db", type=Path)
    source.add_argument("--bundles", nargs="+")
    parser.add_argument("--registry", default=str(ROOT / "data/object-types.json"))
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    bundle, registry, origin = (from_database(args.db) if args.db
                                else from_bundles(args.bundles, args.registry))
    bundle["schemaVersion"] = 1
    write_json({"format": "jiuzhou.snapshot.v1", "capturedAt": datetime.now(UTC).isoformat(),
                "origin": origin, "registry": registry, "bundle": bundle}, args.output)


if __name__ == "__main__":
    run(main)
