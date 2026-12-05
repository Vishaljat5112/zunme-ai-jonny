import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Palette,
  Plus,
  Sparkles,
  BookOpen,
  FolderOpen,
  Layers,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import {
  BRAND_ARCHETYPES,
  BrandAssetRecord,
  BrandIdentityRecord
} from '../../types/brandTypes';
import { apiClient } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';
import { BrandCreationWizard } from '../../components/design/branding/BrandCreationWizard';
import { LogoDesignWorkspace } from '../../components/design/branding/LogoDesignWorkspace';
import { BrandKitManager } from '../../components/design/branding/BrandKitManager';
import { BrandGuidelinesPreview } from '../../components/design/branding/BrandGuidelinesPreview';
import { BrandAssetLibrary } from '../../components/design/branding/BrandAssetLibrary';
import '../../styles/dashboard.css';
import '../../components/design/DesignStudio.css';
import '../../components/design/branding/BrandingStudio.css';

type BrandWorkspaceTab =
  | 'overview'
  | 'wizard'
  | 'logo-studio'
  | 'brand-kits'
  | 'guidelines'
  | 'assets';

export const BrandIdentityPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshLibrary, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<BrandWorkspaceTab>('overview');
  const [brands, setBrands] = useState<BrandIdentityRecord[]>([]);
  const [assets, setAssets] = useState<BrandAssetRecord[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [editingBrand, setEditingBrand] = useState<BrandIdentityRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAssetsLoading, setIsAssetsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBrands = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.listBrands();
      const loaded = res.brands || [];
      setBrands(loaded);
      setSelectedBrandId((prev) => {
        if (prev && loaded.some((b) => b.id === prev)) return prev;
        return loaded[0]?.id || null;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Brand Identity records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    setIsAssetsLoading(true);
    try {
      const res = await apiClient.listBrandAssets();
      setAssets(res.assets || []);
    } catch {
      // Non-fatal if assets call fails initially; list stays empty
    } finally {
      setIsAssetsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBrands();
    loadAssets();
  }, [loadBrands, loadAssets]);

  const activeBrand = brands.find((b) => b.id === selectedBrandId) || brands[0] || null;
  const activeArchetype = activeBrand
    ? BRAND_ARCHETYPES.find((a) => a.id === activeBrand.archetype)
    : null;

  const handleBrandSaved = async (saved: BrandIdentityRecord) => {
    setBrands((prev) => {
      const exists = prev.some((b) => b.id === saved.id);
      return exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [saved, ...prev];
    });
    setSelectedBrandId(saved.id);
    setEditingBrand(saved);
    setActiveTab('brand-kits');
    await refreshLibrary();
  };

  const handleDeleteBrand = async (brand: BrandIdentityRecord) => {
    try {
      await apiClient.deleteBrand(brand.id);
      setBrands((prev) => prev.filter((b) => b.id !== brand.id));
      if (editingBrand?.id === brand.id) setEditingBrand(null);
      if (selectedBrandId === brand.id) setSelectedBrandId(null);
      showToast(`Deleted brand "${brand.brandName}".`, 'info');
      await refreshLibrary();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete brand.', 'error');
    }
  };

  const recentBrands = brands.slice(0, 4);

  return (
    <div className="dashboard-page-container design-hub-page">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Palette size={26} color="#6E56CF" />
            Branding &amp; Brand Identity Studio
          </h1>
          <p className="dashboard-subtitle">
            Build brand personalities, custom color palettes, typography systems, logo variations, and printable Brand Guidelines synced with Creative Design Studio.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <Link to="/business/brand-profile" className="btn btn-outline">
            Business Brand Profile <ExternalLink size={14} />
          </Link>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() =>
              navigate('/user/design', {
                state: activeBrand ? { preselectedBrandId: activeBrand.id } : undefined
              })
            }
          >
            Design Studio <ArrowRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingBrand(null);
              setActiveTab('wizard');
            }}
          >
            <Plus size={15} /> Create New Brand
          </button>
        </div>
      </header>

      {/* Metrics Summary */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon-box"><Layers size={16} /></span>
            <span className="metric-badge positive">MySQL Synced</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#111625' }}>{brands.length}</div>
          <div style={{ fontSize: '12px', color: '#64748B' }}>Saved Brand Profiles &amp; Kits</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon-box"><FolderOpen size={16} /></span>
            <span className="metric-badge positive">User Scoped</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#111625' }}>{assets.length}</div>
          <div style={{ fontSize: '12px', color: '#64748B' }}>Brand Logos &amp; Visual Assets</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon-box"><Sparkles size={16} /></span>
            <span className="metric-badge positive">Active Kit</span>
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeBrand ? activeBrand.brandName : 'None Selected'}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B' }}>
            {activeArchetype ? `${activeArchetype.name} Archetype` : 'Create a brand to activate'}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="tabs-nav-bar" aria-label="Branding Studio Sections" style={{ marginBottom: 0 }}>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          My Brands Dashboard
        </button>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'wizard' ? 'active' : ''}`}
          onClick={() => setActiveTab('wizard')}
        >
          {editingBrand ? 'Edit Brand Wizard' : 'Create New Brand'}
        </button>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'logo-studio' ? 'active' : ''}`}
          onClick={() => setActiveTab('logo-studio')}
        >
          Logo Design Workspace
        </button>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'brand-kits' ? 'active' : ''}`}
          onClick={() => setActiveTab('brand-kits')}
        >
          Saved Brand Kits ({brands.length})
        </button>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'guidelines' ? 'active' : ''}`}
          onClick={() => setActiveTab('guidelines')}
        >
          <BookOpen size={14} /> Brand Guidelines
        </button>
        <button
          type="button"
          className={`tab-item-btn ${activeTab === 'assets' ? 'active' : ''}`}
          onClick={() => setActiveTab('assets')}
        >
          Brand Assets ({assets.length})
        </button>
      </nav>

      {/* Active Brand Quick Switcher */}
      {brands.length > 0 && activeTab !== 'wizard' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '10px 14px',
            background: '#FFFFFF',
            border: '1px solid #E8ECF5',
            borderRadius: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Active Brand Context:</span>
            {brands.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`filter-pill ${selectedBrandId === b.id ? 'active' : ''}`}
                onClick={() => setSelectedBrandId(b.id)}
              >
                {b.brandName}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-outline btn-sm" onClick={loadBrands} disabled={isLoading}>
            <RefreshCw size={12} className={isLoading ? 'spin' : ''} /> Sync
          </button>
        </div>
      )}

      {/* Loading & Error Guards */}
      {isLoading && (
        <div className="design-empty-box">
          <RefreshCw size={22} color="#6E56CF" />
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#111625' }}>
            Loading Brand Identity profiles...
          </div>
        </div>
      )}

      {!isLoading && errorMsg && (
        <div className="design-empty-box" style={{ borderColor: '#FCA5A5', background: '#FEF2F2' }}>
          <AlertCircle size={22} color="#DC2626" />
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#991B1B' }}>{errorMsg}</div>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadBrands}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Tab Content */}
      {!isLoading && !errorMsg && activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <BrandKitManager
            brands={recentBrands}
            selectedBrandId={selectedBrandId}
            onSelectBrand={(b) => setSelectedBrandId(b.id)}
            onEditBrand={(b) => {
              setEditingBrand(b);
              setSelectedBrandId(b.id);
              setActiveTab('wizard');
            }}
            onDeleteBrand={handleDeleteBrand}
            onCreateNew={() => {
              setEditingBrand(null);
              setActiveTab('wizard');
            }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625' }}>Logo Design Workspace</div>
              <div style={{ fontSize: '12.5px', color: '#5F6B85' }}>
                Customize wordmark typography, light/dark surface badges, or upload custom PNG/JPEG logos.
              </div>
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => setActiveTab('logo-studio')}>
                Open Logo Studio <ArrowRight size={13} />
              </button>
            </div>

            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625' }}>Brand Guidelines Generator</div>
              <div style={{ fontSize: '12.5px', color: '#5F6B85' }}>
                Organize color hex/RGB codes, typography hierarchy, Do&apos;s &amp; Don&apos;ts, and export PDF handbooks.
              </div>
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => setActiveTab('guidelines')}>
                Open Guidelines <ArrowRight size={13} />
              </button>
            </div>

            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625' }}>Creative Design Studio Sync</div>
              <div style={{ fontSize: '12.5px', color: '#5F6B85' }}>
                Apply your active brand palette, fonts, and logo directly onto ad and social design templates.
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                onClick={() =>
                  navigate('/user/design', {
                    state: activeBrand ? { preselectedBrandId: activeBrand.id } : undefined
                  })
                }
              >
                Open Design Studio <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

      {!isLoading && !errorMsg && activeTab === 'wizard' && (
        <BrandCreationWizard
          editingBrand={editingBrand}
          onSaved={handleBrandSaved}
          onCancelEdit={() => setEditingBrand(null)}
          onOpenLogoWorkspace={() => setActiveTab('logo-studio')}
        />
      )}

      {!isLoading && !errorMsg && activeTab === 'logo-studio' && (
        <LogoDesignWorkspace
          activeBrand={activeBrand}
          onBrandUpdated={handleBrandSaved}
          onAssetCreated={loadAssets}
        />
      )}

      {!isLoading && !errorMsg && activeTab === 'brand-kits' && (
        <BrandKitManager
          brands={brands}
          selectedBrandId={selectedBrandId}
          onSelectBrand={(b) => setSelectedBrandId(b.id)}
          onEditBrand={(b) => {
            setEditingBrand(b);
            setSelectedBrandId(b.id);
            setActiveTab('wizard');
          }}
          onDeleteBrand={handleDeleteBrand}
          onCreateNew={() => {
            setEditingBrand(null);
            setActiveTab('wizard');
          }}
        />
      )}

      {!isLoading && !errorMsg && activeTab === 'guidelines' && (
        <BrandGuidelinesPreview
          activeBrand={activeBrand}
          onBrandUpdated={handleBrandSaved}
        />
      )}

      {!isLoading && !errorMsg && activeTab === 'assets' && (
        <BrandAssetLibrary
          brands={brands}
          activeBrandId={selectedBrandId}
          assets={assets}
          isLoading={isAssetsLoading}
          onRefresh={loadAssets}
        />
      )}
    </div>
  );
};
