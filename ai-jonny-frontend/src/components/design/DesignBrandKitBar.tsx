import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Palette, Check, X, ExternalLink, Type } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppliedBrandKit } from '../../types/designTypes';

interface DesignBrandKitBarProps {
  appliedBrand: AppliedBrandKit | null;
  onApplyBrand: (brand: AppliedBrandKit) => void;
  onClearBrand: () => void;
}

export const DesignBrandKitBar: React.FC<DesignBrandKitBarProps> = ({
  appliedBrand,
  onApplyBrand,
  onClearBrand
}) => {
  const { libraryItems, brandProfile, showToast } = useApp();

  // Read existing persisted BRAND profiles created via BusinessWorkspacePage.tsx
  const savedBrandKits = useMemo<AppliedBrandKit[]>(() => {
    const brandItems = libraryItems.filter((item) => item.contentType === 'BRAND');
    return brandItems.map((item) => {
      const meta = (
        item.sourceMetadata && !Array.isArray(item.sourceMetadata) ? item.sourceMetadata : {}
      ) as Record<string, unknown>;

      return {
        sourceItemId: item.id,
        brandName: String(meta.brandName || item.title || 'Saved Brand'),
        tagline: String(meta.tagline || item.previewText || ''),
        voiceTone: String(meta.voiceTone || ''),
        primaryColor: String(meta.primaryColor || '#6E56CF'),
        secondaryColor: String(meta.secondaryColor || '#0EA5E9'),
        headingFont: String(meta.headingFont || 'Inter'),
        bodyFont: String(meta.bodyFont || 'Inter'),
        logoUrl: String(meta.logoUrl || '')
      };
    });
  }, [libraryItems]);

  const handleToggleBrand = (kit: AppliedBrandKit) => {
    if (appliedBrand?.sourceItemId === kit.sourceItemId) {
      onClearBrand();
      showToast(`Removed brand kit "${kit.brandName}" from template preview.`, 'info');
    } else {
      onApplyBrand(kit);
      showToast(`Applied "${kit.brandName}" colors & typography to templates.`, 'success');
    }
  };

  return (
    <section className="design-brandkit-panel" aria-label="Brand Kit Integration">
      <div className="design-brandkit-header">
        <div className="design-brandkit-title">
          <div className="design-brandkit-icon">
            <Palette size={17} />
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#111625' }}>
              Brand Kit Sync
            </div>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              Reuse saved colors, typography, and logos from your Business Brand Profile ({savedBrandKits.length} saved).
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {appliedBrand && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                onClearBrand();
                showToast('Cleared active Brand Kit.', 'info');
              }}
            >
              <X size={13} /> Clear Brand
            </button>
          )}
          <Link to="/user/design/branding" className="btn btn-outline btn-sm">
            Brand Identity Studio <ExternalLink size={12} />
          </Link>
          <Link to="/business/brand-profile" className="btn btn-secondary btn-sm">
            Manage Brand Profiles <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      {savedBrandKits.length > 0 ? (
        <div className="design-brandkit-list">
          {savedBrandKits.map((kit) => {
            const isSelected = appliedBrand?.sourceItemId === kit.sourceItemId;
            return (
              <div
                key={kit.sourceItemId}
                className={`design-brand-chip ${isSelected ? 'selected' : ''}`}
              >
                <div className="design-brand-swatches" aria-hidden="true">
                  <span
                    className="design-brand-swatch-dot"
                    style={{ background: kit.primaryColor }}
                    title={`Primary: ${kit.primaryColor}`}
                  />
                  <span
                    className="design-brand-swatch-dot"
                    style={{ background: kit.secondaryColor }}
                    title={`Secondary: ${kit.secondaryColor}`}
                  />
                </div>

                <div style={{ minWidth: '120px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#111625' }}>
                    {kit.brandName}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Type size={10} /> {kit.headingFont} / {kit.bodyFont}
                    {kit.logoUrl ? ' • Logo attached' : ''}
                  </div>
                </div>

                <button
                  type="button"
                  className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleToggleBrand(kit)}
                >
                  {isSelected ? (
                    <>
                      <Check size={12} /> Applied
                    </>
                  ) : (
                    'Apply Brand'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '10px 14px',
            borderRadius: '10px',
            background: '#FAFBFD',
            border: '1px solid #E8ECF5'
          }}
        >
          <span style={{ fontSize: '12.5px', color: '#475569' }}>
            {brandProfile.brandName
              ? `No saved library brand kits yet. Active draft profile: "${brandProfile.brandName}". Save a profile in Business Brand Profile to reuse colors & fonts here.`
              : 'No saved Brand Profiles found yet. Create one in Business Brand Profile to auto-style templates.'}
          </span>
          <Link to="/business/brand-profile" className="btn btn-primary btn-sm">
            Create Brand Profile
          </Link>
        </div>
      )}
    </section>
  );
};
