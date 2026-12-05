import React, { useState } from 'react';
import { X, Maximize2, ArrowRight, Palette } from 'lucide-react';
import { AppliedBrandKit } from '../../types/designTypes';

interface DesignCustomSizeModalProps {
  isOpen: boolean;
  appliedBrand: AppliedBrandKit | null;
  onClose: () => void;
  onCreateCustom: (params: { title: string; width: number; height: number; useBrand: boolean }) => void;
}

const CUSTOM_QUICK_PRESETS = [
  { label: '1:1 Square', width: 1080, height: 1080 },
  { label: '16:9 Widescreen', width: 1920, height: 1080 },
  { label: '9:16 Vertical', width: 1080, height: 1920 },
  { label: '4:5 Social Portrait', width: 1080, height: 1350 },
  { label: 'Print Flyer A4', width: 1240, height: 1754 }
];

export const DesignCustomSizeModal: React.FC<DesignCustomSizeModalProps> = ({
  isOpen,
  appliedBrand,
  onClose,
  onCreateCustom
}) => {
  const [title, setTitle] = useState('Custom Creative Design');
  const [width, setWidth] = useState(1200);
  const [height, setHeight] = useState(1200);
  const [useBrand, setUseBrand] = useState(Boolean(appliedBrand));
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(width);
    const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 100 || w > 4096 || h < 100 || h > 4096) {
      setError('Canvas width and height must each be between 100px and 4096px.');
      return;
    }
    setError(null);
    onCreateCustom({
      title: title.trim() || `Custom Design (${w}x${h})`,
      width: Math.round(w),
      height: Math.round(h),
      useBrand
    });
  };

  return (
    <div
      className="design-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-size-modal-title"
      onClick={onClose}
    >
      <div
        className="design-modal-card"
        style={{ maxWidth: '540px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid #E8ECF5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="design-brandkit-icon">
              <Maximize2 size={17} />
            </div>
            <div>
              <h2 id="custom-size-modal-title" style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#111625' }}>
                Custom Design Dimensions
              </h2>
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                Initialize a blank custom canvas between 100px and 4096px.
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label htmlFor="custom-design-title" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
              Project Name
            </label>
            <input
              id="custom-design-title"
              type="text"
              className="input-field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '8px' }}>
              Quick Aspect Presets
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {CUSTOM_QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`filter-pill ${width === preset.width && height === preset.height ? 'active' : ''}`}
                  onClick={() => {
                    setWidth(preset.width);
                    setHeight(preset.height);
                    setError(null);
                  }}
                >
                  {preset.label} ({preset.width}×{preset.height})
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label htmlFor="custom-width-input" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Width (px)
              </label>
              <input
                id="custom-width-input"
                type="number"
                min={100}
                max={4096}
                className="input-field"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <label htmlFor="custom-height-input" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Height (px)
              </label>
              <input
                id="custom-height-input"
                type="number"
                min={100}
                max={4096}
                className="input-field"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                required
              />
            </div>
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
                checked={useBrand}
                onChange={(e) => setUseBrand(e.target.checked)}
              />
              <Palette size={14} />
              <span>Initialize with Brand Kit: {appliedBrand.brandName}</span>
            </label>
          )}

          {error && (
            <div style={{ fontSize: '12.5px', color: '#DC2626', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '4px' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Initialize Canvas <ArrowRight size={15} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
