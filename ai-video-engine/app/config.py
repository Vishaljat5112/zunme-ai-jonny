from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ENGINE_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Environment-driven settings for the self-hosted Video AI Engine."""

    model_config = SettingsConfigDict(
        env_file=str(ENGINE_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # FastAPI Gateway
    video_engine_host: str = Field(default="127.0.0.1")
    video_engine_port: int = Field(default=8100, ge=1, le=65535)
    video_engine_internal_key: str = Field(default="")
    video_engine_log_level: str = Field(default="INFO")

    # Redis & Worker Queue
    redis_url: str = Field(default="redis://127.0.0.1:6379/0")
    video_gpu_concurrency: int = Field(default=1, ge=1, le=4)
    video_job_timeout_seconds: int = Field(default=900, ge=30, le=7200)

    # Model Cache & Checkpoints
    model_cache_dir: str = Field(default=str(ENGINE_ROOT / "models"))

    wan_model_id: str = Field(default="Wan-AI/Wan2.1-T2V-1.3B-Diffusers")
    wan_model_path: str = Field(default="")
    wan_i2v_model_id: str = Field(default="Wan-AI/Wan2.1-I2V-14B-480P-Diffusers")
    wan_i2v_model_path: str = Field(default="")

    hunyuan_enabled: bool = Field(default=False)
    hunyuan_model_id: str = Field(default="hunyuanvideo-community/HunyuanVideo")
    hunyuan_model_path: str = Field(default="")

    # Storage
    video_storage_provider: Literal["local", "minio"] = Field(default="local")
    video_storage_path: str = Field(default=str(ENGINE_ROOT / "storage"))
    video_max_source_image_mb: int = Field(default=20, ge=1, le=100)
    video_max_asset_mb: int = Field(default=500, ge=10, le=2048)

    minio_endpoint: str = Field(default="")
    minio_bucket: str = Field(default="zunme-video-assets")
    minio_access_key: str = Field(default="")
    minio_secret_key: str = Field(default="")
    minio_secure: bool = Field(default=False)

    # FFmpeg / FFprobe
    ffmpeg_path: str = Field(default="ffmpeg")
    ffprobe_path: str = Field(default="ffprobe")

    def resolved_storage_path(self) -> Path:
        p = Path(self.video_storage_path)
        if not p.is_absolute():
            p = (ENGINE_ROOT / p).resolve()
        return p.resolve()

    def resolved_model_cache_dir(self) -> Path:
        p = Path(self.model_cache_dir)
        if not p.is_absolute():
            p = (ENGINE_ROOT / p).resolve()
        return p.resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Cached settings accessor; clear cache in tests when overriding env."""
    return Settings()
