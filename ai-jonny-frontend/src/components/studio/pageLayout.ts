export type PageSizeKey = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal';
export type PageOrientation = 'portrait' | 'landscape';
export type MarginPreset = 'normal' | 'narrow' | 'wide' | 'custom';
export type RegionAlign = 'left' | 'center' | 'right';
export type DocumentViewMode = 'print-layout' | 'web-layout';

export interface PageMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageSettings {
  pageSize: PageSizeKey;
  orientation: PageOrientation;
  marginPreset: MarginPreset;
  margins: PageMarginsMm;
  headerEnabled: boolean;
  footerEnabled: boolean;
  headerText: string;
  footerText: string;
  headerAlign: RegionAlign;
  footerAlign: RegionAlign;
  showPageNumbers: boolean;
  author: string;
  showRuler: boolean;
  viewMode: DocumentViewMode;
  zoom: number;
}

export const PAGE_DIMENSIONS_MM: Record<PageSizeKey, { widthMm: number; heightMm: number; label: string }> = {
  A4: { widthMm: 210, heightMm: 297, label: 'A4 (210 × 297 mm)' },
  A3: { widthMm: 297, heightMm: 420, label: 'A3 (297 × 420 mm)' },
  A5: { widthMm: 148, heightMm: 210, label: 'A5 (148 × 210 mm)' },
  Letter: { widthMm: 215.9, heightMm: 279.4, label: 'Letter (8.5 × 11 in)' },
  Legal: { widthMm: 215.9, heightMm: 355.6, label: 'Legal (8.5 × 14 in)' }
};

export const MARGIN_PRESETS_MM: Record<Exclude<MarginPreset, 'custom'>, PageMarginsMm> = {
  normal: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
  narrow: { top: 12.7, right: 12.7, bottom: 12.7, left: 12.7 },
  wide: { top: 25.4, right: 38.1, bottom: 25.4, left: 38.1 }
};

export const MM_TO_PX = 96 / 25.4;

export function getPagePixelSize(settings: PageSettings): { widthPx: number; heightPx: number; widthMm: number; heightMm: number } {
  const base = PAGE_DIMENSIONS_MM[settings.pageSize] || PAGE_DIMENSIONS_MM.A4;
  const widthMm = settings.orientation === 'landscape' ? base.heightMm : base.widthMm;
  const heightMm = settings.orientation === 'landscape' ? base.widthMm : base.heightMm;
  return {
    widthMm,
    heightMm,
    widthPx: Math.round(widthMm * MM_TO_PX),
    heightPx: Math.round(heightMm * MM_TO_PX)
  };
}

export function createDefaultPageSettings(author = 'Zunme Author'): PageSettings {
  return {
    pageSize: 'A4',
    orientation: 'portrait',
    marginPreset: 'normal',
    margins: { ...MARGIN_PRESETS_MM.normal },
    headerEnabled: true,
    footerEnabled: true,
    headerText: '{title}',
    footerText: '{author} • {date}',
    headerAlign: 'right',
    footerAlign: 'left',
    showPageNumbers: true,
    author,
    showRuler: true,
    viewMode: 'print-layout',
    zoom: 100
  };
}

export function formatHeaderFooterText(
  template: string,
  opts: { title: string; author: string; page: number; pages: number }
): string {
  const today = new Date().toLocaleDateString();
  return template
    .replace(/\{title\}/gi, opts.title || 'Untitled Document')
    .replace(/\{author\}/gi, opts.author || 'Author')
    .replace(/\{date\}/gi, today)
    .replace(/\{page\}/gi, String(opts.page))
    .replace(/\{pages\}/gi, String(opts.pages));
}
