from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class T2VJobRequest(BaseModel):
    """Text-to-Video generation request payload."""

    prompt: str = Field(..., min_length=3, max_length=2000)
    negative_prompt: Optional[str] = Field(default=None, max_length=1000)
    model: Literal["wan-t2v-1.3b", "wan-t2v-14b", "hunyuan-t2v"] = Field(default="wan-t2v-1.3b")
    duration_seconds: Literal[3, 5] = Field(default=3)
    fps: Literal[16, 24] = Field(default=16)
    aspect_ratio: Literal["16:9", "9:16", "1:1"] = Field(default="16:9")
    resolution: Literal["480p", "720p"] = Field(default="480p")
    num_inference_steps: int = Field(default=30, ge=10, le=50)
    guidance_scale: float = Field(default=5.0, ge=1.0, le=15.0)
    seed: Optional[int] = Field(default=None, ge=0, le=2147483647)
    project_id: Optional[str] = Field(default=None, max_length=64)

    @model_validator(mode="after")
    def validate_model_capabilities(self) -> "T2VJobRequest":
        self.prompt = self.prompt.strip()
        if len(self.prompt) < 3:
            raise ValueError("Prompt must contain at least 3 non-whitespace characters.")
        if self.model == "wan-t2v-1.3b" and self.resolution == "720p":
            raise ValueError(
                "wan-t2v-1.3b only supports 480p output. Select wan-t2v-14b or hunyuan-t2v for 720p."
            )
        return self


class I2VJobRequest(BaseModel):
    """Image-to-Video generation request payload referencing an uploaded/stored image key."""

    prompt: str = Field(..., min_length=3, max_length=2000)
    negative_prompt: Optional[str] = Field(default=None, max_length=1000)
    source_image_key: str = Field(..., min_length=3, max_length=240)
    model: Literal["wan-i2v-14b-480p", "wan-i2v-14b-720p"] = Field(default="wan-i2v-14b-480p")
    duration_seconds: Literal[3, 5] = Field(default=3)
    fps: Literal[16, 24] = Field(default=16)
    resolution: Literal["480p", "720p"] = Field(default="480p")
    num_inference_steps: int = Field(default=30, ge=10, le=50)
    guidance_scale: float = Field(default=5.0, ge=1.0, le=15.0)
    seed: Optional[int] = Field(default=None, ge=0, le=2147483647)
    project_id: Optional[str] = Field(default=None, max_length=64)

    @model_validator(mode="after")
    def validate_i2v_constraints(self) -> "I2VJobRequest":
        self.prompt = self.prompt.strip()
        if len(self.prompt) < 3:
            raise ValueError("Prompt must contain at least 3 non-whitespace characters.")
        if self.model == "wan-i2v-14b-480p" and self.resolution != "480p":
            raise ValueError("wan-i2v-14b-480p only supports 480p resolution.")
        if self.model == "wan-i2v-14b-720p" and self.resolution != "720p":
            raise ValueError("wan-i2v-14b-720p requires resolution='720p'.")
        return self


class AssetReference(BaseModel):
    """Controlled asset reference returned by storage without exposing host paths."""

    storage_key: str
    provider: Literal["local", "minio"]
    mime_type: str
    size_bytes: int
    sha256: str
    thumbnail_key: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class JobResponse(BaseModel):
    """Structured video job status response."""

    job_id: str
    job_type: Literal["t2v", "i2v"]
    model: str
    status: Literal["queued", "processing", "completed", "failed", "cancelled"]
    progress: int = Field(default=0, ge=0, le=100)
    status_message: Optional[str] = None
    output_asset: Optional[AssetReference] = None
    error: Optional[str] = None
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None
    params: Dict[str, Any] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    service: str = "zunme-video-ai-engine"
    gpu_available: bool
    redis_connected: bool
    worker_running: bool
    ffmpeg_available: bool
    ffprobe_available: bool
    storage_provider: str
    storage_ready: bool
    details: Dict[str, Any] = Field(default_factory=dict)


class GpuDeviceInfo(BaseModel):
    index: int
    name: str
    total_vram_mb: int
    free_vram_mb: Optional[int] = None


class GpuHealthResponse(BaseModel):
    cuda_available: bool
    torch_installed: bool
    torch_version: Optional[str] = None
    cuda_version: Optional[str] = None
    device_count: int = 0
    devices: List[GpuDeviceInfo] = Field(default_factory=list)
    concurrency: int = 1
    reason: Optional[str] = None


class ModelCapabilityStatus(BaseModel):
    key: str
    name: str
    task: Literal["t2v", "i2v"]
    model_id: str
    configured_path: Optional[str] = None
    license: str
    min_vram_gb: int
    status: Literal["ready", "loaded", "unavailable", "unconfigured"]
    loaded_in_vram: bool = False
    reason: Optional[str] = None


class ModelsHealthResponse(BaseModel):
    active_model_in_vram: Optional[str] = None
    models: List[ModelCapabilityStatus]
