from __future__ import annotations

import logging
import random
from pathlib import Path
from typing import Optional

from app.config import Settings
from app.runners.base import (
    BaseVideoRunner,
    CancelCheck,
    GenerationOutput,
    GpuUnavailableError,
    JobCancelledError,
    ModelUnavailableError,
    ProgressCallback,
    RunnerError,
    cleanup_torch_vram,
    probe_gpu_environment,
)
from app.schemas.video import ModelCapabilityStatus

logger = logging.getLogger(__name__)


class HunyuanVideoRunner(BaseVideoRunner):
    """Optional secondary T2V runner for Tencent HunyuanVideo (13B).

    Requires explicit HUNYUAN_ENABLED=true opt-in after verifying:
    1. Tencent Hunyuan Community License commercial SaaS terms.
    2. NVIDIA GPU with >= 24 GB VRAM (quantized/offloaded) or >= 48 GB VRAM (BF16).
    3. Compatible diffusers HunyuanVideoPipeline installation.
    """

    model_key = "hunyuan-t2v"
    min_vram_gb = 24
    license_name = "Tencent Hunyuan Community License (commercial review required)"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.model_id = settings.hunyuan_model_id or "hunyuanvideo-community/HunyuanVideo"
        self.configured_path = (settings.hunyuan_model_path or "").strip() or None
        self._pipeline = None

    def _check_readiness(self) -> tuple[str, Optional[str]]:
        if not self.settings.hunyuan_enabled:
            return (
                "unconfigured",
                "Disabled by config (HUNYUAN_ENABLED=false). Requires >=24GB VRAM GPU and Tencent Hunyuan Community License commercial approval.",
            )

        gpu = probe_gpu_environment()
        if not gpu["torch_installed"]:
            return "unavailable", "PyTorch is not installed."
        if not gpu["cuda_available"]:
            return "unavailable", "CUDA NVIDIA GPU is not available on this host."
        try:
            from diffusers import HunyuanVideoPipeline, HunyuanVideoTransformer3DModel  # noqa: F401
        except ImportError as exc:
            return "unavailable", f"HunyuanVideoPipeline is not available in installed diffusers: {exc}"

        if self.configured_path and not Path(self.configured_path).exists():
            return "unavailable", f"Configured HunyuanVideo path not found: {self.configured_path}"

        devices = gpu.get("devices") or []
        max_vram_mb = max((d["total_vram_mb"] for d in devices), default=0)
        if max_vram_mb < self.min_vram_gb * 1024:
            return (
                "unavailable",
                f"Insufficient VRAM ({max_vram_mb} MB detected; >= {self.min_vram_gb} GB required for HunyuanVideo).",
            )
        return "ready", None

    def get_status(self, active_model_key: Optional[str] = None) -> ModelCapabilityStatus:
        status_val, reason = self._check_readiness()
        loaded = self.is_loaded() and active_model_key == self.model_key
        if loaded:
            status_val = "loaded"
        return ModelCapabilityStatus(
            key=self.model_key,
            name="HunyuanVideo Text-to-Video (Optional 13B)",
            task="t2v",
            model_id=self.model_id,
            configured_path=self.configured_path,
            license=self.license_name,
            min_vram_gb=self.min_vram_gb,
            status=status_val,
            loaded_in_vram=loaded,
            reason=reason,
        )

    def is_loaded(self) -> bool:
        return self._pipeline is not None

    def load(self) -> None:
        if self._pipeline is not None:
            return
        status_val, reason = self._check_readiness()
        if status_val != "ready":
            if reason and "GPU" in reason:
                raise GpuUnavailableError(reason)
            raise ModelUnavailableError(reason or "HunyuanVideo is unavailable.")

        import torch
        from diffusers import HunyuanVideoPipeline, HunyuanVideoTransformer3DModel

        source = self.configured_path or self.model_id
        cache_dir = str(self.settings.resolved_model_cache_dir())
        logger.info("Loading optional HunyuanVideo pipeline from %s", source)

        try:
            transformer = HunyuanVideoTransformer3DModel.from_pretrained(
                source,
                subfolder="transformer",
                torch_dtype=torch.bfloat16,
                cache_dir=cache_dir,
            )
            pipe = HunyuanVideoPipeline.from_pretrained(
                source,
                transformer=transformer,
                torch_dtype=torch.float16,
                cache_dir=cache_dir,
            )
            if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_tiling"):
                pipe.vae.enable_tiling()
            if hasattr(pipe, "enable_model_cpu_offload"):
                pipe.enable_model_cpu_offload()
            else:
                pipe.to("cuda")
            self._pipeline = pipe
        except torch.cuda.OutOfMemoryError as exc:
            self.unload()
            raise RunnerError(f"CUDA out of memory loading HunyuanVideo: {exc}") from exc
        except Exception as exc:
            self.unload()
            raise ModelUnavailableError(f"Failed to load HunyuanVideo '{source}': {exc}") from exc

    def unload(self) -> None:
        if self._pipeline is not None:
            logger.info("Unloading HunyuanVideo pipeline from VRAM")
            self._pipeline = None
        cleanup_torch_vram()

    def run_t2v(
        self,
        *,
        prompt: str,
        negative_prompt: Optional[str],
        width: int,
        height: int,
        num_frames: int,
        num_inference_steps: int,
        guidance_scale: float,
        seed: Optional[int],
        on_progress: Optional[ProgressCallback] = None,
        is_cancelled: Optional[CancelCheck] = None,
    ) -> GenerationOutput:
        self.load()
        import torch

        used_seed = seed if seed is not None else random.randint(0, 2147483647)
        generator = torch.Generator(device="cuda").manual_seed(used_seed)

        def _callback(pipe, step_index, timestep, callback_kwargs):
            if is_cancelled and is_cancelled():
                raise JobCancelledError("HunyuanVideo job cancelled during inference.")
            if on_progress and num_inference_steps > 0:
                pct = min(90, max(10, int(((step_index + 1) / num_inference_steps) * 80) + 10))
                on_progress(pct, f"HunyuanVideo step {step_index + 1}/{num_inference_steps}")
            return callback_kwargs

        try:
            result = self._pipeline(
                prompt=prompt,
                width=width,
                height=height,
                num_frames=num_frames,
                num_inference_steps=num_inference_steps,
                generator=generator,
                callback_on_step_end=_callback,
            )
            return GenerationOutput(frames=list(result.frames[0]), model_id=self.model_id, seed_used=used_seed)
        except JobCancelledError:
            raise
        except torch.cuda.OutOfMemoryError as exc:
            self.unload()
            raise RunnerError(f"CUDA out of memory during HunyuanVideo inference: {exc}") from exc
        except Exception as exc:
            raise RunnerError(f"HunyuanVideo inference failed: {exc}") from exc

    def run_i2v(
        self,
        *,
        prompt: str,
        negative_prompt: Optional[str],
        source_image_path: Path,
        width: int,
        height: int,
        num_frames: int,
        num_inference_steps: int,
        guidance_scale: float,
        seed: Optional[int],
        on_progress: Optional[ProgressCallback] = None,
        is_cancelled: Optional[CancelCheck] = None,
    ) -> GenerationOutput:
        raise ModelUnavailableError("HunyuanVideo runner only provides optional T2V in MP-02.")
