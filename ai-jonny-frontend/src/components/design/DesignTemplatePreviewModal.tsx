import React, { useState, useEffect } from 'react';
import { X, ArrowRight, Layers, ShieldCheck, Palette } from 'lucide-react';
import { AppliedBrandKit, DesignTemplate } from '../../types/designTypes';
import { DesignTemplateThumbnail } from './DesignTemplateThumbnail';

interface DesignTemplatePreviewModalProps {
  template: DesignTemplate | null;
  appliedBrand: AppliedBrandKit | null;
  onClose: () => void;
  onInitializeDesign: (template: DesignTemplate, customTitle: string, useAppliedBrand: boolean) => void;
}

export const DesignTemplatePreviewModal: React.FC<DesignTemplatePreviewModalProps> = ({
  template,
  appliedBrand,
  onClose,
  onInitializeDesign
}) => {
  const [designTitle, setDesignTitle] = useState('');
  const [includeBrand, setIncludeBrand] = useState(Boolean(appliedBrand));

  useEffect(() => {
    if (template) {
      setDesignTitle(
        appliedBrand
          ? `${appliedBrand.brandName} — ${template.name}`
          : `${template.name} Draft`
      );
      setIncludeBrand(Boolean(appliedBrand));
    }
  }, [template, appliedBrand]);

  if (!template) return null;

  const activeBrand = includeBrand ? appliedBrand : null;

  return (
    <div
      className="design-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="design-preview-title"
      onClick={onClose}
    >
      <div className="design-modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid #E8ECF5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div>
            <h2 id="design-preview-title" style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#111625' }}>
              {template.name} — Template Preview
            </h2>
            <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
              {template.width}×{template.height} px • {template.aspectLabel} • {template.metadata.platform}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onClose}
            aria-label="Close preview modal"
          >
            <X size={15} />
          </button>
        </div>

        <div className="design-modal-grid">
          <div
            style={{
              background: '#F4F6FC',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              padding: '24px',
              minHeight: '280px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px'
            }}
          >
            <DesignTemplateThumbnail
              width={template.width}
              height={template.height}
              config={template.defaultConfig}
              appliedBrand={activeBrand}
              maxWidth={340}
              maxHeight={260}
            />
            <div style={{ fontSize: '11.5px', color: '#64748B', textAlign: 'center' }}>
              {template.metadata.safeAreaNote}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label
                htmlFor="preview-design-title"
                style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}
              >
                New Design Title
              </label>
              <input
                id="preview-design-title"
                type="text"
                className="input-field"
                value={designTitle}
                onChange={(e) => setDesignTitle(e.target.value)}
                placeholder={`Enter name for ${template.name}`}
              />
            </div>

            {appliedBrand && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#F5F3FF',
                  border: '1px solid rgba(110, 86, 207, 0.25)',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#312E81'
                }}
              >
                <input
                  type="checkbox"
                  checked={includeBrand}
                  onChange={(e) => setIncludeBrand(e.target.checked)}
                />
                <Palette size={14} />
                <span>Apply Brand Kit: {appliedBrand.brandName}</span>
              </label>
            )}

            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: '#FAFBFD',
                border: '1px solid #E8ECF5',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '12px',
                color: '#475569'
              }}
            >
              <div style={{ fontWeight: 700, color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={14} color="#6E56CF" /> Template Metadata
              </div>
              <div>Recommended Export: <strong>{template.metadata.recommendedFormat}</strong> ({template.metadata.dpiHint})</div>
              <div>Use Case: {template.metadata.useCase}</div>
            </div>

            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: '#FAFBFD',
                border: '1px solid #E8ECF5'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={14} color="#6E56CF" /> Initialized Layers ({template.defaultConfig.elements.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {template.defaultConfig.elements.map((el) => (
                  <span
                    key={el.id}
                    style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      background: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      color: '#334155',
                      fontWeight: 600
                    }}
                  >
                    {el.name}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: 'auto', paddingTop: '6px' }}>
              <button type="button" className="btn btn-outline" onClick={onClose} style={{ flex: 1 }}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1.6 }}
                onClick={() => onInitializeDesign(template, designTitle.trim() || template.name, includeBrand)}
              >
                Create Design <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
