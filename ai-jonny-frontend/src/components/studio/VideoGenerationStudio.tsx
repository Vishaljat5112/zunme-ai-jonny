import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Film, FolderKanban, Image as ImageIcon, Upload, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import {
  VideoAsset,
  VideoEditConfig,
  VideoExportJob,
  VideoHealthResponse,
  VideoJobStatus,
  VideoProject
} from '../../types';
import { TextToVideoForm } from './TextToVideoForm';
import { ImageToVideoForm } from './ImageToVideoForm';
import { VideoUpload } from './VideoUpload';
import { VideoGenerationStatus } from './VideoGenerationStatus';
import { VideoPreview } from './VideoPreview';
import { VideoProjectManager } from './VideoProjectManager';
import { VideoProjectEditor } from './VideoProjectEditor';
import './StudioStyles.css';
import './VideoStudio.css';

type StudioSubMode = 't2v' | 'i2v' | 'upload' | 'projects';

export const VideoGenerationStudio: React.FC = () => {
  const { user, refreshLibrary, showToast } = useApp();

  const [mode, setMode] = useState<StudioSubMode>('t2v');
  const [health, setHealth] = useState<VideoHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [assets, setAssets] = useState<VideoAsset[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<VideoAsset | null>(null);

  // MP-04 Project & Editor State
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<VideoProject | null>(null);
  const [projectAssets, setProjectAssets] = useState<VideoAsset[]>([]);
  const [projectExports, setProjectExports] = useState<VideoExportJob[]>([]);
  const [showEditor, setShowEditor] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [activeJob, setActiveJob] = useState<VideoJobStatus | null>(null);
  const lastT2VPayloadRef = useRef<Parameters<typeof apiClient.generateTextToVideo>[0] | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const exportPollTimerRef = useRef<number | null>(null);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await apiClient.getVideoHealth();
      setHealth(res);
    } catch (err: unknown) {
      setHealth({
        success: false,
        engineReachable: false,
        error: err instanceof Error ? err.message : 'Unable to check Video AI Engine health.',
        engine: null,
        gpu: null,
        models: [],
        upload: { maxVideoUploadMb: 250, maxSourceImageMb: 20, ffprobeAvailable: false }
      });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    if (!user || !apiClient.getToken()) {
      setAssets([]);
      return;
    }
    setAssetsLoading(true);
    try {
      const res = await apiClient.getVideoAssets();
      const list = res.assets || [];
      setAssets(list);
      setSelectedAsset((prev) => prev || list[0] || null);
    } catch {
      // Preserve existing state
    } finally {
      setAssetsLoading(false);
    }
  }, [user]);

  const loadProjects = useCallback(async () => {
    if (!user || !apiClient.getToken()) {
      setProjects([]);
      return;
    }
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const res = await apiClient.getVideoProjects();
      setProjects(res.projects || []);
    } catch (err: unknown) {
      setProjectsError(err instanceof Error ? err.message : 'Failed to load video projects.');
    } finally {
      setProjectsLoading(false);
    }
  }, [user]);

  const openProjectDetail = useCallback(async (projectId: string) => {
    try {
      const res = await apiClient.getVideoProject(projectId);
      setSelectedProject(res.project);
      setProjectAssets(res.assets || []);
      setProjectExports(res.exports || []);
      if (res.assets?.length) {
        const active = res.assets.find((a) => a.id === res.project.activeAssetId) || res.assets[0];
        setSelectedAsset(active);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to open video project.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadHealth();
    loadAssets();
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (exportPollTimerRef.current) window.clearInterval(exportPollTimerRef.current);
    };
  }, [loadHealth, loadAssets]);

  useEffect(() => {
    if (healthLoading) return;
    if (health?.exportInfrastructure?.schemaReady === false) {
      setProjects([]);
      setProjectsError(
        'Video Studio database migration (010_video_studio_schema.sql) is pending approval/backup. Video upload and preview remain available.'
      );
      return;
    }
    if (health?.exportInfrastructure?.schemaReady === true) {
      loadProjects();
    }
  }, [healthLoading, health?.exportInfrastructure?.schemaReady, loadProjects]);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const startPollingJob = (jobId: string) => {
    stopPolling();
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const res = await apiClient.getVideoJobStatus(jobId);
        setActiveJob(res.job);
        if (res.job.status === 'completed') {
          stopPolling();
          if (res.asset) {
            setAssets((prev) => [res.asset!, ...prev.filter((a) => a.id !== res.asset!.id)]);
            setSelectedAsset(res.asset);
            await refreshLibrary();
            if (res.asset.projectId) {
              await loadProjects();
              if (selectedProject?.id === res.asset.projectId) {
                await openProjectDetail(res.asset.projectId);
              }
            }
            showToast('Video generated and ready for playback!', 'success');
          }
        } else if (res.job.status === 'failed' || res.job.status === 'cancelled') {
          stopPolling();
          if (res.job.status === 'failed') {
            showToast(res.job.error || 'Video generation failed.', 'error');
          }
        }
      } catch (err: unknown) {
        stopPolling();
        showToast(err instanceof Error ? err.message : 'Lost connection while polling video job.', 'error');
      }
    }, 2500);
  };

  const startPollingExport = (exportId: string, projectId: string) => {
    if (exportPollTimerRef.current) {
      window.clearInterval(exportPollTimerRef.current);
    }
    exportPollTimerRef.current = window.setInterval(async () => {
      try {
        const res = await apiClient.getVideoExportStatus(exportId);
        const updated = res.exportJob;
        setProjectExports((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        if (updated.status === 'completed' || updated.status === 'failed' || updated.status === 'cancelled') {
          if (exportPollTimerRef.current) {
            window.clearInterval(exportPollTimerRef.current);
            exportPollTimerRef.current = null;
          }
          await openProjectDetail(projectId);
          if (updated.status === 'completed') {
            showToast('Video export completed!', 'success');
          } else if (updated.status === 'failed') {
            showToast(updated.errorMessage || 'Video export failed.', 'error');
          }
        }
      } catch {
        if (exportPollTimerRef.current) {
          window.clearInterval(exportPollTimerRef.current);
          exportPollTimerRef.current = null;
        }
      }
    }, 2500);
  };

  const handleSubmitT2V = async (payload: Parameters<typeof apiClient.generateTextToVideo>[0]) => {
    if (!user || !apiClient.getToken()) {
      showToast('Please sign in to generate videos.', 'warning');
      return;
    }
    lastT2VPayloadRef.current = payload;
    setIsSubmitting(true);
    try {
      const res = await apiClient.generateTextToVideo(payload);
      setActiveJob(res.job);
      showToast('Text-to-Video job queued!', 'info');
      startPollingJob(res.job.jobId);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to submit Text-to-Video job.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitI2V = async (formData: FormData) => {
    if (!user || !apiClient.getToken()) {
      showToast('Please sign in to generate videos.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await apiClient.generateImageToVideo(formData);
      setActiveJob(res.job);
      showToast('Image-to-Video job queued!', 'info');
      startPollingJob(res.job.jobId);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to submit Image-to-Video job.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadVideo = async (file: File, title?: string, projectId?: string | null) => {
    if (!user || !apiClient.getToken()) {
      showToast('Please sign in to upload videos.', 'warning');
      return;
    }
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const res = await apiClient.uploadVideoFile(file, title, setUploadProgress, projectId);
      setAssets((prev) => [res.asset, ...prev]);
      setSelectedAsset(res.asset);
      await refreshLibrary();
      if (projectId) {
        await loadProjects();
        if (selectedProject?.id === projectId) {
          await openProjectDetail(projectId);
        }
      }
      showToast('Video uploaded and ready for preview!', 'success');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await apiClient.cancelVideoJob(jobId);
      stopPolling();
      setActiveJob((prev) => (prev ? { ...prev, status: 'cancelled', statusMessage: 'Cancelled by user' } : prev));
      showToast('Video generation job cancelled.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel video job.', 'error');
    }
  };

  // MP-04 Project Handlers
  const handleCreateProject = async (title: string, description?: string) => {
    try {
      const res = await apiClient.createVideoProject({ title, description });
      setProjects((prev) => [res.project, ...prev]);
      setSelectedProject(res.project);
      setProjectAssets([]);
      setProjectExports([]);
      setShowEditor(true);
      showToast('Video project created!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create project.', 'error');
    }
  };

  const handleRenameProject = async (projectId: string, newTitle: string) => {
    try {
      const res = await apiClient.updateVideoProject(projectId, { title: newTitle });
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
      if (selectedProject?.id === projectId) setSelectedProject(res.project);
      showToast('Project renamed.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to rename project.', 'error');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await apiClient.deleteVideoProject(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (selectedProject?.id === projectId) {
        if (exportPollTimerRef.current) {
          window.clearInterval(exportPollTimerRef.current);
          exportPollTimerRef.current = null;
        }
        setSelectedProject(null);
        setProjectAssets([]);
        setProjectExports([]);
        setShowEditor(false);
      }
      await loadAssets();
      showToast('Project and associated assets deleted.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    }
  };

  const handleAttachAsset = async (projectId: string, assetId: string) => {
    try {
      await apiClient.attachAssetToVideoProject(projectId, assetId);
      await openProjectDetail(projectId);
      await loadProjects();
      showToast('Asset attached to project.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to attach asset.', 'error');
    }
  };

  const handleDeleteProjectAsset = async (projectId: string, assetId: string) => {
    try {
      await apiClient.deleteProjectAsset(projectId, assetId);
      await openProjectDetail(projectId);
      await loadProjects();
      await loadAssets();
      showToast('Project asset removed.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project asset.', 'error');
    }
  };

  const handleSaveEditConfig = async (
    projectId: string,
    activeAssetId: string | null,
    editConfig: VideoEditConfig
  ) => {
    try {
      const res = await apiClient.updateVideoProject(projectId, { activeAssetId, editConfig });
      setSelectedProject(res.project);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
      showToast('Editing configuration saved!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save editing configuration.', 'error');
    }
  };

  const handleTriggerExport = async (
    projectId: string,
    payload: {
      sourceAssetId: string;
      trimStartSec: number;
      trimEndSec: number | null;
      resolution: '480p' | '720p' | '1080p';
      aspectRatio: '16:9' | '9:16' | '1:1';
      fps: 16 | 24 | 30;
    }
  ) => {
    const res = await apiClient.createVideoExport(projectId, payload);
    setProjectExports((prev) => [res.exportJob, ...prev]);
    showToast('FFmpeg export job queued!', 'info');
    startPollingExport(res.exportJob.id, projectId);
  };

  const handleCancelExport = async (exportId: string) => {
    try {
      const res = await apiClient.cancelVideoExport(exportId);
      setProjectExports((prev) => prev.map((e) => (e.id === exportId ? res.exportJob : e)));
      showToast('Export cancelled.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel export.', 'error');
    }
  };

  const handlePreviewExportAsset = async (assetId: string) => {
    try {
      const res = await apiClient.getVideoAsset(assetId);
      setSelectedAsset(res.asset);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to load exported asset.', 'error');
    }
  };

  const engineReady = Boolean(
    health?.engineReachable &&
    health?.gpu?.cuda_available &&
    health?.engine?.redis_connected &&
    health?.engine?.ffmpeg_available
  );

  const ffmpegExportReady = Boolean(
    health?.exportInfrastructure?.ffmpegAvailable ?? health?.engine?.ffmpeg_available
  );
  const redisExportReady = Boolean(
    health?.exportInfrastructure?.redisConnected ?? health?.engine?.redis_connected
  );

  return (
    <div className="video-gen-studio-layout">
      {/* Left Controls / Projects Panel */}
      <div className="image-controls-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #F0F3FA', paddingBottom: '12px' }}>
          <Clapperboard size={20} color="#6E56CF" />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#111625', margin: 0 }}>
            AI Video Studio
          </h2>
        </div>

        <div className="video-mode-switcher-4">
          <button
            type="button"
            className={`video-mode-btn ${mode === 't2v' ? 'active' : ''}`}
            onClick={() => setMode('t2v')}
          >
            <Video size={14} />
            <span>T2V</span>
          </button>

          <button
            type="button"
            className={`video-mode-btn ${mode === 'i2v' ? 'active' : ''}`}
            onClick={() => setMode('i2v')}
          >
            <ImageIcon size={14} />
            <span>I2V</span>
          </button>

          <button
            type="button"
            className={`video-mode-btn ${mode === 'upload' ? 'active' : ''}`}
            onClick={() => setMode('upload')}
          >
            <Upload size={14} />
            <span>Upload</span>
          </button>

          <button
            type="button"
            className={`video-mode-btn ${mode === 'projects' ? 'active' : ''}`}
            onClick={() => setMode('projects')}
          >
            <FolderKanban size={14} />
            <span>Projects</span>
          </button>
        </div>

        {!user && (
          <div className="video-status-banner warning" style={{ fontSize: '12.5px' }}>
            Sign in with your account to generate AI videos, manage video projects, and export clips.
          </div>
        )}

        {mode === 't2v' && (
          <TextToVideoForm
            models={health?.models || []}
            projects={projects}
            selectedProjectId={selectedProject?.id || null}
            engineReady={engineReady}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmitT2V}
          />
        )}

        {mode === 'i2v' && (
          <ImageToVideoForm
            models={health?.models || []}
            projects={projects}
            selectedProjectId={selectedProject?.id || null}
            engineReady={engineReady}
            maxSourceImageMb={health?.upload?.maxSourceImageMb || 20}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmitI2V}
          />
        )}

        {mode === 'upload' && (
          <VideoUpload
            maxVideoUploadMb={health?.upload?.maxVideoUploadMb || 250}
            projects={projects}
            selectedProjectId={selectedProject?.id || null}
            isUploading={isUploading}
            uploadProgress={uploadProgress}
            onUpload={handleUploadVideo}
          />
        )}

        {mode === 'projects' && (
          <VideoProjectManager
            projects={projects}
            selectedProject={selectedProject}
            projectAssets={projectAssets}
            allUserAssets={assets}
            loading={projectsLoading}
            error={projectsError}
            onCreateProject={handleCreateProject}
            onSelectProject={openProjectDetail}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onAttachAsset={handleAttachAsset}
            onDeleteProjectAsset={handleDeleteProjectAsset}
            onOpenEditor={(asset) => {
              if (asset) setSelectedAsset(asset);
              setShowEditor(true);
            }}
          />
        )}
      </div>

      {/* Right Stage: Infrastructure Status, Preview, Editor & Saved Clips */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
        <VideoGenerationStatus
          health={health}
          healthLoading={healthLoading}
          onRefreshHealth={loadHealth}
          activeJob={activeJob}
          onCancelJob={handleCancelJob}
          onRetryJob={
            lastT2VPayloadRef.current && activeJob?.jobType === 't2v'
              ? () => handleSubmitT2V(lastT2VPayloadRef.current!)
              : undefined
          }
        />

        <VideoPreview asset={selectedAsset} />

        {selectedProject && (showEditor || mode === 'projects') && (
          <VideoProjectEditor
            project={selectedProject}
            assets={projectAssets}
            exportsList={projectExports}
            selectedAsset={selectedAsset}
            ffmpegAvailable={ffmpegExportReady}
            redisAvailable={redisExportReady}
            onSelectAsset={(a) => setSelectedAsset(a)}
            onSaveConfig={handleSaveEditConfig}
            onTriggerExport={handleTriggerExport}
            onCancelExport={handleCancelExport}
            onPreviewExportAsset={handlePreviewExportAsset}
          />
        )}

        {/* User Video Library Strip */}
        <div className="video-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '14.5px', color: '#111625' }}>
              <Film size={16} color="#6E56CF" />
              <span>Your Video Clips ({assets.length})</span>
            </div>
            {assetsLoading && <span style={{ fontSize: '12px', color: '#64748B' }}>Loading...</span>}
          </div>

          {assets.length === 0 ? (
            <div style={{ fontSize: '13px', color: '#64748B' }}>
              No uploaded or generated videos yet. Upload an MP4/MOV/WebM clip or generate via Wan when GPU workers are online.
            </div>
          ) : (
            <div className="video-assets-grid">
              {assets.map((item) => (
                <div
                  key={item.id}
                  className={`video-asset-tile ${selectedAsset?.id === item.id ? 'active' : ''}`}
                  onClick={() => setSelectedAsset(item)}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '11px', color: '#64748B' }}>
                    <span className="badge badge-neutral">{item.kind}</span>
                    {item.width && item.height && <span>{item.width}×{item.height}</span>}
                    <span>{(item.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
