from __future__ import annotations

import mimetypes
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import Response

from app.processing.ffmpeg_pipeline import FFmpegError
from app.queue.worker import RedisUnavailableError, VideoJobManager
from app.runners.base import probe_gpu_environment
from app.schemas.video import (
    AssetReference,
    GpuDeviceInfo,
    GpuHealthResponse,
    HealthResponse,
    I2VJobRequest,
    JobResponse,
    ModelsHealthResponse,
    T2VJobRequest,
)
from app.security.auth import verify_internal_key
from app.storage.base import StorageError, build_unique_storage_key, compute_sha256_bytes
from app.utils.validation import (
    ALLOWED_VIDEO_EXTENSIONS,
    ValidationError,
    resolve_dimensions,
    validate_source_image_bytes,
    validate_storage_key,
)

router = APIRouter()


def _get_runtime(request: Request):
    return request.app.state.runtime


@router.get("/health", response_model=HealthResponse, tags=["health"])
def get_health(request: Request) -> HealthResponse:
    rt = _get_runtime(request)
    gpu = probe_gpu_environment()
    redis_ok, redis_err = rt.job_manager.check_redis_health()
    ffmpeg_info = rt.ffmpeg.check_availability()
    storage_ok, storage_err = rt.storage.health_check()

    overall_ok = (
        bool(gpu["cuda_available"])
        and redis_ok
        and rt.job_manager.is_worker_running()
        and ffmpeg_info["ffmpeg_available"]
        and ffmpeg_info["ffprobe_available"]
        and storage_ok
    )

    return HealthResponse(
        status="healthy" if overall_ok else "degraded",
        gpu_available=bool(gpu["cuda_available"]),
        redis_connected=redis_ok,
        worker_running=rt.job_manager.is_worker_running(),
        ffmpeg_available=bool(ffmpeg_info["ffmpeg_available"]),
        ffprobe_available=bool(ffmpeg_info["ffprobe_available"]),
        storage_provider=rt.storage.provider_name,
        storage_ready=storage_ok,
        details={
            "gpu_reason": gpu.get("reason"),
            "redis_error": redis_err,
            "storage_error": storage_err,
            "active_model_in_vram": rt.registry.active_model_key,
        },
    )


@router.get(
    "/health/gpu",
    response_model=GpuHealthResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["health"],
)
def get_gpu_health(request: Request) -> GpuHealthResponse:
    rt = _get_runtime(request)
    gpu = probe_gpu_environment()
    return GpuHealthResponse(
        cuda_available=bool(gpu["cuda_available"]),
        torch_installed=bool(gpu["torch_installed"]),
        torch_version=gpu.get("torch_version"),
        cuda_version=gpu.get("cuda_version"),
        device_count=int(gpu.get("device_count", 0)),
        devices=[GpuDeviceInfo(**d) for d in gpu.get("devices", [])],
        concurrency=rt.settings.video_gpu_concurrency,
        reason=gpu.get("reason"),
    )


@router.get(
    "/health/models",
    response_model=ModelsHealthResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["health"],
)
def get_models_health(request: Request) -> ModelsHealthResponse:
    rt = _get_runtime(request)
    return ModelsHealthResponse(
        active_model_in_vram=rt.registry.active_model_key,
        models=rt.registry.list_statuses(),
    )


def _assert_execution_prerequisites(rt, model_key: str) -> None:
    statuses = {m.key: m for m in rt.registry.list_statuses()}
    model_status = statuses.get(model_key)
    if not model_status:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported model: {model_key}")
    if model_status.status not in ("ready", "loaded"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Model '{model_key}' is {model_status.status}: {model_status.reason or 'GPU/model prerequisites unmet.'}",
        )

    ff = rt.ffmpeg.check_availability()
    if not ff["ffmpeg_available"] or not ff["ffprobe_available"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="FFmpeg and FFprobe binaries are required for video output encoding and validation.",
        )

    storage_ok, storage_err = rt.storage.health_check()
    if not storage_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Video storage backend is not ready: {storage_err}",
        )


