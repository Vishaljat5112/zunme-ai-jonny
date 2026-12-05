import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Palette, Search, Maximize2, Sparkles, X } from 'lucide-react';
import {
  AppliedBrandKit,
  DesignCategoryId,
  DesignTemplate,
  InitializedDesignPayload
} from '../../types/designTypes';
import {
  DESIGN_CATEGORIES,
  DESIGN_TEMPLATES,
  applyBrandKitToConfig,
  buildCustomDefaultConfig
} from '../../data/designTemplatesData';
import { useApp } from '../../context/AppContext';
import { DesignCategoryNav } from '../../components/design/DesignCategoryNav';
import { DesignBrandKitBar } from '../../components/design/DesignBrandKitBar';
import { DesignTemplateGrid } from '../../components/design/DesignTemplateGrid';
import { DesignTemplatePreviewModal } from '../../components/design/DesignTemplatePreviewModal';
import { DesignCustomSizeModal } from '../../components/design/DesignCustomSizeModal';
import { DesignProjectGallery } from '../../components/design/DesignProjectGallery';
import { DESIGN_HANDOFF_STORAGE_KEY } from '../../components/design/DesignEditorLaunchStage';
import '../../styles/dashboard.css';
import '../../components/design/DesignStudio.css';

export const DesignStudioHubPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast, libraryItems } = useApp();

  const [activeCategory, setActiveCategory] = useState<DesignCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedBrand, setAppliedBrand] = useState<AppliedBrandKit | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<DesignTemplate | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  // Hydrate preselected brand passed from Brand Identity Studio (/user/design/branding)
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

  const categoryCounts = useMemo<Record<DesignCategoryId, number>>(() => {
    const counts = {} as Record<DesignCategoryId, number>;
    DESIGN_CATEGORIES.forEach((cat) => {
      if (cat.id === 'all') counts[cat.id] = DESIGN_TEMPLATES.length;
      else if (cat.id === 'custom') counts[cat.id] = 1;
      else {
        counts[cat.id] = DESIGN_TEMPLATES.filter(
          (tpl) => tpl.category === cat.id || tpl.categories.includes(cat.id)
        ).length;
      }
    });
    return counts;
  }, []);

  const filteredTemplates = useMemo(() => {
    if (activeCategory === 'custom') {
      // Custom category highlights Custom Canvas Size plus flexible aspect presets matching search
      const q = searchQuery.trim().toLowerCase();
      if (!q) return [];
      return DESIGN_TEMPLATES.filter(
        (tpl) =>
          tpl.name.toLowerCase().includes(q) ||
          tpl.description.toLowerCase().includes(q) ||
          tpl.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const byCategory =
      activeCategory === 'all'
        ? DESIGN_TEMPLATES
        : DESIGN_TEMPLATES.filter(
            (tpl) => tpl.category === activeCategory || tpl.categories.includes(activeCategory)
          );

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byCategory;

    return byCategory.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.metadata.platform.toLowerCase().includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [activeCategory, searchQuery]);

  const activeCategoryMeta = useMemo(
    () => DESIGN_CATEGORIES.find((c) => c.id === activeCategory) || DESIGN_CATEGORIES[0],
    [activeCategory]
  );

  const handoffToEditorStage = (payload: InitializedDesignPayload) => {
    try {
      sessionStorage.setItem(DESIGN_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Non-fatal if sessionStorage unavailable
    }
    showToast(`Initialized "${payload.title}" (${payload.width}×${payload.height} px).`, 'success');
    navigate('/user/design/editor', { state: payload });
  };

  const handleCreateFromTemplate = (
    template: DesignTemplate,
    customTitle?: string,
    useBrand = Boolean(appliedBrand)
  ) => {
    const activeBrandForInit = useBrand ? appliedBrand : null;
    const hydratedConfig = applyBrandKitToConfig(template.defaultConfig, activeBrandForInit);
    const title =
      customTitle?.trim() ||
      (activeBrandForInit ? `${activeBrandForInit.brandName} — ${template.name}` : `${template.name}`);

    const payload: InitializedDesignPayload = {
      draftId: `dsn_${Date.now().toString(36)}`,
      title,
      category: template.category,
      templateId: template.id,
      templateName: template.name,
      isCustomSize: false,
      width: template.width,
      height: template.height,
      appliedBrand: activeBrandForInit,
      defaultConfig: hydratedConfig,
      metadata: template.metadata,
      initializedAt: new Date().toISOString()
    };

    setPreviewTemplate(null);
    handoffToEditorStage(payload);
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
    const payload: InitializedDesignPayload = {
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
        platform: 'Custom Canvas',
        recommendedFormat: 'PNG',
        dpiHint: `${width}×${height} px Custom Artboard`,
        safeAreaNote: 'Keep primary focal elements away from outer 4% edge margin.',
        useCase: 'Bespoke digital graphic, print card, or campaign layout.'
      },
      initializedAt: new Date().toISOString()
    };

    setCustomModalOpen(false);
    handoffToEditorStage(payload);
  };

  return (
    <div className="dashboard-page-container design-hub-page">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Palette size={26} color="#6E56CF" />
            Creative Design Studio
          </h1>
          <p className="dashboard-subtitle">
            Start brand identity assets, advertising creatives, social media graphics, and marketing banners from curated templates synced with your saved Brand Kit.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <Link to="/user/design/advertising" className="btn btn-outline">
            Advertising Creatives
          </Link>
          <Link to="/user/multimodal" className="btn btn-outline">
            <Sparkles size={15} /> AI Image Studio
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCustomModalOpen(true)}
          >
            <Maximize2 size={15} /> Custom Size
          </button>
        </div>
      </header>

      {/* Search & Active Category Summary */}
      <div className="filter-toolbar" style={{ marginBottom: 0 }}>
        <div className="search-box-wrap">
          <Search size={16} />
          <input
            type="text"
            className="input-field"
            placeholder="Search templates by name, platform, size, or tag (e.g. YouTube, Logo, 1080)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search design templates"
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
                cursor: 'pointer',
                padding: '4px'
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div style={{ fontSize: '12.5px', color: '#5F6B85', fontWeight: 600 }}>
          Showing <strong style={{ color: '#111625' }}>{activeCategoryMeta.label}</strong>
          {activeCategory !== 'custom' && ` (${filteredTemplates.length} templates)`}
        </div>
      </div>

      {/* Category Navigation */}
      <DesignCategoryNav
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        categoryCounts={categoryCounts}
      />

      {/* Brand Kit Integration Bar (Reusing existing BRAND records from BusinessWorkspacePage) */}
      <DesignBrandKitBar
        appliedBrand={appliedBrand}
        onApplyBrand={(brand) => setAppliedBrand(brand)}
        onClearBrand={() => setAppliedBrand(null)}
      />

      {/* Template Grid Section */}
      <section className="glass-panel" aria-label="Ready-to-Use Design Templates">
        <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
          <div>
            <div className="panel-title">{activeCategoryMeta.label}</div>
            <div className="panel-subtitle" style={{ marginTop: '2px' }}>
              {activeCategoryMeta.description}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCustomModalOpen(true)}
          >
            <Maximize2 size={13} /> Custom Dimensions
          </button>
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

      {/* Existing Project Gallery (Real backend library_items only) */}
      <DesignProjectGallery
        activeCategory={activeCategory}
        onStartFromScratch={() => setCustomModalOpen(true)}
      />

      {/* Modals */}
      <DesignTemplatePreviewModal
        template={previewTemplate}
        appliedBrand={appliedBrand}
        onClose={() => setPreviewTemplate(null)}
        onInitializeDesign={(tpl, title, useBrand) => handleCreateFromTemplate(tpl, title, useBrand)}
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
