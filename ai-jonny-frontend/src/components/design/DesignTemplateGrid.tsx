import React from 'react';
import { Eye, Plus, Maximize2, Sparkles } from 'lucide-react';
import {
  AppliedBrandKit,
  DesignCategoryId,
  DesignTemplate
} from '../../types/designTypes';
import { DesignTemplateThumbnail } from './DesignTemplateThumbnail';

interface DesignTemplateGridProps {
  templates: DesignTemplate[];
  activeCategory: DesignCategoryId;
  searchQuery: string;
  appliedBrand: AppliedBrandKit | null;
  onPreviewTemplate: (template: DesignTemplate) => void;
  onCreateFromTemplate: (template: DesignTemplate) => void;
  onOpenCustomSize: () => void;
  onResetFilters: () => void;
}

export const DesignTemplateGrid: React.FC<DesignTemplateGridProps> = ({
  templates,
  activeCategory,
  searchQuery,
  appliedBrand,
  onPreviewTemplate,
  onCreateFromTemplate,
  onOpenCustomSize,
  onResetFilters
}) => {
  const showCustomCardFirst = activeCategory === 'custom' || activeCategory === 'all';

  if (templates.length === 0 && !showCustomCardFirst) {
    return (
      <div className="design-empty-box">
        <Sparkles size={26} color="#6E56CF" />
        <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
          No templates matched {searchQuery ? `"${searchQuery}"` : 'this filter'}
        </div>
        <div style={{ fontSize: '13px', color: '#64748B', maxWidth: '420px' }}>
          Try clearing your search filter or launch a Custom Size canvas with exact dimensions.
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={onResetFilters}>
            Reset Filters
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenCustomSize}>
            <Plus size={14} /> Custom Size Design
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="design-templates-grid">
      {showCustomCardFirst && (
        <div
          className="design-custom-launcher-card"
          role="button"
          tabIndex={0}
          onClick={onOpenCustomSize}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenCustomSize();
            }
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: '#6E56CF',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 18px rgba(110, 86, 207, 0.28)'
            }}
          >
            <Maximize2 size={22} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#111625' }}>
              Custom Canvas Size
            </div>
            <div style={{ fontSize: '12.5px', color: '#5F6B85', marginTop: '4px', lineHeight: 1.45 }}>
              Set exact width &amp; height in pixels or pick social, ad, and print aspect ratios.
            </div>
          </div>
          <span className="btn btn-primary btn-sm">
            <Plus size={14} /> Configure Custom Size
          </span>
        </div>
      )}

      {templates.map((template) => (
        <article key={template.id} className="design-template-card">
          <div
            className="design-template-thumb-stage"
            onClick={() => onPreviewTemplate(template)}
            style={{ cursor: 'pointer' }}
            title={`Preview ${template.name}`}
          >
            <span className="design-template-badge">{template.badgeText}</span>
            <span className="design-template-dims-badge">
              {template.width}×{template.height}
            </span>
            <DesignTemplateThumbnail
              width={template.width}
              height={template.height}
              config={template.defaultConfig}
              appliedBrand={appliedBrand}
            />
          </div>

          <div className="design-template-card-body">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <h3 className="design-template-card-title">{template.name}</h3>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF', whiteSpace: 'nowrap' }}>
                  {template.aspectLabel}
                </span>
              </div>
              <p className="design-template-card-desc" style={{ marginTop: '4px' }}>
                {template.description}
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {template.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    padding: '2px 7px',
                    borderRadius: '6px',
                    background: '#F1F5F9',
                    color: '#475569'
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="design-template-card-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ flex: 1 }}
                onClick={() => onPreviewTemplate(template)}
              >
                <Eye size={13} /> Preview
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1.4 }}
                onClick={() => onCreateFromTemplate(template)}
              >
                <Plus size={13} /> Create Design
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
};
