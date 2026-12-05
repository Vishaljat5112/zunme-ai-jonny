import crypto from 'crypto';
import { sanitizeBrandMediaUrl, sanitizeHexColor, parseJsonSafe } from '../brand/brandService.js';

export const DESIGN_PROJECT_CATEGORIES = [
  'all',
  'branding',
  'advertising',
  'social',
  'marketing',
  'banners',
  'youtube',
  'social-ads',
  'product-ads',
  'promo-banners',
  'sales-discount',
  'business-ads',
  'event-promo',
  'google-display',
  'fb-ig-ads',
  'web-banners',
  'ecommerce-marketing',
  'custom'
];

export const VALID_ELEMENT_TYPES = new Set([
  'text',
  'shape',
  'badge',
  'image',
  'image-placeholder',
  'brand-logo'
]);

export function sanitizeDesignDimensions(width, height) {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    return null;
  }
  const roundedW = Math.round(w);
  const roundedH = Math.round(h);
  if (roundedW < 50 || roundedW > 8192 || roundedH < 50 || roundedH > 8192) {
    return null;
  }
  return { width: roundedW, height: roundedH };
}

export function sanitizeCategory(category) {
  if (typeof category !== 'string') return 'advertising';
  const norm = category.trim().toLowerCase();
  return DESIGN_PROJECT_CATEGORIES.includes(norm) ? norm : 'advertising';
}

export function sanitizeElement(el, idx = 0) {
  if (!el || typeof el !== 'object') return null;
  const rawType = typeof el.type === 'string' ? el.type : 'shape';
  const type = VALID_ELEMENT_TYPES.has(rawType) ? rawType : 'shape';

  const clampPct = (v, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(-50, Math.min(150, Math.round(n * 100) / 100));
  };

  return {
    id: String(el.id || `el_${idx}_${crypto.randomBytes(3).toString('hex')}`),
    type,
    name: String(el.name || `${type} layer`),
    groupId: el.groupId ? String(el.groupId) : undefined,
    xPercent: clampPct(el.xPercent, 10),
    yPercent: clampPct(el.yPercent, 10),
    widthPercent: Math.max(1, clampPct(el.widthPercent, 30)),
    heightPercent: Math.max(1, clampPct(el.heightPercent, 15)),
    rotation: Number.isFinite(Number(el.rotation)) ? Math.round(Number(el.rotation) % 360) : 0,
    opacity: Number.isFinite(Number(el.opacity)) ? Math.max(0, Math.min(1, Number(el.opacity))) : 1,
    visible: el.visible !== false,
    locked: Boolean(el.locked),
    fill: typeof el.fill === 'string' ? el.fill : undefined,
    stroke: typeof el.stroke === 'string' ? el.stroke : undefined,
    strokeWidth: Number.isFinite(Number(el.strokeWidth)) ? Math.max(0, Math.min(40, Number(el.strokeWidth))) : undefined,
    borderRadius: Number.isFinite(Number(el.borderRadius)) ? Math.max(0, Math.min(500, Number(el.borderRadius))) : undefined,
    shadowBlur: Number.isFinite(Number(el.shadowBlur)) ? Math.max(0, Math.min(80, Number(el.shadowBlur))) : undefined,
    shadowColor: typeof el.shadowColor === 'string' ? el.shadowColor : undefined,
    shapeKind: ['rect', 'circle', 'pill', 'line', 'triangle', 'star'].includes(el.shapeKind) ? el.shapeKind : 'rect',
    text: typeof el.text === 'string' ? el.text : undefined,
    fontSize: Number.isFinite(Number(el.fontSize)) ? Math.max(6, Math.min(400, Number(el.fontSize))) : undefined,
    fontFamily: typeof el.fontFamily === 'string' ? el.fontFamily : undefined,
    fontWeight: el.fontWeight !== undefined ? el.fontWeight : undefined,
    fontStyle: el.fontStyle === 'italic' ? 'italic' : 'normal',
    textTransform: el.textTransform === 'uppercase' ? 'uppercase' : 'none',
    color: typeof el.color === 'string' ? el.color : undefined,
    textAlign: ['left', 'center', 'right'].includes(el.textAlign) ? el.textAlign : 'left',
    letterSpacing: Number.isFinite(Number(el.letterSpacing)) ? Math.max(-10, Math.min(40, Number(el.letterSpacing))) : undefined,
    lineHeight: Number.isFinite(Number(el.lineHeight)) ? Math.max(0.7, Math.min(3.5, Number(el.lineHeight))) : undefined,
    imageUrl: el.imageUrl ? sanitizeBrandMediaUrl(String(el.imageUrl)) : undefined,
    objectFit: ['cover', 'contain'].includes(el.objectFit) ? el.objectFit : 'cover',
    cropX: Number.isFinite(Number(el.cropX)) ? Math.max(0, Math.min(100, Number(el.cropX))) : 50,
    cropY: Number.isFinite(Number(el.cropY)) ? Math.max(0, Math.min(100, Number(el.cropY))) : 50,
    brandRole: ['primary', 'secondary', 'heading', 'body', 'logo', 'none'].includes(el.brandRole)
      ? el.brandRole
      : 'none'
  };
}

