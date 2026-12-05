import { jsPDF } from 'jspdf';
import { apiClient } from '../../../services/apiClient';
import {
  AppliedBrandKit,
  DesignElementConfig,
  EditableDesignDocument
} from '../../../types/designTypes';

async function resolveProtectedImageUrlToDataOrBlobUrl(rawUrl: string): Promise<string | null> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  try {
    const attMatch = trimmed.match(/\/attachments\/([^/]+)\/file/);
    if (attMatch?.[1]) {
      const blob = await apiClient.fetchAttachmentBlob(attMatch[1]);
      return URL.createObjectURL(blob);
    }

    const imgMatch = trimmed.match(/\/images\/file\/([^/?]+)/);
    if (imgMatch?.[1]) {
      const blob = await apiClient.fetchGeneratedImageBlob(imgMatch[1]);
      return URL.createObjectURL(blob);
    }

    if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
      return trimmed;
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
  } catch {
    return null;
  }

  return null;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function parseLinearGradientStops(gradientCss?: string): string[] {
  if (!gradientCss) return [];
  const hexMatches = gradientCss.match(/#[0-9A-Fa-f]{3,8}/g);
  return hexMatches && hexMatches.length >= 2 ? hexMatches : [];
}

function drawCroppedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  objectFit: 'cover' | 'contain' = 'cover',
  cropX = 50,
  cropY = 50
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  if (objectFit === 'contain') {
    const scale = Math.min(dw / iw, dh / ih);
    const w = iw * scale;
    const h = ih * scale;
    const x = dx + ((dw - w) * cropX) / 100;
    const y = dy + ((dh - h) * cropY) / 100;
    ctx.drawImage(img, x, y, w, h);
    return;
  }

  // Cover with focal cropX / cropY percentage
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = Math.max(0, Math.min(iw - sw, ((iw - sw) * cropX) / 100));
  const sy = Math.max(0, Math.min(ih - sh, ((ih - sh) * cropY) / 100));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapAndDrawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  fontSize: number,
  lineHeightMultiplier: number,
  align: 'left' | 'center' | 'right',
  verticalCenter = false
) {
  const lines: string[] = [];
  const paragraphs = String(text || '').split(/\r?\n/);

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = '';
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  const lineHeightPx = fontSize * (lineHeightMultiplier || 1.2);
  const totalHeight = lines.length * lineHeightPx;
  let startY = verticalCenter
    ? y + Math.max(0, (maxHeight - totalHeight) / 2) + fontSize * 0.85
    : y + fontSize * 0.88;

  for (const line of lines) {
    let drawX = x;
    if (align === 'center') drawX = x + maxWidth / 2;
    else if (align === 'right') drawX = x + maxWidth;
    ctx.textAlign = align;
    ctx.fillText(line, drawX, startY, maxWidth);
    startY += lineHeightPx;
  }
}

