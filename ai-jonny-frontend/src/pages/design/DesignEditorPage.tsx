import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Download,
  Copy,
  RefreshCw,
  AlertCircle,
  Palette,
  Hand,
  Grid,
  Magnet,
  RotateCcw,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import {
  AppliedBrandKit,
  DesignCategoryId,
  DesignElementConfig,
  DesignTemplate,
  EditableDesignDocument,
  InitializedDesignPayload
} from '../../types/designTypes';
import { applyBrandKitToConfig, buildCustomDefaultConfig } from '../../data/designTemplatesData';
import { apiClient } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';
import { DesignCanvasStage } from '../../components/design/editor/DesignCanvasStage';
import { DesignEditorLeftSidebar } from '../../components/design/editor/DesignEditorLeftSidebar';
import { DesignEditorRightInspector } from '../../components/design/editor/DesignEditorRightInspector';
import { DesignExportPreviewModal } from '../../components/design/editor/DesignExportPreviewModal';
import { DESIGN_HANDOFF_STORAGE_KEY } from '../../components/design/DesignEditorLaunchStage';
import '../../styles/dashboard.css';
import '../../components/design/DesignStudio.css';
import '../../components/design/editor/DesignEditor.css';

interface HistoryState {
  past: EditableDesignDocument[];
  present: EditableDesignDocument;
  future: EditableDesignDocument[];
}

function createInitialDocFromHandoff(handoff: InitializedDesignPayload | null): EditableDesignDocument {
  if (handoff && handoff.defaultConfig) {
    return {
      ...handoff.defaultConfig,
      width: handoff.width,
      height: handoff.height
    };
  }
  const fallback = buildCustomDefaultConfig(1080, 1080, null);
  return {
    ...fallback,
    width: 1080,
    height: 1080
  };
}

