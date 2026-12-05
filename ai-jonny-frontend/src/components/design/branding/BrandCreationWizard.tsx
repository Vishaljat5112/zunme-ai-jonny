import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  Upload,
  Palette,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import {
  BRAND_FONT_OPTIONS,
  BrandIdentityRecord,
  BrandWizardDraft
} from '../../../types/brandTypes';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { BrandPersonalitySelector } from './BrandPersonalitySelector';
import { BrandColorPalette } from './BrandColorPalette';
import { BrandTypographyEditor } from './BrandTypographyEditor';
import { useResolvedBrandMedia } from './useResolvedBrandMedia';

interface BrandCreationWizardProps {
  editingBrand: BrandIdentityRecord | null;
  onSaved: (brand: BrandIdentityRecord) => void;
  onCancelEdit: () => void;
  onOpenLogoWorkspace: () => void;
}

const DEFAULT_DRAFT: BrandWizardDraft = {
  brandName: '',
  businessName: '',
  industry: '',
  brandDescription: '',
  targetAudience: '',
  missionStatement: '',
  visionStatement: '',
  tagline: '',
  voiceTone: '',
  coreValues: '',
  archetype: 'creator',
  primaryColor: '#6E56CF',
  secondaryColor: '#0EA5E9',
  accentColors: ['#10B981', '#F59E0B'],
  backgroundColors: ['#FFFFFF', '#F8FAFC', '#111625'],
  headingFont: 'Inter',
  bodyFont: 'Inter',
  visualStyle: 'Minimal Modern',
  logoUrl: '',
  logoVariations: {
    lightUrl: '',
    darkUrl: '',
    iconUrl: '',
    symbolText: 'Z',
    layout: 'horizontal',
    borderRadius: 14,
    letterSpacing: 0,
    fontWeight: 800
  },
  guidelines: {
    usageNotes: '',
    dos: [
      'Preserve clear space equal to emblem height around the logo mark.',
      'Use light/dark logo variants tailored to surface contrast.'
    ],
    donts: [
      'Do not distort aspect ratio or substitute unapproved brand colors.',
      'Do not place cluttered textures behind small logo lockups.'
    ],
    typographyRules: '',
    visualIdentityRules: ''
  }
};

function brandToDraft(b: BrandIdentityRecord): BrandWizardDraft {
  return {
    brandName: b.brandName,
    businessName: b.businessName,
    industry: b.industry,
    brandDescription: b.brandDescription,
    targetAudience: b.targetAudience,
    missionStatement: b.missionStatement,
    visionStatement: b.visionStatement,
    tagline: b.tagline,
    voiceTone: b.voiceTone,
    coreValues: b.coreValues,
    archetype: b.archetype,
    primaryColor: b.primaryColor,
    secondaryColor: b.secondaryColor,
    accentColors: b.accentColors,
    backgroundColors: b.backgroundColors,
    headingFont: b.headingFont || BRAND_FONT_OPTIONS[0],
    bodyFont: b.bodyFont || BRAND_FONT_OPTIONS[0],
    visualStyle: b.visualStyle,
    logoUrl: b.logoUrl,
    logoVariations: b.logoVariations,
    guidelines: b.guidelines
  };
}

