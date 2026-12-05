import fs from 'fs/promises';
import { getPool } from '../db/pool.js';
import { config } from '../config/index.js';
import { AttachmentService } from '../services/attachmentService.js';
import { ConversationService } from '../services/conversationService.js';
import { getAiProvider } from '../services/ai/index.js';
import {
  BRAND_ARCHETYPE_IDS,
  buildBrandSourceMetadata,
  generateBrandAssetId,
  generateBrandId,
  normalizeAssetCategory,
  normalizeBrandAssetRecord,
  normalizeBrandRecord,
  parseJsonSafe,
  validateRasterImageMagicBytes,
  findAssetReferencingItems
} from '../services/brand/brandService.js';

export class BrandController {
  /**
   * GET /api/brands
   * List all BRAND kits owned by the authenticated user.
   */
  static async listBrands(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT id, user_id, title, content_type, content, preview_text, source_metadata, tags, created_at, updated_at
         FROM library_items
         WHERE user_id = ? AND content_type = 'BRAND'
         ORDER BY updated_at DESC, created_at DESC`,
        [req.user.id]
      );
      const brands = rows.map(normalizeBrandRecord);
      return res.status(200).json({ success: true, brands, count: brands.length });
    } catch (err) {
      console.error('[BrandController] listBrands error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/brands/:id
   * Fetch a single brand kit and its associated assets with ownership check.
   */
  static async getBrand(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const pool = getPool();
      const { id } = req.params;
      const [rows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND' LIMIT 1`,
        [id, req.user.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Brand profile not found.' });
      }

      const [assetRows] = await pool.query(
        `SELECT * FROM library_items WHERE user_id = ? AND content_type = 'BRAND_ASSET' ORDER BY updated_at DESC, created_at DESC`,
        [req.user.id]
      );
      const assets = assetRows
        .map(normalizeBrandAssetRecord)
        .filter((a) => a.brandId === id);

      return res.status(200).json({
        success: true,
        brand: normalizeBrandRecord(rows[0]),
        assets
      });
    } catch (err) {
      console.error('[BrandController] getBrand error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/brands
   * Create a new persisted Brand Identity / Brand Kit record.
   */
  static async createBrand(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { brandName } = req.body || {};
      if (!brandName || typeof brandName !== 'string' || !brandName.trim()) {
        return res.status(400).json({ success: false, error: 'Brand name is required.' });
      }

      if (req.body.archetype && !BRAND_ARCHETYPE_IDS.includes(String(req.body.archetype).trim().toLowerCase())) {
        return res.status(400).json({ success: false, error: 'Invalid brand archetype selected.' });
      }

      const id = generateBrandId();
      const sourceMeta = buildBrandSourceMetadata({ ...req.body, id });
      const contentText = sourceMeta.missionStatement || sourceMeta.brandDescription || sourceMeta.tagline || sourceMeta.brandName;
      const previewText = sourceMeta.tagline || sourceMeta.voiceTone || sourceMeta.industry || sourceMeta.brandName;
      const tags = Array.isArray(req.body.tags) && req.body.tags.length > 0
        ? req.body.tags
        : ['brand', sourceMeta.brandName, sourceMeta.archetype];

      const pool = getPool();
      await pool.query(
        `INSERT INTO library_items (id, user_id, folder_id, title, content_type, content, preview_text, source_metadata, tags)
         VALUES (?, ?, NULL, ?, 'BRAND', ?, ?, ?, ?)`,
        [id, req.user.id, sourceMeta.brandName, contentText, previewText, JSON.stringify(sourceMeta), JSON.stringify(tags)]
      );

      const [rows] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [id, req.user.id]);
      return res.status(201).json({
        success: true,
        brand: normalizeBrandRecord(rows[0])
      });
    } catch (err) {
      console.error('[BrandController] createBrand error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * PATCH /api/brands/:id
   * Update an existing Brand Kit while preserving existing fields safely.
   */
  static async updateBrand(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { id } = req.params;
      if (req.body?.archetype && !BRAND_ARCHETYPE_IDS.includes(String(req.body.archetype).trim().toLowerCase())) {
        return res.status(400).json({ success: false, error: 'Invalid brand archetype selected.' });
      }

      const pool = getPool();
      const [existingRows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND' LIMIT 1`,
        [id, req.user.id]
      );
      if (existingRows.length === 0) {
        return res.status(404).json({ success: false, error: 'Brand profile not found or unauthorized.' });
      }

      const existing = existingRows[0];
      const existingMeta = parseJsonSafe(existing.source_metadata, {});
      const nextMeta = buildBrandSourceMetadata(req.body || {}, { ...existingMeta, brandName: existingMeta.brandName || existing.title });

      const contentText = nextMeta.missionStatement || nextMeta.brandDescription || existing.content || nextMeta.brandName;
      const previewText = nextMeta.tagline || nextMeta.voiceTone || existing.preview_text || nextMeta.brandName;
      const nextTags = Array.isArray(req.body?.tags)
        ? req.body.tags
        : ['brand', nextMeta.brandName, nextMeta.archetype];

      await pool.query(
        `UPDATE library_items
         SET title = ?, content = ?, preview_text = ?, source_metadata = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?`,
        [nextMeta.brandName, contentText, previewText, JSON.stringify(nextMeta), JSON.stringify(nextTags), id, req.user.id]
      );

      const [updatedRows] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [id, req.user.id]);
      return res.status(200).json({
        success: true,
        brand: normalizeBrandRecord(updatedRows[0])
      });
    } catch (err) {
      console.error('[BrandController] updateBrand error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * DELETE /api/brands/:id
   * Securely delete an owned Brand Kit.
   */
  static async deleteBrand(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { id } = req.params;
      const pool = getPool();
      const [result] = await pool.query(
        `DELETE FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND'`,
        [id, req.user.id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, error: 'Brand profile not found or unauthorized.' });
      }
      return res.status(200).json({ success: true, id });
    } catch (err) {
      console.error('[BrandController] deleteBrand error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/brands/assets
   * List all Brand Assets owned by the authenticated user (optionally filtered by ?brandId= or ?category=).
   */
  static async listAssets(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT * FROM library_items
         WHERE user_id = ? AND content_type = 'BRAND_ASSET'
         ORDER BY updated_at DESC, created_at DESC`,
        [req.user.id]
      );
      let assets = rows.map(normalizeBrandAssetRecord);
      const { brandId, category } = req.query;
      if (brandId) {
        assets = assets.filter((a) => a.brandId === String(brandId));
      }
      if (category && category !== 'all') {
        assets = assets.filter((a) => a.category === String(category).toLowerCase());
      }
      return res.status(200).json({ success: true, assets, count: assets.length });
    } catch (err) {
      console.error('[BrandController] listAssets error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/brands/assets
   * Create/upload a brand asset (supports multipart raster image upload OR structured logo/palette/typography JSON).
   */
  static async createAsset(req, res) {
    const uploadedFile = req.file || null;
    try {
      if (req.user?.isGuest || !req.user?.id) {
        if (uploadedFile?.path) await fs.unlink(uploadedFile.path).catch(() => {});
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }

      const pool = getPool();
      const userId = req.user.id;
      const brandId = req.body?.brandId ? String(req.body.brandId).trim() : null;
      const category = normalizeAssetCategory(req.body?.category);
      const rawTitle = req.body?.title ? String(req.body.title).trim() : '';

      // If brandId is supplied, enforce ownership of target brand
      if (brandId) {
        const [brandRows] = await pool.query(
          `SELECT id FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND' LIMIT 1`,
          [brandId, userId]
        );
        if (brandRows.length === 0) {
          if (uploadedFile?.path) await fs.unlink(uploadedFile.path).catch(() => {});
          return res.status(404).json({ success: false, error: 'Associated brand not found or unauthorized.' });
        }
      }

      let assetUrl = '';
      let attachmentId = null;
      let mimeType = 'application/json';
      let fileSize = 0;
      let title = rawTitle || 'Brand Asset';
      let spec = null;

      if (uploadedFile) {
        if (!String(uploadedFile.mimetype || '').startsWith('image/')) {
          await fs.unlink(uploadedFile.path).catch(() => {});
          return res.status(400).json({
            success: false,
            error: 'Only validated image files (PNG, JPEG, WEBP, GIF) are permitted for brand visual uploads.'
          });
        }

        const sigCheck = await validateRasterImageMagicBytes(uploadedFile.path);
        if (!sigCheck.valid) {
          await fs.unlink(uploadedFile.path).catch(() => {});
          return res.status(400).json({
            success: false,
            code: 'INVALID_IMAGE_SIGNATURE',
            error: sigCheck.reason || 'Uploaded file failed binary image content validation.'
          });
        }

        const convId = `brand_assets_${userId}`;
        const [convRows] = await pool.query('SELECT user_id FROM conversations WHERE id = ? LIMIT 1', [convId]);
        if (convRows.length === 0) {
          await ConversationService.createConversation({
            id: convId,
            userId,
            title: 'Brand Identity Assets',
            model: config.ai.ollamaDefaultModel || 'gemma3:4b'
          });
        }

        const savedAttachment = await AttachmentService.saveAttachment({
          conversationId: convId,
          filename: uploadedFile.filename,
          originalName: uploadedFile.originalname,
          mimeType: uploadedFile.mimetype,
          fileSize: uploadedFile.size,
          storagePath: uploadedFile.path
        });

        attachmentId = savedAttachment.id;
        assetUrl = savedAttachment.url;
        mimeType = uploadedFile.mimetype;
        fileSize = uploadedFile.size;
        if (!rawTitle) title = uploadedFile.originalname;
      } else {
        assetUrl = String(req.body?.assetUrl || '').trim();
        if (req.body?.spec) {
          spec = typeof req.body.spec === 'string' ? parseJsonSafe(req.body.spec, null) : req.body.spec;
        }
        if (!assetUrl && !spec) {
          return res.status(400).json({
            success: false,
            error: 'Upload an image file or provide structured brand asset data.'
          });
        }
      }

      const id = generateBrandAssetId();
      const sourceMeta = {
        brandId,
        category,
        assetUrl,
        attachmentId,
        mimeType,
        fileSize,
        spec
      };
      const content = assetUrl || JSON.stringify(spec);
      const previewText = `${category.replace(/_/g, ' ')}${brandId ? ' • Linked to Brand' : ''}`;
      const tags = ['brand-asset', category];
      if (brandId) tags.push(brandId);

      await pool.query(
        `INSERT INTO library_items (id, user_id, folder_id, title, content_type, content, preview_text, source_metadata, tags)
         VALUES (?, ?, NULL, ?, 'BRAND_ASSET', ?, ?, ?, ?)`,
        [id, userId, title, content, previewText, JSON.stringify(sourceMeta), JSON.stringify(tags)]
      );

      const [createdRows] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [id, userId]);
      return res.status(201).json({
        success: true,
        asset: normalizeBrandAssetRecord(createdRows[0])
      });
    } catch (err) {
      if (uploadedFile?.path) await fs.unlink(uploadedFile.path).catch(() => {});
      console.error('[BrandController] createAsset error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * DELETE /api/brands/assets/:assetId
   * Delete owned brand asset and associated file if applicable.
   */
  static async deleteAsset(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { assetId } = req.params;
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND_ASSET' LIMIT 1`,
        [assetId, req.user.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Brand asset not found or unauthorized.' });
      }

      const asset = normalizeBrandAssetRecord(rows[0]);
      const force = String(req.query?.force || '').toLowerCase() === 'true';
      if (!force && asset.assetUrl) {
        const refs = await findAssetReferencingItems(pool, req.user.id, asset.assetUrl);
        if (refs.length > 0) {
          return res.status(409).json({
            success: false,
            referencedBy: refs,
            error: `Asset is currently used in "${refs[0].title}". Remove it from saved designs/brands first before deleting.`
          });
        }
      }

      await pool.query(
        `DELETE FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND_ASSET'`,
        [assetId, req.user.id]
      );

      if (asset.attachmentId) {
        await AttachmentService.deleteAttachment(asset.attachmentId, req.user.id).catch(() => {});
      }

      return res.status(200).json({ success: true, id: assetId });
    } catch (err) {
      console.error('[BrandController] deleteAsset error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/brands/ai/suggestions
   * Reuse existing active AI provider for concise mission/vision/tagline/guidelines suggestions.
   */
  static async generateAiSuggestions(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { brandName, industry, targetAudience, archetype, mode = 'positioning' } = req.body || {};
      if (!brandName || typeof brandName !== 'string' || !brandName.trim()) {
        return res.status(400).json({ success: false, error: 'brandName is required for AI suggestions.' });
      }

      const provider = getAiProvider();
      const prompt = mode === 'guidelines'
        ? `Write concise, practical Brand Usage Guidelines (Voice Rules, Visual Rules, 2 Logo Do's, 2 Logo Don'ts) for brand "${brandName.trim()}" (Industry: ${industry || 'General'}, Archetype: ${archetype || 'Creator'}). Respond in clear bullet points without extra fluff.`
        : `Generate a concise Tagline, 1-sentence Mission Statement, and 1-sentence Vision Statement for brand "${brandName.trim()}" (Industry: ${industry || 'General'}, Target Audience: ${targetAudience || 'Modern customers'}, Archetype: ${archetype || 'Creator'}). Format cleanly as:\nTagline: ...\nMission: ...\nVision: ...`;

      const raw = await provider.generateResponse({
        messages: [
          { role: 'system', content: 'You are a concise Senior Brand Strategist.' },
          { role: 'user', content: prompt }
        ],
        stream: false
      });

      const content = typeof raw === 'string' ? raw : (raw?.content || '');
      if (!content.trim()) {
        return res.status(502).json({ success: false, error: 'AI provider returned empty suggestions.' });
      }

      return res.status(200).json({
        success: true,
        content: content.trim(),
        provider: provider.name
      });
    } catch (err) {
      console.error('[BrandController] generateAiSuggestions error:', err.message);
      return res.status(503).json({
        success: false,
        error: err.message || 'Configured AI provider unavailable.'
      });
    }
  }
}
