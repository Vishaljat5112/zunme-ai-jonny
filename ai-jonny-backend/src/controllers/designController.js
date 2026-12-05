import fs from 'fs/promises';
import { getPool } from '../db/pool.js';
import { config } from '../config/index.js';
import { AttachmentService } from '../services/attachmentService.js';
import { ConversationService } from '../services/conversationService.js';
import { getAiProvider } from '../services/ai/index.js';
import {
  generateDesignAssetId,
  generateDesignProjectId,
  normalizeDesignProjectRow,
  sanitizeCategory,
  sanitizeDesignDimensions,
  sanitizeDesignDocument
} from '../services/design/designService.js';
import {
  normalizeBrandAssetRecord,
  parseJsonSafe,
  sanitizeBrandMediaUrl,
  validateRasterImageMagicBytes,
  findAssetReferencingItems
} from '../services/brand/brandService.js';

export class DesignController {
  /**
   * GET /api/designs
   * List all Creative Design Studio projects owned by authenticated user.
   */
  static async listDesigns(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const pool = getPool();
      const { category, search } = req.query;

      const [rows] = await pool.query(
        `SELECT * FROM library_items
         WHERE user_id = ? AND content_type = 'DESIGN'
         ORDER BY updated_at DESC, created_at DESC`,
        [req.user.id]
      );

      let designs = rows.map(normalizeDesignProjectRow);

      if (category && category !== 'all') {
        const targetCat = String(category).trim().toLowerCase();
        designs = designs.filter(
          (d) =>
            d.category === targetCat ||
            d.tags.some((t) => String(t).toLowerCase() === targetCat)
        );
      }

      if (search && String(search).trim()) {
        const q = String(search).trim().toLowerCase();
        designs = designs.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.templateName.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q)
        );
      }

      return res.status(200).json({ success: true, designs, count: designs.length });
    } catch (err) {
      console.error('[DesignController] listDesigns error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/designs/:id
   * Fetch single editable design project with ownership enforcement.
   */
  static async getDesign(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { id } = req.params;
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN' LIMIT 1`,
        [id, req.user.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Design project not found.' });
      }

      return res.status(200).json({
        success: true,
        design: normalizeDesignProjectRow(rows[0])
      });
    } catch (err) {
      console.error('[DesignController] getDesign error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/designs
   * Persist a new editable design project into library_items (content_type='DESIGN').
   */
  static async createDesign(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const userId = req.user.id;
      const body = req.body || {};
      const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Untitled Creative Design';

      const reqWidth = body.document?.width || body.width || 1080;
      const reqHeight = body.document?.height || body.height || 1080;
      const validDims = sanitizeDesignDimensions(reqWidth, reqHeight);
      if (!validDims) {
        return res.status(400).json({ success: false, error: 'Design dimensions must be between 50px and 8192px.' });
      }

      const pool = getPool();
      let brandId = body.brandId ? String(body.brandId).trim() : null;
      let brandName = body.brandName ? String(body.brandName).trim() : null;

      if (brandId) {
        const [brandRows] = await pool.query(
          `SELECT id, title FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND' LIMIT 1`,
          [brandId, userId]
        );
        if (brandRows.length === 0) {
          return res.status(404).json({ success: false, error: 'Associated Brand Kit not found or unauthorized.' });
        }
        brandName = brandRows[0].title;
      }

      const cleanDoc = sanitizeDesignDocument(body.document, validDims.width, validDims.height);
      const category = sanitizeCategory(body.category);
      const templateId = body.templateId ? String(body.templateId) : null;
      const templateName = body.templateName ? String(body.templateName) : 'Custom Canvas';
      const aspectLabel = body.aspectLabel ? String(body.aspectLabel) : `${cleanDoc.width}×${cleanDoc.height}`;
      const thumbnailUrl = sanitizeBrandMediaUrl(body.thumbnailUrl || '');

      const id = generateDesignProjectId();
      const sourceMeta = {
        category,
        templateId,
        templateName,
        brandId,
        brandName,
        width: cleanDoc.width,
        height: cleanDoc.height,
        aspectLabel,
        thumbnailUrl,
        version: 1
      };
      const previewText = `${cleanDoc.width}×${cleanDoc.height} • ${templateName}${brandName ? ` • ${brandName}` : ''}`;
      const tags = Array.isArray(body.tags) && body.tags.length > 0
        ? body.tags
        : ['design', category, templateId || 'custom'].filter(Boolean);

      await pool.query(
        `INSERT INTO library_items (id, user_id, folder_id, title, content_type, content, preview_text, source_metadata, tags)
         VALUES (?, ?, NULL, ?, 'DESIGN', ?, ?, ?, ?)`,
        [
          id,
          userId,
          title,
          JSON.stringify(cleanDoc),
          previewText,
          JSON.stringify(sourceMeta),
          JSON.stringify(tags)
        ]
      );

      const [rows] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [id, userId]);
      return res.status(201).json({
        success: true,
        design: normalizeDesignProjectRow(rows[0])
      });
    } catch (err) {
      console.error('[DesignController] createDesign error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * PATCH /api/designs/:id
   * Update editable canvas document, title, dimensions, or brand association.
   */
  static async updateDesign(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const userId = req.user.id;
      const { id } = req.params;
      const body = req.body || {};
      const pool = getPool();

      const [existingRows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN' LIMIT 1`,
        [id, userId]
      );
      if (existingRows.length === 0) {
        return res.status(404).json({ success: false, error: 'Design project not found or unauthorized.' });
      }

      const existingRow = existingRows[0];
      const existingMeta = parseJsonSafe(existingRow.source_metadata, {});
      const existingDoc = parseJsonSafe(existingRow.content, {});

      if (body.expectedUpdatedAt && !body.forceOverwrite && existingRow.updated_at) {
        const expectedMs = new Date(body.expectedUpdatedAt).getTime();
        const serverMs = new Date(existingRow.updated_at).getTime();
        if (Number.isFinite(expectedMs) && Number.isFinite(serverMs) && Math.abs(serverMs - expectedMs) > 2000) {
          return res.status(409).json({
            success: false,
            conflict: true,
            serverUpdatedAt: existingRow.updated_at,
            error: 'Design was updated in another session.'
          });
        }
      }

      let brandId = existingMeta.brandId || null;
      let brandName = existingMeta.brandName || null;
      if (Object.prototype.hasOwnProperty.call(body, 'brandId')) {
        if (!body.brandId) {
          brandId = null;
          brandName = null;
        } else {
          const [brandRows] = await pool.query(
            `SELECT id, title FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'BRAND' LIMIT 1`,
            [String(body.brandId), userId]
          );
          if (brandRows.length === 0) {
            return res.status(404).json({ success: false, error: 'Brand Kit not found or unauthorized.' });
          }
          brandId = brandRows[0].id;
          brandName = brandRows[0].title;
        }
      }

      const targetWidth = body.document?.width || body.width || existingMeta.width || existingDoc.width || 1080;
      const targetHeight = body.document?.height || body.height || existingMeta.height || existingDoc.height || 1080;
      const validDims = sanitizeDesignDimensions(targetWidth, targetHeight);
      if (!validDims) {
        return res.status(400).json({ success: false, error: 'Design dimensions must be between 50px and 8192px.' });
      }

      const nextDoc = body.document
        ? sanitizeDesignDocument(body.document, validDims.width, validDims.height)
        : sanitizeDesignDocument({ ...existingDoc, width: validDims.width, height: validDims.height }, validDims.width, validDims.height);

      const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : existingRow.title;
      const nextCategory = body.category ? sanitizeCategory(body.category) : sanitizeCategory(existingMeta.category);
      const nextMeta = {
        ...existingMeta,
        category: nextCategory,
        brandId,
        brandName,
        width: nextDoc.width,
        height: nextDoc.height,
        aspectLabel: body.aspectLabel || existingMeta.aspectLabel || `${nextDoc.width}×${nextDoc.height}`,
        thumbnailUrl: Object.prototype.hasOwnProperty.call(body, 'thumbnailUrl')
          ? sanitizeBrandMediaUrl(body.thumbnailUrl || '')
          : existingMeta.thumbnailUrl || '',
        version: Number(existingMeta.version || 1) + 1
      };
      const previewText = `${nextDoc.width}×${nextDoc.height} • ${nextMeta.templateName || 'Custom Canvas'}${brandName ? ` • ${brandName}` : ''}`;
      const nextTags = Array.isArray(body.tags) ? body.tags : parseJsonSafe(existingRow.tags, ['design', nextCategory]);

      await pool.query(
        `UPDATE library_items
         SET title = ?, content = ?, preview_text = ?, source_metadata = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ? AND content_type = 'DESIGN'`,
        [nextTitle, JSON.stringify(nextDoc), previewText, JSON.stringify(nextMeta), JSON.stringify(nextTags), id, userId]
      );

      const [updatedRows] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [id, userId]);
      return res.status(200).json({
        success: true,
        design: normalizeDesignProjectRow(updatedRows[0])
      });
    } catch (err) {
      console.error('[DesignController] updateDesign error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/designs/:id/duplicate
   * Clone an existing owned design project.
   */
  static async duplicateDesign(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const userId = req.user.id;
      const { id } = req.params;
      const pool = getPool();

      const [rows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN' LIMIT 1`,
        [id, userId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Design project not found or unauthorized.' });
      }

      const source = rows[0];
      const sourceMeta = parseJsonSafe(source.source_metadata, {});
      const copyId = generateDesignProjectId();
      const copyTitle = `${source.title} (Copy)`;
      const copyMeta = {
        ...sourceMeta,
        version: 1
      };

      await pool.query(
        `INSERT INTO library_items (id, user_id, folder_id, title, content_type, content, preview_text, source_metadata, tags)
         VALUES (?, ?, NULL, ?, 'DESIGN', ?, ?, ?, ?)`,
        [copyId, userId, copyTitle, source.content, source.preview_text, JSON.stringify(copyMeta), source.tags]
      );

      const [created] = await pool.query('SELECT * FROM library_items WHERE id = ? AND user_id = ?', [copyId, userId]);
      return res.status(201).json({
        success: true,
        design: normalizeDesignProjectRow(created[0])
      });
    } catch (err) {
      console.error('[DesignController] duplicateDesign error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * DELETE /api/designs/:id
   */
  static async deleteDesign(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const { id } = req.params;
      const pool = getPool();
      const [result] = await pool.query(
        `DELETE FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN'`,
        [id, req.user.id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, error: 'Design project not found or unauthorized.' });
      }
      return res.status(200).json({ success: true, id });
    } catch (err) {
      console.error('[DesignController] deleteDesign error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/designs/assets
   * Unified user-owned assets combining DESIGN_ASSET uploads, BRAND_ASSET records, and IMAGE Studio generations.
   */
  static async listAssets(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT * FROM library_items
         WHERE user_id = ? AND content_type IN ('DESIGN_ASSET', 'BRAND_ASSET', 'IMAGE')
         ORDER BY updated_at DESC, created_at DESC`,
        [req.user.id]
      );

      const assets = rows.map((r) => {
        if (r.content_type === 'BRAND_ASSET') {
          return { ...normalizeBrandAssetRecord(r), sourceType: 'BRAND_ASSET' };
        }
        const meta = parseJsonSafe(r.source_metadata, {});
        const url = sanitizeBrandMediaUrl(meta.assetUrl || r.content || '');
        return {
          id: r.id,
          sourceType: r.content_type,
          brandId: meta.brandId || null,
          title: r.title,
          category: meta.category || (r.content_type === 'IMAGE' ? 'ai_generated' : 'upload'),
          assetUrl: url,
          attachmentId: meta.attachmentId || null,
          mimeType: meta.mimeType || 'image/png',
          createdAt: r.created_at
        };
      });

      return res.status(200).json({ success: true, assets, count: assets.length });
    } catch (err) {
      console.error('[DesignController] listAssets error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/designs/assets
   * Upload raster design asset cleanly using validated uploadMiddleware + AttachmentService.
   */
  static async uploadAsset(req, res) {
    const file = req.file || null;
    try {
      if (req.user?.isGuest || !req.user?.id) {
        if (file?.path) await fs.unlink(file.path).catch(() => {});
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (!file) {
        return res.status(400).json({ success: false, error: 'Image file is required.' });
      }
      if (!String(file.mimetype || '').startsWith('image/')) {
        await fs.unlink(file.path).catch(() => {});
        return res.status(400).json({ success: false, error: 'Only validated image files (PNG, JPEG, WEBP, GIF) are allowed.' });
      }
      const sigCheck = await validateRasterImageMagicBytes(file.path);
      if (!sigCheck.valid) {
        await fs.unlink(file.path).catch(() => {});
        return res.status(400).json({
          success: false,
          code: 'INVALID_IMAGE_SIGNATURE',
          error: sigCheck.reason || 'Uploaded file failed binary image content verification.'
        });
      }

      const userId = req.user.id;
      const pool = getPool();
      const convId = `design_assets_${userId}`;
      const [convRows] = await pool.query('SELECT user_id FROM conversations WHERE id = ? LIMIT 1', [convId]);
      if (convRows.length === 0) {
        await ConversationService.createConversation({
          id: convId,
          userId,
          title: 'Design Studio Uploaded Assets',
          model: config.ai.ollamaDefaultModel || 'gemma3:4b'
        });
      }

      const savedAttachment = await AttachmentService.saveAttachment({
        conversationId: convId,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        storagePath: file.path
      });

      const id = generateDesignAssetId();
      const title = req.body?.title?.trim() || file.originalname;
      const meta = {
        category: 'upload',
        assetUrl: savedAttachment.url,
        attachmentId: savedAttachment.id,
        mimeType: file.mimetype,
        fileSize: file.size
      };

      await pool.query(
        `INSERT INTO library_items (id, user_id, folder_id, title, content_type, content, preview_text, source_metadata, tags)
         VALUES (?, ?, NULL, ?, 'DESIGN_ASSET', ?, ?, ?, ?)`,
        [id, userId, title, savedAttachment.url, `${file.mimetype} upload`, JSON.stringify(meta), JSON.stringify(['design-asset', 'upload'])]
      );

      return res.status(201).json({
        success: true,
        asset: {
          id,
          sourceType: 'DESIGN_ASSET',
          title,
          category: 'upload',
          assetUrl: savedAttachment.url,
          attachmentId: savedAttachment.id,
          mimeType: file.mimetype,
          createdAt: new Date().toISOString()
        }
      });
    } catch (err) {
      if (file?.path) await fs.unlink(file.path).catch(() => {});
      console.error('[DesignController] uploadAsset error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * DELETE /api/designs/assets/:assetId
   * Reference-aware user-owned deletion for DESIGN_ASSET records.
   */
  static async deleteAsset(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const userId = req.user.id;
      const { assetId } = req.params;
      const pool = getPool();
      const [rows] = await pool.query(
        `SELECT * FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN_ASSET' LIMIT 1`,
        [assetId, userId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Design asset not found or unauthorized.' });
      }

      const row = rows[0];
      const meta = parseJsonSafe(row.source_metadata, {});
      const assetUrl = sanitizeBrandMediaUrl(meta.assetUrl || row.content || '');
      const force = String(req.query?.force || '').toLowerCase() === 'true';

      if (!force && assetUrl) {
        const refs = await findAssetReferencingItems(pool, userId, assetUrl);
        if (refs.length > 0) {
          return res.status(409).json({
            success: false,
            referencedBy: refs,
            error: `Asset is currently referenced in "${refs[0].title}". Remove it from active designs before deleting.`
          });
        }
      }

      await pool.query(
        `DELETE FROM library_items WHERE id = ? AND user_id = ? AND content_type = 'DESIGN_ASSET'`,
        [assetId, userId]
      );

      if (meta.attachmentId) {
        await AttachmentService.deleteAttachment(meta.attachmentId, userId).catch(() => {});
      }

      return res.status(200).json({ success: true, id: assetId });
    } catch (err) {
      console.error('[DesignController] deleteAsset error:', err.message);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/designs/ai/copy
   * AI-assisted ad copy, headlines, taglines, CTAs, and creative text rewriting via existing AI provider.
   */
  static async generateAiCopy(req, res) {
    try {
      if (req.user?.isGuest || !req.user?.id) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const {
        topic,
        existingText = '',
        mode = 'campaign_pack',
        category = 'advertising',
        brandName = '',
        tone = 'Persuasive'
      } = req.body || {};

      if (!topic && !existingText) {
        return res.status(400).json({ success: false, error: 'Provide a product/campaign topic or existing text.' });
      }

      const provider = getAiProvider();
      const prompt = mode === 'rewrite' && existingText
        ? `Rewrite this advertising creative copy in a ${tone} tone for ${brandName || 'the campaign'}:\n"${existingText}"\nReturn strict JSON: { "rewrittenText": "...", "headlines": ["..."], "ctas": ["..."] }`
        : `Generate high-converting ${category} copy for "${topic || existingText}"${brandName ? ` (Brand: ${brandName})` : ''} in a ${tone} tone.\nReturn strict JSON ONLY matching:\n{\n  "headlines": ["short crisp headline 1", "headline 2", "headline 3"],\n  "taglines": ["promotional tagline 1", "tagline 2"],\n  "descriptions": ["concise product benefit description 1", "description 2"],\n  "ctas": ["Shop Now", "Learn More", "Claim Offer"]\n}`;

      const raw = await provider.generateResponse({
        messages: [
          { role: 'system', content: 'You are an expert Performance Creative Copywriter. Respond ONLY with valid JSON.' },
          { role: 'user', content: prompt }
        ],
        stream: false
      });

      const content = typeof raw === 'string' ? raw : (raw?.content || '');
      if (!content.trim()) {
        return res.status(502).json({ success: false, error: 'AI provider returned empty copy.' });
      }

      let parsed = null;
      try {
        const cleaned = content.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        parsed = JSON.parse(cleaned);
      } catch {
        parsed = {
          headlines: [content.trim().slice(0, 90)],
          taglines: [],
          descriptions: [],
          ctas: ['Learn More'],
          rewrittenText: content.trim()
        };
      }

      return res.status(200).json({
        success: true,
        provider: provider.name,
        suggestions: {
          headlines: Array.isArray(parsed.headlines) ? parsed.headlines.map(String) : [],
          taglines: Array.isArray(parsed.taglines) ? parsed.taglines.map(String) : [],
          descriptions: Array.isArray(parsed.descriptions) ? parsed.descriptions.map(String) : [],
          ctas: Array.isArray(parsed.ctas) ? parsed.ctas.map(String) : [],
          rewrittenText: typeof parsed.rewrittenText === 'string' ? parsed.rewrittenText : ''
        }
      });
    } catch (err) {
      console.error('[DesignController] generateAiCopy error:', err.message);
      return res.status(503).json({
        success: false,
        error: err.message || 'Configured AI provider is unavailable.'
      });
    }
  }
}
