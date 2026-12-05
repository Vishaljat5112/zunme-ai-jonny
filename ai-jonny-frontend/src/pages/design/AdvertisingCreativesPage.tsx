import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Megaphone,
  Search,
  Maximize2,
  Plus,
  RefreshCw,
  AlertCircle,
  Edit3,
  Copy,
  Trash2,
  FolderOpen,
  Clock,
  Sparkles,
  X
} from 'lucide-react';
import {
  AppliedBrandKit,
  DesignCategoryId,
  DesignProjectRecord,
  DesignTemplate,
  InitializedDesignPayload
} from '../../types/designTypes';
import {
  ADVERTISING_CATEGORIES,
  ADVERTISING_TEMPLATES
} from '../../data/advertisingTemplatesData';
import { applyBrandKitToConfig, buildCustomDefaultConfig } from '../../data/designTemplatesData';
import { apiClient } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';
import { DesignCategoryNav } from '../../components/design/DesignCategoryNav';
import { DesignBrandKitBar } from '../../components/design/DesignBrandKitBar';
import { DesignTemplateGrid } from '../../components/design/DesignTemplateGrid';
import { DesignTemplatePreviewModal } from '../../components/design/DesignTemplatePreviewModal';
import { DesignCustomSizeModal } from '../../components/design/DesignCustomSizeModal';
import { DesignTemplateThumbnail } from '../../components/design/DesignTemplateThumbnail';
import { DESIGN_HANDOFF_STORAGE_KEY } from '../../components/design/DesignEditorLaunchStage';
import '../../styles/dashboard.css';
import '../../components/design/DesignStudio.css';

type AdvertisingHubTab = 'templates' | 'my-designs' | 'recent';

