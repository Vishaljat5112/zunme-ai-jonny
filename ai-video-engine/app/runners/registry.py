from __future__ import annotations

import threading
from typing import Dict, List, Optional

from app.config import Settings
from app.runners.base import BaseVideoRunner
from app.runners.hunyuan_runner import HunyuanVideoRunner
from app.runners.wan_runner import WanVideoRunner
from app.schemas.video import ModelCapabilityStatus


class ModelRegistry:
    """Tracks available model runners and ensures only one large model occupies VRAM at once."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._lock = threading.Lock()
        self._active_key: Optional[str] = None
        self._runners: Dict[str, BaseVideoRunner] = {
            "wan-t2v-1.3b": WanVideoRunner(settings, "wan-t2v-1.3b"),
            "wan-t2v-14b": WanVideoRunner(settings, "wan-t2v-14b"),
            "wan-i2v-14b-480p": WanVideoRunner(settings, "wan-i2v-14b-480p"),
            "wan-i2v-14b-720p": WanVideoRunner(settings, "wan-i2v-14b-720p"),
            "hunyuan-t2v": HunyuanVideoRunner(settings),
        }

    def get_runner(self, model_key: str) -> BaseVideoRunner:
        runner = self._runners.get(model_key)
        if not runner:
            raise KeyError(f"Unknown video model key: {model_key}")
        return runner

    def prepare_runner_exclusively(self, model_key: str) -> BaseVideoRunner:
        """Unload any different active model before using the requested model."""
        with self._lock:
            target = self.get_runner(model_key)
            if self._active_key and self._active_key != model_key:
                prev = self._runners.get(self._active_key)
                if prev and prev.is_loaded():
                    prev.unload()
                self._active_key = None
            self._active_key = model_key
            return target

    def unload_all(self) -> None:
        with self._lock:
            for runner in self._runners.values():
                if runner.is_loaded():
                    runner.unload()
            self._active_key = None

    def list_statuses(self) -> List[ModelCapabilityStatus]:
        return [runner.get_status(self._active_key) for runner in self._runners.values()]

    @property
    def active_model_key(self) -> Optional[str]:
        return self._active_key
