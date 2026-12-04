import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Image as ImageIcon, Sparkles, Upload, X } from 'lucide-react';
import { VideoModelStatus, VideoProject } from '../../types';

interface ImageToVideoFormProps {
  models: VideoModelStatus[];
  projects?: VideoProject[];
  selectedProjectId?: string | null;
  engineReady?: boolean;
  maxSourceImageMb: number;
  isSubmitting: boolean;
  onSubmit: (formData: FormData) => Promise<void>;
}

const FALLBACK_I2V_MODELS: VideoModelStatus[] = [
  {
    key: 'wan-i2v-14b-480p',
    name: 'Wan 2.1 Image-to-Video (14B 480p)',
    task: 'i2v',
    model_id: 'Wan-AI/Wan2.1-I2V-14B-480P-Diffusers',
    license: 'Apache-2.0',
    min_vram_gb: 24,
    status: 'unavailable',
    loaded_in_vram: false,
    reason: 'Self-hosted GPU engine offline'
  },
  {
    key: 'wan-i2v-14b-720p',
    name: 'Wan 2.1 Image-to-Video (14B 720p)',
    task: 'i2v',
    model_id: 'Wan-AI/Wan2.1-I2V-14B-720P-Diffusers',
    license: 'Apache-2.0',
    min_vram_gb: 24,
    status: 'unavailable',
    loaded_in_vram: false,
    reason: 'Self-hosted GPU engine offline'
  }
];

export const ImageToVideoForm: React.FC<ImageToVideoFormProps> = ({
  models,
  projects = [],
  selectedProjectId = null,
  engineReady = false,
  maxSourceImageMb,
  isSubmitting,
  onSubmit
}) => {
  const i2vModels = useMemo(() => {
    const filtered = models.filter((m) => m.task === 'i2v');
    return filtered.length > 0 ? filtered : FALLBACK_I2V_MODELS;
  }, [models]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('static image, distortion, watermark, blurry');
  const [selectedModel, setSelectedModel] = useState('wan-i2v-14b-480p');
  const [durationSeconds, setDurationSeconds] = useState<3 | 5>(3);
  const [fps, setFps] = useState<16 | 24>(16);
  const [projectId, setProjectId] = useState<string>(selectedProjectId || '');

  useEffect(() => {
    setProjectId(selectedProjectId || '');
  }, [selectedProjectId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = (file: File | null) => {
    setFileError(null);
    if (!file) return;

    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setFileError('Unsupported image format. Please select PNG, JPEG, or WEBP.');
      return;
    }
    if (file.size > maxSourceImageMb * 1024 * 1024) {
      setFileError(`Source image exceeds ${maxSourceImageMb} MB limit.`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFileError('Please upload a source image first.');
      return;
    }
    if (!prompt.trim() || prompt.trim().length < 3) return;

    const resolution = selectedModel === 'wan-i2v-14b-720p' ? '720p' : '480p';
    const formData = new FormData();
    formData.append('image', selectedFile);
    formData.append('prompt', prompt.trim());
    if (negativePrompt.trim()) {
      formData.append('negativePrompt', negativePrompt.trim());
    }
    formData.append('model', selectedModel);
    formData.append('resolution', resolution);
    formData.append('durationSeconds', String(durationSeconds));
    formData.append('fps', String(fps));
    if (projectId) {
      formData.append('projectId', projectId);
    }

    await onSubmit(formData);
  };

  const selectedModelMeta = i2vModels.find((m) => m.key === selectedModel) || i2vModels[0];

  return (
    <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="studio-form-group">
        <label className="studio-label">Source Reference Image *</label>
        {!previewUrl ? (
          <div
            className={`video-dropzone ${isDragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelect(e.dataTransfer.files?.[0] || null);
            }}
          >
            <Upload size={22} color="#6E56CF" />
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
              Click or drag &amp; drop source image
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748B' }}>
              PNG, JPEG, or WEBP • Max {maxSourceImageMb} MB
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
            />
          </div>
        ) : (
          <div className="video-source-preview-box">
            <img src={previewUrl} alt="Source reference preview" />
            <button
              type="button"
              onClick={handleClearImage}
              title="Remove image"
              style={{
                position: 'absolute',
                top: '8px',
                right: '8px',
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '9999px',
                width: '28px',
                height: '28px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={14} />
            </button>
          </div>
        )}
        {fileError && <span style={{ fontSize: '12px', color: '#DC2626', fontWeight: 600 }}>{fileError}</span>}
      </div>

      <div className="studio-form-group">
        <label className="studio-label">Motion / Animation Prompt *</label>
        <textarea
          className="input-field"
          rows={3}
          placeholder="Describe how the subject and camera should move (e.g., slow dolly zoom forward, hair swaying gently in wind)..."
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
        />
      </div>

      <div className="studio-form-group">
        <label className="studio-label">Wan Image-to-Video Model</label>
        <select
          className="input-field"
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
        >
          {i2vModels.map((m) => (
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
        disabled={!engineReady || isSubmitting || !selectedFile || prompt.trim().length < 3}
        title={!engineReady ? 'Requires self-hosted FastAPI Video AI Engine with GPU CUDA & Redis online' : undefined}
        style={{ padding: '12px', justifyContent: 'center' }}
      >
        {isSubmitting ? (
          <>
            <Sparkles size={15} className="spinner" />
            <span>Submitting Image-to-Video Job...</span>
          </>
        ) : (
          <>
            <ImageIcon size={15} />
            <span>{engineReady ? 'Generate Video from Image' : 'GPU Engine Offline (I2V Unavailable)'}</span>
          </>
        )}
      </button>
      {!engineReady && (
        <div style={{ fontSize: '11.5px', color: '#92400E', lineHeight: 1.4 }}>
          Image-to-Video requires a running FastAPI GPU worker (CUDA + Redis + FFmpeg).
        </div>
      )}
    </form>
  );
};
