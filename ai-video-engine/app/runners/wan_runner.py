from __future__ import annotations

import logging
import random
from pathlib import Path
from typing import Literal, Optional

from PIL import Image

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


class WanVideoRunner(BaseVideoRunner):
    """Self-hosted Wan2.1 Diffusers runner supporting T2V (1.3B / 14B) and I2V (14B)."""

    def __init__(
        self,
        settings: Settings,
        variant: Literal["wan-t2v-1.3b", "wan-t2v-14b", "wan-i2v-14b-480p", "wan-i2v-14b-720p"],
    ) -> None:
        self.settings = settings
        self.model_key = variant
        self._pipeline = None

        if variant == "wan-t2v-1.3b":
            self.task: Literal["t2v", "i2v"] = "t2v"
            self.model_id = settings.wan_model_id or "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
            self.configured_path = (settings.wan_model_path or "").strip() or None
            self.min_vram_gb = 10
            self.display_name = "Wan 2.1 Text-to-Video (1.3B)"
        elif variant == "wan-t2v-14b":
            self.task = "t2v"
            self.model_id = "Wan-AI/Wan2.1-T2V-14B-Diffusers"
            self.configured_path = (settings.wan_model_path or "").strip() or None
            self.min_vram_gb = 24
            self.display_name = "Wan 2.1 Text-to-Video (14B)"
        elif variant == "wan-i2v-14b-480p":
            self.task = "i2v"
            self.model_id = settings.wan_i2v_model_id or "Wan-AI/Wan2.1-I2V-14B-480P-Diffusers"
            self.configured_path = (settings.wan_i2v_model_path or "").strip() or None
            self.min_vram_gb = 24
            self.display_name = "Wan 2.1 Image-to-Video (14B 480p)"
        else:
            self.task = "i2v"
            self.model_id = "Wan-AI/Wan2.1-I2V-14B-720P-Diffusers"
            self.configured_path = (settings.wan_i2v_model_path or "").strip() or None
            self.min_vram_gb = 24
            self.display_name = "Wan 2.1 Image-to-Video (14B 720p)"

    def _effective_source(self) -> str:
        if self.configured_path:
            return self.configured_path
        return self.model_id

    def _check_dependencies_and_gpu(self) -> tuple[bool, Optional[str]]:
        gpu = probe_gpu_environment()
        if not gpu["torch_installed"]:
            return False, "PyTorch is not installed."
        if not gpu["cuda_available"]:
            return False, "CUDA NVIDIA GPU is not available on this host."
        try:
            import diffusers  # noqa: F401
            from diffusers import WanImageToVideoPipeline, WanPipeline  # noqa: F401
        except ImportError as exc:
            return False, f"Compatible diffusers Wan pipelines are not installed: {exc}"

        if self.configured_path and not Path(self.configured_path).exists():
            return False, f"Configured local checkpoint path not found: {self.configured_path}"

        devices = gpu.get("devices") or []
        max_vram_mb = max((d["total_vram_mb"] for d in devices), default=0)
        if max_vram_mb < self.min_vram_gb * 1024:
            return (
                False,
                f"Insufficient GPU VRAM ({max_vram_mb} MB detected; {self.min_vram_gb} GB minimum required for {self.model_key}).",
            )
        return True, None

    def get_status(self, active_model_key: Optional[str] = None) -> ModelCapabilityStatus:
        ok, reason = self._check_dependencies_and_gpu()
        loaded = self.is_loaded() and active_model_key == self.model_key
        status_val = "loaded" if loaded else ("ready" if ok else "unavailable")
        return ModelCapabilityStatus(
            key=self.model_key,
            name=self.display_name,
            task=self.task,
            model_id=self.model_id,
            configured_path=self.configured_path,
            license="Apache-2.0",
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
        ok, reason = self._check_dependencies_and_gpu()
        if not ok:
            if reason and "GPU" in reason:
                raise GpuUnavailableError(reason)
            raise ModelUnavailableError(reason or f"Model {self.model_key} is unavailable.")

        import torch
        from diffusers import AutoencoderKLWan, WanImageToVideoPipeline, WanPipeline

        source = self._effective_source()
        cache_dir = str(self.settings.resolved_model_cache_dir())
        logger.info("Loading Wan pipeline %s from %s", self.model_key, source)

        try:
            vae = AutoencoderKLWan.from_pretrained(
                source,
                subfolder="vae",
                torch_dtype=torch.float32,
                cache_dir=cache_dir,
            )
            pipe_cls = WanImageToVideoPipeline if self.task == "i2v" else WanPipeline
            pipe = pipe_cls.from_pretrained(
                source,
                vae=vae,
                torch_dtype=torch.bfloat16,
                cache_dir=cache_dir,
            )
            # Enable CPU offload & VAE tiling to minimize VRAM pressure safely
            if hasattr(pipe, "enable_model_cpu_offload"):
                pipe.enable_model_cpu_offload()
            else:
                pipe.to("cuda")
            if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_tiling"):
                pipe.vae.enable_tiling()
            self._pipeline = pipe
        except torch.cuda.OutOfMemoryError as exc:
            self.unload()
            raise RunnerError(f"CUDA out of memory while loading {self.model_key}: {exc}") from exc
        except Exception as exc:
            self.unload()
            raise ModelUnavailableError(f"Failed to load Wan model '{source}': {exc}") from exc

    def unload(self) -> None:
        if self._pipeline is not None:
            logger.info("Unloading Wan pipeline %s from memory/VRAM", self.model_key)
            self._pipeline = None
        cleanup_torch_vram()

    def _build_step_callback(
        self,
        total_steps: int,
        on_progress: Optional[ProgressCallback],
        is_cancelled: Optional[CancelCheck],
    ):
        def _callback(pipe, step_index, timestep, callback_kwargs):
            if is_cancelled and is_cancelled():
                raise JobCancelledError("Video generation job was cancelled during inference.")
            if on_progress and total_steps > 0:
                pct = min(90, max(10, int(((step_index + 1) / total_steps) * 80) + 10))
                on_progress(pct, f"Denoising step {step_index + 1}/{total_steps}")
            return callback_kwargs

        return _callback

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
        if self.task != "t2v":
            raise RunnerError(f"{self.model_key} is an I2V model and does not support T2V.")
        self.load()
        import torch

        used_seed = seed if seed is not None else random.randint(0, 2147483647)
        generator = torch.Generator(device="cuda").manual_seed(used_seed)

        if on_progress:
            on_progress(10, f"Starting {self.model_key} inference...")

        try:
            result = self._pipeline(
                prompt=prompt,
                negative_prompt=negative_prompt or "",
                width=width,
                height=height,
                num_frames=num_frames,
                num_inference_steps=num_inference_steps,
                guidance_scale=guidance_scale,
                generator=generator,
                callback_on_step_end=self._build_step_callback(num_inference_steps, on_progress, is_cancelled),
            )
            frames = result.frames[0]
            return GenerationOutput(frames=list(frames), model_id=self.model_id, seed_used=used_seed)
        except JobCancelledError:
            raise
        except torch.cuda.OutOfMemoryError as exc:
            self.unload()
            raise RunnerError(f"CUDA out of memory during {self.model_key} T2V inference: {exc}") from exc
        except Exception as exc:
            raise RunnerError(f"Wan T2V inference failed: {exc}") from exc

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
        if self.task != "i2v":
            raise RunnerError(f"{self.model_key} is a T2V model and does not support I2V.")
        if not source_image_path.is_file():
            raise RunnerError("Source image file is missing on worker.")

        self.load()
        import torch

        used_seed = seed if seed is not None else random.randint(0, 2147483647)
        generator = torch.Generator(device="cuda").manual_seed(used_seed)

        with Image.open(source_image_path) as img:
            ref_image = img.convert("RGB").resize((width, height), Image.Resampling.LANCZOS)

        if on_progress:
            on_progress(10, f"Starting {self.model_key} I2V inference...")

        try:
            result = self._pipeline(
                image=ref_image,
                prompt=prompt,
                negative_prompt=negative_prompt or "",
                width=width,
                height=height,
                num_frames=num_frames,
                num_inference_steps=num_inference_steps,
                guidance_scale=guidance_scale,
                generator=generator,
                callback_on_step_end=self._build_step_callback(num_inference_steps, on_progress, is_cancelled),
            )
            frames = result.frames[0]
            return GenerationOutput(frames=list(frames), model_id=self.model_id, seed_used=used_seed)
        except JobCancelledError:
            raise
        except torch.cuda.OutOfMemoryError as exc:
            self.unload()
            raise RunnerError(f"CUDA out of memory during {self.model_key} I2V inference: {exc}") from exc
        except Exception as exc:
            raise RunnerError(f"Wan I2V inference failed: {exc}") from exc