export const AdvertisingCreativesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { libraryItems, showToast, refreshLibrary } = useApp();

  const [hubTab, setHubTab] = useState<AdvertisingHubTab>('templates');
  const [activeCategory, setActiveCategory] = useState<DesignCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedBrand, setAppliedBrand] = useState<AppliedBrandKit | null>(null);

  const [previewTemplate, setPreviewTemplate] = useState<DesignTemplate | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const [savedDesigns, setSavedDesigns] = useState<DesignProjectRecord[]>([]);
  const [loadingDesigns, setLoadingDesigns] = useState(true);
  const [designsError, setDesignsError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const loadSavedDesigns = useCallback(async () => {
    setLoadingDesigns(true);
    setDesignsError(null);
    try {
      const res = await apiClient.listDesigns();
      setSavedDesigns(res.designs || []);
    } catch (err) {
      setDesignsError(err instanceof Error ? err.message : 'Unable to load saved advertising designs.');
    } finally {
      setLoadingDesigns(false);
    }
  }, []);

  useEffect(() => {
    loadSavedDesigns();
  }, [loadSavedDesigns]);

  useEffect(() => {
    const preselectedId = (location.state as { preselectedBrandId?: string } | null)?.preselectedBrandId;
    if (!preselectedId) return;
    const match = libraryItems.find((item) => item.id === preselectedId && item.contentType === 'BRAND');
    if (!match) return;
    const meta = (
      match.sourceMetadata && !Array.isArray(match.sourceMetadata) ? match.sourceMetadata : {}
    ) as Record<string, unknown>;
    setAppliedBrand({
      sourceItemId: match.id,
      brandName: String(meta.brandName || match.title || 'Saved Brand'),
      tagline: String(meta.tagline || match.previewText || ''),
      voiceTone: String(meta.voiceTone || ''),
      primaryColor: String(meta.primaryColor || '#6E56CF'),
      secondaryColor: String(meta.secondaryColor || '#0EA5E9'),
      headingFont: String(meta.headingFont || 'Inter'),
      bodyFont: String(meta.bodyFont || 'Inter'),
      logoUrl: String(meta.logoUrl || '')
    });
  }, [location.state, libraryItems]);

  const categoryCounts = useMemo(() => {
    const counts = {} as Record<DesignCategoryId, number>;
    ADVERTISING_CATEGORIES.forEach((cat) => {
      if (cat.id === 'all') counts[cat.id] = ADVERTISING_TEMPLATES.length;
      else if (cat.id === 'custom') counts[cat.id] = 1;
      else {
        counts[cat.id] = ADVERTISING_TEMPLATES.filter(
          (tpl) => tpl.category === cat.id || tpl.categories.includes(cat.id)
        ).length;
      }
    });
    return counts;
  }, []);

  const filteredTemplates = useMemo(() => {
    if (activeCategory === 'custom') {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return [];
      return ADVERTISING_TEMPLATES.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    const byCat =
      activeCategory === 'all'
        ? ADVERTISING_TEMPLATES
        : ADVERTISING_TEMPLATES.filter(
            (t) => t.category === activeCategory || t.categories.includes(activeCategory)
          );

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byCat;
    return byCat.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.metadata.platform.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }, [activeCategory, searchQuery]);

  const launchEditor = (payload: InitializedDesignPayload) => {
    try {
      sessionStorage.setItem(DESIGN_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
    navigate('/user/design/editor', { state: payload });
  };

  const handleCreateFromTemplate = (
    template: DesignTemplate,
    customTitle?: string,
    useBrand = Boolean(appliedBrand)
  ) => {
    const activeBrandForInit = useBrand ? appliedBrand : null;
    const hydrated = applyBrandKitToConfig(template.defaultConfig, activeBrandForInit);
    const title =
      customTitle?.trim() ||
      (activeBrandForInit ? `${activeBrandForInit.brandName} — ${template.name}` : template.name);

    setPreviewTemplate(null);
    launchEditor({
      draftId: `dsn_${Date.now().toString(36)}`,
      title,
      category: template.category,
      templateId: template.id,
      templateName: template.name,
      isCustomSize: false,
      width: template.width,
      height: template.height,
      appliedBrand: activeBrandForInit,
      defaultConfig: hydrated,
      metadata: template.metadata,
      initializedAt: new Date().toISOString()
    });
  };

  const handleCreateCustomSize = ({
    title,
    width,
    height,
    useBrand
  }: {
    title: string;
    width: number;
    height: number;
    useBrand: boolean;
  }) => {
    const activeBrandForInit = useBrand ? appliedBrand : null;
    setCustomModalOpen(false);
    launchEditor({
      draftId: `dsn_${Date.now().toString(36)}`,
      title,
      category: 'custom',
      templateId: null,
      templateName: 'Custom Canvas Size',
      isCustomSize: true,
      width,
      height,
      appliedBrand: activeBrandForInit,
      defaultConfig: buildCustomDefaultConfig(width, height, activeBrandForInit),
      metadata: {
        platform: 'Custom Ad Size',
        recommendedFormat: 'PNG',
        dpiHint: `${width}×${height} px`,
        safeAreaNote: 'Keep key headline & CTA inside 90% safe area.',
        useCase: 'Custom advertising or marketing graphic.'
      },
      initializedAt: new Date().toISOString()
    });
  };

  const handleDuplicateDesign = async (design: DesignProjectRecord) => {
    try {
      const res = await apiClient.duplicateDesign(design.id);
      setSavedDesigns((prev) => [res.design, ...prev]);
      showToast(`Duplicated "${design.title}".`, 'success');
      await refreshLibrary();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to duplicate design.', 'error');
    }
  };

  const handleDeleteDesign = async (design: DesignProjectRecord) => {
    try {
      await apiClient.deleteDesign(design.id);
      setSavedDesigns((prev) => prev.filter((d) => d.id !== design.id));
      showToast(`Deleted "${design.title}".`, 'info');
      await refreshLibrary();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete design.', 'error');
    }
  };

  const handleRenameSubmit = async (designId: string) => {
    if (!renameValue.trim()) return;
    try {
      const res = await apiClient.updateDesign(designId, { title: renameValue.trim() });
      setSavedDesigns((prev) => prev.map((d) => (d.id === designId ? res.design : d)));
      setRenamingId(null);
      showToast(`Renamed project to "${res.design.title}".`, 'success');
      await refreshLibrary();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rename failed.', 'error');
    }
  };

  const visibleDesigns = useMemo(() => {
    const byCat =
      activeCategory === 'all'
        ? savedDesigns
        : savedDesigns.filter((d) => d.category === activeCategory || d.tags.includes(activeCategory));
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? byCat.filter((d) => d.title.toLowerCase().includes(q) || d.templateName.toLowerCase().includes(q))
      : byCat;
    return hubTab === 'recent' ? filtered.slice(0, 6) : filtered;
  }, [savedDesigns, activeCategory, searchQuery, hubTab]);

  return (
    <div className="dashboard-page-container design-hub-page">
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Megaphone size={26} color="#6E56CF" />
            Advertising Creatives &amp; Marketing Graphics
          </h1>
          <p className="dashboard-subtitle">
            Create, customize, edit, save, and export campaigns across Social Media Ads, Product Ads, Flash Sales, Google Display Banners, and Web Headers.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <Link to="/user/design" className="btn btn-outline">
            Design Studio Hub
          </Link>
          <button type="button" className="btn btn-outline" onClick={() => setCustomModalOpen(true)}>
            <Maximize2 size={15} /> Custom Size
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              handleCreateCustomSize({
                title: 'New Advertising Creative',
                width: 1080,
                height: 1080,
                useBrand: Boolean(appliedBrand)
              })
            }
          >
            <Plus size={15} /> Create New Design
          </button>
        </div>
      </header>

      {/* Top Hub Mode Tabs */}
      <nav className="tabs-nav-bar" aria-label="Advertising Creatives Views" style={{ marginBottom: 0 }}>
        <button
          type="button"
          className={`tab-item-btn ${hubTab === 'templates' ? 'active' : ''}`}
          onClick={() => setHubTab('templates')}
        >
          <Sparkles size={14} /> Available Templates ({ADVERTISING_TEMPLATES.length})
        </button>
        <button
          type="button"
          className={`tab-item-btn ${hubTab === 'my-designs' ? 'active' : ''}`}
          onClick={() => setHubTab('my-designs')}
        >
          <FolderOpen size={14} /> My Saved Designs ({savedDesigns.length})
        </button>
        <button
          type="button"
          className={`tab-item-btn ${hubTab === 'recent' ? 'active' : ''}`}
          onClick={() => setHubTab('recent')}
        >
          <Clock size={14} /> Recent Projects ({Math.min(savedDesigns.length, 6)})
        </button>
      </nav>

      {/* Search Bar */}
      <div className="filter-toolbar" style={{ marginBottom: 0 }}>
        <div className="search-box-wrap">
          <Search size={16} />
          <input
            type="text"
            className="input-field"
            placeholder="Search advertising templates, channels, offers, or saved projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                cursor: 'pointer'
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* 12 Advertising & Marketing Categories */}
      <DesignCategoryNav
        categories={ADVERTISING_CATEGORIES}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        categoryCounts={categoryCounts}
      />

      {/* Brand Kit Integration (Reusing MP-03 + Business Brand Profile) */}
      <DesignBrandKitBar
        appliedBrand={appliedBrand}
        onApplyBrand={(kit) => setAppliedBrand(kit)}
        onClearBrand={() => setAppliedBrand(null)}
      />

      {hubTab === 'templates' ? (
        <section className="glass-panel" aria-label="Advertising & Marketing Templates">
          <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
            <div>
              <div className="panel-title">
                {ADVERTISING_CATEGORIES.find((c) => c.id === activeCategory)?.label}
              </div>
              <div className="panel-subtitle">
                Every template opens directly inside the interactive canvas editor with editable text, images, shapes, layers, and Brand Kit styling.
              </div>
            </div>
          </div>

          <DesignTemplateGrid
            templates={filteredTemplates}
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            appliedBrand={appliedBrand}
            onPreviewTemplate={(tpl) => setPreviewTemplate(tpl)}
            onCreateFromTemplate={(tpl) => handleCreateFromTemplate(tpl)}
            onOpenCustomSize={() => setCustomModalOpen(true)}
            onResetFilters={() => {
              setActiveCategory('all');
              setSearchQuery('');
            }}
          />
        </section>
      ) : (
        <section className="glass-panel" aria-label="Saved Advertising Designs">
          <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
            <div>
              <div className="panel-title">
                {hubTab === 'recent' ? 'Recent Projects' : 'My Saved Advertising & Marketing Designs'}
              </div>
              <div className="panel-subtitle">
                Reopen saved designs with full layer, color, typography, and Brand Kit history preserved.
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadSavedDesigns} disabled={loadingDesigns}>
              <RefreshCw size={13} className={loadingDesigns ? 'spin' : ''} /> Refresh
            </button>
          </div>

          {loadingDesigns ? (
            <div className="design-empty-box">
              <RefreshCw size={22} color="#6E56CF" className="spin" />
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#111625' }}>Loading saved designs...</div>
            </div>
          ) : designsError ? (
            <div className="design-empty-box" style={{ borderColor: '#FCA5A5', background: '#FEF2F2' }}>
              <AlertCircle size={22} color="#DC2626" />
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#991B1B' }}>{designsError}</div>
              <button type="button" className="btn btn-outline btn-sm" onClick={loadSavedDesigns}>
                Retry
              </button>
            </div>
          ) : visibleDesigns.length === 0 ? (
            <div className="design-empty-box">
              <Megaphone size={26} color="#6E56CF" />
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
                No saved creative projects found
              </div>
              <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '460px' }}>
                Pick any Advertising or Marketing template and click Save Project inside the interactive editor to persist it here.
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setHubTab('templates')}>
                Browse Advertising Templates
              </button>
            </div>
          ) : (
            <div className="design-templates-grid">
              {visibleDesigns.map((design) => (
                <article key={design.id} className="design-template-card">
                  <div
                    className="design-template-thumb-stage"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/user/design/editor/${design.id}`)}
                  >
                    <span className="design-template-badge">{design.templateName}</span>
                    <span className="design-template-dims-badge">{design.width}×{design.height}</span>
                    <DesignTemplateThumbnail
                      width={design.width}
                      height={design.height}
                      config={design.document}
                      appliedBrand={null}
                    />
                  </div>

                  <div className="design-template-card-body">
                    {renamingId === design.id ? (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input-field"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameSubmit(design.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                        />
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleRenameSubmit(design.id)}>
                          Save
                        </button>
                      </div>
                    ) : (
                      <h3 className="design-template-card-title">{design.title}</h3>
                    )}

                    <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                      Updated {new Date(design.updatedAt).toLocaleDateString()}
                      {design.brandName ? ` • Brand: ${design.brandName}` : ''}
                    </div>

                    <div className="design-template-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => navigate(`/user/design/editor/${design.id}`)}
                      >
                        <Edit3 size={12} /> Open Editor
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setRenamingId(design.id);
                          setRenameValue(design.title);
                        }}
                        title="Rename"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleDuplicateDesign(design)}
                        title="Duplicate"
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#DC2626', borderColor: '#FCA5A5' }}
                        onClick={() => handleDeleteDesign(design)}
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <DesignTemplatePreviewModal
        template={previewTemplate}
        appliedBrand={appliedBrand}
        onClose={() => setPreviewTemplate(null)}
        onInitializeDesign={(tpl, customTitle, useBrand) =>
          handleCreateFromTemplate(tpl, customTitle, useBrand)
        }
      />

      <DesignCustomSizeModal
        isOpen={customModalOpen}
        appliedBrand={appliedBrand}
        onClose={() => setCustomModalOpen(false)}
        onCreateCustom={handleCreateCustomSize}
      />
    </div>
  );
};
