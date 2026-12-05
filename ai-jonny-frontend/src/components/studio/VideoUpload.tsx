import React, { useState, useRef, useEffect } from 'react';
import { Film, Upload } from 'lucide-react';
import { VideoProject } from '../../types';

interface VideoUploadProps {
  maxVideoUploadMb: number;
  projects?: VideoProject[];
  selectedProjectId?: string | null;
  isUploading: boolean;
  uploadProgress: number;
  onUpload: (file: File, title?: string, projectId?: string | null) => Promise<void>;
}

const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.mov', '.webm', '.mkv'];

export const VideoUpload: React.FC<VideoUploadProps> = ({
  maxVideoUploadMb,
  projects = [],
  selectedProjectId = null,
  isUploading,
  uploadProgress,
  onUpload
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState<string>(selectedProjectId || '');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProjectId(selectedProjectId || '');
  }, [selectedProjectId]);

  const handleFile = (file: File | null) => {
    setError(null);
    if (!file) return;

    const lower = file.name.toLowerCase();
    const hasExt = ALLOWED_VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!hasExt) {
      setError('Unsupported file format. Allowed: MP4, MOV, WebM, MKV.');
      return;
    }
    if (file.size > maxVideoUploadMb * 1024 * 1024) {
      setError(`Video file exceeds maximum allowed size (${maxVideoUploadMb} MB).`);
      return;
    }

    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a video file to upload.');
      return;
    }
    setError(null);
    try {
      await onUpload(selectedFile, title, projectId || undefined);
      setSelectedFile(null);
      setTitle('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="studio-form-group">
        <label className="studio-label">Upload Existing Video *</label>
        <div
          className={`video-dropzone ${isDragging ? 'dragging' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files?.[0] || null);
          }}
        >
          <Upload size={22} color="#6E56CF" />
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
            {selectedFile ? selectedFile.name : 'Click or drag & drop a video file'}
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748B' }}>
            {selectedFile
              ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
              : `MP4, MOV, WebM, MKV • Max ${maxVideoUploadMb} MB`}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv"
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0] || null)}
          />
        </div>
      </div>

      <div className="studio-form-group">
        <label className="studio-label">Video Title (Optional)</label>
        <input
          type="text"
          className="input-field"
          placeholder="e.g., Product Launch Clip"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
        />
      </div>

      {projects.length > 0 && (
        <div className="studio-form-group">
          <label className="studio-label">Assign to Video Project (Optional)</label>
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

      {isUploading && (
        <div className="video-status-banner info">
          <div style={{ fontSize: '12px', fontWeight: 700 }}>Uploading video... {uploadProgress}%</div>
          <div className="video-progress-track">
            <div className="video-progress-fill" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {error && (
        <div className="video-status-banner error" style={{ fontSize: '12.5px', fontWeight: 600 }}>
          {error}
        </div>
      )}

      <button
        type="submit"
        className="btn btn-primary btn-block"
        disabled={isUploading || !selectedFile}
        style={{ padding: '12px', justifyContent: 'center' }}
      >
        <Film size={15} />
        <span>{isUploading ? `Uploading (${uploadProgress}%)...` : 'Upload & Preview Video'}</span>
      </button>
    </form>
  );
};
