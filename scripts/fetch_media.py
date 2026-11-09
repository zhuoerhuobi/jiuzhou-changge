# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow==12.0.0"]
# ///
"""Download the images that the knowledge bundles store in the repository.

Run: uv run scripts/fetch_media.py [--force]
Every media entry with a `file` is fetched from its `sourceUrl`, converted to WebP with the
long edge at most 1600px, stripped of metadata and written to apps/web/public/<file>.
Entries without a file are outbound links and are left alone. Existing files are kept
unless --force is given.
"""

from __future__ import annotations

import argparse
import io
import json
import time
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps" / "web" / "public"
LONG_EDGE = 1600
QUALITY = 82
AGENT = "jiuzhou-changge/1.0 (https://github.com/zhuoerhuobi/jiuzhou-changge) media-fetch"


def entries() -> list[dict]:
    result = []
    for path in sorted((ROOT / "data" / "knowledge").glob("*.json")):
        for item in json.loads(path.read_text(encoding="utf-8")).get("media", []):
            if item.get("file"):
                result.append(item)
    return result


def fetch(url: str) -> bytes:
    for attempt in range(4):
        try:
            with urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=60) as response:
                return response.read()
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** (attempt + 1))
    raise RuntimeError("unreachable")


def convert(data: bytes, target: Path) -> int:
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        image.thumbnail((LONG_EDGE, LONG_EDGE), Image.Resampling.LANCZOS)
        target.parent.mkdir(parents=True, exist_ok=True)
        image.save(target, "WEBP", quality=QUALITY, method=6)
    return target.stat().st_size


def main() -> int:
    parser = argparse.ArgumentParser(description="下载资料包中需要入库的图片，转为 WebP")
    parser.add_argument("--force", action="store_true", help="已有文件也重新下载")
    args = parser.parse_args()
    done = skipped = failed = 0
    for item in entries():
        target = PUBLIC / item["file"]
        if target.exists() and not args.force:
            skipped += 1
            continue
        try:
            size = convert(fetch(item["sourceUrl"]), target)
        except Exception as exc:  # noqa: BLE001 - report every failure and keep going
            failed += 1
            print(f"失败 {item['id']}：{exc}")
            continue
        done += 1
        print(f"写入 {item['file']}（{size // 1024} KB）")
    print(f"完成：新写入 {done}，已存在 {skipped}，失败 {failed}")
    return int(failed > 0)


if __name__ == "__main__":
    raise SystemExit(main())
