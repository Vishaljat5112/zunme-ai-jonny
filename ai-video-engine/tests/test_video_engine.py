from __future__ import annotations

import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.main import create_app
from app.processing.ffmpeg_pipeline import FFmpegPipeline
from app.storage.local_storage import LocalStorageBackend
from app.utils.validation import ValidationError, resolve_safe_path


def _make_settings(tmp_path: Path, internal_key: str = "test-super-secret-internal-key-123456") -> Settings:
    return Settings(
        _env_file=None,
        video_engine_internal_key=internal_key,
        video_storage_provider="local",
        video_storage_path=str(tmp_path / "storage"),
        model_cache_dir=str(tmp_path / "models"),
        redis_url="redis://127.0.0.1:6399/0",  # Unused closed port unless local Redis exists
    )


def _sample_png_bytes(width: int = 256, height: int = 256) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=(110, 86, 207))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_internal_auth_enforcement(tmp_path: Path):
    settings = _make_settings(tmp_path)
    app = create_app(settings_override=settings)

    with TestClient(app) as client:
        # /health is accessible and accurately reports degraded state without GPU/Redis/FFmpeg
        r_health = client.get("/health")
        assert r_health.status_code == 200
        body = r_health.json()
        assert body["service"] == "zunme-video-ai-engine"
        assert body["storage_provider"] == "local"
        assert body["storage_ready"] is True
        assert body["status"] in ("healthy", "degraded")

        # Unauthorized requests to protected endpoints must be rejected (401)
        assert client.get("/health/gpu").status_code == 401
        assert client.get("/health/models").status_code == 401
        assert client.post("/v1/jobs/t2v", json={"prompt": "test prompt"}).status_code == 401
        assert client.get("/health/gpu", headers={"X-Internal-Key": "wrong-key"}).status_code == 401

        # Authorized requests succeed
        headers = {"X-Internal-Key": settings.video_engine_internal_key}
        r_gpu = client.get("/health/gpu", headers=headers)
        assert r_gpu.status_code == 200
        gpu_data = r_gpu.json()
        assert "cuda_available" in gpu_data
        assert "devices" in gpu_data

        r_models = client.get("/health/models", headers=headers)
        assert r_models.status_code == 200
        models = {m["key"]: m for m in r_models.json()["models"]}
        assert "wan-t2v-1.3b" in models
        assert "wan-i2v-14b-480p" in models
        assert models["hunyuan-t2v"]["status"] in ("unconfigured", "unavailable")


def test_fail_closed_when_internal_key_unconfigured(tmp_path: Path):
    settings = _make_settings(tmp_path, internal_key="")
    app = create_app(settings_override=settings)
    with TestClient(app) as client:
        r = client.get("/health/gpu", headers={"X-Internal-Key": "anything"})
        assert r.status_code == 503


def test_invalid_t2v_and_i2v_payloads_rejected(tmp_path: Path):
    settings = _make_settings(tmp_path)
    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}

    with TestClient(app) as client:
        # Prompt too short
        r1 = client.post("/v1/jobs/t2v", headers=headers, json={"prompt": "hi"})
        assert r1.status_code == 422

        # Unsupported 720p on wan-t2v-1.3b
        r2 = client.post(
            "/v1/jobs/t2v",
            headers=headers,
            json={"prompt": "A cinematic drone shot over mountains", "model": "wan-t2v-1.3b", "resolution": "720p"},
        )
        assert r2.status_code == 422

        # Unsupported I2V mismatch
        r3 = client.post(
            "/v1/jobs/i2v",
            headers=headers,
            json={
                "prompt": "Make the fox wave",
                "source_image_key": "sources/images/missing.png",
                "model": "wan-i2v-14b-480p",
                "resolution": "720p",
            },
        )
        assert r3.status_code == 422

        # Missing source image returns 404 (not fake generation)
        r4 = client.post(
            "/v1/jobs/i2v",
            headers=headers,
            json={
                "prompt": "Make the fox wave",
                "source_image_key": "sources/images/does_not_exist.png",
                "model": "wan-i2v-14b-480p",
                "resolution": "480p",
            },
        )
        assert r4.status_code == 404


