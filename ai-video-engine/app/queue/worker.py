from __future__ import annotations

import json
import logging
import tempfile
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

import redis

from app.config import Settings
from app.processing.ffmpeg_pipeline import FFmpegPipeline
from app.runners.base import JobCancelledError
from app.runners.registry import ModelRegistry
from app.schemas.video import AssetReference, JobResponse
from app.storage.base import StorageBackend, build_unique_storage_key
from app.utils.validation import resolve_dimensions

logger = logging.getLogger(__name__)

QUEUE_KEY = "zunme:video_engine:queue"
PROCESSING_SET_KEY = "zunme:video_engine:processing"
JOB_KEY_PREFIX = "zunme:video_engine:job:"
CANCEL_KEY_PREFIX = "zunme:video_engine:cancel:"
JOB_TTL_SECONDS = 86400 * 7  # 7 days


class RedisUnavailableError(RuntimeError):
    """Raised when Redis queue is required but not reachable."""


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class VideoJobManager:
    """Redis-backed async GPU worker + job state manager (concurrency 1 per GPU by default)."""

    def __init__(
        self,
        settings: Settings,
        storage: StorageBackend,
        ffmpeg: FFmpegPipeline,
        registry: ModelRegistry,
    ) -> None:
        self.settings = settings
        self.storage = storage
        self.ffmpeg = ffmpeg
        self.registry = registry

        self._redis: Optional[redis.Redis] = None
        self._worker_threads: list[threading.Thread] = []
        self._stop_event = threading.Event()

    def _get_redis(self) -> redis.Redis:
        if not (self.settings.redis_url or "").strip():
            raise RedisUnavailableError("REDIS_URL is not configured.")
        if self._redis is None:
            self._redis = redis.Redis.from_url(
                self.settings.redis_url,
                decode_responses=True,
                socket_connect_timeout=2,
                socket_timeout=5,
            )
        return self._redis

    def check_redis_health(self) -> tuple[bool, Optional[str]]:
        try:
            client = self._get_redis()
            client.ping()
            return True, None
        except Exception as exc:
            return False, str(exc)

    def recover_interrupted_jobs(self) -> int:
        """Recover any job left in 'processing' if the previous worker crashed or restarted."""
        client = self._get_redis()
        recovered = 0
        interrupted_ids = list(client.smembers(PROCESSING_SET_KEY) or [])
        for job_id in interrupted_ids:
            client.srem(PROCESSING_SET_KEY, job_id)
            raw = client.get(f"{JOB_KEY_PREFIX}{job_id}")
            if not raw:
                continue
            record = json.loads(raw)
            if record.get("status") != "processing":
                continue
            retry_count = int(record.get("recovery_count") or 0)
            if retry_count < 1:
                record["recovery_count"] = retry_count + 1
                record["status"] = "queued"
                record["progress"] = 0
                record["status_message"] = "Re-queued automatically after worker restart"
                record["updated_at"] = _utc_now()
                self._save_job_record(record)
                client.rpush(QUEUE_KEY, job_id)
            else:
                record["status"] = "failed"
                record["status_message"] = "Video generation interrupted after worker restart"
                record["error"] = "Worker restarted repeatedly while processing this job."
                record["updated_at"] = _utc_now()
                record["completed_at"] = record["updated_at"]
                self._save_job_record(record)
            recovered += 1
        if recovered:
            logger.warning("Recovered %d interrupted video job(s) from prior worker run.", recovered)
        return recovered

    def start_workers(self) -> bool:
        """Start background GPU worker threads only if Redis is reachable."""
        ok, err = self.check_redis_health()
        if not ok:
            logger.warning("Redis unavailable (%s); GPU worker threads not started.", err)
            return False

        self.recover_interrupted_jobs()

        if any(t.is_alive() for t in self._worker_threads):
            return True

        self._stop_event.clear()
        self._worker_threads = []
        for idx in range(self.settings.video_gpu_concurrency):
            thread = threading.Thread(
                target=self._worker_loop,
                name=f"gpu-video-worker-{idx}",
                daemon=True,
            )
            thread.start()
            self._worker_threads.append(thread)
        logger.info("Started %d Redis video worker thread(s).", len(self._worker_threads))
        return True

    def stop_workers(self) -> None:
        self._stop_event.set()
        for t in self._worker_threads:
            t.join(timeout=3.0)
        self._worker_threads = []
        self.registry.unload_all()
        if self._redis is not None:
            try:
                self._redis.close()
            except Exception:
                pass
            self._redis = None

    def is_worker_running(self) -> bool:
        return any(t.is_alive() for t in self._worker_threads)

    def _save_job_record(self, record: Dict[str, Any]) -> None:
        client = self._get_redis()
        key = f"{JOB_KEY_PREFIX}{record['job_id']}"
        client.set(key, json.dumps(record), ex=JOB_TTL_SECONDS)

    def get_job(self, job_id: str) -> Optional[JobResponse]:
        ok, err = self.check_redis_health()
        if not ok:
            raise RedisUnavailableError(f"Redis job store is unavailable: {err}")
        raw = self._get_redis().get(f"{JOB_KEY_PREFIX}{job_id}")
        if not raw:
            return None
        return JobResponse(**json.loads(raw))

    def enqueue_job(self, *, job_type: str, model: str, params: Dict[str, Any]) -> JobResponse:
        ok, err = self.check_redis_health()
        if not ok:
            raise RedisUnavailableError(
                f"Redis job queue is unavailable ({err}). Cannot enqueue async GPU job."
            )

        # Ensure workers are running if Redis came online after app boot
        if not self.is_worker_running():
            self.start_workers()

        now = _utc_now()
        job_id = f"vjob_{uuid.uuid4().hex[:16]}"
        record: Dict[str, Any] = {
            "job_id": job_id,
            "job_type": job_type,
            "model": model,
            "status": "queued",
            "progress": 0,
            "status_message": "Queued for GPU worker",
            "output_asset": None,
            "error": None,
            "created_at": now,
            "updated_at": now,
            "completed_at": None,
            "params": params,
        }
        self._save_job_record(record)
        self._get_redis().rpush(QUEUE_KEY, job_id)
        return JobResponse(**record)

    def cancel_job(self, job_id: str) -> Optional[JobResponse]:
        job = self.get_job(job_id)
        if not job:
            return None
        if job.status in ("completed", "failed", "cancelled"):
            return job

        client = self._get_redis()
        client.set(f"{CANCEL_KEY_PREFIX}{job_id}", "1", ex=JOB_TTL_SECONDS)

        if job.status == "queued":
            client.lrem(QUEUE_KEY, 0, job_id)
            record = job.model_dump()
            record["status"] = "cancelled"
            record["status_message"] = "Cancelled before GPU execution"
            record["updated_at"] = _utc_now()
            record["completed_at"] = record["updated_at"]
            self._save_job_record(record)
            return JobResponse(**record)

        record = job.model_dump()
        record["status_message"] = "Cancellation requested"
        record["updated_at"] = _utc_now()
        self._save_job_record(record)
        return JobResponse(**record)

    def _is_cancelled(self, job_id: str) -> bool:
        try:
            return bool(self._get_redis().exists(f"{CANCEL_KEY_PREFIX}{job_id}"))
        except Exception:
            return False

    def _update_job(self, job_id: str, **updates: Any) -> None:
        raw = self._get_redis().get(f"{JOB_KEY_PREFIX}{job_id}")
        if not raw:
            return
        record = json.loads(raw)
        record.update(updates)
        record["updated_at"] = _utc_now()
        self._save_job_record(record)

    def _worker_loop(self) -> None:
        logger.info("GPU video worker loop listening on %s", QUEUE_KEY)
        while not self._stop_event.is_set():
            try:
                client = self._get_redis()
                item = client.blpop(QUEUE_KEY, timeout=2)
                if not item:
                    continue
                _, job_id = item
                self._process_job(job_id)
            except Exception as exc:
                if not self._stop_event.is_set():
                    logger.error("Worker loop error: %s", exc)
                    time.sleep(2.0)

    def _process_job(self, job_id: str) -> None:
        raw = self._get_redis().get(f"{JOB_KEY_PREFIX}{job_id}")
        if not raw:
            return
        record = json.loads(raw)
        if self._is_cancelled(job_id):
            self._update_job(
                job_id,
                status="cancelled",
                status_message="Cancelled before processing",
                completed_at=_utc_now(),
            )
            return

        params = record.get("params") or {}
        model_key = record["model"]
        job_type = record["job_type"]
        client = self._get_redis()
        client.sadd(PROCESSING_SET_KEY, job_id)

        self._update_job(job_id, status="processing", progress=5, status_message=f"Preparing model {model_key}")

        def _on_progress(pct: int, msg: str) -> None:
            self._update_job(job_id, progress=pct, status_message=msg)

        try:
            runner = self.registry.prepare_runner_exclusively(model_key)
            fps = int(params.get("fps", 16))
            duration_sec = int(params.get("duration_seconds", 3))
            # Wan requires 4*k + 1 frames (e.g., 49 for ~3s @16fps, 81 for ~5s @16fps)
            raw_frames = duration_sec * fps
            num_frames = max(17, ((raw_frames - 1) // 4) * 4 + 1)

            aspect_ratio = params.get("aspect_ratio", "16:9")
            resolution = params.get("resolution", "480p")
            width, height = resolve_dimensions(resolution, aspect_ratio)

            with tempfile.TemporaryDirectory(prefix=f"zunme_job_{job_id}_") as tmp_dir:
                tmp_root = Path(tmp_dir)

                if job_type == "t2v":
                    gen_out = runner.run_t2v(
                        prompt=params["prompt"],
                        negative_prompt=params.get("negative_prompt"),
                        width=width,
                        height=height,
                        num_frames=num_frames,
                        num_inference_steps=int(params.get("num_inference_steps", 30)),
                        guidance_scale=float(params.get("guidance_scale", 5.0)),
                        seed=params.get("seed"),
                        on_progress=_on_progress,
                        is_cancelled=lambda: self._is_cancelled(job_id),
                    )
                else:
                    src_key = params["source_image_key"]
                    local_img = tmp_root / f"source{Path(src_key).suffix or '.png'}"
                    self.storage.download_to_path(src_key, local_img)
                    gen_out = runner.run_i2v(
                        prompt=params["prompt"],
                        negative_prompt=params.get("negative_prompt"),
                        source_image_path=local_img,
                        width=width,
                        height=height,
                        num_frames=num_frames,
                        num_inference_steps=int(params.get("num_inference_steps", 30)),
                        guidance_scale=float(params.get("guidance_scale", 5.0)),
                        seed=params.get("seed"),
                        on_progress=_on_progress,
                        is_cancelled=lambda: self._is_cancelled(job_id),
                    )

                self._update_job(job_id, progress=92, status_message="Encoding MP4 & extracting thumbnail via FFmpeg")
                mp4_path = tmp_root / f"{job_id}.mp4"
                if gen_out.frames:
                    self.ffmpeg.encode_frames_to_mp4(gen_out.frames, mp4_path, fps=fps)
                elif gen_out.video_path:
                    self.ffmpeg.transcode_to_mp4(gen_out.video_path, mp4_path, fps=fps, target_size=(width, height))
                else:
                    raise RuntimeError("Runner completed without producing frames or video file.")

                meta = self.ffmpeg.validate_video(mp4_path, expected_width=width, expected_height=height)
                thumb_path = tmp_root / f"{job_id}.jpg"
                self.ffmpeg.extract_thumbnail(mp4_path, thumb_path, timestamp_seconds=0.2)

                video_key = build_unique_storage_key("generated/videos", f"{job_id}.mp4")
                thumb_key = build_unique_storage_key("generated/thumbnails", f"{job_id}.jpg")

                stored_video = self.storage.save_file(video_key, mp4_path)
                stored_thumb = self.storage.save_file(thumb_key, thumb_path)

                asset_ref = AssetReference(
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
                        "seed": gen_out.seed_used,
                        "model_id": gen_out.model_id,
                    },
                )

                self._update_job(
                    job_id,
                    status="completed",
                    progress=100,
                    status_message="Video generation completed",
                    output_asset=asset_ref.model_dump(),
                    completed_at=_utc_now(),
                )
        except JobCancelledError as exc:
            self._update_job(
                job_id,
                status="cancelled",
                status_message=str(exc),
                completed_at=_utc_now(),
            )
        except Exception as exc:
            logger.exception("Video job %s failed", job_id)
            self._update_job(
                job_id,
                status="failed",
                status_message="Video generation failed",
                error=str(exc),
                completed_at=_utc_now(),
            )
        finally:
            try:
                self._get_redis().srem(PROCESSING_SET_KEY, job_id)
            except Exception:
                pass
