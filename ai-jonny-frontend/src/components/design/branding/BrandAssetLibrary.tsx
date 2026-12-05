import React, { useState } from 'react';
import { FolderOpen, Trash2, Upload, Image as ImageIcon, RefreshCw } from 'lucide-react';
import {
  BRAND_ASSET_CATEGORY_LABELS,
  BrandAssetCategory,
  BrandAssetRecord,
  BrandIdentityRecord
} from '../../../types/brandTypes';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { useResolvedBrandMedia } from './useResolvedBrandMedia';

interface BrandAssetCardProps {
  asset: BrandAssetRecord;
  onDelete: (asset: BrandAssetRecord) => void;
}

const BrandAssetCard: React.FC<BrandAssetCardProps> = ({ asset, onDelete }) => {
  const resolved = useResolvedBrandMedia(asset.assetUrl);

  return (
    <article className="design-project-card">
      <div className="design-project-preview" style={{ padding: '10px', background: '#FAFBFD' }}>
        {resolved ? (
          <img src={resolved} alt={asset.title} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        ) : asset.spec ? (
          <div style={{ textAlign: 'center', padding: '8px' }}>
            <div
              style={{
                display: 'inline-flex',
                padding: '6px 12px',
                borderRadius: '8px',
                backgroundColor: String(asset.spec.primaryColor || '#6E56CF'),
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: '13px'
              }}
            >
              {String(asset.spec.wordmark || asset.spec.symbolText || asset.title)}
            </div>
          </div>
        ) : (
          <ImageIcon size={24} color="#6E56CF" />
        )}
      </div>

      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {asset.title}
        </div>
        <div style={{ fontSize: '11px', color: '#6E56CF', fontWeight: 700 }}>
          {BRAND_ASSET_CATEGORY_LABELS[asset.category]}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '6px' }}>
          <span style={{ fontSize: '10.5px', color: '#94A3B8' }}>
            {new Date(asset.createdAt).toLocaleDateString()}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ color: '#DC2626', borderColor: '#FCA5A5', padding: '4px 8px' }}
            onClick={() => onDelete(asset)}
            aria-label={`Delete ${asset.title}`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </article>
  );
};

interface BrandAssetLibraryProps {
  brands: BrandIdentityRecord[];
  activeBrandId: string | null;
  assets: BrandAssetRecord[];
  isLoading: boolean;
  onRefresh: () => void;
}

export const BrandAssetLibrary: React.FC<BrandAssetLibraryProps> = ({
  brands,
  activeBrandId,
  assets,
  isLoading,
  onRefresh
}) => {
  const { showToast } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<BrandAssetCategory | 'all'>('all');
  const [uploadCategory, setUploadCategory] = useState<BrandAssetCategory>('primary_logo');
  const [uploadBrandId, setUploadBrandId] = useState<string>(activeBrandId || '');
  const [isUploading, setIsUploading] = useState(false);

  const visibleAssets = assets.filter((a) => {
    const catOk = selectedCategory === 'all' || a.category === selectedCategory;
    return catOk;
  });

  const handleUploadAsset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Only PNG, JPEG, WEBP, or GIF files are permitted for image uploads.', 'warning');
      e.target.value = '';
      return;
    }

    setIsUploading(true);
    try {
      await apiClient.uploadBrandAssetFile({
        file,
        category: uploadCategory,
        brandId: uploadBrandId || activeBrandId || null
      });
      showToast(`Uploaded "${file.name}" to Brand Asset Library.`, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Asset upload failed.', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteAsset = async (asset: BrandAssetRecord) => {
    try {
      await apiClient.deleteBrandAsset(asset.id);
      showToast(`Deleted "${asset.title}".`, 'info');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete asset.', 'error');
    }
  };

  return (
    <section className="glass-panel" aria-label="Brand Asset Library">
      <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <FolderOpen size={18} color="#6E56CF" />
            Brand Asset Library ({assets.length})
          </div>
          <div className="panel-subtitle">
            Organize primary logos, secondary logos, icons, color palettes, typography specs, illustrations, and backgrounds securely per user.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="input-field"
            style={{ width: 'auto', minWidth: '150px' }}
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value as BrandAssetCategory)}
            aria-label="Upload category"
          >
            {(Object.keys(BRAND_ASSET_CATEGORY_LABELS) as BrandAssetCategory[]).map((cat) => (
              <option key={cat} value={cat}>{BRAND_ASSET_CATEGORY_LABELS[cat]}</option>
            ))}
          </select>

          {brands.length > 0 && (
            <select
              className="input-field"
              style={{ width: 'auto', minWidth: '140px' }}
              value={uploadBrandId || activeBrandId || ''}
              onChange={(e) => setUploadBrandId(e.target.value)}
              aria-label="Associate with brand"
            >
              <option value="">All / Shared Brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.brandName}</option>
              ))}
            </select>
          )}

          <label className="btn btn-primary btn-sm" style={{ cursor: isUploading ? 'wait' : 'pointer' }}>
            <Upload size={13} />
            <span>{isUploading ? 'Uploading...' : 'Upload Asset'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: 'none' }}
              disabled={isUploading}
              onChange={handleUploadAsset}
            />
          </label>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="filter-pills-row" style={{ marginBottom: '16px' }}>
        <button
          type="button"
          className={`filter-pill ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          All Assets ({assets.length})
        </button>
        {(Object.keys(BRAND_ASSET_CATEGORY_LABELS) as BrandAssetCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {BRAND_ASSET_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="design-empty-box">
          <RefreshCw size={22} color="#6E56CF" />
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#111625' }}>Loading brand assets...</div>
        </div>
      ) : visibleAssets.length === 0 ? (
        <div className="design-empty-box">
          <ImageIcon size={24} color="#6E56CF" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
            No assets in this category yet
          </div>
          <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '460px' }}>
            Upload PNG/JPEG graphics above or save customized wordmarks from Logo Design Workspace.
          </div>
        </div>
      ) : (
        <div className="branding-asset-grid">
          {visibleAssets.map((asset) => (
            <BrandAssetCard key={asset.id} asset={asset} onDelete={handleDeleteAsset} />
          ))}
        </div>
      )}
    </section>
  );
};