def test_local_storage_upload_retrieval_and_traversal_defense(tmp_path: Path):
    settings = _make_settings(tmp_path)
    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}

    # Direct path traversal check
    try:
        resolve_safe_path(tmp_path / "storage", "../etc/passwd")
        assert False, "Expected ValidationError on traversal key"
    except ValidationError:
        pass

    with TestClient(app) as client:
        png = _sample_png_bytes(320, 240)
        up = client.post(
            "/v1/storage/source-images",
            headers=headers,
            files={"file": ("frame.png", png, "image/png")},
        )
        assert up.status_code == 201
        asset = up.json()
        assert asset["provider"] == "local"
        assert asset["metadata"]["width"] == 320
        assert asset["metadata"]["height"] == 240

        # Retrieve uploaded asset cleanly
        dl = client.get(f"/v1/storage/assets/{asset['storage_key']}", headers=headers)
        assert dl.status_code == 200
        assert dl.content == png

        # Reject corrupted image upload
        bad_up = client.post(
            "/v1/storage/source-images",
            headers=headers,
            files={"file": ("evil.png", b"not-an-image", "image/png")},
        )
        assert bad_up.status_code == 400

        # Traversal attempt via API rejected
        trav = client.get("/v1/storage/assets/..%2F..%2Fetc%2Fpasswd", headers=headers)
        assert trav.status_code == 400

    # LocalStorageBackend cleanup test
    backend = LocalStorageBackend(tmp_path / "storage")
    assert backend.exists(asset["storage_key"]) is True
    assert backend.delete(asset["storage_key"]) is True
    assert backend.exists(asset["storage_key"]) is False


def test_honest_503_without_gpu_or_redis(tmp_path: Path):
    settings = _make_settings(tmp_path)
    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}

    with TestClient(app) as client:
        # Without GPU/Redis, T2V must return 503 (never fake success or simulated job)
        r_t2v = client.post(
            "/v1/jobs/t2v",
            headers=headers,
            json={"prompt": "A golden retriever running on a sunny beach"},
        )
        assert r_t2v.status_code == 503

        # Job status lookup without Redis returns 503
        r_job = client.get("/v1/jobs/vjob_nonexistent", headers=headers)
        assert r_job.status_code == 503


def test_ffmpeg_availability_probe():
    ff = FFmpegPipeline(ffmpeg_path="ffmpeg", ffprobe_path="ffprobe")
    status_info = ff.check_availability()
    assert "ffmpeg_available" in status_info
    assert "ffprobe_available" in status_info


def test_storage_upload_and_delete_roundtrip(tmp_path: Path):
    settings = _make_settings(tmp_path)
    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}

    with TestClient(app) as client:
        # Unauthenticated upload must fail with 401
        r_unauth = client.post(
            "/v1/storage/upload",
            files={"file": ("clip.mp4", b"fake-mp4-stream-payload", "video/mp4")},
        )
        assert r_unauth.status_code == 401

        # Unsupported extension must fail with 400
        r_bad = client.post(
            "/v1/storage/upload",
            headers=headers,
            files={"file": ("script.sh", b"echo nope", "text/plain")},
        )
        assert r_bad.status_code == 400

        # Valid video upload + delete round-trip
        r_up = client.post(
            "/v1/storage/upload",
            headers=headers,
            files={"file": ("clip.mp4", b"\x00\x00\x00\x18ftypmp42", "video/mp4")},
            data={"prefix": "uploads/videos"},
        )
        assert r_up.status_code == 201
        asset = r_up.json()
        assert asset["provider"] == "local"
        assert asset["storage_key"].startswith("uploads/videos/")
        assert asset["size_bytes"] == 12

        backend = LocalStorageBackend(tmp_path / "storage")
        assert backend.exists(asset["storage_key"]) is True

        r_del = client.delete(f"/v1/storage/assets/{asset['storage_key']}", headers=headers)
        assert r_del.status_code == 200
        assert r_del.json()["deleted"] is True
        assert backend.exists(asset["storage_key"]) is False


def test_export_endpoint_auth_and_honest_503_without_ffmpeg(tmp_path: Path):
    from app.utils.validation import resolve_dimensions

    assert resolve_dimensions("1080p", "16:9") == (1920, 1080)
    assert resolve_dimensions("1080p", "9:16") == (1080, 1920)
    assert resolve_dimensions("1080p", "1:1") == (1080, 1080)

    settings = Settings(
        _env_file=None,
        video_engine_internal_key="test-super-secret-internal-key-123456",
        video_storage_provider="local",
        video_storage_path=str(tmp_path / "storage"),
        model_cache_dir=str(tmp_path / "models"),
        redis_url="redis://127.0.0.1:6399/0",
        ffmpeg_path="nonexistent-ffmpeg-binary",
        ffprobe_path="nonexistent-ffprobe-binary",
    )
    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}

    with TestClient(app) as client:
        r_unauth = client.post("/v1/process/export", data={"resolution": "720p"})
        assert r_unauth.status_code == 401

        r_export = client.post(
            "/v1/process/export",
            headers=headers,
            data={"resolution": "1080p", "aspect_ratio": "16:9", "fps": "24"},
        )
        assert r_export.status_code == 503
        assert "FFmpeg" in r_export.json()["detail"]


