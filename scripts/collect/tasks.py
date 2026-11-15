"""Build compact per-object reading tasks, with measurable gaps and reusable source passages."""

import argparse

from .common import business, run, snapshot, source_index, write_json


def slim(item: dict) -> dict:
    return {"id": item["id"], **{key: value for key, value in business(item).items()
                                if key != "rights"}}


def make_task(ident: str, records: dict, args) -> dict:
    obj = records["objects"][ident]
    own_claims = [item for item in records["claims"].values() if item["subjectId"] == ident]
    relations = [item for item in records["relations"].values()
                 if ident in (item["fromId"], item["toId"])]
    dated = sum(any(time and time.get("precision") in {"year", "range"} for time in (
        claim.get("validTime"), (claim.get("value") or {}).get("time"),
    )) for claim in own_claims)
    properties = {item.get("property") for item in own_claims}
    links = {item["relationType"] for item in relations}
    summary = {
        "objectId": ident,
        "coverage": {"claims": len(own_claims), "datedClaims": dated, "relations": len(relations)},
        "gaps": {"claimsBelowTarget": max(0, args.min_claims - len(own_claims)),
                 "datedClaimsBelowTarget": max(0, args.min_dated - dated),
                 "missingProperties": sorted(set(args.property) - properties),
                 "missingRelations": sorted(set(args.relation) - links)},
    }
    if args.summary:
        return summary
    descriptions = [item for item in records["descriptions"].values() if item["objectId"] == ident]
    claim_ids = {item["id"] for item in own_claims}
    claim_ids.update(ref for item in (*relations, *descriptions) for ref in item["claimIds"])
    claims = [records["claims"][ref] for ref in sorted(claim_ids)]
    evidence = [item for item in records["evidence"].values() if item["claimId"] in claim_ids]
    edition_ids = {item["editionId"] for item in evidence}
    editions = [records["editions"][ref] for ref in sorted(edition_ids)]
    sources = [records["sources"][ref] for ref in sorted({item["sourceId"] for item in editions})]
    neighbors = {ref for item in relations for ref in (item["fromId"], item["toId"])}
    neighbors.update(ref for claim in claims for ref in claim.get("relatedIds", []))
    neighbors.update(claim["subjectId"] for claim in claims)
    neighbors.update(claim["value"]["objectId"] for claim in claims
                     if (claim.get("value") or {}).get("objectId"))
    return {
        **summary, "existing": {
            "object": slim(obj), "claims": [slim(item) for item in claims],
            "evidence": [slim(item) for item in evidence],
            "relations": [slim(item) for item in relations],
            "descriptions": [slim(item) for item in descriptions],
            "editions": [slim(item) for item in editions],
            "sources": [slim(item) for item in sources],
        },
        "candidates": [{key: records["objects"][ref][key]
                        for key in ("id", "type", "name", "names")}
                       for ref in sorted(neighbors - {ident})],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot")
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument("--object", action="append")
    selection.add_argument("--type", help="Build a task for every object of this type")
    parser.add_argument("--source", action="append", default=[])
    parser.add_argument("--min-claims", type=int, default=0)
    parser.add_argument("--min-dated", type=int, default=0)
    parser.add_argument("--property", action="append", default=[])
    parser.add_argument("--relation", action="append", default=[])
    parser.add_argument("--instruction", action="append", default=[])
    parser.add_argument("--only-gaps", action="store_true")
    parser.add_argument("--summary", action="store_true", help="Emit coverage/gaps without context")
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    if args.min_claims < 0 or args.min_dated < 0:
        parser.error("Coverage targets must be nonnegative")
    baseline, records = snapshot(args.snapshot)
    targets = args.object or [item["id"] for item in records["objects"].values()
                             if item["type"] == args.type]
    missing = set(targets) - records["objects"].keys()
    if missing:
        raise ValueError(f"Unknown object IDs: {', '.join(sorted(missing))}")
    tasks = [make_task(ident, records, args) for ident in dict.fromkeys(targets)]
    types = {records["objects"][ident]["type"] for ident in targets}
    registry = baseline["registry"]
    definitions = [item for item in registry["types"] if item["id"] in types]
    allowed_properties = {item["id"] for definition in definitions
                          for item in definition["properties"]}
    allowed_relations = {item["id"] for item in registry["relationTypes"]}
    if set(args.property) - allowed_properties or set(args.relation) - allowed_relations:
        raise ValueError("Requested property/relation is absent from the selected registry")
    if args.type and args.type not in {item["id"] for item in registry["types"]}:
        raise ValueError(f"Unknown object type: {args.type}")
    if args.only_gaps:
        tasks = [task for task in tasks if any(task["gaps"].values())]
    sources = [{key: item[key] for key in ("editionId", "title", "url", "revision", "paragraphs")}
               for item in source_index(args.source).values()]
    write_json({
        "format": "jiuzhou.tasks.v1", "baseline": {
            "kind": baseline["origin"]["kind"], "capturedAt": baseline["capturedAt"],
            "contentRevision": baseline["origin"].get("contentRevision"),
        },
        "instructions": ["只提取材料实际记载；缺项与数量目标不是补造事实的依据。",
                         "保留原始纪年；不同说法并列；不由享年倒推生年。",
                         "引用 editionId、paragraphId 和逐字短引句；编号与系统字段由工具生成。",
                         *args.instruction],
        "registry": {"types": definitions, "relationTypes": [
            item for item in registry["relationTypes"]
            if types & set(item["fromTypes"] + item["toTypes"])]},
        "sources": sources, "tasks": tasks,
    }, args.output)


if __name__ == "__main__":
    run(main)