export const DesignEditorPage: React.FC = () => {
  const { designId } = useParams<{ designId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshLibrary, showToast } = useApp();

  const initialHandoff = (() => {
    const navState = location.state as InitializedDesignPayload | null;
    if (navState && navState.draftId) return navState;
    try {
      const saved = sessionStorage.getItem(DESIGN_HANDOFF_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as InitializedDesignPayload) : null;
    } catch {
      return null;
    }
  })();

  const [projectId, setProjectId] = useState<string | null>(designId || null);
  const [title, setTitle] = useState<string>(initialHandoff?.title || 'Untitled Ad Design');
  const [category, setCategory] = useState<DesignCategoryId>(initialHandoff?.category || 'advertising');
  const [templateId, setTemplateId] = useState<string | null>(initialHandoff?.templateId || null);
  const [templateName, setTemplateName] = useState<string>(initialHandoff?.templateName || 'Custom Canvas');
  const [appliedBrand, setAppliedBrand] = useState<AppliedBrandKit | null>(initialHandoff?.appliedBrand || null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | undefined>(undefined);

  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: createInitialDocFromHandoff(initialHandoff),
    future: []
  }));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState<number>(0.55);

  const [loadingProject, setLoadingProject] = useState(Boolean(designId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // MP-05 Editor Controls, Autosave, Restore, & Mobile Panel Switcher
  const [panMode, setPanMode] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [autosaveEnabled, setAutosaveEnabled] = useState(true);
  const [isDirty, setIsDirty] = useState(!designId);
  const [saveConflict, setSaveConflict] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'tools' | 'canvas' | 'inspector'>('canvas');
  const lastSavedSnapshotRef = useRef<{ title: string; doc: EditableDesignDocument } | null>(null);
  const inFlightSaveRef = useRef(false);

  const doc = history.present;

  // Auto-calculate comfortable fit zoom whenever dimensions initialize
  const computeFitZoom = useCallback((w: number, h: number) => {
    const z = Math.min(540 / Math.max(w, 1), 460 / Math.max(h, 1));
    return Math.max(0.25, Math.min(1.2, Math.round(z * 20) / 20));
  }, []);

  useEffect(() => {
    if (!designId) {
      setZoom(computeFitZoom(doc.width, doc.height));
      return;
    }

    let cancelled = false;
    setLoadingProject(true);
    setLoadError(null);

    apiClient
      .getDesign(designId)
      .then(async (res) => {
        if (cancelled) return;
        const p = res.design;
        setProjectId(p.id);
        setTitle(p.title);
        setCategory(p.category);
        setTemplateId(p.templateId);
        setTemplateName(p.templateName);
        setLastUpdatedAt(p.updatedAt);
        lastSavedSnapshotRef.current = { title: p.title, doc: p.document };
        setIsDirty(false);
        setHistory({ past: [], present: p.document, future: [] });
        setZoom(computeFitZoom(p.width, p.height));
        setSelectedIds([]);

        if (p.brandId) {
          try {
            const brandRes = await apiClient.getBrand(p.brandId);
            if (!cancelled && brandRes.brand) {
              const b = brandRes.brand;
              setAppliedBrand({
                sourceItemId: b.id,
                brandName: b.brandName,
                tagline: b.tagline,
                voiceTone: b.voiceTone,
                primaryColor: b.primaryColor,
                secondaryColor: b.secondaryColor,
                headingFont: b.headingFont,
                bodyFont: b.bodyFont,
                logoUrl: b.logoUrl
              });
            }
          } catch {
            // Brand kit optional if deleted later
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load saved design project.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProject(false);
      });

    return () => {
      cancelled = true;
    };
  }, [designId, computeFitZoom]);

  const updateDocument = useCallback(
    (updater: (prev: EditableDesignDocument) => EditableDesignDocument, recordHistory = true) => {
      setIsDirty(true);
      setHistory((prev) => {
        const nextDoc = updater(prev.present);
        if (!recordHistory) {
          return { ...prev, present: nextDoc };
        }
        return {
          past: [...prev.past.slice(-29), prev.present],
          present: nextDoc,
          future: []
        };
      });
    },
    []
  );

  // Unsaved changes browser close warning
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Temporary Spacebar hold-to-pan shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPanMode(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setPanMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future]
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1)
      };
    });
  }, []);

  // Keyboard shortcuts (Undo, Redo, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isEditingInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        updateDocument(
          (prev) => ({
            ...prev,
            elements: prev.elements.filter((el) => !selectedIds.includes(el.id))
          }),
          true
        );
        setSelectedIds([]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selectedIds, updateDocument]);

  const handleSaveProject = useCallback(async (silent = false, forceOverwrite = false) => {
    if (inFlightSaveRef.current) return;
    inFlightSaveRef.current = true;
    setIsSaving(true);
    try {
      if (projectId) {
        const res = await apiClient.updateDesign(projectId, {
          title: title.trim() || 'Untitled Creative Design',
          category,
          brandId: appliedBrand?.sourceItemId || null,
          width: doc.width,
          height: doc.height,
          aspectLabel: `${doc.width}×${doc.height}`,
          document: doc,
          expectedUpdatedAt: forceOverwrite ? undefined : lastUpdatedAt,
          forceOverwrite
        });
        setLastUpdatedAt(res.design.updatedAt);
        lastSavedSnapshotRef.current = { title: res.design.title, doc: res.design.document };
        setSaveConflict(false);
        setIsDirty(false);
        if (!silent) showToast(`Saved changes to "${res.design.title}".`, 'success');
      } else {
        const res = await apiClient.createDesign({
          title: title.trim() || 'Untitled Creative Design',
          category,
          templateId,
          templateName,
          brandId: appliedBrand?.sourceItemId || null,
          brandName: appliedBrand?.brandName || null,
          width: doc.width,
          height: doc.height,
          aspectLabel: `${doc.width}×${doc.height}`,
          document: doc
        });
        setProjectId(res.design.id);
        setLastUpdatedAt(res.design.updatedAt);
        lastSavedSnapshotRef.current = { title: res.design.title, doc: res.design.document };
        setSaveConflict(false);
        setIsDirty(false);
        if (!silent) showToast(`Saved "${res.design.title}" to My Designs.`, 'success');
        navigate(`/user/design/editor/${res.design.id}`, { replace: true });
      }
      await refreshLibrary();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      if (apiErr?.status === 409) {
        setSaveConflict(true);
        showToast('Design was updated in another session. Restore latest or confirm overwrite.', 'warning');
      } else if (!silent) {
        showToast(err instanceof Error ? err.message : 'Failed to save design project.', 'error');
      }
    } finally {
      inFlightSaveRef.current = false;
      setIsSaving(false);
    }
  }, [projectId, title, category, appliedBrand, doc, lastUpdatedAt, templateId, templateName, refreshLibrary, showToast, navigate]);

  // Debounced autosave for persisted projects (paused if conflict detected)
  useEffect(() => {
    if (!autosaveEnabled || !projectId || !isDirty || isSaving || loadingProject || saveConflict) return;
    const timer = window.setTimeout(() => {
      handleSaveProject(true, false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [autosaveEnabled, projectId, isDirty, isSaving, loadingProject, saveConflict, handleSaveProject]);

  const handleRestoreLastSaved = async () => {
    if (projectId) {
      try {
        const res = await apiClient.getDesign(projectId);
        const p = res.design;
        setTitle(p.title);
        setCategory(p.category);
        setLastUpdatedAt(p.updatedAt);
        lastSavedSnapshotRef.current = { title: p.title, doc: p.document };
        setHistory({ past: [], present: p.document, future: [] });
        setSelectedIds([]);
        setSaveConflict(false);
        setIsDirty(false);
        showToast('Restored latest saved checkpoint from database.', 'info');
        return;
      } catch {
        // Fallback to local snapshot if network reload fails
      }
    }
    const snap = lastSavedSnapshotRef.current;
    if (!snap) return;
    setTitle(snap.title);
    setHistory({ past: [], present: snap.doc, future: [] });
    setSelectedIds([]);
    setSaveConflict(false);
    setIsDirty(false);
    showToast('Restored design to last saved checkpoint.', 'info');
  };

  const handleDeleteCurrentProject = async () => {
    if (!projectId) return;
    if (!window.confirm(`Delete saved project "${title}"? This action cannot be undone.`)) return;
    try {
      await apiClient.deleteDesign(projectId);
      setIsDirty(false);
      await refreshLibrary();
      showToast(`Deleted "${title}".`, 'info');
      navigate('/user/design/advertising');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    }
  };

  const handleNavigateBack = () => {
    if (isDirty && !window.confirm('You have unsaved canvas changes. Leave without saving?')) {
      return;
    }
    navigate('/user/design/advertising');
  };

  const handleDuplicateProject = async () => {
    if (!projectId) {
      await handleSaveProject();
      return;
    }
    try {
      const res = await apiClient.duplicateDesign(projectId);
      showToast(`Duplicated as "${res.design.title}".`, 'success');
      await refreshLibrary();
      navigate(`/user/design/editor/${res.design.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to duplicate project.', 'error');
    }
  };

  const handleApplyTemplate = (tpl: DesignTemplate) => {
    const nextConfig = applyBrandKitToConfig(tpl.defaultConfig, appliedBrand);
    setTemplateId(tpl.id);
    setTemplateName(tpl.name);
    setCategory(tpl.category);
    updateDocument(
      () => ({
        ...nextConfig,
        width: tpl.width,
        height: tpl.height
      }),
      true
    );
    setSelectedIds([]);
    setZoom(computeFitZoom(tpl.width, tpl.height));
    showToast(`Applied template "${tpl.name}" (${tpl.width}×${tpl.height}).`, 'success');
  };

  const selectedTextElement =
    selectedIds.length === 1
      ? doc.elements.find(
          (el) => el.id === selectedIds[0] && (el.type === 'text' || el.type === 'badge')
        ) || null
      : null;

  const selectedImageElementId =
    selectedIds.length === 1
      ? doc.elements.find(
          (el) => el.id === selectedIds[0] && (el.type === 'image' || el.type === 'image-placeholder')
        )?.id || null
      : null;

  if (loadingProject) {
    return (
      <div className="dashboard-page-container">
        <div className="design-empty-box">
          <RefreshCw size={24} color="#6E56CF" className="spin" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
            Loading interactive design project...
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="dashboard-page-container">
        <div className="design-empty-box" style={{ borderColor: '#FCA5A5', background: '#FEF2F2' }}>
          <AlertCircle size={24} color="#DC2626" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#991B1B' }}>{loadError}</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/user/design/advertising')}>
            <ArrowLeft size={14} /> Back to Advertising Creatives
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="design-editor-shell">
      {/* Top Action Bar */}
      <header className="design-editor-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleNavigateBack}
          >
            <ArrowLeft size={14} /> Creatives Hub
          </button>

          <input
            type="text"
            className="input-field"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setIsDirty(true);
            }}
            aria-label="Design Project Title"
            style={{ width: '210px', fontWeight: 700 }}
          />

          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', padding: '4px 9px', background: '#F1F5F9', borderRadius: '999px' }}>
            {doc.width} × {doc.height} px
          </span>

          {appliedBrand && (
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#6E56CF', padding: '4px 10px', background: '#F5F3FF', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Palette size={12} /> {appliedBrand.brandName}
            </span>
          )}

          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: isSaving ? '#6E56CF' : isDirty ? '#D97706' : '#059669',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isSaving ? <RefreshCw size={11} className="spin" /> : <CheckCircle2 size={11} />}
            {isSaving ? 'Saving...' : isDirty ? 'Unsaved changes' : 'All changes saved'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleUndo} disabled={history.past.length === 0} title="Undo (Ctrl/Cmd+Z)">
            <Undo2 size={14} />
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleRedo} disabled={history.future.length === 0} title="Redo (Ctrl/Cmd+Shift+Z)">
            <Redo2 size={14} />
          </button>

          {projectId && isDirty && lastSavedSnapshotRef.current && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleRestoreLastSaved} title="Restore last saved checkpoint">
              <RotateCcw size={13} /> Restore
            </button>
          )}

          {projectId && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 600, color: '#475569', padding: '0 4px', cursor: 'pointer' }}>
              <input type="checkbox" checked={autosaveEnabled} onChange={(e) => setAutosaveEnabled(e.target.checked)} />
              Autosave
            </label>
          )}

          {projectId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleDuplicateProject} title="Duplicate project">
              <Copy size={13} />
            </button>
          )}

          {projectId && (
            <button type="button" className="btn btn-outline btn-sm" style={{ color: '#DC2626', borderColor: '#FCA5A5' }} onClick={handleDeleteCurrentProject} title="Delete project">
              <Trash2 size={13} />
            </button>
          )}

          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleSaveProject(false, false)} disabled={isSaving}>
            <Save size={14} /> {isSaving ? 'Saving...' : projectId ? 'Save' : 'Save Project'}
          </button>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => setExportOpen(true)}>
            <Download size={14} /> Preview &amp; Export
          </button>
        </div>
      </header>

      {saveConflict && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '10px 14px',
            borderRadius: '12px',
            background: '#FEF3C7',
            border: '1px solid #F59E0B',
            fontSize: '12.5px',
            color: '#92400E',
            fontWeight: 600
          }}
        >
          <span>Version conflict: A newer save exists in another session.</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleRestoreLastSaved}>
              Reload Server Version
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSaveProject(false, true)}>
              Overwrite Anyway
            </button>
          </div>
        </div>
      )}

      {/* Responsive Mobile/Tablet Panel Switcher */}
      <div className="design-editor-mobile-switcher" role="tablist" aria-label="Editor View Switcher">
        <button type="button" className={`tab-item-btn ${mobilePanel === 'tools' ? 'active' : ''}`} onClick={() => setMobilePanel('tools')}>
          Tools
        </button>
        <button type="button" className={`tab-item-btn ${mobilePanel === 'canvas' ? 'active' : ''}`} onClick={() => setMobilePanel('canvas')}>
          Canvas
        </button>
        <button type="button" className={`tab-item-btn ${mobilePanel === 'inspector' ? 'active' : ''}`} onClick={() => setMobilePanel('inspector')}>
          Inspector
        </button>
      </div>

      {/* Main 3-Column Editor Workspace */}
      <div className="design-editor-workspace">
        <div className={mobilePanel !== 'tools' ? 'design-editor-panel-hidden-mobile' : ''} style={{ display: 'flex', minHeight: 0 }}>
          <DesignEditorLeftSidebar
            doc={doc}
            appliedBrand={appliedBrand}
            selectedTextElement={selectedTextElement}
            selectedImageElementId={selectedImageElementId}
            onAddElement={(el) => {
              updateDocument((prev) => ({ ...prev, elements: [...prev.elements, el] }), true);
              setSelectedIds([el.id]);
            }}
            onUpdateDocument={updateDocument}
            onApplyTemplate={handleApplyTemplate}
            onSelectBrandKit={(brand) => {
              setAppliedBrand(brand);
              setIsDirty(true);
            }}
            onApplyBrandStyling={(brand) => {
              setAppliedBrand(brand);
              setIsDirty(true);
            }}
          />
        </div>

        <main className={`design-canvas-viewport ${mobilePanel !== 'canvas' ? 'design-editor-panel-hidden-mobile' : ''}`} aria-label="Interactive Canvas Workspace">
          <div className="design-canvas-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${panMode ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setPanMode((p) => !p)}
                title="Toggle Canvas Pan Tool (or hold Space)"
              >
                <Hand size={13} /> {panMode ? 'Panning On' : 'Pan'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${showGrid ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setShowGrid((g) => !g)}
                title="Toggle Visual Grid Overlay"
              >
                <Grid size={13} /> Grid
              </button>
              <button
                type="button"
                className={`btn btn-sm ${snapToGrid ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setSnapToGrid((s) => !s)}
                title="Toggle Snap to Grid"
              >
                <Magnet size={13} /> Snap
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '3px 7px' }}
                onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.1) * 20) / 20))}
                aria-label="Zoom out"
              >
                <ZoomOut size={13} />
              </button>
              <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '46px', textAlign: 'center', color: '#111625' }}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '3px 7px' }}
                onClick={() => setZoom((z) => Math.min(1.75, Math.round((z + 0.1) * 20) / 20))}
                aria-label="Zoom in"
              >
                <ZoomIn size={13} />
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ fontSize: '11px', padding: '3px 8px' }}
                onClick={() => setZoom(computeFitZoom(doc.width, doc.height))}
              >
                Fit
              </button>
            </div>
          </div>

          <DesignCanvasStage
            doc={doc}
            appliedBrand={appliedBrand}
            selectedIds={selectedIds}
            zoom={zoom}
            panMode={panMode}
            showGrid={showGrid}
            snapToGrid={snapToGrid}
            onSelectElements={setSelectedIds}
            onCommitElementsChange={(nextElements: DesignElementConfig[], recordHistory = true) =>
              updateDocument((prev) => ({ ...prev, elements: nextElements }), recordHistory)
            }
          />
        </main>

        <div className={mobilePanel !== 'inspector' ? 'design-editor-panel-hidden-mobile' : ''} style={{ display: 'flex', minHeight: 0 }}>
          <DesignEditorRightInspector
            doc={doc}
            selectedIds={selectedIds}
            onSelectElements={setSelectedIds}
            onUpdateDocument={updateDocument}
          />
        </div>
      </div>

      <DesignExportPreviewModal
        isOpen={exportOpen}
        title={title}
        doc={doc}
        appliedBrand={appliedBrand}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
};
