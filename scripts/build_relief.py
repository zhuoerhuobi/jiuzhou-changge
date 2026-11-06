# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.3.4", "pillow==12.0.0"]
# ///
"""Build the paper-style relief tint tiles for the atlas basemap.

Run: uv run scripts/build_relief.py
Elevation comes from the public Terrain Tiles (Terrarium encoding) and is cached in
.local/relief. The output is a faint tint only: plateaus and uplands are slightly
darker than the paper colour. It does not represent historical landscapes.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".local/relief/terrarium"
OUTPUT = ROOT / "apps/web/public/atlas/relief"
SOURCE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
DEM_ZOOM = 6
MIN_ZOOM = 3
REGION = (70.0, 10.0, 146.0, 60.0)
PAPER = np.array([238, 228, 205], np.float32)
PLATEAU = np.array([200, 214, 196], np.float32)
UPLAND = np.array([224, 206, 170], np.float32)


def tile_x(lng: float, z: int) -> float:
    return (lng + 180) / 360 * 2**z


def tile_y(lat: float, z: int) -> float:
    rad = math.radians(lat)
    return (1 - math.log(math.tan(rad) + 1 / math.cos(rad)) / math.pi) / 2 * 2**z


def tile_range(z: int) -> tuple[range, range]:
    west, south, east, north = REGION
    xs = range(int(tile_x(west, z)), int(tile_x(east, z)) + 1)
    ys = range(int(tile_y(north, z)), int(tile_y(south, z)) + 1)
    return xs, ys


def fetch(x: int, y: int) -> np.ndarray:
    path = CACHE / str(DEM_ZOOM) / str(x) / f"{y}.png"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        request = Request(SOURCE.format(z=DEM_ZOOM, x=x, y=y), headers={"User-Agent": "Jiuzhou-Changge/0.1"})
        with urlopen(request, timeout=60) as response:
            path.write_bytes(response.read())
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def box_blur(values: np.ndarray, radius: int) -> np.ndarray:
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[axis] = (radius + 1, radius)
        summed = np.cumsum(np.pad(values, pad, mode="edge"), axis=axis)
        values = (np.take(summed, range(2 * radius + 1, summed.shape[axis]), axis=axis)
                  - np.take(summed, range(0, summed.shape[axis] - 2 * radius - 1), axis=axis)) / (2 * radius + 1)
    return values


def blur(values: np.ndarray, radius: float) -> np.ndarray:
    step = max(1, round(radius / 1.7))
    return box_blur(box_blur(box_blur(values, step), step), step)


def smooth(values: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((values - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def land_mask(xs: range, ys: range) -> np.ndarray:
    width, height = len(xs) * 256, len(ys) * 256
    image = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(image)
    scale = 256 * 2**DEM_ZOOM

    def pixel(lng: float, lat: float) -> tuple[float, float]:
        lat = max(-85.0, min(85.0, lat))
        return (tile_x(lng, 0) * scale - xs.start * 256, tile_y(lat, 0) * scale - ys.start * 256)

    for name, fill in (("land", 255), ("lakes", 0)):
        layer = json.loads((ROOT / f"apps/web/public/atlas/{name}.geojson").read_text(encoding="utf-8"))
        for feature in layer["features"]:
            geometry = feature["geometry"]
            polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
            for polygon in polygons:
                for index, ring in enumerate(polygon):
                    points = [pixel(lng, lat) for lng, lat in ring]
                    if max(p[0] for p in points) < -256 or min(p[0] for p in points) > width + 256:
                        continue
                    hole = index > 0 and name == "land"
                    draw.polygon(points, fill=0 if hole else fill)
    return np.asarray(image, dtype=np.float32) / 255


def main() -> None:
    xs, ys = tile_range(DEM_ZOOM)
    rows = [np.concatenate([fetch(x, y) for x in xs], axis=1) for y in ys]
    elevation = blur(np.concatenate(rows, axis=0), 1.5)
    land = land_mask(xs, ys)
    relief = np.clip(elevation - blur(elevation, 64), 0, None)
    plateau = smooth(elevation, 1500, 4500) * 0.35
    upland = smooth(relief, 40, 400) * 0.25
    colour = PAPER[None, None, :] * (1 - plateau[..., None] + plateau[..., None] * PLATEAU / 255)
    colour = colour * (1 - upland[..., None] + upland[..., None] * UPLAND / 255)
    # Stay slightly inside the coast so the vector coastline stays crisp at high zoom.
    alpha = np.clip((blur(land, 2) - 0.5) * 4, 0, 1)
    rgba = np.dstack([np.clip(colour, 0, 255), alpha * 255]).astype(np.uint8)
    mosaic = Image.fromarray(rgba, "RGBA")

    written = 0
    for z in range(MIN_ZOOM, DEM_ZOOM + 1):
        factor = 2 ** (DEM_ZOOM - z)
        zx, zy = tile_range(z)
        for x in zx:
            for y in zy:
                left, top = x * factor * 256 - xs.start * 256, y * factor * 256 - ys.start * 256
                tile = mosaic.crop((left, top, left + factor * 256, top + factor * 256))
                if factor > 1:
                    tile = tile.resize((256, 256), Image.Resampling.BOX)
                path = OUTPUT / str(z) / str(x) / f"{y}.webp"
                path.parent.mkdir(parents=True, exist_ok=True)
                tile.save(path, "WEBP", quality=78, method=6)
                written += 1
    manifest = {
        "title": "地势色调瓦片",
        "description": "由高程生成的淡色地势底色，只表示现代地形的高低起伏，不代表历史景观。",
        "source": "Terrain Tiles (Terrarium) · AWS Open Data",
        "sourceUrl": "https://registry.opendata.aws/terrain-tiles/",
        "attributionUrl": "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
        "demZoom": DEM_ZOOM,
        "minZoom": MIN_ZOOM,
        "maxZoom": DEM_ZOOM,
        "bounds": list(REGION),
        "tileCount": written,
    }
    (OUTPUT / "source.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {written} relief tiles to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
