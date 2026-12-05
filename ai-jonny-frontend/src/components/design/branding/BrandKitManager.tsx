import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Trash2, ArrowRight, CheckCircle2, Palette, Type } from 'lucide-react';
import { BRAND_ARCHETYPES, BrandIdentityRecord } from '../../../types/brandTypes';
import { useResolvedBrandMedia } from './useResolvedBrandMedia';

interface BrandKitCardProps {
  brand: BrandIdentityRecord;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onApplyInDesignStudio: () => void;
}

const BrandKitCard: React.FC<BrandKitCardProps> = ({
  brand,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onApplyInDesignStudio
}) => {
  const logoPreview = useResolvedBrandMedia(brand.logoUrl || brand.logoVariations.lightUrl);
  const archetypeMeta = BRAND_ARCHETYPES.find((a) => a.id === brand.archetype);

  return (
    <article className={`branding-kit-card ${isSelected ? 'active' : ''}`} onClick={onSelect} style={{ cursor: 'pointer' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: logoPreview ? '#FAFBFD' : brand.primaryColor,
              border: '1px solid #E2E8F0',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              overflow: 'hidden',
              flexShrink: 0
            }}
          >
            {logoPreview ? (
              <img src={logoPreview} alt={brand.brandName} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            ) : (
              brand.logoVariations.symbolText || brand.brandName.charAt(0).toUpperCase()
            )}
          </div>

          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625' }}>
              {brand.brandName}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748B' }}>
              {archetypeMeta?.name || brand.archetype} Archetype • {brand.industry || 'General'}
            </div>
          </div>
        </div>

        {isSelected && <CheckCircle2 size={17} color="#6E56CF" />}
      </div>

      {brand.tagline && (
        <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45 }}>
          {brand.tagline}
        </div>
      )}

      {/* Swatches & Typography */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          {[brand.primaryColor, brand.secondaryColor, ...brand.accentColors.slice(0, 2)].map((hex, i) => (
            <span
              key={`${hex}-${i}`}
              title={hex}
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '5px',
                backgroundColor: hex,
                border: '1px solid rgba(15,23,42,0.14)'
              }}
            />
          ))}
        </div>

        <span style={{ fontSize: '11px', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
          <Type size={11} /> {brand.headingFont} / {brand.bodyFont}
        </span>
      </div>

      <div
        style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '6px', flexWrap: 'wrap' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="btn btn-outline btn-sm" onClick={onEdit}>
          <Edit3 size={12} /> Edit
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          style={{ color: '#DC2626', borderColor: '#FCA5A5' }}
          onClick={onDelete}
          aria-label={`Delete ${brand.brandName}`}
        >
          <Trash2 size={12} />
        </button>
        <button type="button" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} onClick={onApplyInDesignStudio}>
          Use in Design Studio <ArrowRight size={12} />
        </button>
      </div>
    </article>
  );
};

interface BrandKitManagerProps {
  brands: BrandIdentityRecord[];
  selectedBrandId: string | null;
  onSelectBrand: (brand: BrandIdentityRecord) => void;
  onEditBrand: (brand: BrandIdentityRecord) => void;
  onDeleteBrand: (brand: BrandIdentityRecord) => void;
  onCreateNew: () => void;
}

export const BrandKitManager: React.FC<BrandKitManagerProps> = ({
  brands,
  selectedBrandId,
  onSelectBrand,
  onEditBrand,
  onDeleteBrand,
  onCreateNew
}) => {
  const navigate = useNavigate();

  return (
    <section className="glass-panel" aria-label="Brand Kit Management">
      <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <Palette size={18} color="#6E56CF" />
            Saved Brand Kits ({brands.length})
          </div>
          <div className="panel-subtitle">
            Unified with Business Brand Profile. Apply any saved Brand Kit straight into MP-02 Creative Design Studio templates.
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onCreateNew}>
          + Create Brand Kit
        </button>
      </div>

      {brands.length === 0 ? (
        <div className="design-empty-box">
          <Palette size={26} color="#6E56CF" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
            No Brand Kits saved yet
          </div>
          <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '460px' }}>
            Use the 4-step Brand Creation Wizard to define colors, typography, archetype, and logos for your brand.
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onCreateNew}>
            Launch Brand Wizard
          </button>
        </div>
      ) : (
        <div className="branding-kits-grid">
          {brands.map((brand) => (
            <BrandKitCard
              key={brand.id}
              brand={brand}
              isSelected={selectedBrandId === brand.id}
              onSelect={() => onSelectBrand(brand)}
              onEdit={() => onEditBrand(brand)}
              onDelete={() => onDeleteBrand(brand)}
              onApplyInDesignStudio={() =>
                navigate('/user/design', { state: { preselectedBrandId: brand.id } })
              }
            />
          ))}
        </div>
      )}
    </section>
  );
};
