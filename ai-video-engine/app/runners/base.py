from __future__ import annotations

import gc
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, List, Optional

from app.schemas.video import ModelCapabilityStatus

logger = logging.getLogger(__name__)


class RunnerError(RuntimeError):
    """Base error for model runner failures."""


class GpuUnavailableError(RunnerError):
    """Raised when CUDA / NVIDIA GPU is required but unavailable."""


class ModelUnavailableError(RunnerError):
    """Raised when a model is unconfigured, disabled, or dependencies are missing."""


class JobCancelledError(RunnerError):
    """Raised when an active inference job is cancelled mid-run."""


@dataclass(frozen=True)
class GenerationOutput:
    """Raw frames output or video path produced by a runner prior to FFmpeg packaging."""

    frames: Optional[List[object]] = None
    video_path: Optional[Path] = None
    model_id: str = ""
    seed_used: int = 0


ProgressCallback = Callable[[int, str], None]
CancelCheck = Callable[[], bool]


def probe_gpu_environment() -> dict:
    """Inspect real PyTorch + CUDA availability without assuming GPU presence."""
    try:
        import torch
    except ImportError:
        return {
            "torch_installed": False,
            "torch_version": None,
            "cuda_available": False,
            "cuda_version": None,
            "device_count": 0,
            "devices": [],
            "reason": "PyTorch is not installed in this Python environment.",
        }

    cuda_ok = bool(torch.cuda.is_available())
    devices = []
    if cuda_ok:
        for idx in range(torch.cuda.device_count()):
            props = torch.cuda.get_device_properties(idx)
            free_mb = None
            try:
                free_bytes, _ = torch.cuda.mem_get_info(idx)
                free_mb = int(free_bytes // (1024 * 1024))
            except Exception:
                free_mb = None
            devices.append(
                {
                    "index": idx,
                    "name": props.name,
                    "total_vram_mb": int(props.total_memory // (1024 * 1024)),
                    "free_vram_mb": free_mb,
                }
            )

    return {
        "torch_installed": True,
        "torch_version": getattr(torch, "__version__", None),
        "cuda_available": cuda_ok,
        "cuda_version": getattr(torch.version, "cuda", None),
        "device_count": len(devices),
        "devices": devices,
        "reason": None if cuda_ok else "No CUDA-capable NVIDIA GPU detected.",
    }


def cleanup_torch_vram() -> None:
    """Release cached CUDA memory after unloading or OOM."""
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


class BaseVideoRunner(ABC):
    """Contract implemented by all self-hosted video model runners."""

    model_key: str

    @abstractmethod
    def get_status(self, active_model_key: Optional[str] = None) -> ModelCapabilityStatus:
        ...

    @abstractmethod
    def is_loaded(self) -> bool:
        ...

    @abstractmethod
    def load(self) -> None:
        ...

    @abstractmethod
    def unload(self) -> None:
        ...

    @abstractmethod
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
        ...

    @abstractmethod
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
        ...
