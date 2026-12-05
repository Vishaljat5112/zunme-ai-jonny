from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, Optional, Tuple


class FFmpegError(RuntimeError):
    """Raised when FFmpeg/FFprobe binaries are unavailable or fail."""


@dataclass(frozen=True)
class VideoMetadata:
    width: int
    height: int
    fps: float
    duration_seconds: float
    video_codec: str
    audio_codec: Optional[str]
    format_name: str
    size_bytes: int


class FFmpegPipeline:
    """Safe subprocess wrapper around FFmpeg and FFprobe (no shell=True)."""

    def __init__(self, ffmpeg_path: str = "ffmpeg", ffprobe_path: str = "ffprobe") -> None:
        self.ffmpeg_path = ffmpeg_path
        self.ffprobe_path = ffprobe_path

    def _resolve_binary(self, binary: str) -> Optional[str]:
        p = Path(binary)
        if p.is_file():
            return str(p)
        return shutil.which(binary)

    def check_availability(self) -> Dict[str, Any]:
        ffmpeg_bin = self._resolve_binary(self.ffmpeg_path)
        ffprobe_bin = self._resolve_binary(self.ffprobe_path)
        return {
            "ffmpeg_available": bool(ffmpeg_bin),
            "ffprobe_available": bool(ffprobe_bin),
            "ffmpeg_resolved": ffmpeg_bin,
            "ffprobe_resolved": ffprobe_bin,
        }

    def _require_ffmpeg(self) -> str:
        resolved = self._resolve_binary(self.ffmpeg_path)
        if not resolved:
            raise FFmpegError(f"FFmpeg binary not found ('{self.ffmpeg_path}').")
        return resolved

    def _require_ffprobe(self) -> str:
        resolved = self._resolve_binary(self.ffprobe_path)
        if not resolved:
            raise FFmpegError(f"FFprobe binary not found ('{self.ffprobe_path}').")
        return resolved

    @staticmethod
    def _parse_fps(rate_str: str) -> float:
        if not rate_str or rate_str == "0/0":
            return 0.0
        if "/" in rate_str:
            num, den = rate_str.split("/", 1)
            den_f = float(den)
            return round(float(num) / den_f, 3) if den_f else 0.0
        return round(float(rate_str), 3)

    def inspect_video(self, video_path: Path, timeout: int = 30) -> VideoMetadata:
        if not video_path.is_file():
            raise FFmpegError(f"Video file does not exist: {video_path.name}")
        ffprobe_bin = self._require_ffprobe()
        cmd = [
            ffprobe_bin,
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(video_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=False)
        if proc.returncode != 0:
            raise FFmpegError(f"ffprobe failed: {proc.stderr.strip() or proc.returncode}")

        try:
            payload = json.loads(proc.stdout or "{}")
        except json.JSONDecodeError as exc:
            raise FFmpegError(f"Invalid ffprobe JSON output: {exc}") from exc

        streams = payload.get("streams") or []
        video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
        if not video_stream:
            raise FFmpegError("No video stream found in file.")
        audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
        fmt = payload.get("format") or {}

        duration = float(fmt.get("duration") or video_stream.get("duration") or 0.0)
        size_bytes = int(fmt.get("size") or video_path.stat().st_size)
        fps = self._parse_fps(str(video_stream.get("avg_frame_rate") or video_stream.get("r_frame_rate") or "0/1"))

        return VideoMetadata(
            width=int(video_stream.get("width") or 0),
            height=int(video_stream.get("height") or 0),
            fps=fps,
            duration_seconds=round(duration, 3),
            video_codec=str(video_stream.get("codec_name") or "unknown"),
            audio_codec=str(audio_stream.get("codec_name")) if audio_stream else None,
            format_name=str(fmt.get("format_name") or "unknown"),
            size_bytes=size_bytes,
        )

    def validate_video(
        self,
        video_path: Path,
        expected_width: Optional[int] = None,
        expected_height: Optional[int] = None,
        min_fps: float = 1.0,
    ) -> VideoMetadata:
        meta = self.inspect_video(video_path)
        if meta.width <= 0 or meta.height <= 0:
            raise FFmpegError("Invalid video dimensions detected.")
        if meta.fps < min_fps:
            raise FFmpegError(f"Invalid video FPS: {meta.fps}")
        if expected_width and meta.width != expected_width:
            raise FFmpegError(f"Expected width {expected_width}, got {meta.width}.")
        if expected_height and meta.height != expected_height:
            raise FFmpegError(f"Expected height {expected_height}, got {meta.height}.")
        return meta

    def transcode_to_mp4(
        self,
        input_path: Path,
        output_path: Path,
        fps: Optional[int] = None,
        target_size: Optional[Tuple[int, int]] = None,
        timeout: int = 180,
    ) -> Path:
        """Encode/remux video to browser-compatible H.264 MP4 (+ AAC if audio exists)."""
        if not input_path.is_file():
            raise FFmpegError(f"Input video does not exist: {input_path.name}")
        ffmpeg_bin = self._require_ffmpeg()
        output_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            str(input_path),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-movflags",
            "+faststart",
        ]
        if fps:
            cmd.extend(["-r", str(int(fps))])
        if target_size:
            w, h = target_size
            cmd.extend(["-vf", f"scale={int(w)}:{int(h)}:flags=lanczos"])
        cmd.extend(["-c:a", "aac", "-b:a", "192k", str(output_path)])

        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=False)
        if proc.returncode != 0 or not output_path.is_file():
            output_path.unlink(missing_ok=True)
            raise FFmpegError(f"FFmpeg MP4 encoding failed: {proc.stderr.strip()}")
        return output_path

    def encode_frames_to_mp4(
        self,
        frames: Iterable[Any],
        output_path: Path,
        fps: int = 16,
        timeout: int = 180,
    ) -> Path:
        """Persist PIL/numpy frames as PNG sequence in temp dir and encode to H.264 MP4."""
        ffmpeg_bin = self._require_ffmpeg()
        output_path.parent.mkdir(parents=True, exist_ok=True)

        from PIL import Image

        with tempfile.TemporaryDirectory(prefix="zunme_frames_") as tmp_dir:
            tmp_path = Path(tmp_dir)
            count = 0
            for idx, frame in enumerate(frames):
                if isinstance(frame, Image.Image):
                    pil_img = frame
                else:
                    import numpy as np
                    if isinstance(frame, np.ndarray):
                        arr = frame
                        if arr.dtype != np.uint8:
                            arr = (np.clip(arr, 0.0, 1.0) * 255).astype(np.uint8)
                        pil_img = Image.fromarray(arr)
                    else:
                        raise FFmpegError(f"Unsupported frame type at index {idx}: {type(frame).__name__}")
                pil_img.save(tmp_path / f"frame_{idx:05d}.png")
                count += 1

            if count == 0:
                raise FFmpegError("Cannot encode video from zero frames.")

            cmd = [
                ffmpeg_bin,
                "-y",
                "-framerate",
                str(int(fps)),
                "-i",
                str(tmp_path / "frame_%05d.png"),
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-preset",
                "medium",
                "-crf",
                "18",
                "-movflags",
                "+faststart",
                str(output_path),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=False)
            if proc.returncode != 0 or not output_path.is_file():
                output_path.unlink(missing_ok=True)
                raise FFmpegError(f"FFmpeg frame encoding failed: {proc.stderr.strip()}")
        return output_path

    def extract_thumbnail(
        self,
        video_path: Path,
        thumbnail_path: Path,
        timestamp_seconds: float = 0.5,
        timeout: int = 30,
    ) -> Path:
        if not video_path.is_file():
            raise FFmpegError(f"Video file does not exist: {video_path.name}")
        ffmpeg_bin = self._require_ffmpeg()
        thumbnail_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            ffmpeg_bin,
            "-y",
            "-ss",
            f"{max(0.0, float(timestamp_seconds)):.2f}",
            "-i",
            str(video_path),
            "-frames:v",
            "1",
            "-q:v",
            "2",
            str(thumbnail_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=False)
        if proc.returncode != 0 or not thumbnail_path.is_file():
            thumbnail_path.unlink(missing_ok=True)
            raise FFmpegError(f"FFmpeg thumbnail extraction failed: {proc.stderr.strip()}")
        return thumbnail_path

    def process_export(
        self,
        *,
        input_path: Path,
        output_path: Path,
        width: int,
        height: int,
        fps: int = 24,
        trim_start_sec: float = 0.0,
        trim_end_sec: Optional[float] = None,
        timeout: int = 300,
    ) -> VideoMetadata:
        """Trim, scale/pad to aspect-safe dimensions, convert FPS, and encode MP4."""
        if not input_path.is_file():
            raise FFmpegError(f"Source video does not exist: {input_path.name}")

        ffmpeg_bin = self._require_ffmpeg()
        src_meta = self.inspect_video(input_path)

        start = max(0.0, float(trim_start_sec or 0.0))
        if trim_end_sec is not None:
            end = float(trim_end_sec)
            if end <= start:
                raise FFmpegError("trim_end_sec must be greater than trim_start_sec.")
            if src_meta.duration_seconds > 0 and start >= src_meta.duration_seconds:
                raise FFmpegError("trim_start_sec exceeds source video duration.")
            clip_duration = end - start
        else:
            clip_duration = None

        output_path.parent.mkdir(parents=True, exist_ok=True)

        vf = (
            f"scale={int(width)}:{int(height)}:force_original_aspect_ratio=decrease,"
            f"pad={int(width)}:{int(height)}:(ow-iw)/2:(oh-ih)/2:color=black"
        )

        cmd = [ffmpeg_bin, "-y"]
        if start > 0:
            cmd.extend(["-ss", f"{start:.3f}"])
        cmd.extend(["-i", str(input_path)])
        if clip_duration is not None:
            cmd.extend(["-t", f"{clip_duration:.3f}"])
        cmd.extend(
            [
                "-vf",
                vf,
                "-r",
                str(int(fps)),
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-preset",
                "medium",
                "-crf",
                "18",
                "-movflags",
                "+faststart",
            ]
        )
        if src_meta.audio_codec:
            cmd.extend(["-c:a", "aac", "-b:a", "192k"])
        else:
            cmd.append("-an")
        cmd.append(str(output_path))

        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=False)
        if proc.returncode != 0 or not output_path.is_file():
            output_path.unlink(missing_ok=True)
            raise FFmpegError(f"FFmpeg export encoding failed: {proc.stderr.strip()}")

        return self.validate_video(output_path, expected_width=int(width), expected_height=int(height))
