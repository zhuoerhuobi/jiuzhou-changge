"""Cache one pinned source; Wikisource stores raw revision bytes and rendered paragraphs."""

import argparse
import json
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit
from urllib.request import Request, urlopen

from .common import digest, read_json, run, write_json
from .text import EXTRACTOR, paragraphs

AGENT = "jiuzhou-changge/1.0 source-collection (https://github.com/zhuoerhuobi/jiuzhou-changge)"


def download(url: str) -> bytes:
    request = Request(url, headers={"User-Agent": AGENT})
    with urlopen(request, timeout=30) as response:
        return response.read()


def revision_urls(url: str) -> tuple[str, str, str]:
    parsed = urlsplit(url)
    oldid = parse_qs(parsed.query).get("oldid", [""])[0]
    if not oldid.isdecimal():
        raise ValueError("Wikisource URLs must identify a fixed oldid")
    base = (parsed.scheme, parsed.netloc, "/w/index.php")
    return tuple(urlunsplit((*base, urlencode({"oldid": oldid, "action": action}), ""))
                 for action in ("raw", "render")) + (f"oldid={oldid}",)


def fetch(args) -> dict:
    wiki = urlsplit(args.url).hostname == "zh.wikisource.org" and not args.file
    if wiki:
        raw_url, render_url, revision = revision_urls(args.url)
        source_url = raw_url.replace("&action=raw", "")
    else:
        raw_url = render_url = source_url = args.url
        revision = args.revision
        if not args.file and not revision:
            raise ValueError("A generic URL needs --revision; local files are pinned by SHA-256")
    local = args.file.read_bytes() if args.file else None
    identity = [source_url, revision, args.edition, args.title, args.format,
                args.encoding, EXTRACTOR,
                digest(local) if local is not None else None]
    key = digest(json.dumps(identity, ensure_ascii=False).encode())
    directory = args.cache / key
    manifest = directory / "source.json"
    if manifest.exists():
        return read_json(manifest)
    raw = local if local is not None else download(raw_url)
    rendered = download(render_url) if wiki else raw
    parts = paragraphs(rendered.decode(args.encoding), wiki or args.format == "html")
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "raw.bin").write_bytes(raw)
    (directory / "rendered.bin").write_bytes(rendered)
    revision = revision or "sha256=" + digest(raw)
    document = {
        "format": "jiuzhou.source.v1", "extractor": EXTRACTOR,
        "editionId": args.edition, "title": args.title,
        "url": source_url, "revision": revision, "sha256": digest(raw),
        "renderSha256": digest(rendered),
        "textSha256": digest(json.dumps(parts, ensure_ascii=False).encode()),
        "inputs": {f"{args.title}@{revision}": digest(raw)}, "paragraphs": parts,
    }
    write_json(document, manifest)
    return document


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="Citation URL; Wikisource must include oldid")
    parser.add_argument("--edition", required=True, help="Existing or planned edition ID")
    parser.add_argument("--title", required=True, help="Book/chapter locator prefix")
    parser.add_argument("--revision")
    parser.add_argument("--file", type=Path, help="Read local text/HTML instead of fetching")
    parser.add_argument("--format", choices=("text", "html"), default="text")
    parser.add_argument("--encoding", default="utf-8")
    parser.add_argument("--cache", type=Path, default=Path(".local/collection/sources"))
    parser.add_argument("-o", "--output", default="-")
    args = parser.parse_args()
    write_json(fetch(args), args.output)


if __name__ == "__main__":
    run(main)
