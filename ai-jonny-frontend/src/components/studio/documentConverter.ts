import mammoth from 'mammoth';
import JSZip from 'jszip';
import DOMPurify from 'dompurify';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table as DocxTable,
  TableRow as DocxTableRow,
  TableCell as DocxTableCell,
  ExternalHyperlink,
  ImageRun,
  PageBreak as DocxPageBreak,
  Header,
  Footer,
  PageNumber,
  PageOrientation,
  WidthType,
  ShadingType
} from 'docx';
import { storageService } from '../../services/storageService';
import { PageSettings, PAGE_DIMENSIONS_MM, formatHeaderFooterText } from './pageLayout';

// Configure PDF.js worker via Vite-bundled asset URL
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const MAX_IMPORT_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_ZIP_ENTRIES = 500;
const MAX_ZIP_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB ZIP-bomb cap

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
  content?: TiptapNode[];
}

export interface ImportResult {
  title: string;
  html: string;
  format: 'docx' | 'odt' | 'pdf' | 'md' | 'txt';
  warnings: string[];
}

export function sanitizeImportedHtml(rawHtml: string): string {
  const clean = DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style', 'form', 'input', 'textarea', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
    ALLOW_DATA_ATTR: true
  });
  // Strip any remaining unsafe URI schemes
  const doc = new DOMParser().parseFromString(clean, 'text/html');
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = (a.getAttribute('href') || '').trim().toLowerCase();
    if (href.startsWith('javascript:') || href.startsWith('vbscript:') || href.startsWith('data:text/html')) {
      a.removeAttribute('href');
    }
  });
  doc.querySelectorAll('img[src]').forEach((img) => {
    const src = (img.getAttribute('src') || '').trim().toLowerCase();
    if (src.startsWith('javascript:') || src.startsWith('vbscript:') || src.startsWith('data:text/html')) {
      img.remove();
    }
  });
  return doc.body.innerHTML;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Safely opens and validates a ZIP archive (.docx / .odt) against ZIP bombs,
 * path traversal, and XXE / unsafe XML entities.
 */