async function renderDocumentToCanvas(
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null,
  forceOpaqueBackground: boolean
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = doc.width;
  canvas.height = doc.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for export.');
  }

  const createdObjectUrls: string[] = [];

  try {
    // 1. Paint Canvas Background
    if (!doc.transparentBg || forceOpaqueBackground) {
      const gradStops = parseLinearGradientStops(doc.gradientCss);
      if (gradStops.length >= 2) {
        const isRadial = Boolean(doc.gradientCss?.toLowerCase().includes('radial-gradient'));
        const grad = isRadial
          ? ctx.createRadialGradient(
              doc.width * 0.5,
              doc.height * 0.38,
              0,
              doc.width * 0.5,
              doc.height * 0.5,
              Math.max(doc.width, doc.height) * 0.72
            )
          : ctx.createLinearGradient(0, 0, doc.width, doc.height);
        gradStops.forEach((color, idx) => {
          grad.addColorStop(idx / (gradStops.length - 1), color);
        });
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = doc.backgroundColor || '#FFFFFF';
      }
      ctx.fillRect(0, 0, doc.width, doc.height);
    }

    if (doc.backgroundImageUrl) {
      const bgBlobUrl = await resolveProtectedImageUrlToDataOrBlobUrl(doc.backgroundImageUrl);
      if (bgBlobUrl) {
        if (bgBlobUrl.startsWith('blob:')) createdObjectUrls.push(bgBlobUrl);
        const bgImg = await loadHtmlImage(bgBlobUrl);
        if (bgImg) {
          drawCroppedImage(ctx, bgImg, 0, 0, doc.width, doc.height, 'cover', 50, 50);
        }
      }
    }

    // Preload element image URLs concurrently
    const imageMap = new Map<string, HTMLImageElement>();
    await Promise.all(
      doc.elements.map(async (el) => {
        if (el.visible === false) return;
        const rawUrl =
          el.type === 'brand-logo'
            ? el.imageUrl || brand?.logoUrl || ''
            : el.imageUrl || '';
        if (!rawUrl) return;
        const resolved = await resolveProtectedImageUrlToDataOrBlobUrl(rawUrl);
        if (!resolved) return;
        if (resolved.startsWith('blob:')) createdObjectUrls.push(resolved);
        const loaded = await loadHtmlImage(resolved);
        if (loaded) imageMap.set(el.id, loaded);
      })
    );

    // 2. Render Visible Elements in Layer Order
    for (const el of doc.elements) {
      if (el.visible === false) continue;

      const x = (el.xPercent / 100) * doc.width;
      const y = (el.yPercent / 100) * doc.height;
      const w = (el.widthPercent / 100) * doc.width;
      const h = (el.heightPercent / 100) * doc.height;

      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;

      if (el.rotation) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        ctx.translate(cx, cy);
        ctx.rotate((el.rotation * Math.PI) / 180);
        ctx.translate(-cx, -cy);
      }

      if (el.shadowBlur && el.shadowBlur > 0) {
        ctx.shadowBlur = el.shadowBlur;
        ctx.shadowColor = el.shadowColor || 'rgba(15, 23, 42, 0.22)';
        ctx.shadowOffsetY = Math.round(el.shadowBlur / 3);
      }

      await renderSingleElement(ctx, el, x, y, w, h, doc, brand, imageMap.get(el.id));

      ctx.restore();
    }

    return canvas;
  } finally {
    createdObjectUrls.forEach((u) => URL.revokeObjectURL(u));
  }
}

