import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';

interface BrandColorPaletteProps {
  primaryColor: string;
  secondaryColor: string;
  accentColors: string[];
  backgroundColors: string[];
  onChange: (updates: {
    primaryColor?: string;
    secondaryColor?: string;
    accentColors?: string[];
    backgroundColors?: string[];
  }) => void;
}

export const BrandColorPalette: React.FC<BrandColorPaletteProps> = ({
  primaryColor,
  secondaryColor,
  accentColors,
  backgroundColors,
  onChange
}) => {
  const [newAccent, setNewAccent] = useState('#10B981');
  const [newBg, setNewBg] = useState('#F8FAFC');

  const handleAddAccent = () => {
    const clean = newAccent.toUpperCase();
    if (!accentColors.includes(clean)) {
      onChange({ accentColors: [...accentColors, clean] });
    }
  };

  const handleAddBg = () => {
    const clean = newBg.toUpperCase();
    if (!backgroundColors.includes(clean)) {
      onChange({ backgroundColors: [...backgroundColors, clean] });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        <div className="branding-swatch-chip" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Primary Brand Color</div>
            <div style={{ fontSize: '11px', color: '#64748B' }}>{primaryColor}</div>
          </div>
          <input
            type="color"
            value={primaryColor}
            onChange={(e) => onChange({ primaryColor: e.target.value.toUpperCase() })}
            aria-label="Primary Brand Color"
            style={{ width: '36px', height: '32px', border: 'none', background: 'transparent', cursor: 'pointer' }}
          />
        </div>

        <div className="branding-swatch-chip" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Secondary Brand Color</div>
            <div style={{ fontSize: '11px', color: '#64748B' }}>{secondaryColor}</div>
          </div>
          <input
            type="color"
            value={secondaryColor}
            onChange={(e) => onChange({ secondaryColor: e.target.value.toUpperCase() })}
            aria-label="Secondary Brand Color"
            style={{ width: '36px', height: '32px', border: 'none', background: 'transparent', cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* Accent Colors */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Accent Colors</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="color"
              value={newAccent}
              onChange={(e) => setNewAccent(e.target.value)}
              aria-label="Pick accent color"
            />
            <button type="button" className="btn btn-outline btn-sm" onClick={handleAddAccent}>
              <Plus size={12} /> Add Accent
            </button>
          </div>
        </div>
        <div className="branding-swatch-row">
          {accentColors.map((hex) => (
            <div key={hex} className="branding-swatch-chip">
              <span style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: hex, border: '1px solid rgba(0,0,0,0.1)' }} />
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1E293B' }}>{hex}</span>
              {accentColors.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange({ accentColors: accentColors.filter((c) => c !== hex) })}
                  aria-label={`Remove accent color ${hex}`}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8', padding: 0 }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Background Colors */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Surface &amp; Background Colors</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="color"
              value={newBg}
              onChange={(e) => setNewBg(e.target.value)}
              aria-label="Pick background color"
            />
            <button type="button" className="btn btn-outline btn-sm" onClick={handleAddBg}>
              <Plus size={12} /> Add Background
            </button>
          </div>
        </div>
        <div className="branding-swatch-row">
          {backgroundColors.map((hex) => (
            <div key={hex} className="branding-swatch-chip">
              <span style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: hex, border: '1px solid rgba(0,0,0,0.15)' }} />
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1E293B' }}>{hex}</span>
              {backgroundColors.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange({ backgroundColors: backgroundColors.filter((c) => c !== hex) })}
                  aria-label={`Remove background color ${hex}`}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8', padding: 0 }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