export async function safeLoadZip(buffer: ArrayBuffer): Promise<JSZip> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('Invalid archive signature: file is not a valid ZIP-based DOCX or ODT document.');
  }

  const zip = await JSZip.loadAsync(buffer);
  const entryNames = Object.keys(zip.files);
  if (entryNames.length > MAX_ZIP_ENTRIES) {
    throw new Error(`Archive exceeds maximum allowed entry count (${MAX_ZIP_ENTRIES}).`);
  }

  let totalUncompressed = 0;
  for (const name of entryNames) {
    if (name.includes('..') || name.startsWith('/') || name.startsWith('\\') || name.includes('\\..')) {
      throw new Error(`Unsafe archive entry path detected: ${name}`);
    }
    const entry = zip.files[name];
    if (!entry.dir) {
      // Pre-decompression header size check to prevent excessive memory allocation on ZIP bombs
      const headerSize = Number((entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0);
      if (headerSize > MAX_ZIP_UNCOMPRESSED_BYTES || totalUncompressed + headerSize > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('Archive header reports uncompressed size exceeding limit (ZIP bomb protection).');
      }
      const u8 = await entry.async('uint8array');
      totalUncompressed += u8.byteLength;
      if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('Archive exceeds maximum uncompressed size limit (ZIP bomb protection).');
      }
      if (name.toLowerCase().endsWith('.xml')) {
        const xmlText = new TextDecoder('utf-8').decode(u8);
        if (/<!DOCTYPE|<!ENTITY/i.test(xmlText)) {
          throw new Error(`Unsafe XML declaration (DOCTYPE/ENTITY) rejected in ${name}.`);
        }
      }
    }
  }
  return zip;
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inUl = false;
  let inOl = false;
  let inCode = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  const formatInline = (line: string) => {
    let s = escapeHtml(line);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  };

  for (const raw of lines) {
    if (raw.trim().startsWith('```')) {
      closeLists();
      if (!inCode) {
        inCode = true;
        out.push('<pre><code>');
      } else {
        inCode = false;
        out.push('</code></pre>');
      }
      continue;
    }
    if (inCode) {
      out.push(escapeHtml(raw) + '\n');
      continue;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }
    if (trimmed === '---' || trimmed === '***') {
      closeLists();
      out.push('<hr />');
      continue;
    }
    if (trimmed.startsWith('### ')) {
      closeLists();
      out.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      closeLists();
      out.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      closeLists();
      out.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
    } else if (trimmed.startsWith('> ')) {
      closeLists();
      out.push(`<blockquote><p>${formatInline(trimmed.slice(2))}</p></blockquote>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li><p>${formatInline(trimmed.replace(/^[-*]\s+/, ''))}</p></li>`);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li><p>${formatInline(trimmed.replace(/^\d+\.\s+/, ''))}</p></li>`);
    } else {
      closeLists();
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }
  closeLists();
  if (inCode) out.push('</code></pre>');
  return out.join('\n');
}

async function importOdtBuffer(buffer: ArrayBuffer): Promise<{ html: string; warnings: string[] }> {
  const zip = await safeLoadZip(buffer);
  const contentEntry = zip.file('content.xml');
  if (!contentEntry) {
    throw new Error('Malformed ODT archive: missing content.xml.');
  }
  const contentXml = await contentEntry.async('string');
  const stylesXml = (await zip.file('styles.xml')?.async('string')) || '';
  const xmlDoc = new DOMParser().parseFromString(contentXml, 'application/xml');
  if (xmlDoc.querySelector('parsererror')) {
    throw new Error('Malformed ODT content.xml.');
  }

  // Parse automatic styles from content.xml + styles.xml for bold/italic/underline/color/page-break
  const styleMap = new Map<string, { bold?: boolean; italic?: boolean; underline?: boolean; color?: string; align?: string; pageBreak?: boolean }>();
  for (const srcXml of [stylesXml, contentXml]) {
    if (!srcXml) continue;
    const sDoc = new DOMParser().parseFromString(srcXml, 'application/xml');
    sDoc.querySelectorAll('style').forEach((st) => {
      const name = st.getAttribute('style:name') || st.getAttribute('name');
      if (!name) return;
      const info: { bold?: boolean; italic?: boolean; underline?: boolean; color?: string; align?: string; pageBreak?: boolean } = {};
      st.childNodes.forEach((child) => {
        if (child.nodeType !== 1) return;
        const el = child as Element;
        if (el.localName === 'text-properties') {
          if (el.getAttribute('fo:font-weight') === 'bold') info.bold = true;
          if (el.getAttribute('fo:font-style') === 'italic') info.italic = true;
          const ul = el.getAttribute('style:text-underline-style');
          if (ul && ul !== 'none') info.underline = true;
          const col = el.getAttribute('fo:color');
          if (col && /^#[0-9a-fA-F]{3,6}$/.test(col)) info.color = col;
        }
        if (el.localName === 'paragraph-properties') {
          const ta = el.getAttribute('fo:text-align');
          if (ta) info.align = ta === 'start' ? 'left' : ta === 'end' ? 'right' : ta;
          if (el.getAttribute('fo:break-before') === 'page' || el.getAttribute('fo:break-after') === 'page') {
            info.pageBreak = true;
          }
        }
      });
      styleMap.set(name, info);
    });
  }

  const imageDataCache = new Map<string, string>();
  const resolveOdtPic = async (href: string): Promise<string | null> => {
    const cleanPath = href.replace(/^\.\//, '');
    if (imageDataCache.has(cleanPath)) return imageDataCache.get(cleanPath) || null;
    const f = zip.file(cleanPath);
    if (!f) return null;
    const b64 = await f.async('base64');
    const ext = cleanPath.split('.').pop()?.toLowerCase() || 'png';
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/png';
    const dataUrl = `data:${mime};base64,${b64}`;
    imageDataCache.set(cleanPath, dataUrl);
    return dataUrl;
  };

  const renderInline = async (node: Node): Promise<string> => {
    if (node.nodeType === 3) {
      return escapeHtml(node.textContent || '');
    }
    if (node.nodeType !== 1) return '';
    const el = node as Element;
    const lname = el.localName;
    if (lname === 's') return ' '.repeat(Math.max(1, Number(el.getAttribute('text:c') || 1)));
    if (lname === 'tab') return '    ';
    if (lname === 'line-break') return '<br />';

    if (lname === 'frame') {
      const imgEl = Array.from(el.children).find((c) => c.localName === 'image');
      const href = imgEl?.getAttribute('xlink:href') || imgEl?.getAttribute('href') || '';
      if (href) {
        const src = await resolveOdtPic(href);
        if (src) return `<img src="${src}" alt="Imported image" />`;
      }
      return '';
    }

    let inner = '';
    for (const child of Array.from(el.childNodes)) {
      inner += await renderInline(child);
    }

    if (lname === 'a') {
      const href = el.getAttribute('xlink:href') || el.getAttribute('href') || '#';
      return `<a href="${escapeHtml(href)}">${inner}</a>`;
    }
    if (lname === 'span') {
      const st = styleMap.get(el.getAttribute('text:style-name') || '');
      if (st?.color) inner = `<span style="color: ${st.color}">${inner}</span>`;
      if (st?.underline) inner = `<u>${inner}</u>`;
      if (st?.italic) inner = `<em>${inner}</em>`;
      if (st?.bold) inner = `<strong>${inner}</strong>`;
      return inner;
    }
    return inner;
  };

  const renderBlock = async (el: Element): Promise<string> => {
    const lname = el.localName;
    if (lname === 'h') {
      const lvl = Math.max(1, Math.min(3, Number(el.getAttribute('text:outline-level') || 1)));
      let inner = '';
      for (const c of Array.from(el.childNodes)) inner += await renderInline(c);
      return `<h${lvl}>${inner}</h${lvl}>`;
    }
    if (lname === 'p') {
      const st = styleMap.get(el.getAttribute('text:style-name') || '');
      if (st?.pageBreak && !el.textContent?.trim()) {
        return '<div data-page-break="true"></div>';
      }
      let inner = '';
      for (const c of Array.from(el.childNodes)) inner += await renderInline(c);
      const alignAttr = st?.align ? ` style="text-align: ${st.align}"` : '';
      const prefix = st?.pageBreak ? '<div data-page-break="true"></div>' : '';
      return `${prefix}<p${alignAttr}>${inner || '<br />'}</p>`;
    }
    if (lname === 'list') {
      const items: string[] = [];
      for (const li of Array.from(el.children)) {
        if (li.localName !== 'list-item') continue;
        let liHtml = '';
        for (const c of Array.from(li.children)) liHtml += await renderBlock(c);
        items.push(`<li>${liHtml}</li>`);
      }
      return `<ul>${items.join('')}</ul>`;
    }
    if (lname === 'table') {
      const rowsHtml: string[] = [];
      for (const row of Array.from(el.children)) {
        if (row.localName !== 'table-row') continue;
        const cellsHtml: string[] = [];
        for (const cell of Array.from(row.children)) {
          if (cell.localName !== 'table-cell') continue;
          let cellBody = '';
          for (const c of Array.from(cell.children)) cellBody += await renderBlock(c);
          cellsHtml.push(`<td>${cellBody || '<p></p>'}</td>`);
        }
        rowsHtml.push(`<tr>${cellsHtml.join('')}</tr>`);
      }
      return `<table><tbody>${rowsHtml.join('')}</tbody></table>`;
    }
    return '';
  };

  const officeText = Array.from(xmlDoc.getElementsByTagName('*')).find((n) => n.localName === 'text');
  if (!officeText) {
    throw new Error('Malformed ODT archive: missing office:text element.');
  }

  const blocks: string[] = [];
  for (const child of Array.from(officeText.children)) {
    const html = await renderBlock(child);
    if (html) blocks.push(html);
  }

  return {
    html: blocks.join('\n') || '<p></p>',
    warnings: ['ODT imported; complex master-page styles may be simplified to standard formatting.']
  };
}

async function importPdfBuffer(buffer: ArrayBuffer): Promise<{ html: string; warnings: string[] }> {
  const bytes = new Uint8Array(buffer);
  const header = new TextDecoder('ascii').decode(bytes.slice(0, 5));
  if (header !== '%PDF-') {
    throw new Error('Invalid PDF signature: file does not start with %PDF-.');
  }

  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const pageHtmls: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const lines = new Map<number, string[]>();

    for (const item of textContent.items) {
      if ('str' in item && item.str) {
        const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y)!.push(item.str);
      }
    }

    const sortedYs = Array.from(lines.keys()).sort((a, b) => b - a);
    const paragraphs = sortedYs
      .map((y) => lines.get(y)!.join(' ').trim())
      .filter(Boolean)
      .map((line) => `<p>${escapeHtml(line)}</p>`);

    pageHtmls.push(paragraphs.join('\n') || '<p></p>');
  }

  return {
    html: pageHtmls.join('\n<div data-page-break="true"></div>\n'),
    warnings: [
      `Extracted editable text across ${pdf.numPages} PDF page(s). Complex visual layouts, vector graphics, and scanned OCR are not reproduced.`
    ]
  };
}

export async function importDocumentFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error('File exceeds the 20 MB import limit.');
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const baseTitle = file.name.replace(/\.[^.]+$/, '') || 'Imported Document';
  const buffer = await file.arrayBuffer();

  if (ext === 'docx') {
    await safeLoadZip(buffer);
    const res = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const warnings = res.messages.filter((m) => m.type === 'warning').map((m) => m.message);
    return {
      title: baseTitle,
      html: sanitizeImportedHtml(res.value || '<p></p>'),
      format: 'docx',
      warnings
    };
  }

  if (ext === 'odt') {
    const res = await importOdtBuffer(buffer);
    return {
      title: baseTitle,
      html: sanitizeImportedHtml(res.html),
      format: 'odt',
      warnings: res.warnings
    };
  }

  if (ext === 'pdf') {
    const res = await importPdfBuffer(buffer);
    return {
      title: baseTitle,
      html: sanitizeImportedHtml(res.html),
      format: 'pdf',
      warnings: res.warnings
    };
  }

  if (ext === 'md' || ext === 'markdown') {
    const bytes = new Uint8Array(buffer);
    if (bytes.includes(0)) throw new Error('Invalid Markdown file: binary null bytes detected.');
    const text = new TextDecoder('utf-8').decode(bytes);
    return {
      title: baseTitle,
      html: sanitizeImportedHtml(markdownToHtml(text)),
      format: 'md',
      warnings: []
    };
  }

  if (ext === 'txt') {
    const bytes = new Uint8Array(buffer);
    if (bytes.includes(0)) throw new Error('Invalid text file: binary null bytes detected.');
    const text = new TextDecoder('utf-8').decode(bytes);
    const html = text
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
      .join('\n');
    return {
      title: baseTitle,
      html: sanitizeImportedHtml(html || '<p></p>'),
      format: 'txt',
      warnings: []
    };
  }

  throw new Error('Unsupported file format. Supported: .docx, .odt, .pdf, .md, .txt');
}

// --- Image Byte Resolution for Export (Authenticated Attachments + Safe Data/HTTP) ---

interface ResolvedImage {
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg' | 'image/gif';
  ext: 'png' | 'jpg' | 'gif';
}

async function resolveImageBytes(src: string): Promise<ResolvedImage | null> {
  if (!src) return null;
  try {
    const attMatch = src.match(/\/api\/attachments\/([^/]+)\/file/);
    let blob: Blob | null = null;
    if (attMatch && attMatch[1]) {
      blob = await storageService.fetchAttachmentBlob(attMatch[1]);
    } else if (src.startsWith('data:image/')) {
      const res = await fetch(src);
      blob = await res.blob();
    } else if (/^https?:\/\//i.test(src)) {
      const res = await fetch(src);
      if (res.ok) blob = await res.blob();
    }
    if (!blob) return null;
    const ab = await blob.arrayBuffer();
    const bytes = new Uint8Array(ab);
    const type = blob.type.toLowerCase();
    if (type.includes('jpeg') || type.includes('jpg')) return { bytes, mime: 'image/jpeg', ext: 'jpg' };
    if (type.includes('gif')) return { bytes, mime: 'image/gif', ext: 'gif' };
    return { bytes, mime: 'image/png', ext: 'png' };
  } catch {
    return null;
  }
}

// --- EXPORTERS ---

function collectTextFromNode(node: TiptapNode): string {
  if (node.text) return node.text;
  if (!Array.isArray(node.content)) return '';
  return node.content.map(collectTextFromNode).join('');
}

export function tiptapJsonToMarkdown(doc: TiptapNode, title: string): string {
  const lines: string[] = [`# ${title}`, ''];

  const renderInline = (nodes?: TiptapNode[]): string => {
    if (!nodes) return '';
    return nodes
      .map((n) => {
        if (n.type === 'hardBreak') return '  \n';
        let t = n.text || '';
        for (const m of n.marks || []) {
          if (m.type === 'bold') t = `**${t}**`;
          else if (m.type === 'italic') t = `*${t}*`;
          else if (m.type === 'code') t = `\`${t}\``;
          else if (m.type === 'strike') t = `~~${t}~~`;
          else if (m.type === 'link' && m.attrs?.href) t = `[${t}](${String(m.attrs.href)})`;
        }
        return t;
      })
      .join('');
  };

  const walk = (nodes?: TiptapNode[]) => {
    for (const n of nodes || []) {
      if (n.type === 'heading') {
        const lvl = Math.max(1, Math.min(3, Number(n.attrs?.level || 1)));
        lines.push(`${'#'.repeat(lvl)} ${renderInline(n.content)}`, '');
      } else if (n.type === 'paragraph') {
        lines.push(renderInline(n.content), '');
      } else if (n.type === 'bulletList') {
        for (const li of n.content || []) {
          lines.push(`- ${renderInline(li.content?.[0]?.content)}`);
        }
        lines.push('');
      } else if (n.type === 'orderedList') {
        (n.content || []).forEach((li, i) => {
          lines.push(`${i + 1}. ${renderInline(li.content?.[0]?.content)}`);
        });
        lines.push('');
      } else if (n.type === 'blockquote') {
        lines.push(`> ${collectTextFromNode(n)}`, '');
      } else if (n.type === 'codeBlock') {
        lines.push('```', collectTextFromNode(n), '```', '');
      } else if (n.type === 'horizontalRule') {
        lines.push('---', '');
      } else if (n.type === 'pageBreak') {
        lines.push('<!-- pagebreak -->', '');
      } else if (n.type === 'table') {
        (n.content || []).forEach((row, rIdx) => {
          const cells = (row.content || []).map((c) => collectTextFromNode(c).replace(/\|/g, '\\|'));
          lines.push(`| ${cells.join(' | ')} |`);
          if (rIdx === 0) lines.push(`| ${cells.map(() => '---').join(' | ')} |`);
        });
        lines.push('');
      }
    }
  };

  walk(doc.content);
  return lines.join('\n');
}

function mapDocxAlign(align?: unknown) {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.BOTH;
  return AlignmentType.LEFT;
}

export async function exportToDocxBlob(
  doc: TiptapNode,
  title: string,
  pageSettings: PageSettings
): Promise<Blob> {
  const mmToTwip = (mm: number) => Math.round(mm * 56.6929);
  const dims = PAGE_DIMENSIONS_MM[pageSettings.pageSize] || PAGE_DIMENSIONS_MM.A4;

  const buildRuns = (nodes?: TiptapNode[]): Array<TextRun | ExternalHyperlink> => {
    const runs: Array<TextRun | ExternalHyperlink> = [];
    for (const n of nodes || []) {
      if (n.type === 'hardBreak') {
        runs.push(new TextRun({ break: 1 }));
        continue;
      }
      if (!n.text) continue;
      const marks = n.marks || [];
      const textStyle = marks.find((m) => m.type === 'textStyle')?.attrs;
      const highlight = marks.find((m) => m.type === 'highlight');
      const linkMark = marks.find((m) => m.type === 'link');
      const colorHex = typeof textStyle?.color === 'string' && textStyle.color.startsWith('#') ? textStyle.color.slice(1) : undefined;
      const fontSizePt = typeof textStyle?.fontSize === 'string' ? parseInt(textStyle.fontSize, 10) : undefined;

      const tr = new TextRun({
        text: n.text,
        bold: marks.some((m) => m.type === 'bold'),
        italics: marks.some((m) => m.type === 'italic'),
        underline: marks.some((m) => m.type === 'underline') ? {} : undefined,
        strike: marks.some((m) => m.type === 'strike'),
        subScript: marks.some((m) => m.type === 'subscript'),
        superScript: marks.some((m) => m.type === 'superscript'),
        color: colorHex,
        font: typeof textStyle?.fontFamily === 'string' ? textStyle.fontFamily.replace(/["']/g, '').split(',')[0] : undefined,
        size: fontSizePt && Number.isFinite(fontSizePt) ? fontSizePt * 2 : undefined,
        shading: highlight ? { type: ShadingType.SOLID, color: 'FEF08A', fill: 'FEF08A' } : undefined
      });

      if (linkMark?.attrs?.href) {
        runs.push(
          new ExternalHyperlink({
            link: String(linkMark.attrs.href),
            children: [tr]
          })
        );
      } else {
        runs.push(tr);
      }
    }
    return runs;
  };

  const children: Array<Paragraph | DocxTable> = [];

  for (const n of doc.content || []) {
    if (n.type === 'heading') {
      const lvl = Number(n.attrs?.level || 1);
      const heading = lvl === 1 ? HeadingLevel.HEADING_1 : lvl === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      children.push(
        new Paragraph({
          heading,
          alignment: mapDocxAlign(n.attrs?.textAlign),
          children: buildRuns(n.content)
        })
      );
    } else if (n.type === 'paragraph') {
      children.push(
        new Paragraph({
          alignment: mapDocxAlign(n.attrs?.textAlign),
          children: buildRuns(n.content)
        })
      );
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      const isBullet = n.type === 'bulletList';
      for (const li of n.content || []) {
        const paraNode = li.content?.[0];
        children.push(
          new Paragraph({
            bullet: isBullet ? { level: 0 } : undefined,
            numbering: !isBullet ? { reference: 'zunme-ordered-list', level: 0 } : undefined,
            children: buildRuns(paraNode?.content)
          })
        );
      }
    } else if (n.type === 'blockquote') {
      children.push(
        new Paragraph({
          indent: { left: 720 },
          children: [new TextRun({ text: collectTextFromNode(n), italics: true })]
        })
      );
    } else if (n.type === 'codeBlock') {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: collectTextFromNode(n), font: 'Courier New', size: 20 })]
        })
      );
    } else if (n.type === 'pageBreak') {
      children.push(new Paragraph({ children: [new DocxPageBreak()] }));
    } else if (n.type === 'image' && typeof n.attrs?.src === 'string') {
      const img = await resolveImageBytes(n.attrs.src);
      if (img) {
        const rawW = typeof n.attrs?.width === 'string' ? n.attrs.width : '420px';
        const pxW = rawW.endsWith('%')
          ? Math.round((parseInt(rawW, 10) || 100) * 4.5)
          : Math.max(48, Math.min(560, parseInt(rawW, 10) || 420));
        const rawH = typeof n.attrs?.height === 'string' ? parseInt(n.attrs.height, 10) : 0;
        const pxH = rawH > 0 ? Math.max(36, Math.min(700, rawH)) : Math.round(pxW * 0.62);
        const imgRun = new ImageRun({
          data: img.bytes,
          type: img.ext,
          transformation: { width: pxW, height: pxH }
        });
        const imgHref = typeof n.attrs?.href === 'string' ? n.attrs.href : '';
        children.push(
          new Paragraph({
            alignment: mapDocxAlign(n.attrs?.align),
            children: imgHref
              ? [new ExternalHyperlink({ link: imgHref, children: [imgRun] })]
              : [imgRun]
          })
        );
      }
    } else if (n.type === 'table') {
      const rows = (n.content || []).map(
        (row) =>
          new DocxTableRow({
            children: (row.content || []).map(
              (cell) =>
                new DocxTableCell({
                  children: (cell.content || []).map(
                    (cp) => new Paragraph({ children: buildRuns(cp.content) })
                  )
                })
            )
          })
      );
      if (rows.length > 0) {
        children.push(new DocxTable({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
      }
    }
  }

  const headerText = formatHeaderFooterText(pageSettings.headerText, {
    title,
    author: pageSettings.author,
    page: 1,
    pages: 1
  });
  const footerText = formatHeaderFooterText(pageSettings.footerText, {
    title,
    author: pageSettings.author,
    page: 1,
    pages: 1
  });

  const docxDoc = new Document({
    title,
    creator: pageSettings.author,
    numbering: {
      config: [
        {
          reference: 'zunme-ordered-list',
          levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: AlignmentType.START }]
        }
      ]
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: mmToTwip(dims.widthMm),
              height: mmToTwip(dims.heightMm),
              orientation:
                pageSettings.orientation === 'landscape'
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT
            },
            margin: {
              top: mmToTwip(pageSettings.margins.top),
              right: mmToTwip(pageSettings.margins.right),
              bottom: mmToTwip(pageSettings.margins.bottom),
              left: mmToTwip(pageSettings.margins.left)
            }
          }
        },
        headers: pageSettings.headerEnabled
          ? {
              default: new Header({
                children: [new Paragraph({ alignment: mapDocxAlign(pageSettings.headerAlign), children: [new TextRun(headerText)] })]
              })
            }
          : undefined,
        footers:
          pageSettings.footerEnabled || pageSettings.showPageNumbers
            ? {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment: mapDocxAlign(pageSettings.footerAlign),
                      children: [
                        ...(pageSettings.footerEnabled
                          ? [new TextRun(footerText + (pageSettings.showPageNumbers ? '   Page ' : ''))]
                          : pageSettings.showPageNumbers
                          ? [new TextRun('Page ')]
                          : []),
                        ...(pageSettings.showPageNumbers
                          ? [
                              new TextRun({ children: [PageNumber.CURRENT] }),
                              new TextRun(' of '),
                              new TextRun({ children: [PageNumber.TOTAL_PAGES] })
                            ]
                          : [])
                      ]
                    })
                  ]
                })
              }
            : undefined,
        children
      }
    ]
  });

  return Packer.toBlob(docxDoc);
}

