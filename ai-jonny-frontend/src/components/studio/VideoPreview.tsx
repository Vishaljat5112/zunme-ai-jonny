import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { VideoAsset } from '../../types';
import { apiClient } from '../../services/apiClient';

interface VideoPreviewProps {
  asset: VideoAsset | null;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({ asset }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);

  const streamSrc = asset ? apiClient.resolveVideoStreamUrl(asset.streamUrl) : '';
  const downloadSrc = asset ? apiClient.resolveVideoStreamUrl(asset.streamUrl, true) : '';
  const thumbnailSrc = asset?.thumbnailUrl ? apiClient.resolveVideoStreamUrl(asset.thumbnailUrl) : '';

  useEffect(() => {
    setIsPlaying(false);
    setPlaybackError(null);
    setCurrentTime(0);
    setDuration(asset?.durationSeconds || 0);
  }, [asset?.id]);

  if (!asset) {
    return (
      <div className="video-stage-card" style={{ minHeight: '340px', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <Film size={36} color="#94A3B8" />
        <div style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>
          No Video Selected Yet
        </div>
        <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '420px' }}>
          Generate a video with Wan T2V/I2V (when GPU infrastructure is online) or upload an MP4/MOV/WebM video to preview with full HTTP Range seeking.
        </div>
      </div>
    );
  }

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch((err) => setPlaybackError(err?.message || 'Unable to play video.'));
    } else {
      el.pause();
    }
  };

  const handleSeek = (val: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = val;
    setCurrentTime(val);
  };

  const handleVolumeChange = (val: number) => {
    const el = videoRef.current;
    setVolume(val);
    setIsMuted(val === 0);
    if (el) {
      el.volume = val;
      el.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (el) el.muted = nextMuted;
  };

  const toggleFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const effectiveDuration = duration || asset.durationSeconds || 0;

  return (
    <div className="video-stage-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#111625' }}>
            {asset.title}
          </h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
            <span className="badge badge-primary">
              {asset.kind === 'generated' ? 'AI Generated' : asset.kind === 'exported' ? 'Exported MP4' : 'Uploaded'}
            </span>
            {asset.width && asset.height && (
              <span className="badge badge-neutral">{asset.width}×{asset.height}</span>
            )}
            {effectiveDuration > 0 && (
              <span className="badge badge-neutral">{effectiveDuration.toFixed(1)}s</span>
            )}
            {asset.fps && <span className="badge badge-neutral">{asset.fps} FPS</span>}
            <span className="badge badge-neutral">{(asset.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
          </div>
        </div>

        <a
          href={downloadSrc}
          download
          className="btn btn-outline btn-sm"
          style={{ textDecoration: 'none' }}
        >
          <Download size={14} />
          <span>Download</span>
        </a>
      </div>

      <div className="video-player-shell">
        <video
          ref={videoRef}
          key={streamSrc}
          src={streamSrc}
          poster={thumbnailSrc || undefined}
          className="video-player-element"
          playsInline
          preload="metadata"
          onLoadStart={() => {
            setIsLoading(true);
            setPlaybackError(null);
          }}
          onLoadedMetadata={(e) => {
            setIsLoading(false);
            const el = e.currentTarget;
            if (Number.isFinite(el.duration)) setDuration(el.duration);
            el.volume = volume;
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onWaiting={() => setIsLoading(true)}
          onCanPlay={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false);
            setPlaybackError('Failed to stream video asset. Ensure you are authenticated and the file exists.');
          }}
        />

        <div className="video-custom-controls">
          <button type="button" className="video-ctrl-btn" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? <Pause size={17} /> : <Play size={17} />}
          </button>

          <span style={{ fontSize: '12px', fontVariantNumeric: 'tabular-nums', minWidth: '80px' }}>
            {formatTime(currentTime)} / {formatTime(effectiveDuration)}
          </span>

          <input
            type="range"
            className="video-seek-range"
            min={0}
            max={effectiveDuration > 0 ? effectiveDuration : 100}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration || 100)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Seek video"
          />

          <button type="button" className="video-ctrl-btn" onClick={toggleMute} aria-label={isMuted ? 'Unmute' : 'Mute'}>
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <input
            type="range"
            className="video-volume-range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            aria-label="Volume"
          />

          <button type="button" className="video-ctrl-btn" onClick={toggleFullscreen} aria-label="Fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      {isLoading && (
        <div style={{ fontSize: '12px', color: '#64748B' }}>Buffering video stream...</div>
      )}
      {playbackError && (
        <div className="video-status-banner error" style={{ fontSize: '12.5px' }}>
          {playbackError}
        </div>
      )}
    </div>
  );
};
