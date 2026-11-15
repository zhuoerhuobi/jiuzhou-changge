"""Find paragraph positions, or select an explicit continuous passage without renumbering."""

import argparse

from .common import read_json, run, write_json


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--find", action="append", help="Find literal text; repeat for alternatives")
    mode.add_argument("--start", type=int, help="First paragraph number, inclusive and 1-based")
    parser.add_argument("--end", type=int, help="Last paragraph number, inclusive")
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    source = read_json(args.source)
    if source.get("format") != "jiuzhou.source.v1":
        raise ValueError("Expected a source document")
    if args.find:
        if args.end is not None:
            parser.error("--end is only used with --start")
        result = {"format": "jiuzhou.source-search.v1", "editionId": source["editionId"],
                  "matches": [part for part in source["paragraphs"]
                              if any(query in part["text"] for query in args.find)]}
    else:
        if args.end is None or not 1 <= args.start <= args.end:
            parser.error("--start and --end must specify an inclusive range")
        parts = [part for part in source["paragraphs"]
                 if args.start <= int(part["id"][1:]) <= args.end]
        if len(parts) != args.end - args.start + 1:
            raise ValueError("Requested passage is not fully present in the source document")
        result = {**source, "paragraphs": parts,
                  "selection": {"start": args.start, "end": args.end}}
    write_json(result, args.output)


if __name__ == "__main__":
    run(main)
