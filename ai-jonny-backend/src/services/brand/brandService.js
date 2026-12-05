import crypto from 'crypto';
import fs from 'fs/promises';

export const BRAND_ARCHETYPE_IDS = [
  'hero',
  'sage',
  'outlaw',
  'caregiver',
  'magician',
  'innocent',
  'explorer',
  'lover',
  'jester',
  'everyman',
  'ruler',
  'creator'
];

export const BRAND_ASSET_CATEGORIES = [
  'primary_logo',
  'secondary_logo',
  'brand_icon',
  'color_palette',
  'typography',
  'illustration',
  'background_graphic'
];

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const SAFE_ATTACHMENT_RE = /^\/api\/attachments\/[a-zA-Z0-9_-]+\/file$/;
const SAFE_GENERATED_IMAGE_RE = /^\/api\/images\/file\/[a-zA-Z0-9._-]+$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

export function sanitizeHexColor(val, fallback) {
  if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
    return val.trim().toUpperCase();
  }
  return fallback;
}

export function sanitizeBrandMediaUrl(url) {
  if (url === null || url === undefined) return '';
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (SAFE_ATTACHMENT_RE.test(trimmed) || SAFE_GENERATED_IMAGE_RE.test(trimmed) || SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function normalizeBrandArchetype(val) {
  if (typeof val !== 'string') return 'creator';
  const norm = val.trim().toLowerCase();
  return BRAND_ARCHETYPE_IDS.includes(norm) ? norm : 'creator';
}

export function normalizeAssetCategory(val) {
  if (typeof val !== 'string') return 'primary_logo';
  const norm = val.trim().toLowerCase();
  return BRAND_ASSET_CATEGORIES.includes(norm) ? norm : 'primary_logo';
}

export function parseJsonSafe(raw, fallback = {}) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function normalizeBrandRecord(row) {
  const meta = parseJsonSafe(row.source_metadata, {});
  const tags = parseJsonSafe(row.tags, []);

  const primaryColor = sanitizeHexColor(meta.primaryColor, '#6E56CF');
  const secondaryColor = sanitizeHexColor(meta.secondaryColor, '#0EA5E9');
  const accentColorsRaw = Array.isArray(meta.accentColors) ? meta.accentColors : [];
  const accentColors = accentColorsRaw
    .map((c) => sanitizeHexColor(c, ''))
    .filter(Boolean);
  if (accentColors.length === 0) {
    accentColors.push('#10B981', '#F59E0B');
  }

  const bgColorsRaw = Array.isArray(meta.backgroundColors) ? meta.backgroundColors : [];
  const backgroundColors = bgColorsRaw
    .map((c) => sanitizeHexColor(c, ''))
    .filter(Boolean);
  if (backgroundColors.length === 0) {
    backgroundColors.push('#FFFFFF', '#F8FAFC', '#111625');
  }

  const logoVariations = meta.logoVariations && typeof meta.logoVariations === 'object'
    ? {
        lightUrl: sanitizeBrandMediaUrl(meta.logoVariations.lightUrl || meta.logoUrl || ''),
        darkUrl: sanitizeBrandMediaUrl(meta.logoVariations.darkUrl || ''),
        iconUrl: sanitizeBrandMediaUrl(meta.logoVariations.iconUrl || ''),
        symbolText: String(meta.logoVariations.symbolText || (meta.brandName || row.title || 'Z').charAt(0).toUpperCase()),
        layout: ['stacked', 'horizontal', 'badge'].includes(meta.logoVariations.layout)
          ? meta.logoVariations.layout
          : 'horizontal',
        borderRadius: Number.isFinite(Number(meta.logoVariations.borderRadius))
          ? Number(meta.logoVariations.borderRadius)
          : 14,
        letterSpacing: Number.isFinite(Number(meta.logoVariations.letterSpacing))
          ? Number(meta.logoVariations.letterSpacing)
          : 0,
        fontWeight: Number.isFinite(Number(meta.logoVariations.fontWeight))
          ? Number(meta.logoVariations.fontWeight)
          : 800
      }
    : {
        lightUrl: sanitizeBrandMediaUrl(meta.logoUrl || ''),
        darkUrl: '',
        iconUrl: '',
        symbolText: String(meta.brandName || row.title || 'Z').charAt(0).toUpperCase(),
        layout: 'horizontal',
        borderRadius: 14,
        letterSpacing: 0,
        fontWeight: 800
      };

  const guidelines = meta.guidelines && typeof meta.guidelines === 'object'
    ? {
        usageNotes: String(meta.guidelines.usageNotes || ''),
        dos: Array.isArray(meta.guidelines.dos) ? meta.guidelines.dos.map(String).filter(Boolean) : [],
        donts: Array.isArray(meta.guidelines.donts) ? meta.guidelines.donts.map(String).filter(Boolean) : [],
        typographyRules: String(meta.guidelines.typographyRules || ''),
        visualIdentityRules: String(meta.guidelines.visualIdentityRules || '')
      }
    : {
        usageNotes: '',
        dos: [
          'Maintain clear space equal to the emblem height around the logo.',
          'Use the high-contrast light or dark logo variant matching background luminance.'
        ],
        donts: [
          'Do not stretch, skew, or recolor official logo assets outside approved swatches.',
          'Do not place dark logos on uncontrasted dark photography.'
        ],
        typographyRules: '',
        visualIdentityRules: ''
      };

  const brandName = String(meta.brandName || row.title || 'Untitled Brand').trim();
  const logoUrl = sanitizeBrandMediaUrl(meta.logoUrl || logoVariations.lightUrl || '');

  return {
    id: row.id,
    brandName,
    businessName: String(meta.businessName || brandName),
    industry: String(meta.industry || ''),
    brandDescription: String(meta.brandDescription || row.content || ''),
    tagline: String(meta.tagline || row.preview_text || ''),
    voiceTone: String(meta.voiceTone || ''),
    targetAudience: String(meta.targetAudience || ''),
    coreValues: String(meta.coreValues || ''),
    missionStatement: String(meta.missionStatement || row.content || ''),
    visionStatement: String(meta.visionStatement || ''),
    archetype: normalizeBrandArchetype(meta.archetype),
    primaryColor,
    secondaryColor,
    accentColors,
    backgroundColors,
    headingFont: String(meta.headingFont || 'Inter'),
    bodyFont: String(meta.bodyFont || 'Inter'),
    visualStyle: String(meta.visualStyle || 'Minimal Modern'),
    logoUrl,
    logoVariations,
    guidelines,
    tags: Array.isArray(tags) ? tags : ['brand'],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at
  };
}

export function buildBrandSourceMetadata(input = {}, existingMeta = {}) {
  const merged = { ...existingMeta, ...input };
  const normalized = normalizeBrandRecord({
    id: merged.id || 'tmp',
    title: merged.brandName || existingMeta.brandName || 'Untitled Brand',
    content: merged.missionStatement || merged.brandDescription || existingMeta.missionStatement || '',
    preview_text: merged.tagline || existingMeta.tagline || '',
    source_metadata: merged,
    tags: merged.tags || existingMeta.tags || ['brand']
  });

  // Preserve compatibility with BusinessWorkspacePage.tsx keys while storing rich MP-03 fields
  return {
    ...existingMeta,
    brandName: normalized.brandName,
    businessName: normalized.businessName,
    industry: normalized.industry,
    brandDescription: normalized.brandDescription,
    tagline: normalized.tagline,
    voiceTone: normalized.voiceTone,
    targetAudience: normalized.targetAudience,
    coreValues: normalized.coreValues,
    missionStatement: normalized.missionStatement,
    visionStatement: normalized.visionStatement,
    archetype: normalized.archetype,
    primaryColor: normalized.primaryColor,
    secondaryColor: normalized.secondaryColor,
    accentColors: normalized.accentColors,
    backgroundColors: normalized.backgroundColors,
    headingFont: normalized.headingFont,
    bodyFont: normalized.bodyFont,
    visualStyle: normalized.visualStyle,
    logoUrl: normalized.logoUrl,
    logoVariations: normalized.logoVariations,
    guidelines: normalized.guidelines
  };
}

export function normalizeBrandAssetRecord(row) {
  const meta = parseJsonSafe(row.source_metadata, {});
  const tags = parseJsonSafe(row.tags, []);
  return {
    id: row.id,
    brandId: meta.brandId ? String(meta.brandId) : null,
    title: row.title,
    category: normalizeAssetCategory(meta.category),
    assetUrl: sanitizeBrandMediaUrl(meta.assetUrl || row.content || ''),
    attachmentId: meta.attachmentId ? String(meta.attachmentId) : null,
    mimeType: String(meta.mimeType || 'application/json'),
    fileSize: Number.isFinite(Number(meta.fileSize)) ? Number(meta.fileSize) : 0,
    previewText: row.preview_text || '',
    spec: meta.spec && typeof meta.spec === 'object' ? meta.spec : null,
    tags: Array.isArray(tags) ? tags : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at
  };
}

export function generateBrandId() {
  return 'lib_brand_' + crypto.randomBytes(6).toString('hex');
}

export function generateBrandAssetId() {
  return 'lib_basset_' + crypto.randomBytes(6).toString('hex');
}

/**
 * Inspect actual leading magic bytes on disk to prevent spoofed extension/MIME uploads.
 */
export async function validateRasterImageMagicBytes(filePath) {
  let handle = null;
  try {
    handle = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buf, 0, 12, 0);
    if (bytesRead < 4) {
      return { valid: false, reason: 'Uploaded file is too small or empty to be a valid image.' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytesRead >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return { valid: true, detectedMime: 'image/png' };
    }

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { valid: true, detectedMime: 'image/jpeg' };
    }

    // GIF: GIF87a or GIF89a
    const head6 = buf.slice(0, 6).toString('ascii');
    if (head6 === 'GIF87a' || head6 === 'GIF89a') {
      return { valid: true, detectedMime: 'image/gif' };
    }

    // WEBP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { valid: true, detectedMime: 'image/webp' };
    }

    return { valid: false, reason: 'Invalid raster image binary signature. File content does not match PNG, JPEG, GIF, or WEBP.' };
  } catch (err) {
    return { valid: false, reason: err?.message || 'Unable to verify image binary contents.' };
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}

/**
 * Checks whether an asset URL is actively referenced in user's saved DESIGN or BRAND records.
 */
export async function findAssetReferencingItems(pool, userId, assetUrl) {
  if (!assetUrl) return [];
  const [rows] = await pool.query(
    `SELECT id, title, content_type, content, source_metadata
     FROM library_items
     WHERE user_id = ? AND content_type IN ('DESIGN', 'BRAND')`,
    [userId]
  );
  const refs = [];
  for (const r of rows) {
    const rawContent = typeof r.content === 'string' ? r.content : JSON.stringify(r.content || '');
    const rawMeta = typeof r.source_metadata === 'string' ? r.source_metadata : JSON.stringify(r.source_metadata || '');
    if (rawContent.includes(assetUrl) || rawMeta.includes(assetUrl)) {
      refs.push({ id: r.id, title: r.title, contentType: r.content_type });
    }
  }
  return refs;
}
