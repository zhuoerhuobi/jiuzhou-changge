# /// script
# requires-python = ">=3.12"
# dependencies = ["opencc-python-reimplemented==0.1.7"]
# ///
"""Resolve Cliopatria's article titles to Chinese names, with cached Wikipedia responses."""

import hashlib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".local/cliopatria"
CONVERTER = OpenCC("t2s")


def related_title(name, title):
    """Do not label a polity after a broad list or history article used as its citation."""
    if title.startswith(("List of ", "History of ")) or title == "Eighteen Kingdoms":
        return False
    ignored = {"the", "of", "and", "kingdom", "empire", "dynasty", "state", "states",
               "great", "republic", "duchy", "principality", "caliphate", "sultanate"}
    def words(text):
        return set(re.findall(r"[a-z]+", text.lower())) - ignored

    return bool(words(name) & words(title))


def article_title(value):
    if not isinstance(value, str) or not value.strip():
        return None
    value = urllib.parse.unquote(value.strip())
    if "/wiki/" in value:
        value = value.split("/wiki/", 1)[1]
    elif value.startswith("http"):
        return None
    return value.replace("_", " ")


def main():
    archive = CACHE / "cliopatria-v0.2.1.zip"
    with zipfile.ZipFile(archive) as zipped:
        filename = next(name for name in zipped.namelist() if name.endswith(".geojson"))
        data = json.loads(zipped.read(filename))
    articles = defaultdict(Counter)
    for feature in data["features"]:
        properties = feature["properties"]
        if int(properties["FromYear"]) > 1912:
            continue
        title = article_title(properties.get("Wikipedia"))
        if title and related_title(properties["Name"], title):
            articles[properties["Name"]][title] += 1
    del data
    titles = sorted({title for choices in articles.values() for title in choices})
    translated = {}
    cache_dir = CACHE / "langlinks"
    cache_dir.mkdir(parents=True, exist_ok=True)
    for offset in range(0, len(titles), 40):
        batch = titles[offset:offset + 40]
        params = {
            "action": "query", "prop": "langlinks", "lllang": "zh", "lllimit": "max",
            "titles": "|".join(batch), "redirects": "1", "format": "json",
        }
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
        cached = cache_dir / (hashlib.sha256(url.encode()).hexdigest() + ".json")
        if cached.exists():
            response = json.loads(cached.read_text(encoding="utf-8"))
        else:
            request = urllib.request.Request(url, headers={
                "User-Agent": "JiuzhouChangge/0.1 (historical atlas; public labels)",
                "Accept": "application/json",
            })
            raw = None
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(request, timeout=30) as result:
                        raw = result.read()
                    break
                except urllib.error.HTTPError as error:
                    if error.code not in (429, 503) or attempt == 2:
                        break
                    retry_after = error.headers.get("Retry-After", "30")
                    delay = int(retry_after) if retry_after.isdigit() else 30
                    print(f"Source requests a pause: {delay}s", flush=True)
                    if delay > 60:
                        break
                    time.sleep(delay)
                except (urllib.error.URLError, TimeoutError):
                    if attempt < 2:
                        time.sleep(3 * (attempt + 1))
            if raw is None:
                print(
                    f"Names {offset + 1}–{offset + len(batch)} remain in source language",
                    flush=True,
                )
                continue
            response = json.loads(raw)
            if "error" in response:
                raise RuntimeError(response["error"])
            cached.write_bytes(raw)
            time.sleep(3)
        query = response.get("query", {})
        aliases = {item["from"]: item["to"]
                   for key in ("normalized", "redirects") for item in query.get(key, [])}
        labels = {page["title"]: CONVERTER.convert(page["langlinks"][0]["*"])
                  for page in query.get("pages", {}).values() if page.get("langlinks")}
        for title in batch:
            canonical = title
            seen = set()
            while canonical in aliases and canonical not in seen:
                seen.add(canonical)
                canonical = aliases[canonical]
            if canonical in labels:
                translated[title] = labels[canonical]
        print(f"Chinese article labels: {min(offset + 40, len(titles))}/{len(titles)}", flush=True)
    names = {}
    for name, choices in articles.items():
        for title, _count in choices.most_common():
            if title in translated:
                names[name] = translated[title]
                break
    overrides_path = ROOT / "data/territories/name-overrides.json"
    if overrides_path.exists():
        names.update(json.loads(overrides_path.read_text(encoding="utf-8")))
    output = ROOT / "data/territories/names-zh.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=2) + "\n",
                      encoding="utf-8")
    print(f"Saved {len(names)} Chinese names")


if __name__ == "__main__":
    main()
