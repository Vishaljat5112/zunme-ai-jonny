import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { getPool } from '../db/pool.js';
import { AuthService } from '../services/authService.js';
import { config } from '../config/index.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { ImageController } from '../controllers/imageController.js';
import {
  DESIGN_PROJECT_CATEGORIES,
  normalizeDesignProjectRow,
  sanitizeCategory,
  sanitizeDesignDimensions,
  sanitizeDesignDocument,
  sanitizeElement
} from '../services/design/designService.js';
import { DesignController } from '../controllers/designController.js';

function createMockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    }
  };
}

describe('MP-04 / MP-05 Design Studio Service, Security & HTTP Integration', () => {
  test('validates design dimensions, advertising categories, italic text, and extended shapes', () => {
    assert.deepEqual(sanitizeDesignDimensions(1080, 1080), { width: 1080, height: 1080 });
    assert.deepEqual(sanitizeDesignDimensions(1920, 600), { width: 1920, height: 600 });
    assert.equal(sanitizeDesignDimensions(10, 500), null);
    assert.equal(sanitizeDesignDimensions(9000, 500), null);
    assert.equal(DESIGN_PROJECT_CATEGORIES.includes('social-ads'), true);
    assert.equal(DESIGN_PROJECT_CATEGORIES.includes('ecommerce-marketing'), true);
    assert.equal(sanitizeCategory('fb-ig-ads'), 'fb-ig-ads');
    assert.equal(sanitizeCategory('unknown-cat'), 'advertising');

    const starEl = sanitizeElement({
      id: 'star_1',
      type: 'shape',
      shapeKind: 'star',
      fill: '#FACC15'
    });
    assert.equal(starEl.shapeKind, 'star');

    const italicText = sanitizeElement({
      id: 'txt_i',
      type: 'text',
      text: 'Limited Drop',
      fontStyle: 'italic',
      textTransform: 'uppercase'
    });
    assert.equal(italicText.fontStyle, 'italic');
    assert.equal(italicText.textTransform, 'uppercase');
  });

  test('sanitizes canvas elements, XSS image urls, and round-trips full editable document', () => {
    const dirtyEl = sanitizeElement({
      id: 'el_1',
      type: 'image',
      name: 'Hero Photo',
      xPercent: 10,
      yPercent: 20,
      widthPercent: 50,
      heightPercent: 60,
      rotation: 45,
      imageUrl: 'javascript:alert(1)'
    });
    assert.equal(dirtyEl.imageUrl, '');
    assert.equal(dirtyEl.rotation, 45);

    const doc = sanitizeDesignDocument({
      width: 1200,
      height: 628,
      backgroundColor: '#1e1b4b',
      transparentBg: true,
      elements: [
        {
          id: 'txt_1',
          type: 'text',
          name: 'Headline',
          text: 'Summer Flash Sale',
          fontSize: 42,
          fontFamily: 'Poppins',
          fontStyle: 'italic'
        }
      ]
    });

    assert.equal(doc.width, 1200);
    assert.equal(doc.height, 628);
    assert.equal(doc.backgroundColor, '#1E1B4B');
    assert.equal(doc.transparentBg, true);
    assert.equal(doc.elements.length, 1);
    assert.equal(doc.elements[0].text, 'Summer Flash Sale');
    assert.equal(doc.elements[0].fontStyle, 'italic');

    const row = normalizeDesignProjectRow({
      id: 'lib_dsn_abc',
      title: 'FB Ad Campaign',
      content: JSON.stringify(doc),
      preview_text: '1200x628 • Facebook Ad',
      source_metadata: JSON.stringify({
        category: 'fb-ig-ads',
        templateId: 'ad-facebook-feed',
        templateName: 'Facebook Ad',
        brandId: 'lib_brand_1',
        brandName: 'Zunme',
        width: 1200,
        height: 628,
        version: 2
      }),
      tags: JSON.stringify(['design', 'fb-ig-ads']),
      created_at: '2026-12-05T00:00:00Z',
      updated_at: '2026-12-05T01:00:00Z'
    });

    assert.equal(row.id, 'lib_dsn_abc');
    assert.equal(row.brandId, 'lib_brand_1');
    assert.equal(row.width, 1200);
    assert.equal(row.document.elements[0].fontFamily, 'Poppins');
  });

  test('enforces authentication and rejects guest sessions on all /api/designs handlers', async () => {
    const guestReq = { user: { id: 'guest_9', isGuest: true }, body: { title: 'Test' }, params: { id: 'd1' }, query: {} };
    for (const fn of [
      DesignController.listDesigns,
      DesignController.getDesign,
      DesignController.createDesign,
      DesignController.updateDesign,
      DesignController.duplicateDesign,
      DesignController.deleteDesign,
      DesignController.listAssets,
      DesignController.generateAiCopy
    ]) {
      const res = createMockRes();
      await fn(guestReq, res);
      assert.equal(res.statusCode, 401);
      assert.equal(res.payload.success, false);
    }
  });

  test('Middleware + Controller persistence lifecycle: JWT auth, SVG upload filter, create, reopen, update, duplicate, ownership isolation & delete', async () => {
    const pool = getPool();
    const originalQuery = pool.query.bind(pool);
    const inMemoryRows = new Map();

    pool.query = async (sql, params = []) => {
      const q = String(sql).trim();
      if (q.includes('SELECT id, name, email, role FROM users')) {
        return [[{ id: params[0], name: 'Test User', email: 'test@zunme.ai', role: 'USER' }]];
      }
      if (q.startsWith('INSERT INTO library_items')) {
        const [id, userId, title, content, previewText, sourceMeta, tags] = params;
        const now = new Date().toISOString();
        inMemoryRows.set(id, {
          id,
          user_id: userId,
          folder_id: null,
          title,
          content_type: 'DESIGN',
          content,
          preview_text: previewText,
          source_metadata: sourceMeta,
          tags,
          created_at: now,
          updated_at: now
        });
        return [{ affectedRows: 1 }];
      }
      if (q.startsWith('UPDATE library_items')) {
        const [title, content, previewText, sourceMeta, tags, id, userId] = params;
        const row = inMemoryRows.get(id);
        if (!row || row.user_id !== userId) return [{ affectedRows: 0 }];
        row.title = title;
        row.content = content;
        row.preview_text = previewText;
        row.source_metadata = sourceMeta;
        row.tags = tags;
        row.updated_at = new Date().toISOString();
        return [{ affectedRows: 1 }];
      }
      if (q.startsWith('DELETE FROM library_items')) {
        const [id, userId] = params;
        const row = inMemoryRows.get(id);
        if (!row || row.user_id !== userId) return [{ affectedRows: 0 }];
        inMemoryRows.delete(id);
        return [{ affectedRows: 1 }];
      }
      if (q.startsWith('SELECT') && q.includes('WHERE id = ? AND user_id = ?')) {
        const [id, userId] = params;
        const row = inMemoryRows.get(id);
        return [row && row.user_id === userId ? [row] : []];
      }
      if (q.startsWith('SELECT') && q.includes("WHERE user_id = ? AND content_type = 'DESIGN'")) {
        const [userId] = params;
        const rows = Array.from(inMemoryRows.values()).filter((r) => r.user_id === userId);
        return [rows];
      }
      return [[]];
    };

    try {
      // 1. Verify requireAuth blocks unauthenticated request
      const unauthRes = createMockRes();
      let nextCalled = false;
      await requireAuth({ headers: {}, cookies: {} }, unauthRes, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(unauthRes.statusCode, 401);

      // 2. Verify uploadMiddleware blocks dangerous .svg upload
      await new Promise((resolve) => {
        upload.fileFilter(
          {},
          { originalname: 'xss.svg', mimetype: 'image/svg+xml' },
          (err, accepted) => {
            assert.ok(err);
            assert.equal(err.code, 'INVALID_FILE_TYPE');
            assert.equal(accepted, false);
            resolve();
          }
        );
      });

      const userA = { id: 'usr_owner_a', isGuest: false, role: 'USER' };
      const userB = { id: 'usr_other_b', isGuest: false, role: 'USER' };
      assert.ok(AuthService.generateToken({ id: userA.id, email: 'a@zunme.ai', role: 'USER' }));

      // 3. Create new design project as User A
      const createRes = createMockRes();
      await DesignController.createDesign(
        {
          user: userA,
          body: {
            title: 'Launch Hero Ad',
            category: 'promo-banners',
            width: 1920,
            height: 600,
            document: {
              width: 1920,
              height: 600,
              backgroundColor: '#111625',
              elements: [
                { id: 'el_h', type: 'text', name: 'Headline', text: 'MP-05 Ready', fontSize: 40, fontStyle: 'italic' }
              ]
            }
          }
        },
        createRes
      );
      assert.equal(createRes.statusCode, 201);
      const createdId = createRes.payload.design.id;
      assert.equal(createRes.payload.design.width, 1920);
      assert.equal(createRes.payload.design.document.elements[0].text, 'MP-05 Ready');
      assert.equal(createRes.payload.design.document.elements[0].fontStyle, 'italic');

      // 4. User B cannot read, update, duplicate, or delete User A's design
      const crossGet = createMockRes();
      await DesignController.getDesign({ user: userB, params: { id: createdId } }, crossGet);
      assert.equal(crossGet.statusCode, 404);

      const crossPatch = createMockRes();
      await DesignController.updateDesign(
        { user: userB, params: { id: createdId }, body: { title: 'Hijacked' } },
        crossPatch
      );
      assert.equal(crossPatch.statusCode, 404);

      const crossDel = createMockRes();
      await DesignController.deleteDesign({ user: userB, params: { id: createdId } }, crossDel);
      assert.equal(crossDel.statusCode, 404);

      // 5. User A reopens & updates design preserving scene graph
      const patchRes = createMockRes();
      await DesignController.updateDesign(
        { user: userA, params: { id: createdId }, body: { title: 'Launch Hero Ad v2' } },
        patchRes
      );
      assert.equal(patchRes.statusCode, 200);
      assert.equal(patchRes.payload.design.title, 'Launch Hero Ad v2');
      assert.equal(patchRes.payload.design.document.elements.length, 1);

      // 6. User A duplicates & deletes copy
      const dupRes = createMockRes();
      await DesignController.duplicateDesign({ user: userA, params: { id: createdId } }, dupRes);
      assert.equal(dupRes.statusCode, 201);
      assert.equal(dupRes.payload.design.title, 'Launch Hero Ad v2 (Copy)');

      const delRes = createMockRes();
      await DesignController.deleteDesign({ user: userA, params: { id: dupRes.payload.design.id } }, delRes);
      assert.equal(delRes.statusCode, 200);
    } finally {
      pool.query = originalQuery;
    }
  });

  test('MP-06 Lifecycle: optimistic concurrency 409 check, reference-aware asset deletion, spoofed upload rejection & honest offline AI/ComfyUI error', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'zunme-dsn-'));
    const spoofedFile = path.join(tmpDir, 'fake.png');
    await fs.writeFile(spoofedFile, Buffer.from('<script>alert(1)</script>'));

    const pool = getPool();
    const originalQuery = pool.query.bind(pool);
    const itemsMap = new Map();

    const designId = 'lib_dsn_active_1';
    const assetId = 'lib_dasset_ref_1';
    const protectedAssetUrl = '/api/attachments/att_ref_1/file';

    itemsMap.set(designId, {
      id: designId,
      user_id: 'usr_a',
      title: 'Campaign Poster',
      content_type: 'DESIGN',
      content: JSON.stringify({
        width: 1080,
        height: 1080,
        elements: [{ id: 'img_1', type: 'image', imageUrl: protectedAssetUrl }]
      }),
      preview_text: '1080x1080',
      source_metadata: JSON.stringify({ category: 'advertising', width: 1080, height: 1080, version: 1 }),
      tags: JSON.stringify(['design']),
      created_at: '2026-12-05T10:00:00.000Z',
      updated_at: '2026-12-05T10:05:00.000Z'
    });

    itemsMap.set(assetId, {
      id: assetId,
      user_id: 'usr_a',
      title: 'Hero Cutout PNG',
      content_type: 'DESIGN_ASSET',
      content: protectedAssetUrl,
      preview_text: 'image/png upload',
      source_metadata: JSON.stringify({ assetUrl: protectedAssetUrl, attachmentId: 'att_ref_1' }),
      tags: JSON.stringify(['design-asset']),
      created_at: '2026-12-05T09:50:00.000Z',
      updated_at: '2026-12-05T09:50:00.000Z'
    });

    pool.query = async (sql, params = []) => {
      const q = String(sql).trim();
      if (q.startsWith('SELECT') && q.includes("content_type = 'DESIGN'") && q.includes('WHERE id = ? AND user_id = ?')) {
        const [id, userId] = params;
        const row = itemsMap.get(id);
        return [row && row.user_id === userId && row.content_type === 'DESIGN' ? [row] : []];
      }
      if (q.startsWith('SELECT') && q.includes("content_type = 'DESIGN_ASSET'") && q.includes('WHERE id = ? AND user_id = ?')) {
        const [id, userId] = params;
        const row = itemsMap.get(id);
        return [row && row.user_id === userId && row.content_type === 'DESIGN_ASSET' ? [row] : []];
      }
      if (q.startsWith('SELECT') && q.includes("content_type IN ('DESIGN', 'BRAND')")) {
        const [userId] = params;
        return [
          Array.from(itemsMap.values()).filter(
            (r) => r.user_id === userId && (r.content_type === 'DESIGN' || r.content_type === 'BRAND')
          )
        ];
      }
      if (q.startsWith('DELETE FROM library_items')) {
        const [id, userId] = params;
        const row = itemsMap.get(id);
        if (!row || row.user_id !== userId) return [{ affectedRows: 0 }];
        itemsMap.delete(id);
        return [{ affectedRows: 1 }];
      }
      return [[]];
    };

    const prevOllamaUrl = config.ai.ollamaBaseUrl;
    const prevComfyUrl = config.comfyUI.baseUrl;

    try {
      // 1. Stale expectedUpdatedAt returns 409 conflict instead of silent overwrite
      const conflictRes = createMockRes();
      await DesignController.updateDesign(
        {
          user: { id: 'usr_a', isGuest: false },
          params: { id: designId },
          body: { title: 'Stale Autosave', expectedUpdatedAt: '2026-12-05T10:00:00.000Z' }
        },
        conflictRes
      );
      assert.equal(conflictRes.statusCode, 409);
      assert.equal(conflictRes.payload.conflict, true);

      // 2. Checkpoint restoration fetches clean stored state
      const restoreRes = createMockRes();
      await DesignController.getDesign({ user: { id: 'usr_a', isGuest: false }, params: { id: designId } }, restoreRes);
      assert.equal(restoreRes.statusCode, 200);
      assert.equal(restoreRes.payload.design.title, 'Campaign Poster');

      // 3. Invalid design ID returns 404 safely
      const missingRes = createMockRes();
      await DesignController.getDesign({ user: { id: 'usr_a', isGuest: false }, params: { id: 'nonexistent' } }, missingRes);
      assert.equal(missingRes.statusCode, 404);

      // 4. Deleting asset still used in active DESIGN is blocked with 409
      const blockedDel = createMockRes();
      await DesignController.deleteAsset(
        { user: { id: 'usr_a', isGuest: false }, params: { assetId }, query: {} },
        blockedDel
      );
      assert.equal(blockedDel.statusCode, 409);
      assert.equal(blockedDel.payload.referencedBy[0].id, designId);

      // 5. Cross-user asset deletion returns 404
      const crossAssetDel = createMockRes();
      await DesignController.deleteAsset(
        { user: { id: 'usr_b', isGuest: false }, params: { assetId }, query: {} },
        crossAssetDel
      );
      assert.equal(crossAssetDel.statusCode, 404);

      // 6. Spoofed binary upload rejected by magic-byte inspection
      const spoofRes = createMockRes();
      await DesignController.uploadAsset(
        {
          user: { id: 'usr_a', isGuest: false },
          file: { path: spoofedFile, mimetype: 'image/png', originalname: 'fake.png', filename: 'fake.png', size: 25 }
        },
        spoofRes
      );
      assert.equal(spoofRes.statusCode, 400);
      assert.equal(spoofRes.payload.code, 'INVALID_IMAGE_SIGNATURE');

      // 7. Deleting project then allows safe cleanup of unused asset
      const delDesignRes = createMockRes();
      await DesignController.deleteDesign({ user: { id: 'usr_a', isGuest: false }, params: { id: designId } }, delDesignRes);
      assert.equal(delDesignRes.statusCode, 200);

      const cleanAssetDel = createMockRes();
      await DesignController.deleteAsset(
        { user: { id: 'usr_a', isGuest: false }, params: { assetId }, query: {} },
        cleanAssetDel
      );
      assert.equal(cleanAssetDel.statusCode, 200);

      // 8. Unavailable LLM provider & ComfyUI fail honestly (no fake outputs)
      config.ai.ollamaBaseUrl = '';
      const aiFailRes = createMockRes();
      await DesignController.generateAiCopy(
        { user: { id: 'usr_a', isGuest: false }, body: { topic: 'Winter Sale' } },
        aiFailRes
      );
      assert.equal(aiFailRes.statusCode, 503);
      assert.equal(aiFailRes.payload.success, false);

      config.comfyUI.baseUrl = 'http://127.0.0.1:59999';
      const imgFailRes = createMockRes();
      await ImageController.generateImage(
        { user: { id: 'usr_a', isGuest: false }, body: { prompt: 'Studio pedestal' } },
        imgFailRes
      );
      assert.equal(imgFailRes.statusCode, 503);
      assert.equal(imgFailRes.payload.success, false);
    } finally {
      config.ai.ollamaBaseUrl = prevOllamaUrl;
      config.comfyUI.baseUrl = prevComfyUrl;
      pool.query = originalQuery;
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });
});
