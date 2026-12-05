import React from 'react';
import { BRAND_FONT_OPTIONS, BRAND_VISUAL_STYLE_OPTIONS } from '../../../types/brandTypes';

interface BrandTypographyEditorProps {
  brandName: string;
  tagline: string;
  headingFont: string;
  bodyFont: string;
  visualStyle: string;
  primaryColor: string;
  secondaryColor: string;
  onChange: (updates: {
    headingFont?: string;
    bodyFont?: string;
    visualStyle?: string;
  }) => void;
}

export const BrandTypographyEditor: React.FC<BrandTypographyEditorProps> = ({
  brandName,
  tagline,
  headingFont,
  bodyFont,
  visualStyle,
  primaryColor,
  secondaryColor,
  onChange
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
            Heading Font
          </label>
          <select
            className="input-field"
            value={headingFont}
            onChange={(e) => onChange({ headingFont: e.target.value })}
          >
            {BRAND_FONT_OPTIONS.map((font) => (
              <option key={font} value={font}>{font}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
            Body Font
          </label>
          <select
            className="input-field"
            value={bodyFont}
            onChange={(e) => onChange({ bodyFont: e.target.value })}
          >
            {BRAND_FONT_OPTIONS.map((font) => (
              <option key={font} value={font}>{font}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
            Visual Style Direction
          </label>
          <select
            className="input-field"
            value={visualStyle}
            onChange={(e) => onChange({ visualStyle: e.target.value })}
          >
            {BRAND_VISUAL_STYLE_OPTIONS.map((style) => (
              <option key={style} value={style}>{style}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Visual Typography Specimen Card */}
      <div
        style={{
          padding: '18px',
          borderRadius: '14px',
          border: '1px solid #E2E8F0',
          background: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: primaryColor, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Live Identity Preview • {visualStyle}
          </span>
          <span style={{ fontSize: '11px', color: '#64748B' }}>
            {headingFont} + {bodyFont}
          </span>
        </div>
        <div
          style={{
            fontFamily: headingFont,
            fontSize: '22px',
            fontWeight: 800,
            color: '#111625',
            lineHeight: 1.2
          }}
        >
          {brandName || 'Your Brand Headline Showcase'}
        </div>
        <div
          style={{
            fontFamily: bodyFont,
            fontSize: '13.5px',
            color: '#475569',
            lineHeight: 1.5
          }}
        >
          {tagline || 'Consistent typography builds instant customer trust across web campaigns, advertising banners, and brand documents.'}
        </div>
        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
          <span
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              backgroundColor: primaryColor,
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              fontFamily: headingFont
            }}
          >
            Primary CTA
          </span>
          <span
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              backgroundColor: secondaryColor,
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              fontFamily: bodyFont
            }}
          >
            Accent Pill
          </span>
        </div>
      </div>
    </div>
  );
};
