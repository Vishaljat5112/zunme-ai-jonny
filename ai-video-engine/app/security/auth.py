from __future__ import annotations

import hmac
from typing import Optional

from fastapi import Header, HTTPException, Request, status

from app.config import get_settings

MIN_INTERNAL_KEY_LENGTH = 16


def verify_internal_key(
    request: Request,
    x_internal_key: Optional[str] = Header(default=None, alias="X-Internal-Key"),
) -> str:
    """Enforce internal shared-secret authentication on all gateway endpoints.

    Fails closed when VIDEO_ENGINE_INTERNAL_KEY is unconfigured or too short.
    Never trusts client-supplied user IDs for authorization.
    """
    runtime = getattr(request.app.state, "runtime", None)
    settings = runtime.settings if runtime is not None else get_settings()
    expected = (settings.video_engine_internal_key or "").strip()

    if len(expected) < MIN_INTERNAL_KEY_LENGTH or expected.startswith("replace-with-"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Video AI Engine internal authentication key is not configured.",
        )

    provided = (x_internal_key or "").strip()
    if not provided or not hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal service request.",
        )

    return "internal-service"
