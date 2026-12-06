"""Validate a package against its baseline and verify excerpts against cached source paragraphs."""

import argparse
from datetime import UTC, datetime
from urllib.parse import parse_qs, urlsplit

from pydantic import ValidationError

from .common import (
    FIELDS,
    KnowledgeBundle,
    ObjectTypeRegistry,
    compact,
    comparable,
    index_bundle,
    merged,
    read_json,
    relink,
    run,
    snapshot,
    source_index,
    write_json,
)


def same_version(left: str, right: str) -> bool:
    a, b = urlsplit(left), urlsplit(right)
    if a.hostname == b.hostname == "zh.wikisource.org":
        revision = parse_qs(a.query).get("oldid")
        return bool(revision and revision == parse_qs(b.query).get("oldid"))
    return left.partition("#")[0] == right.partition("#")[0]


def check(raw: dict, baseline: dict, sources: dict, structure_only: bool) -> dict:
    issues = []
    warnings = []
    repair = {}
    changes = []
    checked = 0

    def issue(kind: str, ident: str | None, path: str, message: str):
        issues.append({"kind": kind, "id": ident, "path": path, "message": message})
        if ident is not None:
            record = next((item for item in raw.get(FIELDS[kind], []) if item["id"] == ident), None)
            if record:
                repair[kind, ident] = {"kind": kind, "record": record}

    # Match upload semantics: omitted system headers get placeholders; business fields do not
    # inherit from the baseline. Explicit partial edits must first pass through assemble.
    now = datetime.now(UTC).isoformat()
    candidate = {**raw}
    for kind, field in FIELDS.items():
        if kind not in {"batches", "map_records"}:
            candidate[field] = [{"createdAt": now, "updatedAt": now, **item}
                                for item in raw.get(field, [])]
    try:
        bundle = KnowledgeBundle.model_validate(candidate)
    except ValidationError as exc:
        for error in exc.errors(include_url=False, include_context=False, include_input=False):
            location = error["loc"]
            field = location[0] if location else "bundle"
            kind = next((kind for kind, name in FIELDS.items() if name == field), "bundle")
            index = location[1] if len(location) > 1 and isinstance(location[1], int) else None
            ident = raw[field][index].get("id") if index is not None else None
            issue(kind, ident, ".".join(map(str, location)), error["msg"])
        return {"format": "jiuzhou.check.v1", "ok": False, "issues": issues,
                "repairRecords": list(repair.values()), "warnings": warnings, "changes": []}
    normalized = bundle.model_dump(mode="json", by_alias=True)
    try:
        incoming = index_bundle(normalized)
    except ValueError as exc:
        issue("bundle", None, "records", str(exc))
        return {"format": "jiuzhou.check.v1", "ok": False, "issues": issues,
                "repairRecords": [], "warnings": [], "changes": []}
    baseline_document, existing = snapshot(baseline)
    if incoming["map_records"]:
        issue("map_records", None, "mapRecords", "Main-application packages exclude map geometry")
    effective = merged(existing, incoming)
    for kind in FIELDS:
        if kind == "batches":
            continue
        for ident, item in incoming[kind].items():
            old = existing[kind].get(ident)
            before = comparable(kind, old) if old else None
            after = comparable(kind, item)
            status = "new" if old is None else "same" if before == after else "conflict"
            changes.append({"kind": kind, "id": ident, "status": status,
                            "fields": [key for key in after if before is None
                                       or after[key] != before.get(key)]})
            if kind == "objects" and old and old["type"] != item["type"]:
                issue(kind, ident, "type", "An existing object's type cannot change")
            if kind in {"objects", "claims"}:
                child, link, owner = (("claims", "claimIds", "subjectId") if kind == "objects"
                                      else ("evidence", "evidenceIds", "claimId"))
                for ref in item[link]:
                    target = effective[child].get(ref)
                    if target is None or target[owner] != ident:
                        issue(kind, ident, link, f"Reference {ref} is missing or has another owner")
    relink(effective)
    try:
        graph = KnowledgeBundle.model_validate({
            "schemaVersion": 1, **{field: list(effective[kind].values())
                                   for kind, field in FIELDS.items()},
        })
        graph.validate_graph(ObjectTypeRegistry.model_validate(baseline_document["registry"]))
    except ValueError as exc:
        message = str(exc)
        affected = next(((kind, ident) for kind in FIELDS for ident in incoming[kind]
                         if message.startswith((ident + ":", ident + " "))),
                        ("bundle", None))
        issue(*affected, "references", message)
    for ident in incoming["claims"]:
        if not effective["claims"][ident]["evidenceIds"]:
            issue("claims", ident, "evidenceIds", "Collected claims need an evidence record")
    for ident, evidence in incoming["evidence"].items():
        excerpt = evidence.get("excerpt")
        if not excerpt:
            warnings.append({"kind": "evidence", "id": ident, "message": "No excerpt to verify"})
            continue
        if structure_only:
            continue
        source = sources.get(evidence["editionId"])
        if source is None:
            issue("evidence", ident, "excerpt", f"Missing cached source: {evidence['editionId']}")
            continue
        edition = effective["editions"].get(evidence["editionId"])
        if edition is None or not same_version(edition.get("url") or "", source["url"]):
            issue("evidence", ident, "editionId", "Cached source URL/version differs from edition")
            continue
        if (urlsplit(source["url"]).hostname == "zh.wikisource.org" and evidence.get("url")
                and not same_version(evidence["url"], source["url"])):
            issue("evidence", ident, "url", "Evidence URL does not point to the cached revision")
            continue
        if not compact(excerpt) or not any(compact(excerpt) in compact(part["text"])
                                           for part in source["paragraphs"]):
            issue("evidence", ident, "excerpt", "Excerpt is not present in any cached paragraph")
        else:
            checked += 1
    for ident, edition in incoming["editions"].items():
        if ident not in existing["editions"] and edition.get("url"):
            duplicates = [key for key, item in existing["editions"].items()
                          if item.get("url") and same_version(edition["url"], item["url"])]
            if duplicates:
                warnings.append({"kind": "editions", "id": ident,
                                 "message": "Existing editions use this source URL/version",
                                 "candidates": duplicates})
    for ident, ex in incoming.get("exhibitions", {}).items():
        for scene in ex.get("scenes", []):
            if scene.get("kind") != "desk":
                continue
            for case in scene.get("cases", []):
                for entry in case.get("entries", []):
                    spans = entry.get("highlightSpans") or []
                    if not spans:
                        continue
                    claim = effective["claims"].get(entry["claimId"])
                    if not claim:
                        continue
                    ev_ids = (
                        [entry["evidenceId"]]
                        if entry.get("evidenceId")
                        else claim.get("evidenceIds", [])
                    )
                    haystack = " ".join([
                        claim.get("statement", ""),
                        *(effective["evidence"].get(eid, {}).get("excerpt", "") for eid in ev_ids),
                    ])
                    for span in spans:
                        if compact(span) not in compact(haystack):
                            msg = (
                                f"{scene['id']}/{entry['id']}: highlightSpan '{span}' "
                                "not found in cited excerpt/statement"
                            )
                            warnings.append({
                                "kind": "exhibitions",
                                "id": ident,
                                "message": msg,
                            })
    return {
        "format": "jiuzhou.check.v1", "ok": not issues, "issues": issues, "warnings": warnings,
        "importable": not issues and bool(changes),
        "selection": "all-incoming-for-validation",
        "quoteCheck": "skipped" if structure_only else "cached-paragraphs",
        "verifiedExcerpts": checked, "changes": changes,
        "counts": {status: sum(item["status"] == status for item in changes)
                   for status in ("new", "same", "conflict")},
        "repairRecords": list(repair.values()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle")
    parser.add_argument("--snapshot", required=True)
    parser.add_argument("--source", action="append", default=[])
    parser.add_argument("--structure-only", action="store_true",
                        help="Skip excerpt checks explicitly")
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    report = check(read_json(args.bundle), args.snapshot,
                   source_index(args.source), args.structure_only)
    write_json(report, args.output)
    return int(not report["ok"])


if __name__ == "__main__":
    run(main)
