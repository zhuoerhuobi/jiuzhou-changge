"""Look up record IDs locally, or expose the existing schema for one record kind."""

import argparse
import json

from .common import FIELDS, MODELS, run, snapshot, write_json


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--query")
    mode.add_argument("--id")
    mode.add_argument("--schema", choices=MODELS)
    parser.add_argument("--kind", choices=FIELDS, default="objects")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--offset", type=int, default=0)
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    if args.schema:
        write_json(MODELS[args.schema].model_json_schema(by_alias=True), args.output)
        return
    if not args.snapshot or args.limit < 1 or args.offset < 0:
        parser.error("Lookup requires --snapshot, positive --limit and nonnegative --offset")
    _, records = snapshot(args.snapshot)
    matches = []
    for item in records[args.kind].values():
        if args.id:
            if item["id"] == args.id:
                matches.append(item)
        else:
            text = json.dumps({key: item[key] for key in (
                "id", "name", "names", "title", "label", "statement", "locator", "url",
            ) if key in item}, ensure_ascii=False).casefold()
            if args.query.casefold() in text:
                matches.append({key: item[key] for key in (
                    "id", "type", "name", "names", "title", "label", "sourceId", "url",
                    "subjectId", "statement", "claimId", "editionId", "locator",
                ) if key in item})
    write_json({"format": "jiuzhou.lookup.v1", "kind": args.kind, "total": len(matches),
                "items": matches[args.offset:args.offset + args.limit]}, args.output)


if __name__ == "__main__":
    run(main)