@router.post(
    "/v1/jobs/t2v",
    response_model=JobResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_key)],
    tags=["jobs"],
)
def submit_t2v_job(payload: T2VJobRequest, request: Request) -> JobResponse:
    rt = _get_runtime(request)
    _assert_execution_prerequisites(rt, payload.model)
    try:
        return rt.job_manager.enqueue_job(
            job_type="t2v",
            model=payload.model,
            params=payload.model_dump(),
        )
    except RedisUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post(
    "/v1/jobs/i2v",
    response_model=JobResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_key)],
    tags=["jobs"],
)
def submit_i2v_job(payload: I2VJobRequest, request: Request) -> JobResponse:
    rt = _get_runtime(request)
    try:
        safe_key = validate_storage_key(payload.source_image_key)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not rt.storage.exists(safe_key):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source image '{safe_key}' does not exist in configured storage.",
        )

    try:
        img_bytes = rt.storage.read_bytes(safe_key)
        validate_source_image_bytes(img_bytes, max_size_mb=rt.settings.video_max_source_image_mb)
    except (ValidationError, StorageError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    _assert_execution_prerequisites(rt, payload.model)

    params = payload.model_dump()
    params["source_image_key"] = safe_key
    params["aspect_ratio"] = "16:9"
    try:
        return rt.job_manager.enqueue_job(
            job_type="i2v",
            model=payload.model,
            params=params,
        )
    except RedisUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get(
    "/v1/jobs/{job_id}",
    response_model=JobResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["jobs"],
)
def get_job_status(job_id: str, request: Request) -> JobResponse:
    rt = _get_runtime(request)
    try:
        job = rt.job_manager.get_job(job_id)
    except RedisUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video job not found.")
    return job


@router.post(
    "/v1/jobs/{job_id}/cancel",
    response_model=JobResponse,
    dependencies=[Depends(verify_internal_key)],
    tags=["jobs"],
)
def cancel_job(job_id: str, request: Request) -> JobResponse:
    rt = _get_runtime(request)
    try:
        job = rt.job_manager.cancel_job(job_id)
    except RedisUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video job not found.")
    return job


@router.post(
    "/v1/storage/source-images",
    response_model=AssetReference,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_internal_key)],
    tags=["storage"],
)
async def upload_source_image(request: Request, file: UploadFile = File(...)) -> AssetReference:
    rt = _get_runtime(request)
    raw = await file.read()
    try:
        width, height, fmt = validate_source_image_bytes(
            raw, max_size_mb=rt.settings.video_max_source_image_mb
        )
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    ext = ".png" if fmt == "PNG" else (".webp" if fmt == "WEBP" else ".jpg")
    storage_key = build_unique_storage_key("sources/images", f"source{ext}")
    try:
        stored = rt.storage.save_bytes(storage_key, raw)
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    mime_type = f"image/{fmt.lower()}"
    return AssetReference(
        storage_key=stored.storage_key,
        provider=stored.provider,  # type: ignore[arg-type]
        mime_type=mime_type,
        size_bytes=stored.size_bytes,
        sha256=stored.sha256,
        metadata={"width": width, "height": height, "format": fmt},
    )


@router.get(
    "/v1/storage/assets/{storage_key:path}",
    dependencies=[Depends(verify_internal_key)],
    tags=["storage"],
)
def download_stored_asset(storage_key: str, request: Request) -> Response:
    rt = _get_runtime(request)
    try:
        safe_key = validate_storage_key(storage_key)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not rt.storage.exists(safe_key):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found.")

    try:
        data = rt.storage.read_bytes(safe_key)
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    guessed_mime, _ = mimetypes.guess_type(Path(safe_key).name)
    media_type = guessed_mime or "application/octet-stream"
    return Response(
        content=data,
        media_type=media_type,
        headers={
            "Cache-Control": "private, max-age=300",
            "X-Asset-Sha256": compute_sha256_bytes(data),
        },
    )


