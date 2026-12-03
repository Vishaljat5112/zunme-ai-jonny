import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { VideoHealthResponse, VideoJobStatus } from '../../types';

interface VideoGenerationStatusProps {
  health: VideoHealthResponse | null;
  healthLoading: boolean;
  onRefreshHealth: () => void;
  activeJob: VideoJobStatus | null;
  onCancelJob?: (jobId: string) => void;
  onRetryJob?: () => void;
}

export const VideoGenerationStatus: React.FC<VideoGenerationStatusProps> = ({
  health,
  healthLoading,
  onRefreshHealth,
  activeJob,
  onCancelJob,
  onRetryJob
}) => {
  const gpuReady = Boolean(health?.engineReachable && health?.gpu?.cuda_available);
  const redisReady = Boolean(health?.engineReachable && health?.engine?.redis_connected);
  const ffmpegReady = Boolean(health?.engineReachable && health?.engine?.ffmpeg_available && health?.engine?.ffprobe_available);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Self-Hosted Video AI Infrastructure Status */}
      {!healthLoading && health && (!health.engineReachable || !gpuReady || !redisReady || !ffmpegReady) && (
        <div className="video-status-banner warning">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
              <AlertTriangle size={16} />
              <span>
                {!health.engineReachable
                  ? 'Self-Hosted Video AI Engine is offline'
                  : 'Self-Hosted GPU / Queue Prerequisites Incomplete'}
              </span>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={onRefreshHealth}>
              <RefreshCw size={13} />
              <span>Re-check</span>
            </button>
          </div>
          <div style={{ fontSize: '12px', lineHeight: 1.5 }}>
            {!health.engineReachable ? (
              <span>
                {health.error || 'Unable to reach FastAPI Video AI Gateway.'} Direct video upload &amp; playback remain available if authenticated.
              </span>
            ) : (
              <span>
                GPU CUDA: <strong>{gpuReady ? 'Ready' : 'Unavailable'}</strong> • Redis Worker:{' '}
                <strong>{redisReady ? 'Connected' : 'Disconnected'}</strong> • FFmpeg:{' '}
                <strong>{ffmpegReady ? 'Ready' : 'Missing'}</strong>. AI T2V/I2V generation requires GPU infrastructure.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Active Generation Job Progress */}
      {activeJob && (
        <div
          className={`video-status-banner ${
            activeJob.status === 'completed'
              ? 'success'
              : activeJob.status === 'failed' || activeJob.status === 'cancelled'
              ? 'error'
              : 'info'
          }`}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
              {(activeJob.status === 'queued' || activeJob.status === 'processing') && (
                <Loader2 size={16} className="animate-spin" />
              )}
              {activeJob.status === 'completed' && <CheckCircle2 size={16} />}
              {(activeJob.status === 'failed' || activeJob.status === 'cancelled') && <XCircle size={16} />}
              <span>
                Job {activeJob.jobId} • {activeJob.status.toUpperCase()} ({activeJob.progress}%)
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {(activeJob.status === 'queued' || activeJob.status === 'processing') && onCancelJob && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onCancelJob(activeJob.jobId)}
                >
                  Cancel
                </button>
              )}
              {activeJob.status === 'failed' && onRetryJob && (
                <button type="button" className="btn btn-outline btn-sm" onClick={onRetryJob}>
                  <RefreshCw size={13} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>

          <div className="video-progress-track">
            <div className="video-progress-fill" style={{ width: `${Math.max(0, Math.min(100, activeJob.progress))}%` }} />
          </div>

          <div style={{ fontSize: '12px' }}>
            {activeJob.error || activeJob.statusMessage || `Model: ${activeJob.model}`}
          </div>
        </div>
      )}
    </div>
  );
};
