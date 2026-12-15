"""Reading paths derived from descriptions and documented event participation.

Text references never create historical relations. Build both directions from the same
matches, so an incoming link always leads back to a specific occurrence in the prose.
"""

import json
import re
import sqlite3
from collections import defaultdict
from threading import Lock
from typing import Any

from jiuzhou_api.domain import Contract


class Reference(Contract):
    id: str
    name: str
    type: str


class Hit(Contract):
    start: int
    text: str
    repeat: bool


class Backlink(Reference):
    excerpt: str
    term: str


class Mention(Backlink):
    hits: list[Hit]
    lead: str


class SharedEvent(Contract):
    id: str
    name: str
    claim_ids: list[str]


class Peer(Reference):
    events: list[SharedEvent]


class Reading(Contract):
    mentions: list[Mention]
    mentioned_by: list[Backlink]
    peers: list[Peer]


# A full book title is one unit. A chapter name or an editor's attribution is not
# evidence that the person named in it appears in the narrative.
_BOOK = re.compile(r"《[^《》\n]+》")
_SENTENCE = re.compile(r"[。！？\n]")
_HAN = re.compile(r"[\u3400-\u9fff]")
# Ordinary words, unqualified titles and names shared by different historical
# referents (e.g. the Red Cliffs of Su Shi's prose and the battle site).
_AMBIGUOUS = {
    "大都", "土木", "上都", "平原", "周密", "李唐", "太平", "新朝", "先主", "后主", "天子",
    "太子", "中宗", "太宗", "高祖", "高宗", "世宗", "太祖", "文帝", "武帝", "明帝", "昭帝",
    "赤壁", "《魏书》",
}
_TITLE = re.compile(r"国(?:公|夫人|太夫人|丈|舅|公主)")


def _excerpt(text: str, pos: int, size: int = 76) -> str:
    before = text[max(0, pos - 32):pos]
    start = max((m.end() for m in _SENTENCE.finditer(before)), default=0)
    tail = text[pos:pos + size - len(before) + start]
    end = _SENTENCE.search(tail)
    left = "…" if not start and pos > len(before) else ""
    right = "" if end or pos + len(tail) == len(text) else "…"
    fragment = before[start:] + tail[:end.end() if end else None]
    return left + fragment.replace("**", "").strip() + right


class _TextIndex:
    def __init__(self, db: sqlite3.Connection):
        self.outgoing: dict[str, list[dict]] = defaultdict(list)
        self.incoming: dict[str, list[dict]] = defaultdict(list)
        self.refs: dict[str, dict] = {}
        self.leads: dict[str, str] = {}
        self.terms: dict[str, set[str]] = defaultdict(set)
        self.prefixes: dict[str, list[str]] = defaultdict(list)
        self.neighbors: dict[str, set[str]] = defaultdict(set)
        self.dates = {oid: (start, end) for oid, start, end in db.execute(
            "SELECT object_id, MIN(start_year), MAX(end_year) FROM observations GROUP BY object_id"
        )}
        for a, b in db.execute("SELECT from_id, to_id FROM relations"):
            self.neighbors[a].add(b)
            self.neighbors[b].add(a)
        # A map alone contains thousands of homonymous administrative records.
        # Index narrative objects and named people, events and works, not map labels.
        for oid, kind, name, aliases in db.execute(
            "SELECT o.id,o.type,o.name,json_extract(r.payload,'$.names') FROM objects o "
            "JOIN records r ON r.kind='objects' AND r.id=o.id "
            "LEFT JOIN descriptions d ON d.object_id=o.id "
            "WHERE d.id IS NOT NULL OR o.type IN ('person','event','work')"
        ):
            self.refs[oid] = {"id": oid, "type": kind, "name": name}
            self._add(oid, name)
            if kind in {"person", "place", "work", "event"}:
                for alias in json.loads(aliases or "[]"):
                    term = alias["name"]
                    if len(term) >= 3 or kind == "place":
                        self._add(oid, term)
        # A bare temple name is shared by many rulers. Qualify it with the polity
        # documented by a ruled relation (e.g. 唐朝 + 太宗 → 唐太宗).
        for oid, polity, title in db.execute(
            "SELECT r.from_id,o.name,json_extract(a.payload,'$.value.text') FROM relations r "
            "JOIN objects o ON o.id=r.to_id JOIN claims c ON c.subject_id=r.from_id "
            "JOIN records a ON a.kind='claims' AND a.id=c.id "
            "WHERE r.relation_type='ruled' AND json_extract(a.payload,'$.property')='templeName'"
        ):
            if oid in self.refs and title and len(title) == 2:
                self._add(oid, polity.removesuffix("朝") + title)
        for name in sorted(self.terms, key=len, reverse=True):
            self.prefixes[name[:2]].append(name)
        for oid, text in db.execute(
            "SELECT d.object_id,json_extract(r.payload,'$.text') FROM descriptions d "
            "JOIN records r ON r.id=d.id AND r.kind='descriptions' ORDER BY d.object_id"
        ):
            first = text.split("\n", 1)[0].replace("**", "").strip()
            self.leads[oid] = _excerpt(first, 0, 58)
            self._scan(oid, text)

    def _add(self, oid: str, name: str) -> None:
        if len(name) < 2 or not _HAN.search(name):
            return
        if self.refs[oid]["type"] == "work":
            name = f"《{name.removeprefix('《').removesuffix('》')}》"
        self.terms[name].add(oid)

    def _resolve(self, source: str, term: str) -> str | None:
        targets = self.terms.get(term)
        if not targets or source in targets:
            return None
        linked = targets & self.neighbors[source]
        if len(linked) == 1:
            return next(iter(linked))
        if len(targets) != 1 or term in _AMBIGUOUS:
            return None
        target = next(iter(targets))
        # Short names may span word boundaries or belong to a different dynasty.
        kind = self.refs[target]["type"]
        if len(term) == 2 and kind in {"person", "polity", "institution"}:
            a, b = self.dates.get(source, (None, None))
            x, y = self.dates.get(target, (None, None))
            if (b and x and x > b + 60) or (a and y and a > y + 60):
                return None
        return target

    def _scan(self, source: str, text: str) -> None:
        found: dict[str, dict[str, Any]] = {}
        for line in re.finditer(r"[^\r\n]+", text):
            raw = line.group()
            if raw.lstrip().startswith(("##", ">")):
                continue
            pos = 0
            seen: set[str] = set()
            while pos < len(raw) - 1:
                book = _BOOK.match(raw, pos) if raw[pos] == "《" else None
                candidates = self.prefixes.get(raw[pos:pos + 2])
                term = book.group() if book else None
                if not term and candidates:
                    term = next((s for s in candidates if raw.startswith(s, pos)), None)
                if not term:
                    pos += 1
                    continue
                if term.endswith("国") and _TITLE.match(raw, pos + len(term) - 1):
                    pos += len(term)
                    continue
                target = self._resolve(source, term)
                if target:
                    if target not in found:
                        context = {"term": term, "excerpt": _excerpt(raw, pos)}
                        found[target] = {**self.refs[target], **context, "hits": []}
                        self.incoming[target].append({**self.refs[source], **context})
                    # JavaScript indexes the unmodified source in UTF-16 code units.
                    start = len(text[:line.start() + pos].encode("utf-16-le")) // 2
                    found[target]["hits"].append({
                        "start": start, "text": term, "repeat": target in seen,
                    })
                    seen.add(target)
                pos += len(term)
        self.outgoing[source] = list(found.values())


