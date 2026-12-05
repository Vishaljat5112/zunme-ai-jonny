import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutTemplate,
  Type,
  Shapes,
  Image as ImageIcon,
  Palette,
  Sliders,
  Upload,
  Sparkles,
  Check,
  ExternalLink,
  RefreshCw,
  Square,
  Circle,
  Minus,
  Triangle,
  Star,
  Trash2,
  Search
} from 'lucide-react';
import {
  AppliedBrandKit,
  DesignAiCopySuggestions,
  DesignAssetLibraryItem,
  DesignElementConfig,
  DesignTemplate,
  EditableDesignDocument
} from '../../../types/designTypes';
import { ADVERTISING_TEMPLATES, DESIGN_DIMENSION_PRESETS } from '../../../data/advertisingTemplatesData';
import { applyBrandKitToConfig } from '../../../data/designTemplatesData';
import { apiClient } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { useResolvedBrandMedia } from '../branding/useResolvedBrandMedia';
import { BrandIdentityRecord } from '../../../types/brandTypes';

type LeftRailTab = 'templates' | 'text' | 'elements' | 'media' | 'brand' | 'background';

const BG_GRADIENTS = [
  { label: 'Porcelain Clean', bg: '#FFFFFF', grad: 'linear-gradient(135deg, #FFFFFF 0%, #F1F5F9 100%)' },
  { label: 'Royal Sunset', bg: '#6E56CF', grad: 'linear-gradient(135deg, #6E56CF 0%, #EC4899 100%)' },
  { label: 'Midnight Tech', bg: '#111625', grad: 'linear-gradient(135deg, #0F172A 0%, #312E81 100%)' },
  { label: 'Ocean Growth', bg: '#0EA5E9', grad: 'linear-gradient(135deg, #0284C7 0%, #10B981 100%)' },
  { label: 'Flash Fire', bg: '#EA580C', grad: 'linear-gradient(135deg, #DC2626 0%, #F59E0B 100%)' }
];

const AssetThumbTile: React.FC<{
  asset: DesignAssetLibraryItem;
  canReplaceSelected?: boolean;
  onInsertElement: (url: string, name: string) => void;
  onReplaceSelected?: (url: string) => void;
  onSetBackground: (url: string) => void;
  onDeleteAsset?: (asset: DesignAssetLibraryItem) => void;
}> = ({ asset, canReplaceSelected, onInsertElement, onReplaceSelected, onSetBackground, onDeleteAsset }) => {
  const resolved = useResolvedBrandMedia(asset.assetUrl);
  return (
    <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '6px', background: '#FAFBFD', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ height: '64px', borderRadius: '6px', background: '#FFFFFF', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {resolved ? (
          <img src={resolved} alt={asset.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <ImageIcon size={18} color="#94A3B8" />
        )}
      </div>
      <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {asset.title}
      </div>
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ flex: 1, fontSize: '10px', padding: '3px 6px' }}
          onClick={() => onInsertElement(asset.assetUrl, asset.title)}
          disabled={!asset.assetUrl}
        >
          Add
        </button>
        {canReplaceSelected && onReplaceSelected && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ flex: 1, fontSize: '10px', padding: '3px 6px' }}
            onClick={() => onReplaceSelected(asset.assetUrl)}
            disabled={!asset.assetUrl}
          >
            Replace
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline btn-sm"
          style={{ fontSize: '10px', padding: '3px 6px' }}
          onClick={() => onSetBackground(asset.assetUrl)}
          disabled={!asset.assetUrl}
          title="Use as canvas background"
        >
          BG
        </button>
        {asset.sourceType === 'DESIGN_ASSET' && onDeleteAsset && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ fontSize: '10px', padding: '3px 5px', color: '#DC2626', borderColor: '#FCA5A5' }}
            onClick={() => onDeleteAsset(asset)}
            title="Safely remove unused uploaded asset"
          >
            <Trash2 size={11} />
          </button>
        )}
      </div>
    </div>
  );
};

