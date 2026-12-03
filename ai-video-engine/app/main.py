from __future__ import annotations

from contextlib import asynccontextmanager
from dataclasses import dataclass

from fastapi import FastAPI

from app.api.routes import router
from app.config import Settings, get_settings
from app.processing.ffmpeg_pipeline import FFmpegPipeline
from app.queue.worker import VideoJobManager
from app.runners.registry import ModelRegistry
from app.storage.base import StorageBackend, get_storage_backend
from app.utils.logging import configure_logging


@dataclass
class EngineRuntime:
    settings: Settings
    storage: StorageBackend
    ffmpeg: FFmpegPipeline
    registry: ModelRegistry
    job_manager: VideoJobManager


def build_runtime(settings: Settings) -> EngineRuntime:
    storage = get_storage_backend(settings)
    ffmpeg = FFmpegPipeline(ffmpeg_path=settings.ffmpeg_path, ffprobe_path=settings.ffprobe_path)
    registry = ModelRegistry(settings)
    job_manager = VideoJobManager(
        settings=settings,
        storage=storage,
        ffmpeg=ffmpeg,
        registry=registry,
    )
    return EngineRuntime(
        settings=settings,
        storage=storage,
        ffmpeg=ffmpeg,
        registry=registry,
        job_manager=job_manager,
    )


def create_app(settings_override: Settings | None = None) -> FastAPI:
    settings = settings_override or get_settings()
    configure_logging(
        level=settings.video_engine_log_level,
        secrets=[
            settings.video_engine_internal_key,
            settings.minio_secret_key,
        ],
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        runtime = build_runtime(settings)
        app.state.runtime = runtime
        runtime.job_manager.start_workers()
        try:
            yield
        finally:
            runtime.job_manager.stop_workers()

    app = FastAPI(
        title="Zunme AI Self-Hosted Video Engine",
        version="0.1.0",
        description="Internal FastAPI AI Gateway for self-hosted Wan/HunyuanVideo inference and FFmpeg processing.",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.include_router(router)
    return app


app = create_app()
