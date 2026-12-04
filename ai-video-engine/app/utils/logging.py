from __future__ import annotations

import logging
import re
from typing import Iterable


class SecretRedactingFilter(logging.Filter):
    """Redacts sensitive credentials or secret headers from log output."""

    _PATTERN = re.compile(
        r"(x-internal-key|authorization|minio_secret_key|password|secret|token)\s*[:=]\s*([^\s,;]+)",
        re.IGNORECASE,
    )

    def __init__(self, secrets: Iterable[str] = ()) -> None:
        super().__init__()
        self._secrets = [s for s in secrets if s and len(s) >= 6]

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        sanitized = self._PATTERN.sub(r"\1=[REDACTED]", msg)
        for sec in self._secrets:
            if sec in sanitized:
                sanitized = sanitized.replace(sec, "[REDACTED]")
        record.msg = sanitized
        record.args = ()
        return True


def configure_logging(level: str = "INFO", secrets: Iterable[str] = ()) -> logging.Logger:
    """Configure root logger for the Video AI Engine with secret redaction."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    redactor = SecretRedactingFilter(secrets=secrets)
    root = logging.getLogger()
    root.setLevel(numeric_level)
    for handler in root.handlers:
        handler.addFilter(redactor)
    return logging.getLogger("video_engine")