_lock = Lock()
_cached: tuple[tuple, _TextIndex] | None = None


def _index(db: sqlite3.Connection) -> _TextIndex:
    global _cached
    key = (db.execute("PRAGMA database_list").fetchone()[2], *db.execute(
        "SELECT key,value FROM metadata WHERE key IN ('builtAt','contentRevision') ORDER BY key"
    ))
    with _lock:
        if _cached is None or _cached[0] != key:
            _cached = key, _TextIndex(db)
        return _cached[1]


def _peers(db: sqlite3.Connection, oid: str) -> list[dict]:
    """Only shared event records, with the claims for BOTH participants."""
    peers: dict[str, dict] = {}
    for other, name, event, title, first, second in db.execute(
        "SELECT p.id,p.name,e.id,e.name,json_extract(x.payload,'$.claimIds'),"
        "json_extract(y.payload,'$.claimIds') FROM relations a "
        "JOIN relations b ON b.to_id=a.to_id AND b.from_id!=a.from_id "
        "JOIN objects p ON p.id=b.from_id AND p.type='person' "
        "JOIN objects e ON e.id=a.to_id AND e.type='event' "
        "JOIN records x ON x.kind='relations' AND x.id=a.id "
        "JOIN records y ON y.kind='relations' AND y.id=b.id "
        "WHERE a.from_id=? AND a.relation_type='participated' AND b.relation_type='participated' "
        "ORDER BY a.start_year IS NULL, a.start_year,e.id,p.id", (oid,),
    ):
        peer = peers.setdefault(other, {"id": other, "name": name, "type": "person", "events": {}})
        item = peer["events"].setdefault(event, {"id": event, "name": title, "claimIds": []})
        item["claimIds"] = list(dict.fromkeys(item["claimIds"] + json.loads(first)
                                             + json.loads(second)))
    return [{**p, "events": list(p["events"].values())}
            for p in sorted(peers.values(), key=lambda p: -len(p["events"]))]


def reading(db: sqlite3.Connection, obj: dict) -> dict:
    oid = obj["id"]
    index = _index(db)
    mentions = index.outgoing.get(oid, [])
    peers = _peers(db, oid) if obj["type"] == "person" else []
    # Put reciprocal references and people who share an event before passing mentions.
    familiar = {p["id"] for p in peers} | index.neighbors.get(oid, set())
    mutual = {m["id"] for m in mentions}
    return {
        "mentions": [{**m, "lead": index.leads.get(m["id"], "")} for m in mentions],
        "mentionedBy": sorted(index.incoming.get(oid, []), key=lambda m: (
            m["id"] not in mutual, m["id"] not in familiar, m["type"] != "person", m["name"],
        )),
        "peers": peers,
    }
