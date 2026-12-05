import React, { useState, useMemo, useEffect } from 'react';
import { Sparkles, Video } from 'lucide-react';
import { VideoModelStatus, VideoProject } from '../../types';

interface TextToVideoFormProps {
  models: VideoModelStatus[];
  projects?: VideoProject[];
  selectedProjectId?: string | null;
  engineReady: boolean;
  isSubmitting: boolean;
  onSubmit: (payload: {
    prompt: string;
    negativePrompt?: string;
    model: string;
    durationSeconds: 3 | 5;
    fps: 16 | 24;
    aspectRatio: '16:9' | '9:16' | '1:1';
    resolution: '480p' | '720p';
    projectId?: string | null;
  }) => Promise<void>;
}

const FALLBACK_T2V_MODELS: VideoModelStatus[] = [
  {
    key: 'wan-t2v-1.3b',
    name: 'Wan 2.1 Text-to-Video (1.3B)',
    task: 't2v',
    model_id: 'Wan-AI/Wan2.1-T2V-1.3B-Diffusers',
    license: 'Apache-2.0',
    min_vram_gb: 10,
    status: 'unavailable',
    loaded_in_vram: false,
    reason: 'Self-hosted GPU engine offline'
  },
  {
    key: 'wan-t2v-14b',
    name: 'Wan 2.1 Text-to-Video (14B)',
    task: 't2v',
    model_id: 'Wan-AI/Wan2.1-T2V-14B-Diffusers',
    license: 'Apache-2.0',
    min_vram_gb: 24,
    status: 'unavailable',
    loaded_in_vram: false,
    reason: 'Self-hosted GPU engine offline'
  }
];

export const TextToVideoForm: React.FC<TextToVideoFormProps> = ({
  models,
  projects = [],
  selectedProjectId = null,
  engineReady,
  isSubmitting,
  onSubmit
}) => {
  const t2vModels = useMemo(() => {
    const filtered = models.filter((m) => m.task === 't2v');
    return filtered.length > 0 ? filtered : FALLBACK_T2V_MODELS;
  }, [models]);

  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('blurry, low quality, distorted faces, flicker, watermark');
  const [selectedModel, setSelectedModel] = useState<string>('wan-t2v-1.3b');
  const [resolution, setResolution] = useState<'480p' | '720p'>('480p');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [durationSeconds, setDurationSeconds] = useState<3 | 5>(3);
  const [fps, setFps] = useState<16 | 24>(16);
  const [projectId, setProjectId] = useState<string>(selectedProjectId || '');

  useEffect(() => {
    setProjectId(selectedProjectId || '');
  }, [selectedProjectId]);

  const selectedModelMeta = t2vModels.find((m) => m.key === selectedModel) || t2vModels[0];
  const supports720p = selectedModel !== 'wan-t2v-1.3b';

  const handleModelChange = (modelKey: string) => {
    setSelectedModel(modelKey);
    if (modelKey === 'wan-t2v-1.3b' && resolution === '720p') {
      setResolution('480p');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || prompt.trim().length < 3) return;
    await onSubmit({
      prompt: prompt.trim(),
      negativePrompt: negativePrompt.trim() || undefined,
      model: selectedModel,
      durationSeconds,
      fps,
      aspectRatio,
      resolution: supports720p ? resolution : '480p',
      projectId: projectId || null
    });
  };

  return (
    <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="studio-form-group">
        <label className="studio-label">Text-to-Video Prompt *</label>
        <textarea
          className="input-field"
          rows={3}
          placeholder="Describe the scene, camera movement, lighting, and subject motion..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          minLength={3}
          maxLength={2000}
          required
        />
      </div>

      <div className="studio-form-group">
        <label className="studio-label">Negative Prompt (Optional)</label>
        <input
          type="text"
          className="input-field"
          value={negativePrompt}
          onChange={(e) => setNegativePrompt(e.target.value)}
          maxLength={1000}
        />
      </div>

      <div className="studio-form-group">
        <label className="studio-label">Self-Hosted Video Model</label>
        <select
          className="input-field"
          value={selectedModel}
          onChange={(e) => handleModelChange(e.target.value)}
        >
          {t2vModels.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name} — [{m.status.toUpperCase()}]
            </option>
          ))}
        </select>
        {selectedModelMeta?.reason && (
          <span style={{ fontSize: '11.5px', color: '#B45309' }}>
            {selectedModelMeta.reason}
          </span>
        )}
      </div>

      <div className="form-grid-2">
        <div className="studio-form-group">
          <label className="studio-label">Resolution</label>
          <select
            className="input-field"
            value={supports720p ? resolution : '480p'}
            onChange={(e) => setResolution(e.target.value as '480p' | '720p')}
          >
            <option value="480p">480p (Wan Standard)</option>
            {supports720p && <option value="720p">720p HD (14B / Hunyuan)</option>}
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
      </div>

      <div className="form-grid-2">
        <div className="studio-form-group">
          <label className="studio-label">Duration</label>
          <select
            className="input-field"
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(Number(e.target.value) as 3 | 5)}
          >
            <option value={3}>3 Seconds</option>
            <option value={5}>5 Seconds</option>
          </select>
        </div>

        <div className="studio-form-group">
          <label className="studio-label">Frame Rate (FPS)</label>
          <select
            className="input-field"
            value={fps}
            onChange={(e) => setFps(Number(e.target.value) as 16 | 24)}
          >
            <option value={16}>16 FPS (Wan Native)</option>
            <option value={24}>24 FPS (Cinematic)</option>
          </select>
        </div>
      </div>

      {projects.length > 0 && (
        <div className="studio-form-group">
          <label className="studio-label">Save to Video Project (Optional)</label>
          <select
            className="input-field"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">Standalone Video Library</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="submit"
        className="btn btn-primary btn-block"
        disabled={!engineReady || isSubmitting || prompt.trim().length < 3}
        title={!engineReady ? 'Requires self-hosted FastAPI Video AI Engine with GPU CUDA & Redis online' : undefined}
        style={{ padding: '12px', justifyContent: 'center' }}
      >
        {isSubmitting ? (
          <>
            <Sparkles size={15} className="spinner" />
            <span>Submitting Video Job...</span>
          </>
        ) : (
          <>
            <Video size={15} />
            <span>{engineReady ? 'Generate Video (T2V)' : 'GPU Engine Offline (T2V Unavailable)'}</span>
          </>
        )}
      </button>
      {!engineReady && (
        <div style={{ fontSize: '11.5px', color: '#92400E', lineHeight: 1.4 }}>
          Text-to-Video requires a running FastAPI GPU worker (CUDA + Redis + FFmpeg). Use the Upload tab to preview local videos anytime.
        </div>
      )}
    </form>
  );
};
