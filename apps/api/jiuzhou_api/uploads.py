"""Immutable, normalized images served by the existing Nginx resource mapping."""

import hashlib
import io
import os
import re
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from jiuzhou_api.accounts import SignedIn
from jiuzhou_api.domain import Contract

router = APIRouter(prefix="/api/v1", tags=["资料修订"])


def uploads_directory() -> Path:
    default = Path(__file__).resolve().parents[2] / "web/public/media/uploads"
    return Path(os.environ.get("MEDIA_UPLOAD_DIR", str(default)))


def uploaded_image_exists(file: str) -> bool:
    return bool(re.fullmatch(r"media/uploads/[0-9a-f]{64}\.webp", file)
                and (uploads_directory() / file.removeprefix("media/uploads/")).is_file())


class UploadedImage(Contract):
    file: str
    width: int
    height: int


def normalize_image(data: bytes) -> tuple[bytes, int, int]:
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "图像不能超过 10 MB。")
    try:
        with Image.open(io.BytesIO(data)) as original:
            if original.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(422, "请选择 JPEG、PNG 或 WebP 图像。")
            if original.width * original.height > 40_000_000:
                raise HTTPException(422, "图像不能超过 4000 万像素。")
            image = ImageOps.exif_transpose(original)
            image.thumbnail((1600, 1600))
            image = image.convert("RGBA" if image.mode in {"RGBA", "LA", "P"} else "RGB")
            output = io.BytesIO()
            image.save(output, "WEBP", quality=85, method=4)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "图像无法读取，请重新导出后上传。") from exc
    return output.getvalue(), image.width, image.height


def publish_image(encoded: bytes) -> str:
    digest = hashlib.sha256(encoded).hexdigest()
    directory = uploads_directory()
    directory.mkdir(parents=True, exist_ok=True)
    # Publish a complete file before any knowledge transaction can reference it.
    with tempfile.NamedTemporaryFile(dir=directory, suffix=".webp", delete=False) as temporary:
        temporary.write(encoded)
        temporary_path = Path(temporary.name)
    try:
        os.replace(temporary_path, directory / f"{digest}.webp")
    finally:
        temporary_path.unlink(missing_ok=True)
    return f"media/uploads/{digest}.webp"


@router.post("/media/uploads", response_model=UploadedImage, status_code=201)
def upload_image(file: UploadFile, _session: SignedIn) -> UploadedImage:
    encoded, width, height = normalize_image(file.file.read(10 * 1024 * 1024 + 1))
    return UploadedImage(file=publish_image(encoded), width=width, height=height)
