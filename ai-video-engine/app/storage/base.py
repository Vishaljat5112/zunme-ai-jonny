from __future__ import annotations

import hashlib
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from app.config import Settings


@dataclass(frozen=True)
class StoredObject:
    """Internal storage result (never expose raw host paths in public APIs)."""

    storage_key: str
    provider: str
    size_bytes: int
    sha256: str


class StorageError(RuntimeError):
    """Raised when storage initialization, upload, or retrieval fails."""


class StorageBackend(ABC):
    provider_name: str

    @abstractmethod
    def health_check(self) -> tuple[bool, Optional[str]]:
        ...

    @abstractmethod
    def save_bytes(self, storage_key: str, data: bytes) -> StoredObject:
        ...

    @abstractmethod
    def save_file(self, storage_key: str, source_file: Path) -> StoredObject:
        ...

    @abstractmethod
    def read_bytes(self, storage_key: str) -> bytes:
        ...

    @abstractmethod
    def download_to_path(self, storage_key: str, dest_path: Path) -> Path:
        ...

    @abstractmethod
    def exists(self, storage_key: str) -> bool:
        ...

    @abstractmethod
    def delete(self, storage_key: str) -> bool:
        ...


def compute_sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compute_sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def build_unique_storage_key(prefix: str, filename: str) -> str:
    import uuid

    clean_prefix = prefix.strip("/").replace("..", "")
    ext = Path(filename).suffix.lower() or ".bin"
    return f"{clean_prefix}/{uuid.uuid4().hex}{ext}"


def get_storage_backend(settings: Settings) -> StorageBackend:
    from app.storage.local_storage import LocalStorageBackend
    from app.storage.minio_storage import MinioStorageBackend

    if settings.video_storage_provider == "minio":
        return MinioStorageBackend(settings)
    return LocalStorageBackend(settings.resolved_storage_path(), max_asset_mb=settings.video_max_asset_mb)
