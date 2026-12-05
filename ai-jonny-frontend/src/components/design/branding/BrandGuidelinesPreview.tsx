import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { BookOpen, Download, Sparkles, CheckCircle2, XCircle, Save } from 'lucide-react';
import { BRAND_ARCHETYPES, BrandIdentityRecord } from '../../../types/brandTypes';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { useResolvedBrandMedia } from './useResolvedBrandMedia';

interface BrandGuidelinesPreviewProps {
  activeBrand: BrandIdentityRecord | null;
  onBrandUpdated: (brand: BrandIdentityRecord) => void;
}

function hexToRgbLabel(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'RGB(110, 86, 207)';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `RGB(${r}, ${g}, ${b})`;
}

export const BrandGuidelinesPreview: React.FC<BrandGuidelinesPreviewProps> = ({
  activeBrand,
  onBrandUpdated
}) => {
  const { showToast } = useApp();
  const [usageNotes, setUsageNotes] = useState(activeBrand?.guidelines.usageNotes || '');
  const [typoRules, setTypoRules] = useState(activeBrand?.guidelines.typographyRules || '');
  const [visualRules, setVisualRules] = useState(activeBrand?.guidelines.visualIdentityRules || '');
  const [dosText, setDosText] = useState((activeBrand?.guidelines.dos || []).join('\n'));
  const [dontsText, setDontsText] = useState((activeBrand?.guidelines.donts || []).join('\n'));
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  useEffect(() => {
    if (!activeBrand) return;
    setUsageNotes(activeBrand.guidelines.usageNotes || '');
    setTypoRules(activeBrand.guidelines.typographyRules || '');
    setVisualRules(activeBrand.guidelines.visualIdentityRules || '');
    setDosText((activeBrand.guidelines.dos || []).join('\n'));
    setDontsText((activeBrand.guidelines.donts || []).join('\n'));
  }, [activeBrand]);

  const resolvedLogo = useResolvedBrandMedia(activeBrand?.logoUrl || activeBrand?.logoVariations.lightUrl);

  if (!activeBrand) {
    return (
      <section className="glass-panel">
        <div className="design-empty-box">
          <BookOpen size={24} color="#6E56CF" />
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#111625' }}>
            Select or create a Brand Kit first
          </div>
          <div style={{ fontSize: '13px', color: '#64748B' }}>
            Once a brand profile exists, its Brand Guidelines book and PDF export will populate automatically.
          </div>
        </div>
      </section>
    );
  }

  const archetypeMeta = BRAND_ARCHETYPES.find((a) => a.id === activeBrand.archetype);

  const handleSaveGuidelines = async () => {
    setIsSaving(true);
    try {
      const res = await apiClient.updateBrand(activeBrand.id, {
        guidelines: {
          usageNotes,
          typographyRules: typoRules,
          visualIdentityRules: visualRules,
          dos: dosText.split('\n').map((s) => s.trim()).filter(Boolean),
          donts: dontsText.split('\n').map((s) => s.trim()).filter(Boolean)
        }
      });
      onBrandUpdated(res.brand);
      showToast('Saved Brand Guidelines specification.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save brand guidelines.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAiPopulateGuidelines = async () => {
    setIsGeneratingAi(true);
    try {
      const res = await apiClient.generateBrandAiSuggestions({
        brandName: activeBrand.brandName,
        industry: activeBrand.industry,
        archetype: activeBrand.archetype,
        mode: 'guidelines'
      });
      setUsageNotes(res.content);
      showToast(`Drafted brand guideline notes via ${res.provider}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI provider unavailable.', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let y = 20;

    doc.setFontSize(20);
    doc.text(`${activeBrand.brandName} — Brand Guidelines`, 16, y);
    y += 9;

    doc.setFontSize(11);
    doc.setTextColor(90, 95, 115);
    doc.text(
      `Archetype: ${archetypeMeta?.name || activeBrand.archetype} | Industry: ${activeBrand.industry || 'General'} | Style: ${activeBrand.visualStyle}`,
      16,
      y
    );
    y += 10;

    doc.setTextColor(20, 24, 35);
    doc.setFontSize(13);
    doc.text('1. Brand Overview & Positioning', 16, y);
    y += 6;
    doc.setFontSize(10);
    const overviewLines = doc.splitTextToSize(
      `Tagline: ${activeBrand.tagline || 'N/A'}\nMission: ${activeBrand.missionStatement || 'N/A'}\nVision: ${activeBrand.visionStatement || 'N/A'}`,
      178
    );
    doc.text(overviewLines, 16, y);
    y += overviewLines.length * 5 + 6;

    doc.setFontSize(13);
    doc.text('2. Color Specifications', 16, y);
    y += 6;
    doc.setFontSize(10);
    const swatches = [
      `Primary: ${activeBrand.primaryColor} (${hexToRgbLabel(activeBrand.primaryColor)})`,
      `Secondary: ${activeBrand.secondaryColor} (${hexToRgbLabel(activeBrand.secondaryColor)})`,
      `Accents: ${activeBrand.accentColors.join(', ')}`,
      `Backgrounds: ${activeBrand.backgroundColors.join(', ')}`
    ];
    swatches.forEach((line) => {
      doc.text(line, 16, y);
      y += 5;
    });
    y += 5;

    doc.setFontSize(13);
    doc.text('3. Typography Rules', 16, y);
    y += 6;
    doc.setFontSize(10);
    doc.text(`Heading Font: ${activeBrand.headingFont} | Body Font: ${activeBrand.bodyFont}`, 16, y);
    y += 6;
    if (typoRules) {
      const tLines = doc.splitTextToSize(typoRules, 178);
      doc.text(tLines, 16, y);
      y += tLines.length * 5 + 4;
    }

    doc.setFontSize(13);
    doc.text("4. Logo Usage, Do's & Don'ts", 16, y);
    y += 6;
    doc.setFontSize(10);
    const guideText = doc.splitTextToSize(
      `${usageNotes ? `${usageNotes}\n\n` : ''}DO:\n${dosText}\n\nDON'T:\n${dontsText}`,
      178
    );
    doc.text(guideText, 16, y);

    doc.save(`${activeBrand.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_brand_guidelines.pdf`);
    showToast('Exported Brand Guidelines PDF.', 'success');
  };

  return (
    <section className="glass-panel" aria-label="Brand Guidelines Generator">
      <div className="panel-header" style={{ marginBottom: '16px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <BookOpen size={18} color="#6E56CF" />
            Brand Guidelines — {activeBrand.brandName}
          </div>
          <div className="panel-subtitle">
            Structured usage handbook covering colors, typography, personality, and logo guardrails.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleAiPopulateGuidelines} disabled={isGeneratingAi}>
            <Sparkles size={13} /> {isGeneratingAi ? 'Drafting...' : 'AI Draft Rules'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportPdf}>
            <Download size={13} /> Export PDF
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveGuidelines} disabled={isSaving}>
            <Save size={13} /> {isSaving ? 'Saving...' : 'Save Guidelines'}
          </button>
        </div>
      </div>

      <div className="branding-guidelines-grid">
        {/* Overview & Archetype */}
        <div className="glass-panel" style={{ padding: '16px', gap: '8px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#111625' }}>1. Brand Overview &amp; Personality</div>
          <div style={{ fontSize: '12.5px', color: '#475569' }}>
            <strong>Archetype:</strong> {archetypeMeta?.name || activeBrand.archetype} — {archetypeMeta?.motto}
          </div>
          <div style={{ fontSize: '12.5px', color: '#475569' }}>
            <strong>Tagline:</strong> {activeBrand.tagline || 'Not specified'}
          </div>
          <div style={{ fontSize: '12.5px', color: '#475569' }}>
            <strong>Mission:</strong> {activeBrand.missionStatement || 'Not specified'}
          </div>
        </div>

        {/* Logo Usage Preview */}
        <div className="glass-panel" style={{ padding: '16px', gap: '10px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#111625' }}>2. Logo Usage Variants</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: '#FFFFFF', border: '1px solid #E2E8F0', textAlign: 'center' }}>
              {resolvedLogo ? (
                <img src={resolvedLogo} alt="Light variant" style={{ maxHeight: '42px', objectFit: 'contain' }} />
              ) : (
                <span style={{ fontWeight: 800, color: activeBrand.primaryColor }}>{activeBrand.brandName}</span>
              )}
              <div style={{ fontSize: '10px', color: '#64748B', marginTop: '4px' }}>Light Surface</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', background: '#111625', textAlign: 'center' }}>
              <span style={{ fontWeight: 800, color: '#FFFFFF' }}>{activeBrand.brandName}</span>
              <div style={{ fontSize: '10px', color: '#94A3B8', marginTop: '4px' }}>Dark Surface</div>
            </div>
          </div>
        </div>

        {/* Color Spec */}
        <div className="glass-panel" style={{ padding: '16px', gap: '8px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#111625' }}>3. Color Specifications</div>
          {[activeBrand.primaryColor, activeBrand.secondaryColor, ...activeBrand.accentColors].map((hex, i) => (
            <div key={`${hex}-${i}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#1E293B' }}>
                <span style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: hex, border: '1px solid rgba(0,0,0,0.12)' }} />
                {hex}
              </span>
              <span style={{ color: '#64748B' }}>{hexToRgbLabel(hex)}</span>
            </div>
          ))}
        </div>

        {/* Typography Spec */}
        <div className="glass-panel" style={{ padding: '16px', gap: '8px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#111625' }}>4. Typography &amp; Visual Style</div>
          <div style={{ fontSize: '12.5px', color: '#334155' }}>
            <strong>Heading:</strong> <span style={{ fontFamily: activeBrand.headingFont }}>{activeBrand.headingFont}</span>
          </div>
          <div style={{ fontSize: '12.5px', color: '#334155' }}>
            <strong>Body:</strong> <span style={{ fontFamily: activeBrand.bodyFont }}>{activeBrand.bodyFont}</span>
          </div>
          <textarea
            className="input-field"
            rows={2}
            placeholder="Typography sizing, hierarchy, or kerning rules..."
            value={typoRules}
            onChange={(e) => setTypoRules(e.target.value)}
          />
        </div>
      </div>

      {/* Editable Usage Notes & Do / Don't */}
      <div className="form-grid-2" style={{ marginTop: '16px' }}>
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#059669', marginBottom: '6px' }}>
            <CheckCircle2 size={14} /> Logo Do&apos;s (one per line)
          </label>
          <textarea
            className="input-field"
            rows={3}
            value={dosText}
            onChange={(e) => setDosText(e.target.value)}
          />
        </div>

        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#DC2626', marginBottom: '6px' }}>
            <XCircle size={14} /> Logo Don&apos;ts (one per line)
          </label>
          <textarea
            className="input-field"
            rows={3}
            value={dontsText}
            onChange={(e) => setDontsText(e.target.value)}
          />
        </div>
      </div>

      <div style={{ marginTop: '12px' }}>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
          Visual Identity &amp; Usage Notes
        </label>
        <textarea
          className="input-field"
          rows={3}
          placeholder="Document layout spacing, photography style, and campaign compliance notes..."
          value={usageNotes}
          onChange={(e) => setUsageNotes(e.target.value)}
        />
      </div>
    </section>
  );
};