export const BrandCreationWizard: React.FC<BrandCreationWizardProps> = ({
  editingBrand,
  onSaved,
  onCancelEdit,
  onOpenLogoWorkspace
}) => {
  const { showToast } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<BrandWizardDraft>(() =>
    editingBrand ? brandToDraft(editingBrand) : DEFAULT_DRAFT
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(editingBrand ? brandToDraft(editingBrand) : DEFAULT_DRAFT);
    setStep(1);
    setErrorMsg(null);
  }, [editingBrand]);

  const resolvedLightLogo = useResolvedBrandMedia(draft.logoVariations.lightUrl || draft.logoUrl);
  const resolvedDarkLogo = useResolvedBrandMedia(draft.logoVariations.darkUrl);
  const resolvedIconLogo = useResolvedBrandMedia(draft.logoVariations.iconUrl);

  const patchDraft = (updates: Partial<BrandWizardDraft>) => {
    setDraft((prev) => ({ ...prev, ...updates }));
  };

  const handleGenerateAiCopy = async () => {
    if (!draft.brandName.trim()) {
      showToast('Enter a Brand Name first to generate AI positioning.', 'warning');
      return;
    }
    setIsGeneratingAi(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.generateBrandAiSuggestions({
        brandName: draft.brandName.trim(),
        industry: draft.industry,
        targetAudience: draft.targetAudience,
        archetype: draft.archetype,
        mode: 'positioning'
      });
      const text = res.content;
      const tagMatch = text.match(/Tagline:\s*(.+)/i);
      const misMatch = text.match(/Mission:\s*(.+)/i);
      const visMatch = text.match(/Vision:\s*(.+)/i);

      patchDraft({
        tagline: tagMatch?.[1]?.trim() || draft.tagline,
        missionStatement: misMatch?.[1]?.trim() || (!tagMatch && !visMatch ? text : draft.missionStatement),
        visionStatement: visMatch?.[1]?.trim() || draft.visionStatement
      });
      showToast(`Generated brand suggestions via ${res.provider}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI provider unavailable right now.';
      showToast(msg, 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleUploadVariant = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'light' | 'dark' | 'icon'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Please upload a PNG, JPEG, or WEBP image file.', 'warning');
      e.target.value = '';
      return;
    }

    setUploadingSlot(slot);
    try {
      const category =
        slot === 'icon'
          ? 'brand_icon'
          : slot === 'dark'
            ? 'secondary_logo'
            : 'primary_logo';

      const res = await apiClient.uploadBrandAssetFile({
        file,
        title: `${draft.brandName || 'Brand'} (${slot} variant)`,
        category,
        brandId: editingBrand?.id || null
      });

      const url = res.asset.assetUrl;
      setDraft((prev) => ({
        ...prev,
        logoUrl: slot === 'light' ? url : prev.logoUrl || url,
        logoVariations: {
          ...prev.logoVariations,
          lightUrl: slot === 'light' ? url : prev.logoVariations.lightUrl,
          darkUrl: slot === 'dark' ? url : prev.logoVariations.darkUrl,
          iconUrl: slot === 'icon' ? url : prev.logoVariations.iconUrl
        }
      }));
      showToast(`Uploaded ${slot} brand logo variant.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload logo asset.', 'error');
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  };

  const handleSubmitBrand = async () => {
    if (!draft.brandName.trim()) {
      setErrorMsg('Brand Name is required before saving.');
      setStep(1);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const payload: Partial<BrandWizardDraft> = {
        ...draft,
        brandName: draft.brandName.trim(),
        businessName: draft.businessName.trim() || draft.brandName.trim(),
        logoVariations: {
          ...draft.logoVariations,
          symbolText:
            draft.logoVariations.symbolText.trim() ||
            draft.brandName.trim().charAt(0).toUpperCase()
        }
      };

      const res = editingBrand
        ? await apiClient.updateBrand(editingBrand.id, payload)
        : await apiClient.createBrand(payload);

      showToast(
        editingBrand
          ? `Updated Brand Identity "${res.brand.brandName}".`
          : `Created Brand Identity "${res.brand.brandName}".`,
        'success'
      );
      onSaved(res.brand);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save brand identity.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const steps = [
    { num: 1 as const, label: '1. Brand Info' },
    { num: 2 as const, label: '2. Personality' },
    { num: 3 as const, label: '3. Visual Identity' },
    { num: 4 as const, label: '4. Logo & Assets' }
  ];

  return (
    <section className="glass-panel" aria-label="Brand Creation Workflow">
      <div className="panel-header" style={{ marginBottom: '14px', paddingBottom: '12px' }}>
        <div>
          <div className="panel-title">
            <Palette size={18} color="#6E56CF" />
            {editingBrand ? `Editing Brand: ${editingBrand.brandName}` : '4-Step Brand Identity Builder'}
          </div>
          <div className="panel-subtitle">
            Structured workflow synced directly with your persisted Business Brand Profiles.
          </div>
        </div>
        {editingBrand && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onCancelEdit}>
            Create Fresh Brand Instead
          </button>
        )}
      </div>

      {/* Stepper Header */}
      <div className="branding-wizard-steps" role="tablist" aria-label="Wizard Steps">
        {steps.map((s) => (
          <button
            key={s.num}
            type="button"
            role="tab"
            aria-selected={step === s.num}
            className={`branding-wizard-step-btn ${step === s.num ? 'active' : step > s.num ? 'completed' : ''}`}
            onClick={() => setStep(s.num)}
          >
            {step > s.num ? <Check size={14} /> : null}
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            fontSize: '12.5px',
            fontWeight: 600,
            marginBottom: '14px'
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Brand Information */}
      {step === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleGenerateAiCopy}
              disabled={isGeneratingAi}
            >
              <Sparkles size={13} />
              {isGeneratingAi ? 'Drafting via AI...' : 'AI Draft Tagline, Mission & Vision'}
            </button>
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Brand Name *
              </label>
              <input
                type="text"
                className="input-field"
                value={draft.brandName}
                onChange={(e) => patchDraft({ brandName: e.target.value })}
                placeholder="e.g. Zunme Studio"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Registered / Business Name
              </label>
              <input
                type="text"
                className="input-field"
                value={draft.businessName}
                onChange={(e) => patchDraft({ businessName: e.target.value })}
                placeholder="e.g. Zunme Technologies Inc."
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Industry / Business Category
              </label>
              <input
                type="text"
                className="input-field"
                value={draft.industry}
                onChange={(e) => patchDraft({ industry: e.target.value })}
                placeholder="e.g. SaaS, Retail Ecommerce, Healthcare"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Brand Tagline
              </label>
              <input
                type="text"
                className="input-field"
                value={draft.tagline}
                onChange={(e) => patchDraft({ tagline: e.target.value })}
                placeholder="Short memorable brand promise"
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
              Brand Description
            </label>
            <textarea
              className="input-field"
              rows={2}
              value={draft.brandDescription}
              onChange={(e) => patchDraft({ brandDescription: e.target.value })}
              placeholder="What your brand builds, stands for, and delivers."
            />
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Target Audience
              </label>
              <textarea
                className="input-field"
                rows={2}
                value={draft.targetAudience}
                onChange={(e) => patchDraft({ targetAudience: e.target.value })}
                placeholder="Primary customer demographics & buyer persona"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Tone of Voice
              </label>
              <textarea
                className="input-field"
                rows={2}
                value={draft.voiceTone}
                onChange={(e) => patchDraft({ voiceTone: e.target.value })}
                placeholder="e.g. Confident, modern, accessible"
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Brand Mission
              </label>
              <textarea
                className="input-field"
                rows={2}
                value={draft.missionStatement}
                onChange={(e) => patchDraft({ missionStatement: e.target.value })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '6px' }}>
                Brand Vision
              </label>
              <textarea
                className="input-field"
                rows={2}
                value={draft.visionStatement}
                onChange={(e) => patchDraft({ visionStatement: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Brand Personality (12 Archetypes) */}
      {step === 2 && (
        <BrandPersonalitySelector
          selectedArchetype={draft.archetype}
          onSelect={(archetype) => patchDraft({ archetype })}
        />
      )}

      {/* STEP 3: Visual Identity */}
      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <BrandColorPalette
            primaryColor={draft.primaryColor}
            secondaryColor={draft.secondaryColor}
            accentColors={draft.accentColors}
            backgroundColors={draft.backgroundColors}
            onChange={(updates) => patchDraft(updates)}
          />
          <BrandTypographyEditor
            brandName={draft.brandName}
            tagline={draft.tagline}
            headingFont={draft.headingFont}
            bodyFont={draft.bodyFont}
            visualStyle={draft.visualStyle}
            primaryColor={draft.primaryColor}
            secondaryColor={draft.secondaryColor}
            onChange={(updates) => patchDraft(updates)}
          />
        </div>
      )}

      {/* STEP 4: Logo & Brand Assets */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              padding: '12px 14px',
              borderRadius: '12px',
              background: '#F5F3FF',
              border: '1px solid rgba(110, 86, 207, 0.25)'
            }}
          >
            <div style={{ fontSize: '12.5px', color: '#312E81', maxWidth: '560px' }}>
              Upload validated raster logos (PNG/JPEG/WEBP), customize wordmarks in Logo Workspace, or generate artwork via existing Image Studio.
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onOpenLogoWorkspace}>
                Open Logo Workspace
              </button>
              <Link to="/user/multimodal" className="btn btn-secondary btn-sm">
                AI Image Studio <ExternalLink size={12} />
              </Link>
            </div>
          </div>

          <div className="branding-variants-grid">
            {/* Light Surface Variant */}
            <div className="glass-panel" style={{ padding: '14px', gap: '10px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Primary / Light Logo</div>
              <div
                style={{
                  height: '110px',
                  borderRadius: '10px',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px'
                }}
              >
                {resolvedLightLogo ? (
                  <img src={resolvedLightLogo} alt="Light logo variant" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontFamily: draft.headingFont, fontWeight: 800, color: draft.primaryColor }}>
                    {draft.brandName || 'BRAND'}
                  </span>
                )}
              </div>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', justifyContent: 'center' }}>
                <Upload size={13} />
                <span>{uploadingSlot === 'light' ? 'Uploading...' : 'Upload Light Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  disabled={uploadingSlot !== null}
                  onChange={(e) => handleUploadVariant(e, 'light')}
                />
              </label>
            </div>

            {/* Dark Surface Variant */}
            <div className="glass-panel" style={{ padding: '14px', gap: '10px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Dark Surface Variant</div>
              <div
                style={{
                  height: '110px',
                  borderRadius: '10px',
                  background: '#111625',
                  border: '1px solid #1E293B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px'
                }}
              >
                {resolvedDarkLogo ? (
                  <img src={resolvedDarkLogo} alt="Dark logo variant" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontFamily: draft.headingFont, fontWeight: 800, color: '#FFFFFF' }}>
                    {draft.brandName || 'BRAND'}
                  </span>
                )}
              </div>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', justifyContent: 'center' }}>
                <Upload size={13} />
                <span>{uploadingSlot === 'dark' ? 'Uploading...' : 'Upload Dark Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  disabled={uploadingSlot !== null}
                  onChange={(e) => handleUploadVariant(e, 'dark')}
                />
              </label>
            </div>

            {/* Brand Icon / Monogram */}
            <div className="glass-panel" style={{ padding: '14px', gap: '10px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Brand Symbol / Icon</div>
              <div
                style={{
                  height: '110px',
                  borderRadius: '10px',
                  background: '#F4F6FC',
                  border: '1px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px'
                }}
              >
                {resolvedIconLogo ? (
                  <img src={resolvedIconLogo} alt="Brand icon" style={{ maxWidth: '64px', maxHeight: '64px', objectFit: 'contain' }} />
                ) : (
                  <span
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: `${draft.logoVariations.borderRadius}px`,
                      background: draft.primaryColor,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      fontWeight: 900,
                      fontFamily: draft.headingFont
                    }}
                  >
                    {(draft.logoVariations.symbolText || draft.brandName || 'Z').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', justifyContent: 'center' }}>
                <Upload size={13} />
                <span>{uploadingSlot === 'icon' ? 'Uploading...' : 'Upload Icon'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  disabled={uploadingSlot !== null}
                  onChange={(e) => handleUploadVariant(e, 'icon')}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Wizard Footer Controls */}
      <div
        style={{
          marginTop: '20px',
          paddingTop: '14px',
          borderTop: '1px solid #E8ECF5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap'
        }}
      >
        <button
          type="button"
          className="btn btn-outline"
          disabled={step === 1}
          onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
        >
          <ArrowLeft size={14} /> Previous
        </button>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {step < 4 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (step === 1 && !draft.brandName.trim()) {
                  setErrorMsg('Brand Name is required to proceed.');
                  return;
                }
                setErrorMsg(null);
                setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
              }}
            >
              Next Step <ArrowRight size={14} />
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmitBrand}
            disabled={isSaving}
          >
            {isSaving ? <RefreshCw size={14} className="spin" /> : <Check size={14} />}
            <span>{editingBrand ? 'Save Brand Changes' : 'Save Brand Identity'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
