# Zunme AI — Self-Hosted Video AI Engine (`ai-video-engine`)

Internal Python FastAPI AI Gateway and Redis-backed GPU worker for self-hosted video generation in Zunme AI (**MP-02**).

> **Important:** This service is an **internal** backend component accessed only by the Zunme Node.js API (`X-Internal-Key`). Never expose it directly to public browsers.

## Architecture & Responsibilities
- **FastAPI Gateway (`app/main.py`, `app/api/routes.py`)**: Health probes (`/health`, `/health/gpu`, `/health/models`), job submission (`/v1/jobs/t2v`, `/v1/jobs/i2v`), job status/cancellation, and validated asset storage endpoints.
- **Internal Auth (`app/security/auth.py`)**: Constant-time `X-Internal-Key` verification (fail-closed if unconfigured). User auth/RBAC/quotas remain exclusively in the Zunme Node.js backend.
- **Primary Video Runner (`app/runners/wan_runner.py`)**: Wan 2.1 (`WanPipeline` for T2V `1.3B`/`14B`, `WanImageToVideoPipeline` for I2V `14B 480p`/`720p`, Apache-2.0). Single-model-in-VRAM enforcement via `ModelRegistry`.
- **Optional Secondary Runner (`app/runners/hunyuan_runner.py`)**: Tencent HunyuanVideo (`HunyuanVideoPipeline`, disabled by default via `HUNYUAN_ENABLED=false`; requires `>=24 GB` VRAM + commercial license review).
- **Queue & GPU Worker (`app/queue/worker.py`)**: Redis-backed job state & FIFO queue (`concurrency=1` per GPU by default). Refuses async enqueueing honestly (`503`) when Redis is unreachable.
- **FFmpeg Pipeline (`app/processing/ffmpeg_pipeline.py`)**: Safe argument-list `subprocess.run` wrapper for frame-to-MP4 (`libx264` + `yuv420p` + `+faststart`), `ffprobe` metadata validation, and thumbnail extraction.
- **Storage Abstraction (`app/storage/`)**: `LocalStorageBackend` (with strict path-traversal defense) and `MinioStorageBackend` (S3-compatible).

## Hardware & Dependency Requirements
- **Wan 2.1 T2V 1.3B (480p):** NVIDIA CUDA GPU with ~10–12 GB VRAM
- **Wan 2.1 T2V / I2V 14B (480p/720p):** NVIDIA CUDA GPU with >=24 GB VRAM (RTX 4090 / A10G / L4 / A100)
- **HunyuanVideo (Optional 13B):** NVIDIA CUDA GPU with >=24 GB VRAM (quantized/offloaded) or >=48 GB VRAM (BF16), plus Tencent Hunyuan Community License review
- **System Services:** Redis 7+, FFmpeg + FFprobe, and MinIO (for multi-host GPU deployments)

## Local Development Setup (API / Storage / Validation)
```bash
cd ai-video-engine
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and set VIDEO_ENGINE_INTERNAL_KEY (min 16 chars, 32+ recommended)
uvicorn app.main:app --host 127.0.0.1 --port 8100
```

## GPU Worker Host Installation (Linux NVIDIA CUDA)
macOS laptops without NVIDIA CUDA hardware cannot execute Wan 2.1 CUDA inference locally. Deploy `ai-video-engine/` on a Linux host with an NVIDIA GPU (10–12 GB+ VRAM for `Wan2.1-T2V-1.3B-Diffusers`; 24 GB+ VRAM for `Wan2.1-I2V-14B-480P-Diffusers`), Docker + NVIDIA Container Toolkit, or directly via Python 3.11 + CUDA 12.4:

```bash
cd ai-video-engine
export VIDEO_ENGINE_INTERNAL_KEY="<same-secret-as-node-backend>"
docker compose -f docker-compose.gpu.yml up -d --build
```

Then point `ai-jonny-backend/.env` at the GPU worker:
```env
VIDEO_ENGINE_URL=http://<gpu-host-or-private-tunnel>:8100
VIDEO_ENGINE_INTERNAL_KEY=<same-secret>
```

For bare-metal Linux CUDA setup, install the GPU inference dependencies listed in `requirements.txt` (`torch==2.5.1` cu124, `diffusers>=0.33.1` required for `WanPipeline`/`AutoencoderKLWan`, `transformers>=4.49.0`, `accelerate>=1.3.0`, `safetensors>=0.4.5`, `sentencepiece`, `ftfy`, `imageio`, `imageio-ffmpeg`) alongside `ffmpeg`, `ffprobe`, and `redis-server`.

## Running Tests
```bash
pytest -v
```
Note: Tests never mock AI video generation. Inference endpoints return `503 Service Unavailable` with explicit diagnostics when no CUDA GPU, model weights, FFmpeg, or Redis server is available.