interface DesignEditorLeftSidebarProps {
  doc: EditableDesignDocument;
  appliedBrand: AppliedBrandKit | null;
  selectedTextElement: DesignElementConfig | null;
  selectedImageElementId?: string | null;
  onAddElement: (el: DesignElementConfig) => void;
  onUpdateDocument: (updater: (prev: EditableDesignDocument) => EditableDesignDocument, recordHistory?: boolean) => void;
  onApplyTemplate: (template: DesignTemplate) => void;
  onSelectBrandKit: (brand: AppliedBrandKit | null) => void;
  onApplyBrandStyling: (brand: AppliedBrandKit) => void;
}

export const DesignEditorLeftSidebar: React.FC<DesignEditorLeftSidebarProps> = ({
  doc,
  appliedBrand,
  selectedTextElement,
  selectedImageElementId = null,
  onAddElement,
  onUpdateDocument,
  onApplyTemplate,
  onSelectBrandKit,
  onApplyBrandStyling
}) => {
  const { showToast } = useApp();
  const [tab, setTab] = useState<LeftRailTab>('text');

  // Assets & Uploads state
  const [assets, setAssets] = useState<DesignAssetLibraryItem[]>([]);
  const [assetQuery, setAssetQuery] = useState('');
  const [assetSourceFilter, setAssetSourceFilter] = useState<'ALL' | 'DESIGN_ASSET' | 'BRAND_ASSET' | 'IMAGE'>('ALL');
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Saved Brands state
  const [brands, setBrands] = useState<BrandIdentityRecord[]>([]);

  // AI Ad Copy state
  const [copyTopic, setCopyTopic] = useState('');
  const [copyLoading, setCopyLoading] = useState(false);
  const [copySuggestions, setCopySuggestions] = useState<DesignAiCopySuggestions | null>(null);

  // AI Image Studio live check & generation state
  const [comfyHealthy, setComfyHealthy] = useState<boolean | null>(null);
  const [aiImgPrompt, setAiImgPrompt] = useState('');
  const [aiImgGenerating, setAiImgGenerating] = useState(false);

  // Custom Resize fields
  const [customW, setCustomW] = useState(doc.width);
  const [customH, setCustomH] = useState(doc.height);

  useEffect(() => {
    setCustomW(doc.width);
    setCustomH(doc.height);
  }, [doc.width, doc.height]);

  const fetchDesignAssets = async () => {
    setLoadingAssets(true);
    try {
      const res = await apiClient.listDesignAssets();
      setAssets(res.assets || []);
    } catch {
      // Leave assets empty gracefully
    } finally {
      setLoadingAssets(false);
    }
  };

  useEffect(() => {
    fetchDesignAssets();
    apiClient.listBrands().then((res) => setBrands(res.brands || [])).catch(() => {});
    apiClient.getImageHealth().then((res) => setComfyHealthy(Boolean(res.comfyUI?.healthy))).catch(() => setComfyHealthy(false));
  }, []);

  const addTextPreset = (preset: 'heading' | 'sub' | 'body' | 'cta') => {
    const id = `el_${Date.now().toString(36)}`;
    if (preset === 'cta') {
      onAddElement({
        id,
        type: 'badge',
        name: 'CTA Button',
        xPercent: 30,
        yPercent: 72,
        widthPercent: 40,
        heightPercent: 10,
        borderRadius: 12,
        fill: appliedBrand?.primaryColor || doc.accentColor || '#6E56CF',
        text: 'Shop Offer Now',
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 800,
        fontFamily: appliedBrand?.headingFont || doc.fontHeading
      });
      return;
    }

    onAddElement({
      id,
      type: 'text',
      name: preset === 'heading' ? 'Ad Headline' : preset === 'sub' ? 'Subheadline' : 'Body Copy',
      xPercent: 12,
      yPercent: preset === 'heading' ? 22 : preset === 'sub' ? 42 : 56,
      widthPercent: 76,
      heightPercent: preset === 'heading' ? 16 : 12,
      text:
        preset === 'heading'
          ? 'Headline That Converts'
          : preset === 'sub'
            ? 'Clear value proposition tailored for your campaign audience'
            : 'Supporting benefit details or limited-time promo disclaimer.',
      fontSize: preset === 'heading' ? 38 : preset === 'sub' ? 22 : 16,
      fontWeight: preset === 'heading' ? 900 : preset === 'sub' ? 700 : 500,
      fontFamily: preset === 'body' ? (appliedBrand?.bodyFont || doc.fontBody) : (appliedBrand?.headingFont || doc.fontHeading),
      color: '#111625',
      textAlign: 'left',
      lineHeight: 1.2
    });
  };

  const addShapePreset = (kind: 'rect' | 'circle' | 'pill' | 'line' | 'triangle' | 'star') => {
    const labelMap: Record<typeof kind, string> = {
      rect: 'Rectangle',
      circle: 'Circle',
      pill: 'Pill Accent',
      line: 'Divider Line',
      triangle: 'Triangle',
      star: 'Star Emblem'
    };
    onAddElement({
      id: `el_${Date.now().toString(36)}`,
      type: 'shape',
      shapeKind: kind,
      name: labelMap[kind],
      xPercent: 25,
      yPercent: 30,
      widthPercent: kind === 'line' ? 50 : 28,
      heightPercent: kind === 'line' ? 4 : 28,
      borderRadius: kind === 'pill' ? 99 : kind === 'rect' ? 14 : 0,
      fill: appliedBrand?.primaryColor || doc.accentColor || '#6E56CF',
      brandRole: 'primary'
    });
  };

  const insertImageLayer = (assetUrl: string, name = 'Image Layer') => {
    onAddElement({
      id: `el_${Date.now().toString(36)}`,
      type: 'image',
      name,
      xPercent: 18,
      yPercent: 18,
      widthPercent: 48,
      heightPercent: 48,
      borderRadius: 14,
      imageUrl: assetUrl,
      objectFit: 'cover',
      cropX: 50,
      cropY: 50
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      showToast('Upload PNG, JPEG, WEBP, or GIF images only.', 'warning');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const res = await apiClient.uploadDesignAsset(file);
      showToast(`Uploaded "${res.asset.title}" to Design Assets.`, 'success');
      await fetchDesignAssets();
      insertImageLayer(res.asset.assetUrl, res.asset.title);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Asset upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleGenerateCopy = async (mode: 'campaign_pack' | 'rewrite') => {
    if (mode === 'rewrite' && !selectedTextElement?.text) {
      showToast('Select a text or CTA element on the canvas first to rewrite it.', 'warning');
      return;
    }
    if (mode === 'campaign_pack' && !copyTopic.trim()) {
      showToast('Describe your product, offer, or campaign first.', 'warning');
      return;
    }
    setCopyLoading(true);
    try {
      const res = await apiClient.generateDesignAiCopy({
        topic: copyTopic.trim(),
        existingText: selectedTextElement?.text || '',
        mode,
        brandName: appliedBrand?.brandName || '',
        tone: appliedBrand?.voiceTone || 'Persuasive'
      });
      setCopySuggestions(res.suggestions);
      showToast(`Generated AI copy via ${res.provider}. Click any suggestion to add/apply.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI provider unavailable for copy suggestions.', 'error');
    } finally {
      setCopyLoading(false);
    }
  };

  const handleGenerateAiBackground = async () => {
    if (!aiImgPrompt.trim()) {
      showToast('Enter a background artwork prompt first.', 'warning');
      return;
    }
    if (!comfyHealthy) {
      showToast('ComfyUI Image Engine is currently offline. Configure COMFYUI_URL to generate backgrounds.', 'warning');
      return;
    }
    setAiImgGenerating(true);
    try {
      const res = await apiClient.generateImage({
        prompt: aiImgPrompt.trim(),
        width: 512,
        height: 512
      });
      const generatedUrl = res.image?.url;
      if (res.success && generatedUrl) {
        onUpdateDocument((prev) => ({ ...prev, backgroundImageUrl: generatedUrl, transparentBg: false }), true);
        await fetchDesignAssets();
        showToast('Generated AI background artwork and applied to canvas.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image generation failed.', 'error');
    } finally {
      setAiImgGenerating(false);
    }
  };

  return (
    <aside className="design-editor-sidebar" aria-label="Editor Tools Sidebar">
      <div className="design-editor-rail-tabs" role="tablist">
        {(
          [
            { id: 'templates', label: 'Templates', Icon: LayoutTemplate },
            { id: 'text', label: 'Text & AI', Icon: Type },
            { id: 'elements', label: 'Shapes', Icon: Shapes },
            { id: 'media', label: 'Images', Icon: ImageIcon },
            { id: 'brand', label: 'Brand Kit', Icon: Palette },
            { id: 'background', label: 'Canvas', Icon: Sliders }
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`design-editor-rail-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="design-editor-rail-body">
        {/* TEMPLATES RAIL */}
        {tab === 'templates' && (
          <>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>
              Switch Ad / Marketing Template
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ADVERTISING_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="design-layer-item"
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '3px', padding: '10px', textAlign: 'left' }}
                  onClick={() => onApplyTemplate(tpl)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <span style={{ fontWeight: 700, color: '#111625' }}>{tpl.name}</span>
                    <span style={{ fontSize: '10.5px', color: '#6E56CF', fontWeight: 700 }}>
                      {tpl.width}×{tpl.height}
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748B' }}>{tpl.badgeText}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* TEXT & AI COPY RAIL */}
        {tab === 'text' && (
          <>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Add Editable Text Layers</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addTextPreset('heading')}>+ Heading</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addTextPreset('sub')}>+ Subhead</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addTextPreset('body')}>+ Body Text</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => addTextPreset('cta')}>+ CTA Pill</button>
            </div>

            <div style={{ borderTop: '1px solid #E8ECF5', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={14} color="#6E56CF" /> AI Ad Copy Assistant
              </div>
              <textarea
                className="input-field"
                rows={2}
                placeholder="Describe product, promotion, or audience (e.g. 30% Off Smart Desk Lamp)..."
                value={copyTopic}
                onChange={(e) => setCopyTopic(e.target.value)}
              />
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  disabled={copyLoading}
                  onClick={() => handleGenerateCopy('campaign_pack')}
                >
                  {copyLoading ? 'Generating...' : 'Generate Copy Ideas'}
                </button>
                {selectedTextElement && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={copyLoading}
                    onClick={() => handleGenerateCopy('rewrite')}
                  >
                    Rewrite Selected
                  </button>
                )}
              </div>

              {copySuggestions && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                  {copySuggestions.rewrittenText && (
                    <button
                      type="button"
                      className="design-layer-item"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', background: '#F5F3FF' }}
                      onClick={() => {
                        if (!selectedTextElement) return;
                        onUpdateDocument((prev) => ({
                          ...prev,
                          elements: prev.elements.map((el) =>
                            el.id === selectedTextElement.id ? { ...el, text: copySuggestions.rewrittenText } : el
                          )
                        }), true);
                      }}
                    >
                      <span style={{ fontSize: '10px', fontWeight: 800, color: '#6E56CF' }}>APPLY REWRITTEN TEXT</span>
                      <span>{copySuggestions.rewrittenText}</span>
                    </button>
                  )}
                  {copySuggestions.headlines.map((h, i) => (
                    <button
                      key={`hl-${i}`}
                      type="button"
                      className="design-layer-item"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}
                      onClick={() =>
                        onAddElement({
                          id: `el_${Date.now().toString(36)}_${i}`,
                          type: 'text',
                          name: 'AI Headline',
                          xPercent: 10,
                          yPercent: 26,
                          widthPercent: 80,
                          heightPercent: 16,
                          text: h,
                          fontSize: 34,
                          fontWeight: 900,
                          fontFamily: doc.fontHeading,
                          color: '#111625'
                        })
                      }
                    >
                      <span style={{ fontSize: '10px', fontWeight: 700, color: '#6E56CF' }}>+ ADD HEADLINE</span>
                      <span>{h}</span>
                    </button>
                  ))}
                  {copySuggestions.ctas.map((cta, i) => (
                    <button
                      key={`cta-${i}`}
                      type="button"
                      className="design-layer-item"
                      style={{ justifyContent: 'space-between' }}
                      onClick={() =>
                        onAddElement({
                          id: `el_${Date.now().toString(36)}_c${i}`,
                          type: 'badge',
                          name: 'AI CTA',
                          xPercent: 30,
                          yPercent: 75,
                          widthPercent: 36,
                          heightPercent: 9,
                          borderRadius: 10,
                          fill: doc.accentColor,
                          text: cta,
                          color: '#FFFFFF',
                          fontSize: 15,
                          fontWeight: 800
                        })
                      }
                    >
                      <span>+ CTA: {cta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* SHAPES & ELEMENTS RAIL */}
        {tab === 'elements' && (
          <>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Shapes &amp; Placeholders</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('rect')}>
                <Square size={13} /> Rectangle
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('circle')}>
                <Circle size={13} /> Circle
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('pill')}>
                + Pill Shape
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('line')}>
                <Minus size={13} /> Divider Line
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('triangle')}>
                <Triangle size={13} /> Triangle
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => addShapePreset('star')}>
                <Star size={13} /> Star
              </button>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onAddElement({
                  id: `el_${Date.now().toString(36)}`,
                  type: 'image-placeholder',
                  name: 'Media Frame',
                  xPercent: 20,
                  yPercent: 22,
                  widthPercent: 60,
                  heightPercent: 45,
                  borderRadius: 16,
                  fill: 'rgba(148,163,184,0.18)',
                  stroke: '#94A3B8'
                })
              }
            >
              + Add Image Placeholder Frame
            </button>
          </>
        )}

        {/* IMAGES & UPLOADS RAIL */}
        {tab === 'media' && (
          <>
            <label className="btn btn-primary btn-sm" style={{ cursor: uploading ? 'wait' : 'pointer', justifyContent: 'center' }}>
              <Upload size={13} />
              <span>{uploading ? 'Uploading...' : 'Upload Image (PNG/JPG/WEBP)'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                style={{ display: 'none' }}
                disabled={uploading}
                onChange={handleUploadFile}
              />
            </label>

            {/* AI Background Artwork Bridge (honest ComfyUI health check) */}
            <div style={{ padding: '10px', borderRadius: '10px', background: '#FAFBFD', border: '1px solid #E8ECF5', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#111625' }}>
                  <Sparkles size={13} color="#6E56CF" /> AI Background Image
                </span>
                <span style={{ color: comfyHealthy ? '#059669' : '#DC2626' }}>
                  {comfyHealthy ? 'Engine Ready' : 'Engine Offline'}
                </span>
              </div>
              <input
                type="text"
                className="input-field"
                placeholder="Studio marble podium, soft daylight..."
                value={aiImgPrompt}
                onChange={(e) => setAiImgPrompt(e.target.value)}
                disabled={!comfyHealthy || aiImgGenerating}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!comfyHealthy || aiImgGenerating}
                onClick={handleGenerateAiBackground}
              >
                {aiImgGenerating ? 'Generating Artwork...' : 'Generate AI Background'}
              </button>
              {comfyHealthy === false && (
                <div style={{ fontSize: '11px', color: '#64748B' }}>
                  ComfyUI SD engine offline. Start ComfyUI on configured `COMFYUI_URL` or open{' '}
                  <Link to="/user/multimodal" style={{ color: '#6E56CF', fontWeight: 700 }}>Image Studio</Link>.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Your Assets ({assets.length})</span>
              <button type="button" className="btn btn-outline btn-sm" style={{ padding: '3px 7px' }} onClick={fetchDesignAssets}>
                <RefreshCw size={11} className={loadingAssets ? 'spin' : ''} />
              </button>
            </div>

            <div className="search-box-wrap" style={{ minWidth: 0, maxWidth: 'none' }}>
              <Search size={13} />
              <input
                type="text"
                className="input-field"
                placeholder="Search assets..."
                value={assetQuery}
                onChange={(e) => setAssetQuery(e.target.value)}
                style={{ fontSize: '12px', paddingTop: '6px', paddingBottom: '6px' }}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'DESIGN_ASSET', label: 'Uploads' },
                  { id: 'BRAND_ASSET', label: 'Brand' },
                  { id: 'IMAGE', label: 'AI' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill ${assetSourceFilter === f.id ? 'active' : ''}`}
                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                  onClick={() => setAssetSourceFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {(() => {
              const filteredAssets = assets.filter((a) => {
                const srcOk = assetSourceFilter === 'ALL' || a.sourceType === assetSourceFilter;
                const q = assetQuery.trim().toLowerCase();
                const qOk = !q || a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
                return srcOk && qOk;
              });

              if (filteredAssets.length === 0) {
                return (
                  <div style={{ fontSize: '12px', color: '#64748B', padding: '8px 0' }}>
                    {assets.length === 0
                      ? 'No uploaded or generated assets yet. Upload an image above to insert it onto the canvas.'
                      : 'No assets matched your search or filter.'}
                  </div>
                );
              }

              return (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {filteredAssets.map((asset) => (
                    <AssetThumbTile
                      key={asset.id}
                      asset={asset}
                      canReplaceSelected={Boolean(selectedImageElementId)}
                      onInsertElement={(url, name) => insertImageLayer(url, name)}
                      onReplaceSelected={(url) => {
                        if (!selectedImageElementId) return;
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            elements: prev.elements.map((el) =>
                              el.id === selectedImageElementId ? { ...el, type: 'image', imageUrl: url } : el
                            )
                          }),
                          true
                        );
                        showToast('Replaced selected image frame with chosen asset.', 'success');
                      }}
                      onSetBackground={(url) =>
                        onUpdateDocument((prev) => ({ ...prev, backgroundImageUrl: url, transparentBg: false }), true)
                      }
                      onDeleteAsset={async (target) => {
                        try {
                          await apiClient.deleteDesignAsset(target.id);
                          showToast(`Removed "${target.title}".`, 'info');
                          await fetchDesignAssets();
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Unable to delete asset.', 'warning');
                        }
                      }}
                    />
                  ))}
                </div>
              );
            })()}
          </>
        )}

        {/* BRAND KIT RAIL */}
        {tab === 'brand' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Saved Brand Kits ({brands.length})</span>
              <Link to="/user/design/branding" style={{ fontSize: '11px', color: '#6E56CF', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                Studio <ExternalLink size={10} />
              </Link>
            </div>

            {brands.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                No saved Brand Kits yet. Create one in <Link to="/user/design/branding" style={{ color: '#6E56CF', fontWeight: 700 }}>Brand Identity Studio</Link>.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {brands.map((b) => {
                  const isActive = appliedBrand?.sourceItemId === b.id;
                  const kit: AppliedBrandKit = {
                    sourceItemId: b.id,
                    brandName: b.brandName,
                    tagline: b.tagline,
                    voiceTone: b.voiceTone,
                    primaryColor: b.primaryColor,
                    secondaryColor: b.secondaryColor,
                    headingFont: b.headingFont,
                    bodyFont: b.bodyFont,
                    logoUrl: b.logoUrl
                  };

                  return (
                    <div key={b.id} className={`design-layer-item ${isActive ? 'selected' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, color: '#111625' }}>{b.brandName}</span>
                        {isActive && <Check size={14} color="#6E56CF" />}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: b.primaryColor }} />
                        <span style={{ width: '16px', height: '16px', borderRadius: '4px', background: b.secondaryColor }} />
                        <span style={{ fontSize: '11px', color: '#64748B' }}>{b.headingFont}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, fontSize: '11px' }}
                          onClick={() => {
                            onSelectBrandKit(kit);
                            onApplyBrandStyling(kit);
                            onUpdateDocument((prev) => applyBrandKitToConfig(prev, kit) as EditableDesignDocument, true);
                            showToast(`Applied "${kit.brandName}" colors & fonts to canvas.`, 'success');
                          }}
                        >
                          Apply Brand Colors &amp; Fonts
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ fontSize: '11px' }}
                          onClick={() => {
                            onSelectBrandKit(kit);
                            onAddElement({
                              id: `el_logo_${Date.now().toString(36)}`,
                              type: 'brand-logo',
                              name: `${kit.brandName} Logo`,
                              xPercent: 8,
                              yPercent: 8,
                              widthPercent: 22,
                              heightPercent: 14,
                              text: kit.brandName,
                              imageUrl: kit.logoUrl || undefined,
                              color: kit.primaryColor,
                              fontFamily: kit.headingFont,
                              fontSize: 20,
                              fontWeight: 800,
                              brandRole: 'logo'
                            });
                          }}
                        >
                          + Logo
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* BACKGROUND & RESIZE RAIL */}
        {tab === 'background' && (
          <>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Canvas Background</div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(doc.transparentBg)}
                onChange={(e) => onUpdateDocument((prev) => ({ ...prev, transparentBg: e.target.checked }), true)}
              />
              <span>Transparent Background (PNG)</span>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', color: '#475569' }}>Solid Fill</span>
              <input
                type="color"
                value={doc.backgroundColor}
                onChange={(e) =>
                  onUpdateDocument((prev) => ({ ...prev, backgroundColor: e.target.value.toUpperCase(), gradientCss: '', transparentBg: false }), true)
                }
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {BG_GRADIENTS.map((g) => (
                <button
                  key={g.label}
                  type="button"
                  title={g.label}
                  onClick={() =>
                    onUpdateDocument((prev) => ({ ...prev, backgroundColor: g.bg, gradientCss: g.grad, transparentBg: false }), true)
                  }
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: g.grad,
                    border: '1px solid rgba(15,23,42,0.16)',
                    cursor: 'pointer'
                  }}
                />
              ))}
              {doc.backgroundImageUrl && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onUpdateDocument((prev) => ({ ...prev, backgroundImageUrl: '' }), true)}
                >
                  Clear BG Image
                </button>
              )}
            </div>

            <div style={{ borderTop: '1px solid #E8ECF5', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>Resize Canvas ({doc.width}×{doc.height})</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  type="number"
                  min={50}
                  max={8192}
                  className="input-field"
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value))}
                  aria-label="Canvas width"
                />
                <input
                  type="number"
                  min={50}
                  max={8192}
                  className="input-field"
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value))}
                  aria-label="Canvas height"
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const w = Math.max(50, Math.min(8192, Math.round(customW || 1080)));
                  const h = Math.max(50, Math.min(8192, Math.round(customH || 1080)));
                  onUpdateDocument((prev) => ({ ...prev, width: w, height: h }), true);
                }}
              >
                Apply Custom Resize
              </button>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '4px' }}>
                {DESIGN_DIMENSION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`filter-pill ${doc.width === preset.width && doc.height === preset.height ? 'active' : ''}`}
                    style={{ fontSize: '10.5px', padding: '4px 8px' }}
                    onClick={() =>
                      onUpdateDocument((prev) => ({ ...prev, width: preset.width, height: preset.height }), true)
                    }
                  >
                    {preset.name} ({preset.width}×{preset.height})
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
