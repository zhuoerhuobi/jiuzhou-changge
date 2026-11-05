"""Build the atlas's local natural-geography assets from a fixed Natural Earth revision."""

import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REVISION = "ca96624a56bd078437bca8184e78163e5039ad19"
BASE_URL = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{REVISION}/geojson"
LAYERS = {
    "land": "ne_50m_land.geojson",
    "rivers": "ne_50m_rivers_lake_centerlines.geojson",
    "lakes": "ne_50m_lakes.geojson",
}


def rounded(value):
    if isinstance(value, list):
        return [rounded(item) for item in value]
    return round(value, 4) if isinstance(value, float) else value


def main():
    output = ROOT / "apps/web/public/atlas"
    cache = ROOT / ".local/natural-earth" / REVISION
    output.mkdir(parents=True, exist_ok=True)
    cache.mkdir(parents=True, exist_ok=True)
    manifest = {
        "title": "Natural Earth 1:50m physical vectors",
        "revision": REVISION,
        "attribution": "Made with Natural Earth",
        "sourceUrl": "https://www.naturalearthdata.com/",
        "license": "Public domain",
        "description": "现代自然地理参考底图：陆地、河流与湖泊，不代表历史疆域或古河道。",
        "layers": {},
    }
    for name, filename in LAYERS.items():
        url = f"{BASE_URL}/{filename}"
        cached = cache / filename
        if not cached.exists():
            request = Request(url, headers={"User-Agent": "Jiuzhou-Changge/0.1"})
            with urlopen(request, timeout=60) as response:
                cached.write_bytes(response.read())
        raw = cached.read_bytes()
        original = json.loads(raw)
        features = []
        for feature in original["features"]:
            properties = feature.get("properties") or {}
            features.append({
                "type": "Feature",
                "properties": {
                    key: properties[key]
                    for key in ("name", "name_zh", "scalerank", "featurecla")
                    if properties.get(key) is not None
                },
                "geometry": {
                    "type": feature["geometry"]["type"],
                    "coordinates": rounded(feature["geometry"]["coordinates"]),
                },
            })
        destination = output / f"{name}.geojson"
        destination.write_text(
            json.dumps({"type": "FeatureCollection", "features": features},
                       ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
        manifest["layers"][name] = {
            "sourceUrl": url,
            "sourceSha256": hashlib.sha256(raw).hexdigest(),
            "featureCount": len(features),
        }
        print(f"{name}: {len(features)} features, {destination.stat().st_size:,} bytes")
    (output / "sources.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
