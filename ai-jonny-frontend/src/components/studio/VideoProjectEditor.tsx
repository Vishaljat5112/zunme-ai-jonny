import React, { useEffect, useState } from 'react';
import { Download, Loader2, Save, Scissors, Sparkles, XCircle } from 'lucide-react';
import { VideoAsset, VideoEditConfig, VideoExportJob, VideoProject } from '../../types';
import { apiClient } from '../../services/apiClient';

interface VideoProjectEditorProps {
  project: VideoProject;
  assets: VideoAsset[];
  exportsList: VideoExportJob[];
  selectedAsset: VideoAsset | null;
  ffmpegAvailable: boolean;
  redisAvailable: boolean;
  onSelectAsset: (asset: VideoAsset) => void;
  onSaveConfig: (projectId: string, activeAssetId: string | null, editConfig: VideoEditConfig) => Promise<void>;
  onTriggerExport: (projectId: string, payload: {
    sourceAssetId: string;
    trimStartSec: number;
    trimEndSec: number | null;
    resolution: '480p' | '720p' | '1080p';
    aspectRatio: '16:9' | '9:16' | '1:1';
    fps: 16 | 24 | 30;
  }) => Promise<void>;
  onCancelExport: (exportId: string) => Promise<void>;
  onPreviewExportAsset: (assetId: string) => Promise<void>;
}