export async function exportToOdtBlob(
  doc: TiptapNode,
  title: string,
  pageSettings: PageSettings
): Promise<Blob> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });

  const dims = PAGE_DIMENSIONS_MM[pageSettings.pageSize] || PAGE_DIMENSIONS_MM.A4;
  const pageW = pageSettings.orientation === 'landscape' ? dims.heightMm : dims.widthMm;
  const pageH = pageSettings.orientation === 'landscape' ? dims.widthMm : dims.heightMm;

  const manifestEntries: string[] = [
    '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>',
    '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>',
    '<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>'
  ];

  let picCounter = 0;
  const dynamicTextStyles = new Map<string, string>();

  const registerColorStyle = (prefix: 'T_COL' | 'T_BG', prop: 'fo:color' | 'fo:background-color', hex: string): string => {
    const safeHex = hex.replace(/[^#0-9a-fA-F]/g, '').toLowerCase();
    const styleName = `${prefix}_${safeHex.replace('#', '')}`;
    if (!dynamicTextStyles.has(styleName)) {
      dynamicTextStyles.set(
        styleName,
        `<style:style style:name="${styleName}" style:family="text"><style:text-properties ${prop}="${safeHex}"/></style:style>`
      );
    }
    return styleName;
  };

  const renderInlineXml = (nodes?: TiptapNode[]): string => {
    let out = '';
    for (const n of nodes || []) {
      if (n.type === 'hardBreak') {
        out += '<text:line-break/>';
        continue;
      }
      if (!n.text) continue;
      let chunk = escapeXml(n.text);
      const marks = n.marks || [];
      const textStyle = marks.find((m) => m.type === 'textStyle')?.attrs;
      const highlight = marks.find((m) => m.type === 'highlight')?.attrs;
      if (typeof textStyle?.color === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(textStyle.color)) {
        const sName = registerColorStyle('T_COL', 'fo:color', textStyle.color);
        chunk = `<text:span text:style-name="${sName}">${chunk}</text:span>`;
      }
      if (typeof highlight?.color === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(highlight.color)) {
        const sName = registerColorStyle('T_BG', 'fo:background-color', highlight.color);
        chunk = `<text:span text:style-name="${sName}">${chunk}</text:span>`;
      }
      if (marks.some((m) => m.type === 'bold')) chunk = `<text:span text:style-name="T_BOLD">${chunk}</text:span>`;
      if (marks.some((m) => m.type === 'italic')) chunk = `<text:span text:style-name="T_ITALIC">${chunk}</text:span>`;
      if (marks.some((m) => m.type === 'underline')) chunk = `<text:span text:style-name="T_UNDERLINE">${chunk}</text:span>`;
      const link = marks.find((m) => m.type === 'link');
      if (link?.attrs?.href) {
        chunk = `<text:a xlink:type="simple" xlink:href="${escapeXml(String(link.attrs.href))}">${chunk}</text:a>`;
      }
      out += chunk;
    }
    return out;
  };

  const bodyParts: string[] = [];
  for (const n of doc.content || []) {
    if (n.type === 'heading') {
      const lvl = Math.max(1, Math.min(3, Number(n.attrs?.level || 1)));
      bodyParts.push(`<text:h text:outline-level="${lvl}">${renderInlineXml(n.content)}</text:h>`);
    } else if (n.type === 'paragraph') {
      bodyParts.push(`<text:p>${renderInlineXml(n.content)}</text:p>`);
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      const items = (n.content || [])
        .map((li) => `<text:list-item><text:p>${renderInlineXml(li.content?.[0]?.content)}</text:p></text:list-item>`)
        .join('');
      bodyParts.push(`<text:list>${items}</text:list>`);
    } else if (n.type === 'blockquote' || n.type === 'codeBlock') {
      bodyParts.push(`<text:p>${escapeXml(collectTextFromNode(n))}</text:p>`);
    } else if (n.type === 'pageBreak') {
      bodyParts.push('<text:p text:style-name="P_PAGE_BREAK"/>');
    } else if (n.type === 'image' && typeof n.attrs?.src === 'string') {
      const img = await resolveImageBytes(n.attrs.src);
      if (img) {
        picCounter += 1;
        const picPath = `Pictures/image_${picCounter}.${img.ext}`;
        zip.file(picPath, img.bytes);
        manifestEntries.push(`<manifest:file-entry manifest:full-path="${picPath}" manifest:media-type="${img.mime}"/>`);
        const rawW = typeof n.attrs?.width === 'string' ? n.attrs.width : '420px';
        const pxW = rawW.endsWith('%')
          ? Math.round((parseInt(rawW, 10) || 100) * 4.5)
          : Math.max(48, Math.min(560, parseInt(rawW, 10) || 420));
        const rawH = typeof n.attrs?.height === 'string' ? parseInt(n.attrs.height, 10) : 0;
        const pxH = rawH > 0 ? Math.max(36, Math.min(700, rawH)) : Math.round(pxW * 0.62);
        const wCm = ((pxW * 2.54) / 96).toFixed(2);
        const hCm = ((pxH * 2.54) / 96).toFixed(2);
        const frameXml = `<draw:frame draw:name="Image${picCounter}" svg:width="${wCm}cm" svg:height="${hCm}cm"><draw:image xlink:href="${picPath}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>`;
        const imgHref = typeof n.attrs?.href === 'string' ? n.attrs.href : '';
        const wrapped = imgHref
          ? `<draw:a xlink:type="simple" xlink:href="${escapeXml(imgHref)}">${frameXml}</draw:a>`
          : frameXml;
        bodyParts.push(`<text:p>${wrapped}</text:p>`);
      }
    } else if (n.type === 'table') {
      const rowsXml = (n.content || [])
        .map((row) => {
          const cellsXml = (row.content || [])
            .map((cell) => `<table:table-cell><text:p>${escapeXml(collectTextFromNode(cell))}</text:p></table:table-cell>`)
            .join('');
          return `<table:table-row>${cellsXml}</table:table-row>`;
        })
        .join('');
      bodyParts.push(`<table:table>${rowsXml}</table:table>`);
    }
  }

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="T_BOLD" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
    <style:style style:name="T_ITALIC" style:family="text"><style:text-properties fo:font-style="italic"/></style:style>
    <style:style style:name="T_UNDERLINE" style:family="text"><style:text-properties style:text-underline-style="solid"/></style:style>
    <style:style style:name="P_PAGE_BREAK" style:family="paragraph"><style:paragraph-properties fo:break-after="page"/></style:style>
    ${Array.from(dynamicTextStyles.values()).join('\n    ')}
  </office:automatic-styles>
  <office:body><office:text>${bodyParts.join('')}</office:text></office:body>
</office:document-content>`;

  const headerTxt = pageSettings.headerEnabled
    ? escapeXml(formatHeaderFooterText(pageSettings.headerText, { title, author: pageSettings.author, page: 1, pages: 1 }))
    : '';
  const footerTxt = pageSettings.footerEnabled
    ? escapeXml(formatHeaderFooterText(pageSettings.footerText, { title, author: pageSettings.author, page: 1, pages: 1 }))
    : '';
  const odtPageNumXml = pageSettings.showPageNumbers
    ? `${footerTxt ? ' — ' : ''}Page <text:page-number text:select-page="current"/> of <text:page-count/>`
    : '';

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:automatic-styles>
    <style:page-layout style:name="pm1">
      <style:page-layout-properties fo:page-width="${pageW}mm" fo:page-height="${pageH}mm" fo:margin-top="${pageSettings.margins.top}mm" fo:margin-right="${pageSettings.margins.right}mm" fo:margin-bottom="${pageSettings.margins.bottom}mm" fo:margin-left="${pageSettings.margins.left}mm" style:print-orientation="${pageSettings.orientation}"/>
    </style:page-layout>
    <style:style style:name="P_HDR_ALIGN" style:family="paragraph"><style:paragraph-properties fo:text-align="${pageSettings.headerAlign}"/></style:style>
    <style:style style:name="P_FTR_ALIGN" style:family="paragraph"><style:paragraph-properties fo:text-align="${pageSettings.footerAlign}"/></style:style>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="pm1">
      ${headerTxt ? `<style:header><text:p text:style-name="P_HDR_ALIGN">${headerTxt}</text:p></style:header>` : ''}
      ${pageSettings.footerEnabled || pageSettings.showPageNumbers ? `<style:footer><text:p text:style-name="P_FTR_ALIGN">${footerTxt}${odtPageNumXml}</text:p></style:footer>` : ''}
    </style:master-page>
  </office:master-styles>
</office:document-styles>`;

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  ${manifestEntries.join('\n  ')}
</manifest:manifest>`;

  zip.file('content.xml', contentXml);
  zip.file('styles.xml', stylesXml);
  zip.file('META-INF/manifest.xml', manifestXml);

  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.text' });
}

export async function exportToPdfBlob(
  doc: TiptapNode,
  title: string,
  pageSettings: PageSettings
): Promise<Blob> {
  const formatMap: Record<string, string> = {
    A4: 'a4',
    A3: 'a3',
    A5: 'a5',
    Letter: 'letter',
    Legal: 'legal'
  };
  const pdf = new jsPDF({
    orientation: pageSettings.orientation,
    unit: 'mm',
    format: formatMap[pageSettings.pageSize] || 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const maxW = Math.max(40, pageWidth - pageSettings.margins.left - pageSettings.margins.right);
  let y = pageSettings.margins.top;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - pageSettings.margins.bottom) {
      pdf.addPage();
      y = pageSettings.margins.top;
    }
  };

  const parseHexRgb = (hex?: unknown): [number, number, number] => {
    if (typeof hex !== 'string') return [17, 22, 37];
    const m = hex.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!m) return [17, 22, 37];
    let raw = m[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
  };

  const renderPdfInlineParagraph = (
    nodes: TiptapNode[] | undefined,
    startX: number,
    availW: number,
    fontSize: number,
    lineHeightMm: number,
    baseStyle: 'normal' | 'bold' | 'italic' = 'normal'
  ) => {
    if (!nodes || nodes.length === 0) return;
    pdf.setFontSize(fontSize);
    let cursorX = startX;
    ensureSpace(lineHeightMm);

    const drawSegment = (text: string, colorRgb: [number, number, number], fontStyle: string, linkHref?: string) => {
      pdf.setFont('helvetica', fontStyle);
      pdf.setTextColor(colorRgb[0], colorRgb[1], colorRgb[2]);
      const tokens = text.split(/(\s+)/);
      for (const tok of tokens) {
        if (!tok) continue;
        const w = pdf.getTextWidth(tok);
        if (cursorX > startX && cursorX + w > startX + availW && tok.trim()) {
          y += lineHeightMm;
          ensureSpace(lineHeightMm);
          cursorX = startX;
        }
        if (cursorX === startX && !tok.trim()) continue;
        pdf.text(tok, cursorX, y);
        if (linkHref && tok.trim()) {
          pdf.link(cursorX, y - lineHeightMm * 0.75, w, lineHeightMm, { url: linkHref });
        }
        cursorX += w;
      }
    };

    for (const child of nodes) {
      if (child.type === 'hardBreak') {
        y += lineHeightMm;
        ensureSpace(lineHeightMm);
        cursorX = startX;
        continue;
      }
      if (!child.text) continue;
      const marks = child.marks || [];
      const isBold = baseStyle === 'bold' || marks.some((m) => m.type === 'bold');
      const isItalic = baseStyle === 'italic' || marks.some((m) => m.type === 'italic');
      const styleStr = isBold && isItalic ? 'bolditalic' : isBold ? 'bold' : isItalic ? 'italic' : 'normal';
      const colorAttr = marks.find((m) => m.type === 'textStyle')?.attrs?.color;
      const linkHref = marks.find((m) => m.type === 'link')?.attrs?.href;
      const effectiveRgb: [number, number, number] =
        typeof colorAttr === 'string' ? parseHexRgb(colorAttr) : linkHref ? [110, 86, 207] : [17, 22, 37];
      drawSegment(child.text, effectiveRgb, styleStr, typeof linkHref === 'string' ? linkHref : undefined);
    }

    pdf.setTextColor(17, 22, 37);
    pdf.setFont('helvetica', 'normal');
    y += lineHeightMm + 3;
  };

  for (const n of doc.content || []) {
    if (n.type === 'pageBreak') {
      pdf.addPage();
      y = pageSettings.margins.top;
      continue;
    }
    if (n.type === 'image' && typeof n.attrs?.src === 'string') {
      const img = await resolveImageBytes(n.attrs.src);
      if (img) {
        const rawW = typeof n.attrs?.width === 'string' ? n.attrs.width : '380px';
        const pxW = rawW.endsWith('%')
          ? ((parseInt(rawW, 10) || 100) / 100) * (maxW * (96 / 25.4))
          : Math.max(48, Math.min(680, parseInt(rawW, 10) || 380));
        const rawH = typeof n.attrs?.height === 'string' ? parseInt(n.attrs.height, 10) : 0;
        const pxH = rawH > 0 ? Math.max(36, Math.min(900, rawH)) : Math.round(pxW * 0.62);
        const drawW = Math.min(maxW, Math.max(12, (pxW * 25.4) / 96));
        const drawH = Math.min(pageHeight - pageSettings.margins.top - pageSettings.margins.bottom - 10, Math.max(10, (pxH * 25.4) / 96));
        ensureSpace(drawH + 6);
        const imgFmt = img.ext === 'jpg' ? 'JPEG' : 'PNG';
        pdf.addImage(img.bytes, imgFmt, pageSettings.margins.left, y, drawW, drawH);
        if (typeof n.attrs?.href === 'string' && n.attrs.href) {
          pdf.link(pageSettings.margins.left, y, drawW, drawH, { url: n.attrs.href });
        }
        y += drawH + 6;
      }
      continue;
    }

    if (n.type === 'heading') {
      const lvl = Number(n.attrs?.level || 1);
      const fontSize = lvl === 1 ? 18 : lvl === 2 ? 14 : 12;
      renderPdfInlineParagraph(n.content, pageSettings.margins.left, maxW, fontSize, fontSize * 0.45, 'bold');
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      (n.content || []).forEach((li, idx) => {
        const prefix = n.type === 'bulletList' ? '• ' : `${idx + 1}. `;
        const para = li.content?.[0];
        if (para?.content && para.content.length > 0) {
          renderPdfInlineParagraph([{ type: 'text', text: prefix }, ...para.content], pageSettings.margins.left + 3, maxW - 3, 11, 5, 'normal');
        } else {
          const lines = pdf.splitTextToSize(prefix + collectTextFromNode(li), maxW) as string[];
          ensureSpace(lines.length * 5 + 2);
          pdf.text(lines, pageSettings.margins.left + 3, y);
          y += lines.length * 5 + 2;
        }
      });
      y += 2;
    } else if (n.type === 'table') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      for (const row of n.content || []) {
        const rowText = (row.content || []).map((c) => collectTextFromNode(c)).join(' | ');
        const lines = pdf.splitTextToSize(rowText, maxW) as string[];
        ensureSpace(lines.length * 5 + 3);
        pdf.text(lines, pageSettings.margins.left, y);
        y += lines.length * 5 + 3;
      }
      y += 2;
    } else {
      const text = collectTextFromNode(n);
      if (!text.trim()) {
        y += 4;
        continue;
      }
      if (n.content && n.content.length > 0) {
        renderPdfInlineParagraph(
          n.content,
          pageSettings.margins.left,
          maxW,
          11,
          5,
          n.type === 'blockquote' ? 'italic' : 'normal'
        );
      } else {
        pdf.setFont('helvetica', n.type === 'blockquote' ? 'italic' : 'normal');
        pdf.setFontSize(11);
        const lines = pdf.splitTextToSize(text, maxW) as string[];
        ensureSpace(lines.length * 5 + 3);
        pdf.text(lines, pageSettings.margins.left, y);
        y += lines.length * 5 + 3;
      }
    }
  }

  // Stamp Headers & Footers on every PDF page with alignment & page numbers
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    if (pageSettings.headerEnabled) {
      const hTxt = formatHeaderFooterText(pageSettings.headerText, {
        title,
        author: pageSettings.author,
        page: p,
        pages: totalPages
      });
      const hY = Math.max(8, pageSettings.margins.top - 6);
      const hX =
        pageSettings.headerAlign === 'center'
          ? pageWidth / 2
          : pageSettings.headerAlign === 'right'
          ? pageWidth - pageSettings.margins.right
          : pageSettings.margins.left;
      pdf.text(hTxt, hX, hY, { align: pageSettings.headerAlign });
    }
    if (pageSettings.footerEnabled || pageSettings.showPageNumbers) {
      const fTxt = pageSettings.footerEnabled
        ? formatHeaderFooterText(pageSettings.footerText, {
            title,
            author: pageSettings.author,
            page: p,
            pages: totalPages
          })
        : '';
      const fY = pageHeight - Math.max(8, pageSettings.margins.bottom - 6);
      const pageLabel = pageSettings.showPageNumbers ? `Page ${p} of ${totalPages}` : '';
      if (pageSettings.footerAlign === 'right') {
        const combined = pageLabel ? (fTxt ? `${fTxt}   ${pageLabel}` : pageLabel) : fTxt;
        if (combined) pdf.text(combined, pageWidth - pageSettings.margins.right, fY, { align: 'right' });
      } else if (pageSettings.footerAlign === 'center') {
        if (fTxt) pdf.text(fTxt, pageWidth / 2, fY, { align: 'center' });
        if (pageLabel) pdf.text(pageLabel, pageWidth - pageSettings.margins.right, fY, { align: 'right' });
      } else {
        if (fTxt) pdf.text(fTxt, pageSettings.margins.left, fY, { align: 'left' });
        if (pageLabel) pdf.text(pageLabel, pageWidth - pageSettings.margins.right, fY, { align: 'right' });
      }
    }
    pdf.setTextColor(17, 22, 37);
  }

  return pdf.output('blob');
}

export function exportToHtmlBlob(contentHtml: string, title: string, pageSettings: PageSettings): Blob {
  const safeBody = sanitizeImportedHtml(contentHtml);
  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; max-width: 820px; margin: ${pageSettings.margins.top}mm auto; padding: 0 ${pageSettings.margins.right}mm; color: #111625; line-height: 1.65; }
    table { border-collapse: collapse; width: 100%; margin: 14px 0; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; }
    blockquote { border-left: 3px solid #6E56CF; padding-left: 14px; color: #475569; font-style: italic; }
  </style>
</head>
<body>
${safeBody}
</body>
</html>`;
  return new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