export function sanitizeDesignDocument(doc, fallbackWidth = 1080, fallbackHeight = 1080) {
  const raw = doc && typeof doc === 'object' ? doc : {};
  const dims = sanitizeDesignDimensions(raw.width || fallbackWidth, raw.height || fallbackHeight) || {
    width: fallbackWidth,
    height: fallbackHeight
  };

  const elements = Array.isArray(raw.elements)
    ? raw.elements.map((el, i) => sanitizeElement(el, i)).filter(Boolean)
    : [];

  return {
    width: dims.width,
    height: dims.height,
    backgroundColor: sanitizeHexColor(raw.backgroundColor, '#FFFFFF'),
    gradientCss: typeof raw.gradientCss === 'string' ? raw.gradientCss : '',
    transparentBg: Boolean(raw.transparentBg),
    backgroundImageUrl: raw.backgroundImageUrl ? sanitizeBrandMediaUrl(String(raw.backgroundImageUrl)) : '',
    accentColor: sanitizeHexColor(raw.accentColor, '#6E56CF'),
    secondaryColor: sanitizeHexColor(raw.secondaryColor, '#0EA5E9'),
    fontHeading: typeof raw.fontHeading === 'string' && raw.fontHeading.trim() ? raw.fontHeading.trim() : 'Inter',
    fontBody: typeof raw.fontBody === 'string' && raw.fontBody.trim() ? raw.fontBody.trim() : 'Inter',
    elements
  };
}

export function normalizeDesignProjectRow(row) {
  const meta = parseJsonSafe(row.source_metadata, {});
  const tags = parseJsonSafe(row.tags, []);
  const parsedContent = parseJsonSafe(row.content, {});

  const width = Number(meta.width || parsedContent.width || 1080);
  const height = Number(meta.height || parsedContent.height || 1080);
  const document = sanitizeDesignDocument(parsedContent, width, height);

  return {
    id: row.id,
    title: row.title || 'Untitled Design',
    category: sanitizeCategory(meta.category),
    templateId: meta.templateId ? String(meta.templateId) : null,
    templateName: meta.templateName ? String(meta.templateName) : 'Custom Canvas',
    brandId: meta.brandId ? String(meta.brandId) : null,
    brandName: meta.brandName ? String(meta.brandName) : null,
    width: document.width,
    height: document.height,
    aspectLabel: String(meta.aspectLabel || `${document.width}×${document.height}`),
    thumbnailUrl: sanitizeBrandMediaUrl(meta.thumbnailUrl || ''),
    previewText: row.preview_text || `${document.width}×${document.height} px`,
    document,
    tags: Array.isArray(tags) ? tags : ['design'],
    version: Number(meta.version || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at
  };
}

export function generateDesignProjectId() {
  return 'lib_dsn_' + crypto.randomBytes(6).toString('hex');
}

export function generateDesignAssetId() {
  return 'lib_dasset_' + crypto.randomBytes(6).toString('hex');
}