def test_real_ffmpeg_encode_thumbnail_and_export_endpoint(tmp_path: Path):
    import shutil
    import pytest

    ffmpeg_bin = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
    ffprobe_bin = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"
    if not Path(ffmpeg_bin).exists() or not Path(ffprobe_bin).exists():
        pytest.skip("FFmpeg/FFprobe binaries unavailable on host")

    settings = Settings(
        _env_file=None,
        video_engine_internal_key="test-super-secret-internal-key-123456",
        video_storage_provider="local",
        video_storage_path=str(tmp_path / "storage"),
        model_cache_dir=str(tmp_path / "models"),
        redis_url="redis://127.0.0.1:6399/0",
        ffmpeg_path=ffmpeg_bin,
        ffprobe_path=ffprobe_bin,
    )
    ff = FFmpegPipeline(ffmpeg_path=ffmpeg_bin, ffprobe_path=ffprobe_bin)
    frames = [Image.new("RGB", (320, 240), color=(i * 10 % 255, 86, 207)) for i in range(16)]
    encoded_mp4 = tmp_path / "source.mp4"
    ff.encode_frames_to_mp4(frames, encoded_mp4, fps=16)
    meta = ff.validate_video(encoded_mp4, expected_width=320, expected_height=240)
    assert meta.width == 320
    assert meta.height == 240
    assert meta.duration_seconds > 0.5

    thumb = tmp_path / "thumb.jpg"
    ff.extract_thumbnail(encoded_mp4, thumb, timestamp_seconds=0.1)
    assert thumb.exists() and thumb.stat().st_size > 100

    app = create_app(settings_override=settings)
    headers = {"X-Internal-Key": settings.video_engine_internal_key}
    with TestClient(app) as client:
        r_exp = client.post(
            "/v1/process/export",
            headers=headers,
            files={"file": ("source.mp4", encoded_mp4.read_bytes(), "video/mp4")},
            data={
                "trim_start_sec": "0.1",
                "trim_end_sec": "0.8",
                "resolution": "480p",
                "aspect_ratio": "16:9",
                "fps": "24",
            },
        )
        assert r_exp.status_code == 200
        out_ref = r_exp.json()
        assert out_ref["size_bytes"] > 1000
        assert out_ref["metadata"]["width"] == 832
        assert out_ref["metadata"]["height"] == 480


def test_real_redis_fifo_cancel_and_crash_recovery(tmp_path: Path):
    import pytest
    import redis
    from app.queue.worker import PROCESSING_SET_KEY, QUEUE_KEY, VideoJobManager
    from app.runners.registry import ModelRegistry

    redis_url = "redis://127.0.0.1:6379/15"
    try:
        r = redis.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=1)
        r.ping()
    except Exception:
        pytest.skip("Local Redis unavailable on 127.0.0.1:6379")

    r.flushdb()
    try:
        settings = Settings(
            _env_file=None,
            video_engine_internal_key="test-super-secret-internal-key-123456",
            video_storage_provider="local",
            video_storage_path=str(tmp_path / "storage"),
            model_cache_dir=str(tmp_path / "models"),
            redis_url=redis_url,
            ffmpeg_path="ffmpeg",
            ffprobe_path="ffprobe",
        )
        mgr = VideoJobManager(
            settings=settings,
            storage=LocalStorageBackend(tmp_path / "storage"),
            ffmpeg=FFmpegPipeline(),
            registry=ModelRegistry(settings),
        )
        ok, err = mgr.check_redis_health()
        assert ok is True and err is None

        # Simulate FIFO enqueue without running GPU worker thread
        j1 = mgr.enqueue_job(job_type="t2v", model="wan-t2v-1.3b", params={"prompt": "first job"})
        j2 = mgr.enqueue_job(job_type="t2v", model="wan-t2v-1.3b", params={"prompt": "second job"})
        # Cleanly stop immediately so worker thread doesn't consume GPU-less items mid-assertion
        mgr.stop_workers()

        fetched1 = mgr.get_job(j1.job_id)
        assert fetched1 is not None
        assert fetched1.job_id == j1.job_id

        # Test cancellation on queued job
        cancelled = mgr.cancel_job(j2.job_id)
        assert cancelled is not None
        assert cancelled.status == "cancelled"

        # Simulate crashed mid-processing job & verify recover_interrupted_jobs() re-queues cleanly
        mgr._update_job(j1.job_id, status="processing", progress=45, status_message="Denoising")
        r.sadd(PROCESSING_SET_KEY, j1.job_id)
        recovered_count = mgr.recover_interrupted_jobs()
        assert recovered_count == 1
        rec_job = mgr.get_job(j1.job_id)
        assert rec_job is not None and rec_job.status == "queued"
        assert r.lindex(QUEUE_KEY, -1) == j1.job_id
    finally:
        r.flushdb()
