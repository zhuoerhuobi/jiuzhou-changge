"""Assemble model-authored business fields and inline citations into a KnowledgeBundle."""

import argparse
import json
import re
from datetime import UTC, datetime

from .common import (
    FIELDS,
    ImportBatch,
    KnowledgeBundle,
    compact,
    comparable,
    digest,
    merged,
    model_record,
    read_json,
    relink,
    run,
    snapshot,
    source_index,
    write_json,
)

NOUNS = {"objects": "object", "claims": "claim", "relations": "relation", "sources": "source",
         "editions": "edition", "evidence": "evidence", "topics": "topic",
         "exhibitions": "exhibition", "descriptions": "description", "media": "media"}
REFERENCES = {"subjectId", "objectId", "relatedIds", "fromId", "toId", "sideId", "claimIds",
              "evidenceIds", "editionId", "sourceId", "objectIds", "focusId", "topicId", "figure",
              "anchorId", "waypoints", "castIds", "witnessIds", "featuredObjectIds", "portraitIds",
              "targetId", "evidenceId"}


def resolve(value, ids: dict, reference: bool = False):
    if isinstance(value, dict):
        return {key: item if key == "externalIds" else resolve(item, ids, key in REFERENCES)
                for key, item in value.items()}
    if isinstance(value, list):
        return [resolve(item, ids, reference) for item in value]
    if reference and isinstance(value, str) and value.startswith("@"):
        if value not in ids:
            raise ValueError(f"Unknown local reference: {value}")
        return ids[value]
    return value


def citation_record(citation: dict, claim_id: str, sources: dict) -> dict:
    allowed = {"editionId", "paragraphId", "excerpt", "relation", "interpretation", "locator"}
    if not {"editionId", "paragraphId", "excerpt"} <= citation.keys():
        raise ValueError("Each citation needs editionId, paragraphId and excerpt")
    if set(citation) - allowed:
        raise ValueError(f"Unknown citation fields: {sorted(set(citation) - allowed)}")
    source = sources.get(citation["editionId"])
    if source is None:
        raise ValueError(f"Missing cached source: {citation['editionId']}")
    part = next((part for part in source["paragraphs"]
                 if part["id"] == citation["paragraphId"]), None)
    excerpt = citation["excerpt"]
    if not isinstance(excerpt, str) or not compact(excerpt):
        raise ValueError(f"{claim_id}: citation needs a nonempty excerpt")
    if part is None or compact(excerpt) not in compact(part["text"]):
        raise ValueError(f"{claim_id}: excerpt not found in {citation['paragraphId']}")
    relation = citation.get("relation", "supports")
    key = digest(json.dumps([source["editionId"], part["id"], compact(excerpt), relation],
                            ensure_ascii=False).encode())[:16]
    return {"id": f"{claim_id}-evidence-{key}", "claimId": claim_id,
            "editionId": source["editionId"], "excerpt": excerpt, "relation": relation,
            "interpretation": citation.get("interpretation", ""), "url": source["url"],
            "locator": citation.get("locator") or f"{source['title']}·‘{part['text'][:20]}’段"}


def assemble(draft: dict, baseline: dict, sources: dict, args) -> dict:
    if draft.get("format") != "jiuzhou.draft.v1":
        raise ValueError("Expected a jiuzhou.draft.v1 document")
    if set(draft) - {"format", "notes", *NOUNS}:
        raise ValueError("Unknown draft collections; geometry and batches are not draft records")
    if not re.fullmatch(r"[a-z0-9]+(?:[-_][a-z0-9]+)*", args.batch):
        raise ValueError("Batch ID must be a lowercase slug")
    ids = {}
    rows = []
    for kind, noun in NOUNS.items():
        for item in draft.get(kind, []):
            row = dict(item)
            key = row.pop("key", None)
            if bool(key) == bool(row.get("id")):
                raise ValueError(f"{kind}: supply exactly one of key or id")
            if key:
                if not re.fullmatch(r"[a-z0-9]+(?:[-_][a-z0-9]+)*", key):
                    raise ValueError(f"{kind}: key must be a lowercase slug")
                ref = f"@{kind}/{key}"
                if ref in ids:
                    raise ValueError(f"Duplicate local reference: {ref}")
                ids[ref] = row["id"] = f"{args.batch}-{noun}-{key}"
            rows.append((kind, row))
    incoming = {kind: {} for kind in FIELDS}
    for kind, raw in rows:
        row = resolve(raw, ids)
        citations = row.pop("citations", []) if kind == "claims" else []
        if kind == "claims" and row["id"] not in baseline["claims"]:
            row.setdefault("kind", "source_record")
            row.setdefault("reviewStatus", "draft")
        generated = [("evidence", citation_record(citation, row["id"], sources))
                     for citation in citations]
        for collection, record in [(kind, row), *generated]:
            ident = record["id"]
            if ident in incoming[collection]:
                raise ValueError(f"Duplicate {collection}/{ident}")
            old = baseline[collection].get(ident)
            item = model_record(collection, record, old, args.at, args.batch, args.note)
            incoming[collection][ident] = item.model_dump(mode="json", by_alias=True)
    effective = merged(baseline, incoming)
    relink(effective)
    for kind in ("objects", "claims"):
        for ident in incoming[kind]:
            incoming[kind][ident] = effective[kind][ident]
    inputs = {}
    for evidence in incoming["evidence"].values():
        source = sources.get(evidence["editionId"])
        if source:
            for key, value in source["inputs"].items():
                if key in inputs and inputs[key] != value:
                    raise ValueError(f"Conflicting source hash: {key}")
                inputs[key] = value
    note = "\n".join([args.note, *draft.get("notes", [])]).strip()
    batch = ImportBatch(id=args.batch, imported_at=args.at, method=args.method,
                        inputs=inputs, note=note)
    bundle = KnowledgeBundle.model_validate({
        "schemaVersion": 1, **{field: list(incoming[kind].values())
                               for kind, field in FIELDS.items() if kind != "batches"},
        "batches": [batch.model_dump(mode="json", by_alias=True)],
    })
    # Emit only changed/new business records; reverse-index-only changes are left to the importer.
    for kind in NOUNS:
        setattr(bundle, kind, [item for item in getattr(bundle, kind)
                              if item.id not in baseline[kind]
                              or comparable(kind, item.model_dump(mode="json", by_alias=True))
                              != comparable(kind, baseline[kind][item.id])])
    return bundle.model_dump(mode="json", by_alias=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("draft")
    parser.add_argument("--snapshot", required=True)
    parser.add_argument("--source", action="append", default=[])
    parser.add_argument("--batch", required=True)
    parser.add_argument("--method", required=True, help="Actual collection method/model used")
    parser.add_argument("--note", default="")
    parser.add_argument("--at", default=datetime.now(UTC).isoformat())
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    _, baseline = snapshot(args.snapshot)
    result = assemble(read_json(args.draft), baseline, source_index(args.source), args)
    write_json(result, args.output)


if __name__ == "__main__":
    run(main)