@router.post(
    "/v1/storage/upload",
    response_model=AssetReference,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_internal_key)],
    tags=["storage"],
)
async def upload_generic_video_asset(
    request: Request,
    file: UploadFile = File(...),
    prefix: str = Form(default="uploads/videos"),
) -> AssetReference:
    rt = _get_runtime(request)
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    ext = Path(file.filename or "video.mp4").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported video extension '{ext}'.")
    clean_prefix = prefix.strip("/").replace("..", "") or "uploads/videos"
    storage_key = build_unique_storage_key(clean_prefix, f"asset{ext}")
    try:
        stored = rt.storage.save_bytes(storage_key, raw)
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    guessed_mime, _ = mimetypes.guess_type(f"asset{ext}")
    return AssetReference(
        storage_key=stored.storage_key,
        provider=stored.provider,  # type: ignore[arg-type]
        mime_type=guessed_mime or "video/mp4",
        size_bytes=stored.size_bytes,
        sha256=stored.sha256,
    )


@router.delete(
    "/v1/storage/assets/{storage_key:path}",
    dependencies=[Depends(verify_internal_key)],
    tags=["storage"],
)
def delete_stored_asset(storage_key: str, request: Request):
    rt = _get_runtime(request)
    try:
        safe_key = validate_storage_key(storage_key)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    deleted = rt.storage.delete(safe_key)
    return {"success": True, "deleted": deleted, "storage_key": safe_key}


@router.post(
    "/v1/process/export",
    response_model=AssetReference,
    dependencies=[Depends(verify_internal_key)],
    tags=["processing"],
)
async def process_video_export(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    source_storage_key: Optional[str] = Form(default=None),
    trim_start_sec: float = Form(default=0.0),
    trim_end_sec: Optional[float] = Form(default=None),
    resolution: str = Form(default="480p"),
    aspect_ratio: str = Form(default="16:9"),
    fps: int = Form(default=24),
) -> AssetReference:
    rt = _get_runtime(request)

    ff = rt.ffmpeg.check_availability()
    if not ff["ffmpeg_available"] or not ff["ffprobe_available"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="FFmpeg and FFprobe binaries are unavailable on this worker.",
        )

    if resolution not in ("480p", "720p", "1080p"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported resolution preset.")
    if aspect_ratio not in ("16:9", "9:16", "1:1"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported aspect ratio.")
    if fps not in (16, 24, 30):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported FPS preset (16, 24, or 30).")
    if trim_start_sec < 0 or (trim_end_sec is not None and trim_end_sec <= trim_start_sec):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid trim range.")

    width, height = resolve_dimensions(resolution, aspect_ratio)

    with tempfile.TemporaryDirectory(prefix="zunme_export_") as tmp_dir:
        tmp_root = Path(tmp_dir)
        input_path = tmp_root / "input.mp4"

        if file is not None:
            raw = await file.read()
            if not raw:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Source video upload is empty.")
            input_path.write_bytes(raw)
        elif source_storage_key:
            try:
                safe_key = validate_storage_key(source_storage_key)
                rt.storage.download_to_path(safe_key, input_path)
            except (ValidationError, StorageError) as exc:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either file or source_storage_key is required.",
            )

        output_path = tmp_root / "exported.mp4"
        thumb_path = tmp_root / "thumb.jpg"

        try:
            meta = rt.ffmpeg.process_export(
                input_path=input_path,
                output_path=output_path,
                width=width,
                height=height,
                fps=fps,
                trim_start_sec=trim_start_sec,
                trim_end_sec=trim_end_sec,
            )
            rt.ffmpeg.extract_thumbnail(output_path, thumb_path, timestamp_seconds=0.1)
        except FFmpegError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

        export_key = build_unique_storage_key("exports/videos", "export.mp4")
        thumb_key = build_unique_storage_key("exports/thumbnails", "thumb.jpg")
        try:
            stored_video = rt.storage.save_file(export_key, output_path)
            stored_thumb = rt.storage.save_file(thumb_key, thumb_path)
        except StorageError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

        return AssetReference(
            storage_key=stored_video.storage_key,
            provider=stored_video.provider,  # type: ignore[arg-type]
            mime_type="video/mp4",
            size_bytes=stored_video.size_bytes,
            sha256=stored_video.sha256,
            thumbnail_key=stored_thumb.storage_key,
            metadata={
                "width": meta.width,
                "height": meta.height,
                "fps": meta.fps,
                "duration_seconds": meta.duration_seconds,
                "video_codec": meta.video_codec,
                "audio_codec": meta.audio_codec,
            },
        )
