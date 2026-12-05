import React, { useState, useEffect } from 'react';
import { Download, Save, Upload, Sparkles, Check } from 'lucide-react';
import {
  BRAND_FONT_OPTIONS,
  BrandIdentityRecord,
  LogoLayoutType
} from '../../../types/brandTypes';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { useResolvedBrandMedia } from './useResolvedBrandMedia';

interface LogoDesignWorkspaceProps {
  activeBrand: BrandIdentityRecord | null;
  onBrandUpdated: (brand: BrandIdentityRecord) => void;
  onAssetCreated: () => void;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const LogoDesignWorkspace: React.FC<LogoDesignWorkspaceProps> = ({
  activeBrand,
  onBrandUpdated,
  onAssetCreated
}) => {
  const { showToast } = useApp();

  const [wordmark, setWordmark] = useState(activeBrand?.brandName || 'Zunme Studio');
  const [symbolText, setSymbolText] = useState(
    activeBrand?.logoVariations.symbolText || (activeBrand?.brandName || 'Z').charAt(0).toUpperCase()
  );
  const [fontFamily, setFontFamily] = useState(activeBrand?.headingFont || 'Inter');
  const [fontWeight, setFontWeight] = useState<number>(activeBrand?.logoVariations.fontWeight || 800);
  const [letterSpacing, setLetterSpacing] = useState<number>(activeBrand?.logoVariations.letterSpacing || 0);
  const [borderRadius, setBorderRadius] = useState<number>(activeBrand?.logoVariations.borderRadius || 14);
  const [primaryColor, setPrimaryColor] = useState(activeBrand?.primaryColor || '#6E56CF');
  const [secondaryColor, setSecondaryColor] = useState(activeBrand?.secondaryColor || '#0EA5E9');
  const [surfaceMode, setSurfaceMode] = useState<'light' | 'dark'>('light');
  const [layout, setLayout] = useState<LogoLayoutType>(activeBrand?.logoVariations.layout || 'horizontal');
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState(activeBrand?.logoUrl || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (!activeBrand) return;
    setWordmark(activeBrand.brandName);
    setSymbolText(activeBrand.logoVariations.symbolText || activeBrand.brandName.charAt(0).toUpperCase());
    setFontFamily(activeBrand.headingFont || 'Inter');
    setFontWeight(activeBrand.logoVariations.fontWeight || 800);
    setLetterSpacing(activeBrand.logoVariations.letterSpacing || 0);
    setBorderRadius(activeBrand.logoVariations.borderRadius || 14);
    setPrimaryColor(activeBrand.primaryColor || '#6E56CF');
    setSecondaryColor(activeBrand.secondaryColor || '#0EA5E9');
    setLayout(activeBrand.logoVariations.layout || 'horizontal');
    setUploadedLogoUrl(activeBrand.logoUrl || '');
  }, [activeBrand]);

  const resolvedUploadedLogo = useResolvedBrandMedia(uploadedLogoUrl);

  const stageBg = surfaceMode === 'light' ? '#FFFFFF' : '#111625';
  const stageText = surfaceMode === 'light' ? '#111625' : '#FFFFFF';
  const emblemFg = '#FFFFFF';
  const cleanSymbol = (symbolText.trim() || wordmark.trim().charAt(0) || 'Z').slice(0, 2).toUpperCase();

