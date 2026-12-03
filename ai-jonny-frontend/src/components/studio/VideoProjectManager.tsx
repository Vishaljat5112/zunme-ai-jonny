import React, { useState } from 'react';
import { Edit2, FolderOpen, Plus, Trash2, Check, X, Film } from 'lucide-react';
import { VideoAsset, VideoProject } from '../../types';

interface VideoProjectManagerProps {
  projects: VideoProject[];
  selectedProject: VideoProject | null;
  projectAssets: VideoAsset[];
  allUserAssets: VideoAsset[];
  loading: boolean;
  error: string | null;
  onCreateProject: (title: string, description?: string) => Promise<void>;
  onSelectProject: (projectId: string) => Promise<void>;
  onRenameProject: (projectId: string, newTitle: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onAttachAsset: (projectId: string, assetId: string) => Promise<void>;
  onDeleteProjectAsset: (projectId: string, assetId: string) => Promise<void>;
  onOpenEditor: (asset?: VideoAsset) => void;
}

export const VideoProjectManager: React.FC<VideoProjectManagerProps> = ({
  projects,
  selectedProject,
  projectAssets,
  allUserAssets,
  loading,
  error,
  onCreateProject,
  onSelectProject,
  onRenameProject,
  onDeleteProject,
  onAttachAsset,
  onDeleteProjectAsset,
  onOpenEditor
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [attachAssetId, setAttachAssetId] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 2) return;
    setCreating(true);
    try {
      await onCreateProject(newTitle.trim(), newDesc.trim() || undefined);
      setNewTitle('');
      setNewDesc('');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRename = async (projectId: string) => {
    if (renameValue.trim().length < 2) return;
    await onRenameProject(projectId, renameValue.trim());
    setRenamingId(null);
  };

  const attachableAssets = allUserAssets.filter(
    (a) => !projectAssets.some((pa) => pa.id === a.id)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Create Project Form */}
      <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#FAFBFD', padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
        <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#111625' }}>
          Create New Video Project
        </div>
        <input
          type="text"
          className="input-field"
          placeholder="Project title (e.g., Product Demo Q4)"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          minLength={2}
          maxLength={200}
          required
        />
        <input
          type="text"
          className="input-field"
          placeholder="Optional description"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          maxLength={500}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={creating || newTitle.trim().length < 2}
          style={{ justifyContent: 'center' }}
        >
          <Plus size={14} />
          <span>{creating ? 'Creating...' : 'Create Project'}</span>
        </button>
      </form>

      {error && (
        <div className="video-status-banner error" style={{ fontSize: '12.5px' }}>
          {error}
        </div>
      )}

      {/* Projects List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="studio-label" style={{ margin: 0 }}>Your Video Projects ({projects.length})</span>
          {loading && <span style={{ fontSize: '11.5px', color: '#64748B' }}>Loading...</span>}
        </div>

        {projects.length === 0 && !loading && !error && (
          <div style={{ fontSize: '12.5px', color: '#64748B', padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            No video projects yet. Create a project above to organize clips, trim settings, and FFmpeg exports.
          </div>
        )}

        {projects.map((proj) => {
          const isSelected = selectedProject?.id === proj.id;
          return (
            <div
              key={proj.id}
              className={`video-project-row ${isSelected ? 'active' : ''}`}
              onClick={() => {
                if (renamingId !== proj.id) onSelectProject(proj.id);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                {renamingId === proj.id ? (
                  <div style={{ display: 'flex', gap: '6px', flex: 1 }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      className="input-field"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      style={{ padding: '4px 8px', fontSize: '12.5px' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSaveRename(proj.id)}
                      title="Save name"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setRenamingId(null)}
                      title="Cancel"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {proj.title}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {proj.status} • {proj.assetCount} asset{proj.assetCount === 1 ? '' : 's'} • {proj.exportCount} export{proj.exportCount === 1 ? '' : 's'}
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '2px' }}>
                      Updated {new Date(proj.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                )}

                {renamingId !== proj.id && (
                  <div style={{ display: 'flex', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setRenamingId(proj.id);
                        setRenameValue(proj.title);
                      }}
                      title="Rename project"
                    >
                      <Edit2 size={13} />
                    </button>
                    {confirmDeleteId === proj.id ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ background: '#DC2626', color: '#FFFFFF', border: 'none' }}
                        onClick={async () => {
                          await onDeleteProject(proj.id);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        title="Delete project"
                      >
                        <Trash2 size={13} color="#DC2626" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Project Asset Attachment & Actions */}
      {selectedProject && (
        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span className="studio-label" style={{ margin: 0 }}>
              Project Assets ({projectAssets.length})
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onOpenEditor(projectAssets[0])}
            >
              <FolderOpen size={13} />
              <span>Open Editor</span>
            </button>
          </div>

          {attachableAssets.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <select
                className="input-field"
                value={attachAssetId}
                onChange={(e) => setAttachAssetId(e.target.value)}
                style={{ fontSize: '12px', padding: '6px 8px', flex: '1 1 170px', minWidth: 0 }}
              >
                <option value="">Attach existing uploaded/generated clip...</option>
                {attachableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.kind})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!attachAssetId}
                onClick={async () => {
                  if (!attachAssetId) return;
                  await onAttachAsset(selectedProject.id, attachAssetId);
                  setAttachAssetId('');
                }}
              >
                Attach
              </button>
            </div>
          )}

          {projectAssets.length === 0 ? (
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              No clips in this project yet. Upload a clip or attach one above.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {projectAssets.map((asset) => (
                <div
                  key={asset.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    background: '#FFFFFF'
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0, cursor: 'pointer' }}
                    onClick={() => onOpenEditor(asset)}
                  >
                    <Film size={14} color="#6E56CF" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {asset.title}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        {asset.kind} {asset.durationSeconds ? `• ${asset.durationSeconds}s` : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onDeleteProjectAsset(selectedProject.id, asset.id)}
                    title="Delete asset"
                  >
                    <Trash2 size={13} color="#DC2626" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
