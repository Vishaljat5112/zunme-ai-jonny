from __future__ import annotations

import os
import re
from io import BytesIO
from pathlib import Path
from typing import Tuple

from PIL import Image, UnidentifiedImageError

SAFE_STORAGE_KEY_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._/\-]{0,240}$")
ALLOWED_IMAGE_FORMATS = {"PNG", "JPEG", "WEBP"}
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv"}

# Genuine Wan / HunyuanVideo resolution matrices (must be multiples of 16)
RESOLUTION_MAP = {
    "480p": {
        "16:9": (832, 480),
        "9:16": (480, 832),
        "1:1": (624, 624),
    },
    "720p": {
        "16:9": (1280, 720),
        "9:16": (720, 1280),
        "1:1": (960, 960),
    },
    "1080p": {
        "16:9": (1920, 1080),
        "9:16": (1080, 1920),
        "1:1": (1080, 1080),
    },
}


class ValidationError(ValueError):
    """Domain validation error mapped to HTTP 400/422."""


def validate_storage_key(key: str) -> str:
    """Validate an opaque storage key and reject path traversal segments."""
    cleaned = (key or "").strip().lstrip("/")
    if not cleaned or not SAFE_STORAGE_KEY_RE.match(cleaned):
        raise ValidationError("Invalid storage key format.")
    parts = Path(cleaned).parts
    if any(part in ("..", ".", "") or part.startswith("~") for part in parts):
        raise ValidationError("Path traversal segments are not allowed in storage key.")
    return cleaned


def resolve_safe_path(base_dir: Path, relative_key: str) -> Path:
    """Resolve relative_key strictly inside base_dir, raising ValidationError on escape."""
    cleaned = validate_storage_key(relative_key)
    base_resolved = base_dir.resolve()
    target = (base_resolved / cleaned).resolve()
    try:
        common = os.path.commonpath([str(base_resolved), str(target)])
    except ValueError as exc:
        raise ValidationError("Invalid path root.") from exc
    if common != str(base_resolved) or target == base_resolved:
        raise ValidationError("Resolved path escapes base directory.")
    return target


def validate_source_image_bytes(
    data: bytes,
    max_size_mb: int = 20,
    min_dim: int = 128,
    max_dim: int = 4096,
) -> Tuple[int, int, str]:
    """Verify uploaded or stored image bytes via Pillow (prevents spoofed headers)."""
    if not data:
        raise ValidationError("Source image payload is empty.")
    max_bytes = max_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise ValidationError(f"Source image exceeds maximum size of {max_size_mb} MB.")

    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            width, height = img.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError(f"Invalid or corrupted source image: {exc}") from exc

    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError(f"Unsupported image format '{fmt}'. Allowed: PNG, JPEG, WEBP.")
    if width < min_dim or height < min_dim:
        raise ValidationError(f"Source image dimensions {width}x{height} are below minimum {min_dim}px.")
    if width > max_dim or height > max_dim:
        raise ValidationError(f"Source image dimensions {width}x{height} exceed maximum {max_dim}px.")
    return width, height, fmt


def resolve_dimensions(resolution: str, aspect_ratio: str) -> Tuple[int, int]:
    """Return validated (width, height) divisible by 16 for Wan / Hunyuan pipelines."""
    res_entry = RESOLUTION_MAP.get(resolution)
    if not res_entry or aspect_ratio not in res_entry:
        raise ValidationError(f"Unsupported resolution/aspect combination: {resolution} {aspect_ratio}.")
    return res_entry[aspect_ratio]
