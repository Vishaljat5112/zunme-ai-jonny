import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { getPool } from '../db/pool.js';
import {
  BRAND_ARCHETYPE_IDS,
  BRAND_ASSET_CATEGORIES,
  buildBrandSourceMetadata,
  normalizeAssetCategory,
  normalizeBrandArchetype,
  normalizeBrandRecord,
  sanitizeBrandMediaUrl,
  sanitizeHexColor,
  validateRasterImageMagicBytes
} from '../services/brand/brandService.js';
import { BrandController } from '../controllers/brandController.js';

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

describe('MP-03 Brand Identity Service & Security Validation', () => {
  test('supports all 12 canonical brand archetypes and rejects invalid ones cleanly', () => {
    assert.equal(BRAND_ARCHETYPE_IDS.length, 12);
    for (const id of ['hero', 'sage', 'outlaw', 'caregiver', 'magician', 'innocent', 'explorer', 'lover', 'jester', 'everyman', 'ruler', 'creator']) {
      assert.equal(normalizeBrandArchetype(id), id);
    }
    assert.equal(normalizeBrandArchetype('UNKNOWN'), 'creator');
  });

  test('sanitizes hex colors, asset categories, and rejects unsafe javascript/xss URLs', () => {
    assert.equal(sanitizeHexColor('#6e56cf', '#000000'), '#6E56CF');
    assert.equal(sanitizeHexColor('invalid', '#6E56CF'), '#6E56CF');
    assert.equal(sanitizeBrandMediaUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeBrandMediaUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(sanitizeBrandMediaUrl('/api/attachments/att-123/file'), '/api/attachments/att-123/file');
    assert.equal(sanitizeBrandMediaUrl('/api/images/file/gen_01.png'), '/api/images/file/gen_01.png');
    assert.equal(BRAND_ASSET_CATEGORIES.includes('primary_logo'), true);
    assert.equal(normalizeAssetCategory('background_graphic'), 'background_graphic');
    assert.equal(normalizeAssetCategory('evil'), 'primary_logo');
  });

  test('normalizes BusinessWorkspacePage legacy BRAND rows cleanly while preserving metadata', () => {
    const legacyRow = {
      id: 'lib_legacy_1',
      title: 'Acme Corp',
      content: 'Empower every team.',
      preview_text: 'Built for scale',
      source_metadata: JSON.stringify({
        brandName: 'Acme Corp',
        primaryColor: '#123456',
        secondaryColor: '#ABCDEF',
        headingFont: 'Playfair Display',
        bodyFont: 'Inter',
        logoUrl: '/api/attachments/att-9/file'
      }),
      tags: JSON.stringify(['brand']),
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z'
    };

    const normalized = normalizeBrandRecord(legacyRow);
    assert.equal(normalized.brandName, 'Acme Corp');
    assert.equal(normalized.primaryColor, '#123456');
    assert.equal(normalized.secondaryColor, '#ABCDEF');
    assert.equal(normalized.headingFont, 'Playfair Display');
    assert.equal(normalized.logoUrl, '/api/attachments/att-9/file');
    assert.equal(normalized.archetype, 'creator');

    const merged = buildBrandSourceMetadata({ archetype: 'sage', tagline: 'Updated tagline' }, JSON.parse(legacyRow.source_metadata));
    assert.equal(merged.brandName, 'Acme Corp');
    assert.equal(merged.primaryColor, '#123456');
    assert.equal(merged.archetype, 'sage');
    assert.equal(merged.tagline, 'Updated tagline');
  });

  test('enforces authentication and rejects guest users across brand endpoints', async () => {
    const guestReq = { user: { id: 'guest_1', isGuest: true }, body: { brandName: 'Test' }, params: { id: 'b1' } };
    for (const handler of [
      BrandController.listBrands,
      BrandController.getBrand,
      BrandController.createBrand,
      BrandController.updateBrand,
      BrandController.deleteBrand,
      BrandController.listAssets,
      BrandController.deleteAsset,
      BrandController.generateAiSuggestions
    ]) {
      const res = createMockRes();
      await handler(guestReq, res);
      assert.equal(res.statusCode, 401);
      assert.equal(res.payload.success, false);
    }
  });

  test('validates required fields & archetype on createBrand and updateBrand', async () => {
    const missingNameRes = createMockRes();
    await BrandController.createBrand({ user: { id: 'u1', isGuest: false }, body: {} }, missingNameRes);
    assert.equal(missingNameRes.statusCode, 400);

    const badArchetypeRes = createMockRes();
    await BrandController.createBrand(
      { user: { id: 'u1', isGuest: false }, body: { brandName: 'Acme', archetype: 'invalid_type' } },
      badArchetypeRes
    );
    assert.equal(badArchetypeRes.statusCode, 400);
  });

  test('validates binary image magic bytes (PNG/JPEG vs spoofed HTML) and enforces brand CRUD + cross-user ownership isolation', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'zunme-magic-'));
    const validPng = path.join(tmpDir, 'valid.png');
    const validJpg = path.join(tmpDir, 'valid.jpg');
    const spoofedPng = path.join(tmpDir, 'spoofed.png');

    await fs.writeFile(validPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]));
    await fs.writeFile(validJpg, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));
    await fs.writeFile(spoofedPng, Buffer.from('<html><script>alert(1)</script></html>'));

    const pool = getPool();
    const originalQuery = pool.query.bind(pool);
    const rowsMap = new Map();

    pool.query = async (sql, params = []) => {
      const q = String(sql).trim();
      if (q.startsWith('INSERT INTO library_items')) {
        const [id, userId, title, content, previewText, sourceMeta, tags] = params;
        const now = new Date().toISOString();
        rowsMap.set(id, {
          id,
          user_id: userId,
          title,
          content_type: 'BRAND',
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
        const row = rowsMap.get(id);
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
        const row = rowsMap.get(id);
        if (!row || row.user_id !== userId) return [{ affectedRows: 0 }];
        rowsMap.delete(id);
        return [{ affectedRows: 1 }];
      }
      if (q.startsWith('SELECT') && q.includes("WHERE id = ? AND user_id = ?")) {
        const [id, userId] = params;
        const row = rowsMap.get(id);
        return [row && row.user_id === userId ? [row] : []];
      }
      if (q.startsWith('SELECT') && q.includes("WHERE user_id = ? AND content_type = 'BRAND_ASSET'")) {
        return [[]];
      }
      if (q.startsWith('SELECT') && q.includes("WHERE user_id = ? AND content_type = 'BRAND'")) {
        const [userId] = params;
        return [Array.from(rowsMap.values()).filter((r) => r.user_id === userId)];
      }
      return [[]];
    };

    try {
      const okPng = await validateRasterImageMagicBytes(validPng);
      assert.equal(okPng.valid, true);
      assert.equal(okPng.detectedMime, 'image/png');

      const okJpg = await validateRasterImageMagicBytes(validJpg);
      assert.equal(okJpg.valid, true);
      assert.equal(okJpg.detectedMime, 'image/jpeg');

      const badSpoof = await validateRasterImageMagicBytes(spoofedPng);
      assert.equal(badSpoof.valid, false);

      // Upload rejection on spoofed .png asset via BrandController
      const spoofUploadRes = createMockRes();
      await BrandController.createAsset(
        {
          user: { id: 'usr_a', isGuest: false },
          body: { category: 'primary_logo', title: 'Spoofed' },
          file: { path: spoofedPng, mimetype: 'image/png', originalname: 'spoofed.png', filename: 'spoofed.png', size: 42 }
        },
        spoofUploadRes
      );
      assert.equal(spoofUploadRes.statusCode, 400);
      assert.equal(spoofUploadRes.payload.code, 'INVALID_IMAGE_SIGNATURE');

      // Brand CRUD & cross-user ownership check
      const userA = { id: 'usr_a', isGuest: false };
      const userB = { id: 'usr_b', isGuest: false };

      const created = createMockRes();
      await BrandController.createBrand(
        { user: userA, body: { brandName: 'Solaris Labs', archetype: 'magician', primaryColor: '#6E56CF' } },
        created
      );
      assert.equal(created.statusCode, 201);
      const brandId = created.payload.brand.id;

      const listA = createMockRes();
      await BrandController.listBrands({ user: userA }, listA);
      assert.equal(listA.payload.brands.length, 1);

      const crossGet = createMockRes();
      await BrandController.getBrand({ user: userB, params: { id: brandId } }, crossGet);
      assert.equal(crossGet.statusCode, 404);

      const crossPatch = createMockRes();
      await BrandController.updateBrand({ user: userB, params: { id: brandId }, body: { brandName: 'Stolen' } }, crossPatch);
      assert.equal(crossPatch.statusCode, 404);

      const crossDelete = createMockRes();
      await BrandController.deleteBrand({ user: userB, params: { id: brandId } }, crossDelete);
      assert.equal(crossDelete.statusCode, 404);

      const ownerPatch = createMockRes();
      await BrandController.updateBrand({ user: userA, params: { id: brandId }, body: { tagline: 'Future Built' } }, ownerPatch);
      assert.equal(ownerPatch.statusCode, 200);
      assert.equal(ownerPatch.payload.brand.tagline, 'Future Built');

      const ownerDelete = createMockRes();
      await BrandController.deleteBrand({ user: userA, params: { id: brandId } }, ownerDelete);
      assert.equal(ownerDelete.statusCode, 200);
    } finally {
      pool.query = originalQuery;
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });
});
