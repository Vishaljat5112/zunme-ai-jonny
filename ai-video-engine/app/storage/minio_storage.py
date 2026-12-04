from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Optional

from app.config import Settings
from app.storage.base import (
    StorageBackend,
    StorageError,
    StoredObject,
    compute_sha256_bytes,
    compute_sha256_file,
)
from app.utils.validation import ValidationError, validate_storage_key


class MinioStorageBackend(StorageBackend):
    """MinIO / S3-compatible object storage adapter for distributed GPU workers."""

    provider_name = "minio"

    def __init__(self, settings: Settings) -> None:
        self.endpoint = (settings.minio_endpoint or "").strip()
        self.bucket = (settings.minio_bucket or "zunme-video-assets").strip()
        self.access_key = (settings.minio_access_key or "").strip()
        self.secret_key = (settings.minio_secret_key or "").strip()
        self.secure = settings.minio_secure
        self.max_asset_bytes = settings.video_max_asset_mb * 1024 * 1024
        self._client = None

    def _get_client(self):
        if not self.endpoint or not self.access_key or not self.secret_key:
            raise StorageError(
                "MinIO is not configured. Set MINIO_ENDPOINT, MINIO_ACCESS_KEY, and MINIO_SECRET_KEY."
            )
        if self._client is None:
            try:
                from minio import Minio
            except ImportError as exc:
                raise StorageError("minio Python SDK is not installed.") from exc
            self._client = Minio(
                self.endpoint,
                access_key=self.access_key,
                secret_key=self.secret_key,
                secure=self.secure,
            )
        return self._client

    def _validate_key(self, storage_key: str) -> str:
        try:
            return validate_storage_key(storage_key)
        except ValidationError as exc:
            raise StorageError(str(exc)) from exc

    def health_check(self) -> tuple[bool, Optional[str]]:
        try:
            client = self._get_client()
            if not client.bucket_exists(self.bucket):
                return False, f"MinIO bucket '{self.bucket}' does not exist."
            return True, None
        except Exception as exc:
            return False, str(exc)

    def _ensure_bucket(self, client) -> None:
        if not client.bucket_exists(self.bucket):
            client.make_bucket(self.bucket)

    def save_bytes(self, storage_key: str, data: bytes) -> StoredObject:
        key = self._validate_key(storage_key)
        if len(data) > self.max_asset_bytes:
            raise StorageError(f"Asset exceeds max allowed size ({self.max_asset_bytes} bytes).")
        client = self._get_client()
        try:
            self._ensure_bucket(client)
            client.put_object(self.bucket, key, BytesIO(data), length=len(data))
        except Exception as exc:
            raise StorageError(f"MinIO upload failed: {exc}") from exc

        return StoredObject(
            storage_key=key,
            provider=self.provider_name,
            size_bytes=len(data),
            sha256=compute_sha256_bytes(data),
        )

    def save_file(self, storage_key: str, source_file: Path) -> StoredObject:
        key = self._validate_key(storage_key)
        if not source_file.is_file():
            raise StorageError("Source file does not exist.")
        size = source_file.stat().st_size
        if size > self.max_asset_bytes:
            raise StorageError(f"Asset exceeds max allowed size ({self.max_asset_bytes} bytes).")
        client = self._get_client()
        try:
            self._ensure_bucket(client)
            client.fput_object(self.bucket, key, str(source_file))
        except Exception as exc:
            raise StorageError(f"MinIO file upload failed: {exc}") from exc

        return StoredObject(
            storage_key=key,
            provider=self.provider_name,
            size_bytes=size,
            sha256=compute_sha256_file(source_file),
        )

    def read_bytes(self, storage_key: str) -> bytes:
        key = self._validate_key(storage_key)
        client = self._get_client()
        resp = None
        try:
            resp = client.get_object(self.bucket, key)
            return resp.read()
        except Exception as exc:
            raise StorageError(f"MinIO read failed for '{key}': {exc}") from exc
        finally:
            if resp is not None:
                resp.close()
                resp.release_conn()

    def download_to_path(self, storage_key: str, dest_path: Path) -> Path:
        key = self._validate_key(storage_key)
        client = self._get_client()
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            client.fget_object(self.bucket, key, str(dest_path))
            return dest_path
        except Exception as exc:
            dest_path.unlink(missing_ok=True)
            raise StorageError(f"MinIO download failed for '{key}': {exc}") from exc

    def exists(self, storage_key: str) -> bool:
        try:
            key = self._validate_key(storage_key)
            client = self._get_client()
            client.stat_object(self.bucket, key)
            return True
        except Exception:
            return False

    def delete(self, storage_key: str) -> bool:
        key = self._validate_key(storage_key)
        client = self._get_client()
        try:
            client.remove_object(self.bucket, key)
            return True
        except Exception:
            return False