async function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  el: DesignElementConfig,
  x: number,
  y: number,
  w: number,
  h: number,
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null,
  img?: HTMLImageElement
) {
  if (el.type === 'shape') {
    if (el.shapeKind === 'circle') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.closePath();
    } else if (el.shapeKind === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + h * 0.02);
      ctx.lineTo(x + w * 0.98, y + h * 0.98);
      ctx.lineTo(x + w * 0.02, y + h * 0.98);
      ctx.closePath();
    } else if (el.shapeKind === 'star') {
      const pts = [
        [50, 3], [63, 36], [98, 38], [71, 60], [80, 95],
        [50, 76], [20, 95], [29, 60], [2, 38], [37, 36]
      ];
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const vx = x + (px / 100) * w;
        const vy = y + (py / 100) * h;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();
    } else if (el.shapeKind === 'line') {
      ctx.fillStyle = el.fill || doc.accentColor;
      ctx.fillRect(x, y + h / 2 - 2, w, 4);
      return;
    } else {
      const r = el.shapeKind === 'pill' ? Math.min(w, h) / 2 : (el.borderRadius ?? 0);
      drawRoundedRectPath(ctx, x, y, w, h, r);
    }

    if (el.fill && el.fill !== 'transparent') {
      ctx.fillStyle = el.fill;
      ctx.fill();
    }
    if (el.stroke && (el.strokeWidth ?? 1) > 0) {
      ctx.lineWidth = el.strokeWidth ?? 2;
      ctx.strokeStyle = el.stroke;
      ctx.stroke();
    }
    return;
  }

  if (el.type === 'image' || el.type === 'image-placeholder') {
    const r = el.borderRadius ?? 12;
    drawRoundedRectPath(ctx, x, y, w, h, r);
    if (img) {
      ctx.save();
      ctx.clip();
      drawCroppedImage(ctx, img, x, y, w, h, el.objectFit || 'cover', el.cropX ?? 50, el.cropY ?? 50);
      ctx.restore();
      if (el.stroke && (el.strokeWidth ?? 0) > 0) {
        drawRoundedRectPath(ctx, x, y, w, h, r);
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth || 2;
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = el.fill || 'rgba(148, 163, 184, 0.2)';
      ctx.fill();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = el.stroke || '#94A3B8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return;
  }

  if (el.type === 'brand-logo') {
    if (img) {
      drawCroppedImage(ctx, img, x, y, w, h, 'contain', 50, 50);
      return;
    }
    const label = el.text || brand?.brandName || 'BRAND';
    const fontSize = (el.fontSize || 18) * (doc.width / 800);
    ctx.font = `${el.fontWeight || 800} ${Math.round(fontSize)}px ${el.fontFamily || doc.fontHeading}, sans-serif`;
    ctx.fillStyle = el.color || doc.accentColor;
    wrapAndDrawText(ctx, label, x, y, w, h, fontSize, 1.15, el.textAlign || 'center', true);
    return;
  }

  if (el.type === 'badge') {
    const r = el.borderRadius ?? 99;
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = el.fill || doc.accentColor;
    ctx.fill();

    if (el.stroke && (el.strokeWidth ?? 0) > 0) {
      ctx.strokeStyle = el.stroke;
      ctx.lineWidth = el.strokeWidth || 2;
      ctx.stroke();
    }

    const scaleRatio = Math.max(doc.width / 720, 0.75);
    const fontSize = (el.fontSize || 14) * scaleRatio;
    ctx.shadowBlur = 0;
    ctx.font = `${el.fontWeight || 700} ${Math.round(fontSize)}px ${el.fontFamily || doc.fontHeading}, sans-serif`;
    ctx.fillStyle = el.color || '#FFFFFF';
    wrapAndDrawText(ctx, el.text || '', x + 12, y, Math.max(w - 24, 20), h, fontSize, 1.1, 'center', true);
    return;
  }

  // Standard Text Element
  const scaleRatio = Math.max(doc.width / 720, 0.75);
  const fontSize = (el.fontSize || 28) * scaleRatio;
  const fontFamily = el.fontFamily || (el.brandRole === 'body' ? doc.fontBody : doc.fontHeading);
  const fontStylePrefix = el.fontStyle === 'italic' ? 'italic ' : '';
  const displayText = el.textTransform === 'uppercase' ? (el.text || '').toUpperCase() : (el.text || '');

  if (el.fill && el.fill !== 'transparent') {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, el.borderRadius ?? 6);
    ctx.fillStyle = el.fill;
    ctx.fill();
    ctx.restore();
  }

  ctx.font = `${fontStylePrefix}${el.fontWeight || 700} ${Math.round(fontSize)}px ${fontFamily}, sans-serif`;
  if ('letterSpacing' in ctx && typeof el.letterSpacing === 'number') {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${el.letterSpacing}px`;
  }
  ctx.fillStyle = el.color || '#111625';
  const padX = el.fill && el.fill !== 'transparent' ? 10 : 0;
  wrapAndDrawText(ctx, displayText, x + padX, y, Math.max(w - padX * 2, 16), h, fontSize, el.lineHeight || 1.2, el.textAlign || 'left', false);
}

export async function exportDesignToDataUrlPreview(
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null
): Promise<string> {
  const canvas = await renderDocumentToCanvas(doc, brand, false);
  return canvas.toDataURL('image/png');
}

export async function exportDesignAsPng(
  title: string,
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null
): Promise<void> {
  const canvas = await renderDocumentToCanvas(doc, brand, false);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))), 'image/png');
  });
  triggerBlobDownload(blob, `${sanitizeFileSlug(title)}.png`);
}

export async function exportDesignAsJpg(
  title: string,
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null,
  quality = 0.94
): Promise<void> {
  const canvas = await renderDocumentToCanvas(doc, brand, true);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG encoding failed.'))), 'image/jpeg', quality);
  });
  triggerBlobDownload(blob, `${sanitizeFileSlug(title)}.jpg`);
}

export async function exportDesignAsPdf(
  title: string,
  doc: EditableDesignDocument,
  brand: AppliedBrandKit | null
): Promise<void> {
  const canvas = await renderDocumentToCanvas(doc, brand, true);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const orientation = doc.width >= doc.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [doc.width, doc.height]
  });
  pdf.addImage(dataUrl, 'JPEG', 0, 0, doc.width, doc.height);
  pdf.save(`${sanitizeFileSlug(title)}.pdf`);
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeFileSlug(name: string): string {
  const clean = (name || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return clean || 'creative_design';
}