  const buildSvgMarkup = (mode: 'light' | 'dark' = surfaceMode): string => {
    const bgHex = mode === 'light' ? '#FFFFFF' : '#111625';
    const textHex = mode === 'light' ? '#111625' : '#FFFFFF';
    const w = 800;
    const h = 400;
    const sym = escapeXml(cleanSymbol);
    const label = escapeXml(wordmark.trim() || 'BRAND');
    const safeFont = escapeXml(fontFamily);

    if (layout === 'stacked') {
      return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bgHex}" />
  <rect x="340" y="70" width="120" height="120" rx="${borderRadius}" fill="${primaryColor}" />
  <text x="400" y="148" text-anchor="middle" font-family="${safeFont}, sans-serif" font-size="52" font-weight="900" fill="${emblemFg}">${sym}</text>
  <text x="400" y="270" text-anchor="middle" font-family="${safeFont}, sans-serif" font-size="56" font-weight="${fontWeight}" letter-spacing="${letterSpacing}" fill="${textHex}">${label}</text>
</svg>`;
    }

    if (layout === 'badge') {
      return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bgHex}" />
  <rect x="140" y="110" width="520" height="180" rx="${Math.max(borderRadius * 2, 18)}" fill="${primaryColor}" />
  <circle cx="220" cy="200" r="44" fill="${secondaryColor}" />
  <text x="220" y="216" text-anchor="middle" font-family="${safeFont}, sans-serif" font-size="38" font-weight="900" fill="#FFFFFF">${sym}</text>
  <text x="295" y="216" text-anchor="start" font-family="${safeFont}, sans-serif" font-size="46" font-weight="${fontWeight}" letter-spacing="${letterSpacing}" fill="#FFFFFF">${label}</text>
</svg>`;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bgHex}" />
  <rect x="130" y="140" width="120" height="120" rx="${borderRadius}" fill="${primaryColor}" />
  <text x="190" y="218" text-anchor="middle" font-family="${safeFont}, sans-serif" font-size="54" font-weight="900" fill="#FFFFFF">${sym}</text>
  <text x="285" y="218" text-anchor="start" font-family="${safeFont}, sans-serif" font-size="54" font-weight="${fontWeight}" letter-spacing="${letterSpacing}" fill="${textHex}">${label}</text>
</svg>`;
  };

  const handleDownloadSvg = () => {
    const svg = buildSvgMarkup(surfaceMode);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(wordmark || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${surfaceMode}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded SVG logo mark.', 'success');
  };

  const handleDownloadRaster = (format: 'png' | 'jpeg') => {
    const svg = buildSvgMarkup(surfaceMode);
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = surfaceMode === 'light' ? '#FFFFFF' : '#111625';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const dlUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = `${(wordmark || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${surfaceMode}.${format === 'jpeg' ? 'jpg' : 'png'}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(dlUrl);
          showToast(`Downloaded ${format.toUpperCase()} logo.`, 'success');
        },
        format === 'jpeg' ? 'image/jpeg' : 'image/png',
        0.95
      );
    };
    img.src = url;
  };

  const handleUploadCustomLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Please select a validated PNG, JPEG, WEBP, or GIF image file.', 'warning');
      e.target.value = '';
      return;
    }

    setIsUploading(true);
    try {
      const res = await apiClient.uploadBrandAssetFile({
        file,
        title: `${wordmark || 'Brand'} Logo Upload`,
        category: surfaceMode === 'dark' ? 'secondary_logo' : 'primary_logo',
        brandId: activeBrand?.id || null
      });
      setUploadedLogoUrl(res.asset.assetUrl);
      onAssetCreated();
      showToast('Uploaded custom logo file to Brand Asset Library.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveLogoToBrand = async () => {
    setIsSaving(true);
    try {
      const logoSpec = {
        wordmark,
        symbolText: cleanSymbol,
        fontFamily,
        fontWeight,
        letterSpacing,
        borderRadius,
        primaryColor,
        secondaryColor,
        layout,
        surfaceMode
      };

      await apiClient.createBrandAssetSpec({
        title: `${wordmark.trim() || 'Brand'} Wordmark (${surfaceMode})`,
        category: surfaceMode === 'dark' ? 'secondary_logo' : 'primary_logo',
        brandId: activeBrand?.id || null,
        assetUrl: uploadedLogoUrl || undefined,
        spec: logoSpec
      });
      onAssetCreated();

      if (activeBrand) {
        const res = await apiClient.updateBrand(activeBrand.id, {
          brandName: wordmark.trim() || activeBrand.brandName,
          primaryColor,
          secondaryColor,
          headingFont: fontFamily,
          logoUrl: uploadedLogoUrl || activeBrand.logoUrl,
          logoVariations: {
            ...activeBrand.logoVariations,
            lightUrl: uploadedLogoUrl || activeBrand.logoVariations.lightUrl,
            symbolText: cleanSymbol,
            layout,
            borderRadius,
            letterSpacing,
            fontWeight
          }
        });
        onBrandUpdated(res.brand);
        showToast(`Saved logo specification to "${res.brand.brandName}" & Asset Library.`, 'success');
      } else {
        showToast('Saved logo configuration to Brand Asset Library.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save logo configuration.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="glass-panel" aria-label="Logo Design Workspace">
      <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <Sparkles size={18} color="#6E56CF" />
            Logo Design Workspace
          </div>
          <div className="panel-subtitle">
            Customize wordmark typography, emblem geometry, light/dark variations, or upload validated PNG/JPEG marks.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDownloadRaster('png')}>
            <Download size={13} /> PNG
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDownloadRaster('jpeg')}>
            <Download size={13} /> JPEG
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadSvg}>
            <Download size={13} /> SVG
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveLogoToBrand} disabled={isSaving}>
            {isSaving ? 'Saving...' : (
              <>
                <Save size={13} /> Save Logo
              </>
            )}
          </button>
        </div>
      </div>

      <div className="branding-split-layout">
        {/* Live Preview Stage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="branding-logo-stage" style={{ backgroundColor: stageBg }}>
            {layout === 'badge' ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '16px 26px',
                  borderRadius: `${Math.max(borderRadius * 1.4, 14)}px`,
                  backgroundColor: primaryColor
                }}
              >
                {resolvedUploadedLogo ? (
                  <img src={resolvedUploadedLogo} alt="Uploaded emblem" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
                ) : (
                  <span
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '999px',
                      backgroundColor: secondaryColor,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontFamily
                    }}
                  >
                    {cleanSymbol}
                  </span>
                )}
                <span
                  style={{
                    color: '#FFFFFF',
                    fontFamily,
                    fontWeight,
                    letterSpacing: `${letterSpacing}px`,
                    fontSize: '24px'
                  }}
                >
                  {wordmark || 'BRAND'}
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: layout === 'stacked' ? 'column' : 'row',
                  alignItems: 'center',
                  gap: '16px'
                }}
              >
                {resolvedUploadedLogo ? (
                  <img
                    src={resolvedUploadedLogo}
                    alt="Brand logo"
                    style={{ width: '64px', height: '64px', objectFit: 'contain', borderRadius: `${borderRadius}px` }}
                  />
                ) : (
                  <div
                    style={{
                      width: '62px',
                      height: '62px',
                      borderRadius: `${borderRadius}px`,
                      backgroundColor: primaryColor,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '26px',
                      fontWeight: 900,
                      fontFamily
                    }}
                  >
                    {cleanSymbol}
                  </div>
                )}
                <div
                  style={{
                    fontFamily,
                    fontWeight,
                    letterSpacing: `${letterSpacing}px`,
                    fontSize: '28px',
                    color: stageText
                  }}
                >
                  {wordmark || 'BRAND'}
                </div>
              </div>
            )}
          </div>

          {/* Variations Strip */}
          <div className="branding-variants-grid">
            <button
              type="button"
              className={`branding-archetype-card ${surfaceMode === 'light' ? 'selected' : ''}`}
              onClick={() => setSurfaceMode('light')}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Light Surface</span>
                {surfaceMode === 'light' && <Check size={14} color="#6E56CF" />}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>Primary crisp white card</div>
            </button>

            <button
              type="button"
              className={`branding-archetype-card ${surfaceMode === 'dark' ? 'selected' : ''}`}
              onClick={() => setSurfaceMode('dark')}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Dark Surface</span>
                {surfaceMode === 'dark' && <Check size={14} color="#6E56CF" />}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>High-contrast midnight mode</div>
            </button>
          </div>
        </div>

        {/* Customization Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Brand Wordmark
              </label>
              <input
                type="text"
                className="input-field"
                value={wordmark}
                onChange={(e) => setWordmark(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Monogram / Emblem (1-2 chars)
              </label>
              <input
                type="text"
                maxLength={2}
                className="input-field"
                value={symbolText}
                onChange={(e) => setSymbolText(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Font Family
              </label>
              <select className="input-field" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                {BRAND_FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Lockup Layout
              </label>
              <select className="input-field" value={layout} onChange={(e) => setLayout(e.target.value as LogoLayoutType)}>
                <option value="horizontal">Horizontal Lockup</option>
                <option value="stacked">Stacked Emblem</option>
                <option value="badge">Pill Badge Lockup</option>
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="branding-swatch-chip" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Emblem Primary</span>
              <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} aria-label="Logo primary color" />
            </div>

            <div className="branding-swatch-chip" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Accent Color</span>
              <input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} aria-label="Logo accent color" />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '4px' }}>
                Corner Radius ({borderRadius}px)
              </label>
              <input
                type="range"
                min={0}
                max={32}
                value={borderRadius}
                onChange={(e) => setBorderRadius(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '4px' }}>
                Letter Spacing ({letterSpacing}px)
              </label>
              <input
                type="range"
                min={-2}
                max={10}
                value={letterSpacing}
                onChange={(e) => setLetterSpacing(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', paddingTop: '4px' }}>
            <label className="btn btn-secondary btn-sm" style={{ cursor: isUploading ? 'wait' : 'pointer' }}>
              <Upload size={13} />
              <span>{isUploading ? 'Uploading...' : 'Upload Custom Image Logo (PNG/JPG)'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadCustomLogoFile}
                disabled={isUploading}
                style={{ display: 'none' }}
              />
            </label>
            {uploadedLogoUrl && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setUploadedLogoUrl('')}
              >
                Use Vector Monogram
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