export const VideoProjectEditor: React.FC<VideoProjectEditorProps> = ({
  project,
  assets,
  exportsList,
  selectedAsset,
  ffmpegAvailable,
  redisAvailable,
  onSelectAsset,
  onSaveConfig,
  onTriggerExport,
  onCancelExport,
  onPreviewExportAsset
}) => {
  const videoAssets = assets.filter((a) => a.streamUrl);
  const currentAsset =
    videoAssets.find((a) => a.id === selectedAsset?.id) ||
    videoAssets.find((a) => a.id === project.activeAssetId) ||
    videoAssets[0] ||
    null;

  const [trimStartSec, setTrimStartSec] = useState<number>(project.editConfig?.trimStartSec ?? 0);
  const [trimEndSec, setTrimEndSec] = useState<string>(
    project.editConfig?.trimEndSec !== null && project.editConfig?.trimEndSec !== undefined
      ? String(project.editConfig.trimEndSec)
      : ''
  );
  const [resolution, setResolution] = useState<'480p' | '720p' | '1080p'>(
    project.editConfig?.resolution || '480p'
  );
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(
    project.editConfig?.aspectRatio || '16:9'
  );
  const [fps, setFps] = useState<16 | 24 | 30>(project.editConfig?.fps || 24);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setTrimStartSec(project.editConfig?.trimStartSec ?? 0);
    setTrimEndSec(
      project.editConfig?.trimEndSec !== null && project.editConfig?.trimEndSec !== undefined
        ? String(project.editConfig.trimEndSec)
        : ''
    );
    setResolution(project.editConfig?.resolution || '480p');
    setAspectRatio(project.editConfig?.aspectRatio || '16:9');
    setFps(project.editConfig?.fps || 24);
    setValidationError(null);
  }, [project.id]);

  const knownDuration = currentAsset?.durationSeconds ?? null;

  const validateInputs = (): VideoEditConfig | null => {
    setValidationError(null);
    const start = Number(trimStartSec);
    const end = trimEndSec.trim() === '' ? null : Number(trimEndSec);
    if (!Number.isFinite(start) || start < 0) {
      setValidationError('Trim start time must be 0 or greater.');
      return null;
    }
    if (end !== null) {
      if (!Number.isFinite(end) || end <= start) {
        setValidationError('Trim end time must be greater than trim start time.');
        return null;
      }
      if (knownDuration !== null && knownDuration > 0 && end > knownDuration + 0.05) {
        setValidationError(`Trim end (${end}s) exceeds selected video duration (${knownDuration.toFixed(2)}s).`);
        return null;
      }
    }
    if (knownDuration !== null && knownDuration > 0 && start >= knownDuration) {
      setValidationError(`Trim start (${start}s) must be less than video duration (${knownDuration.toFixed(2)}s).`);
      return null;
    }
    return { trimStartSec: start, trimEndSec: end, resolution, aspectRatio, fps };
  };

  const handleSave = async () => {
    const cfg = validateInputs();
    if (!cfg) return;
    setSaving(true);
    try {
      await onSaveConfig(project.id, currentAsset?.id || null, cfg);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!currentAsset) {
      setValidationError('Select a video asset first.');
      return;
    }
    const cfg = validateInputs();
    if (!cfg) return;
    setExporting(true);
    try {
      await onTriggerExport(project.id, {
        sourceAssetId: currentAsset.id,
        ...cfg
      });
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : 'Export request failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadExport = async (exp: VideoExportJob) => {
    try {
      const blob = await apiClient.downloadVideoExportBlob(exp.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zunme_export_${exp.id}.mp4`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  return (
    <div className="video-stage-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Scissors size={18} color="#6E56CF" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#111625' }}>
            Video Project Editor — {project.title}
          </h3>
        </div>
        <span className="badge badge-neutral">
          {knownDuration !== null ? `Duration: ${knownDuration.toFixed(2)}s` : 'Duration: FFprobe metadata unavailable'}
        </span>
      </div>

      {(!ffmpegAvailable || !redisAvailable) && (
        <div className="video-status-banner warning" style={{ fontSize: '12px' }}>
          FFmpeg Export Engine: <strong>{ffmpegAvailable ? 'Ready' : 'Unavailable'}</strong> • Redis Queue:{' '}
          <strong>{redisAvailable ? 'Connected' : 'Disconnected'}</strong>. You can save edit settings now; MP4 export requires FFmpeg and Redis.
        </div>
      )}

      {/* Asset Selector */}
      <div className="studio-form-group">
        <label className="studio-label">Selected Project Video</label>
        {videoAssets.length === 0 ? (
          <div style={{ fontSize: '12.5px', color: '#64748B' }}>
            Attach or upload a video asset to this project to configure trim and export settings.
          </div>
        ) : (
          <select
            className="input-field"
            value={currentAsset?.id || ''}
            onChange={(e) => {
              const found = videoAssets.find((a) => a.id === e.target.value);
              if (found) onSelectAsset(found);
            }}
          >
            {videoAssets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.kind}{a.durationSeconds ? ` • ${a.durationSeconds}s` : ''})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Trim Controls */}
      <div className="form-grid-2">
        <div className="studio-form-group">
          <label className="studio-label">Trim Start (seconds)</label>
          <input
            type="number"
            step="0.1"
            min="0"
            className="input-field"
            value={trimStartSec}
            onChange={(e) => setTrimStartSec(Number(e.target.value))}
          />
        </div>

        <div className="studio-form-group">
          <label className="studio-label">Trim End (seconds, optional)</label>
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder={knownDuration ? `Max ${knownDuration.toFixed(2)}s` : 'Leave blank for full end'}
            className="input-field"
            value={trimEndSec}
            onChange={(e) => setTrimEndSec(e.target.value)}
          />
        </div>
      </div>

      {/* Output Preset Controls */}
      <div className="video-editor-presets-grid">
        <div className="studio-form-group">
          <label className="studio-label">Output Resolution</label>
          <select
            className="input-field"
            value={resolution}
            onChange={(e) => setResolution(e.target.value as '480p' | '720p' | '1080p')}
          >
            <option value="480p">480p</option>
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
          </select>
        </div>

        <div className="studio-form-group">
          <label className="studio-label">Aspect Ratio</label>
          <select
            className="input-field"
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1')}
          >
            <option value="16:9">16:9 Landscape</option>
            <option value="9:16">9:16 Vertical</option>
            <option value="1:1">1:1 Square</option>
          </select>
        </div>

        <div className="studio-form-group">
          <label className="studio-label">FPS Preset</label>
          <select
            className="input-field"
            value={fps}
            onChange={(e) => setFps(Number(e.target.value) as 16 | 24 | 30)}
          >
            <option value={16}>16 FPS</option>
            <option value={24}>24 FPS</option>
            <option value={30}>30 FPS</option>
          </select>
        </div>
      </div>

      {validationError && (
        <div className="video-status-banner error" style={{ fontSize: '12.5px', fontWeight: 600 }}>
          {validationError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={handleSave}
        >
          <Save size={15} />
          <span>{saving ? 'Saving...' : 'Save Edit Configuration'}</span>
        </button>

        <button
          type="button"
          className="btn btn-primary"
          disabled={exporting || !currentAsset}
          onClick={handleExport}
        >
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          <span>{exporting ? 'Starting FFmpeg Export...' : 'Export MP4'}</span>
        </button>
      </div>

      {/* Exports History */}
      {exportsList.length > 0 && (
        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="studio-label" style={{ margin: 0 }}>Project Exports ({exportsList.length})</div>
          {exportsList.map((exp) => (
            <div
              key={exp.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
                background: '#FAFBFD',
                flexWrap: 'wrap'
              }}
            >
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#111625' }}>
                  {exp.resolution} • {exp.aspectRatio} • {exp.fps}fps ({exp.status.toUpperCase()} {exp.progress}%)
                </div>
                <div style={{ fontSize: '11.5px', color: exp.errorMessage ? '#DC2626' : '#64748B' }}>
                  {exp.errorMessage || `Trim: ${exp.trimStartSec}s → ${exp.trimEndSec !== null ? `${exp.trimEndSec}s` : 'end'}`}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                {exp.status === 'pending' && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onCancelExport(exp.id)}
                  >
                    <XCircle size={13} />
                    <span>Cancel</span>
                  </button>
                )}
                {exp.status === 'completed' && exp.outputAssetId && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onPreviewExportAsset(exp.outputAssetId!)}
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleDownloadExport(exp)}
                    >
                      <Download size={13} />
                      <span>Download MP4</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
