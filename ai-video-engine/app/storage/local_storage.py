from __future__ import annotations

import os
import shutil
import tempfile
from pathlib import Path
from typing import Optional

from app.storage.base import (
    StorageBackend,
    StorageError,
    StoredObject,
    compute_sha256_bytes,
    compute_sha256_file,
)
from app.utils.validation import ValidationError, resolve_safe_path


class LocalStorageBackend(StorageBackend):
    """Local filesystem storage backend scoped strictly within VIDEO_STORAGE_PATH."""

    provider_name = "local"

    def __init__(self, root_dir: Path, max_asset_mb: int = 500) -> None:
        self.root_dir = root_dir.resolve()
        self.max_asset_bytes = max_asset_mb * 1024 * 1024
        self.root_dir.mkdir(parents=True, exist_ok=True)

    def health_check(self) -> tuple[bool, Optional[str]]:
        try:
            self.root_dir.mkdir(parents=True, exist_ok=True)
            if not os.access(self.root_dir, os.W_OK | os.R_OK):
                return False, "Local storage directory is not readable/writable."
            return True, None
        except OSError as exc:
            return False, str(exc)

    def _safe_target(self, storage_key: str) -> Path:
        try:
            return resolve_safe_path(self.root_dir, storage_key)
        except ValidationError as exc:
            raise StorageError(str(exc)) from exc

    def save_bytes(self, storage_key: str, data: bytes) -> StoredObject:
        if len(data) > self.max_asset_bytes:
            raise StorageError(f"Asset exceeds max allowed size ({self.max_asset_bytes} bytes).")
        target = self._safe_target(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)

        tmp_fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", dir=str(target.parent))
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(tmp_fd, "wb") as f:
                f.write(data)
            tmp_path.replace(target)
        except Exception as exc:
            tmp_path.unlink(missing_ok=True)
            raise StorageError(f"Failed saving local asset: {exc}") from exc

        return StoredObject(
            storage_key=storage_key,
            provider=self.provider_name,
            size_bytes=len(data),
            sha256=compute_sha256_bytes(data),
        )

    def save_file(self, storage_key: str, source_file: Path) -> StoredObject:
        if not source_file.is_file():
            raise StorageError("Source file does not exist.")
        size = source_file.stat().st_size
        if size > self.max_asset_bytes:
            raise StorageError(f"Asset exceeds max allowed size ({self.max_asset_bytes} bytes).")

        target = self._safe_target(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)

        tmp_fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", dir=str(target.parent))
        os.close(tmp_fd)
        tmp_path = Path(tmp_name)
        try:
            shutil.copyfile(source_file, tmp_path)
            tmp_path.replace(target)
        except Exception as exc:
            tmp_path.unlink(missing_ok=True)
            raise StorageError(f"Failed storing local file: {exc}") from exc

        return StoredObject(
            storage_key=storage_key,
            provider=self.provider_name,
            size_bytes=size,
            sha256=compute_sha256_file(target),
        )

    def read_bytes(self, storage_key: str) -> bytes:
        target = self._safe_target(storage_key)
        if not target.is_file():
            raise StorageError(f"Asset not found: {storage_key}")
        return target.read_bytes()

    def download_to_path(self, storage_key: str, dest_path: Path) -> Path:
        target = self._safe_target(storage_key)
        if not target.is_file():
            raise StorageError(f"Asset not found: {storage_key}")
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(target, dest_path)
        return dest_path

    def exists(self, storage_key: str) -> bool:
        try:
            return self._safe_target(storage_key).is_file()
        except StorageError:
            return False

    def delete(self, storage_key: str) -> bool:
        target = self._safe_target(storage_key)
        if target.is_file():
            target.unlink()
            return True
        return False
