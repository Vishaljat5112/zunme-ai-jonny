import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view';
import { RegionAlign, formatHeaderFooterText } from './pageLayout';

export interface PaginationBreak {
  pos: number;
  pageNum: number;
  fillerPx: number;
}

export interface PaginationRuntimeConfig {
  enabled: boolean;
  pageHeightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  headerEnabled: boolean;
  footerEnabled: boolean;
  headerText: string;
  footerText: string;
  docTitle: string;
  docAuthor: string;
  headerAlign: RegionAlign;
  footerAlign: RegionAlign;
  showPageNumbers: boolean;
  onPaginationChange?: (info: {
    totalPages: number;
    lastPageFillerPx: number;
    breaks: PaginationBreak[];
  }) => void;
}

export const HEADER_BOX_PX = 34;
export const FOOTER_BOX_PX = 34;
export const PAGE_GAP_PX = 24;

export const paginationPluginKey = new PluginKey<PaginationState>('wpPagination');

interface PaginationState {
  breaks: PaginationBreak[];
  totalPages: number;
  lastPageFillerPx: number;
  signature: string;
}

function buildBreakWidget(
  brk: PaginationBreak,
  totalPages: number,
  cfg: PaginationRuntimeConfig
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'wp-pagination-break wp-no-print';
  wrapper.contentEditable = 'false';
  wrapper.setAttribute('data-page-break-after', String(brk.pageNum));
  wrapper.style.marginLeft = `-${cfg.marginLeftPx}px`;
  wrapper.style.marginRight = `-${cfg.marginRightPx}px`;

  // 1. Remaining whitespace on the current page
  const filler = document.createElement('div');
  filler.className = 'wp-pg-filler';
  filler.style.height = `${Math.max(0, Math.round(brk.fillerPx))}px`;
  wrapper.appendChild(filler);

  // 2. Current page footer / page numbers + bottom margin
  const showFooterRegion = cfg.footerEnabled || cfg.showPageNumbers;
  const footerBoxPx = showFooterRegion ? FOOTER_BOX_PX : 0;
  const bottomArea = document.createElement('div');
  bottomArea.className = 'wp-pg-bottom-area';
  bottomArea.style.height = `${cfg.marginBottomPx + footerBoxPx}px`;
  bottomArea.style.paddingLeft = `${cfg.marginLeftPx}px`;
  bottomArea.style.paddingRight = `${cfg.marginRightPx}px`;
  bottomArea.style.paddingBottom = `${cfg.marginBottomPx}px`;

  if (showFooterRegion) {
    const footerEl = document.createElement('div');
    footerEl.className = 'wp-footer-region wp-pg-footer';
    footerEl.setAttribute('data-align', cfg.footerAlign);
    footerEl.style.textAlign = cfg.footerAlign;

    const resolvedFooter = cfg.footerEnabled
      ? formatHeaderFooterText(cfg.footerText, {
          title: cfg.docTitle,
          author: cfg.docAuthor,
          page: brk.pageNum,
          pages: totalPages
        })
      : '';

    if (cfg.footerAlign === 'center') {
      const leftSpacer = document.createElement('span');
      leftSpacer.className = 'wp-footer-spacer';
      footerEl.appendChild(leftSpacer);
    }

    const textSpan = document.createElement('span');
    textSpan.className = 'wp-footer-text';
    textSpan.textContent = resolvedFooter;
    footerEl.appendChild(textSpan);

    if (cfg.showPageNumbers) {
      const numSpan = document.createElement('span');
      numSpan.className = 'wp-page-number';
      numSpan.textContent = `Page ${brk.pageNum} of ${totalPages}`;
      footerEl.appendChild(numSpan);
    }
    bottomArea.appendChild(footerEl);
  }
  wrapper.appendChild(bottomArea);

  // 3. Visible inter-page gap
  const gap = document.createElement('div');
  gap.className = 'wp-pg-gap';
  gap.style.height = `${PAGE_GAP_PX}px`;
  wrapper.appendChild(gap);

  // 4. Next page top margin + header
  const headerBoxPx = cfg.headerEnabled ? HEADER_BOX_PX : 0;
  const topArea = document.createElement('div');
  topArea.className = 'wp-pg-top-area';
  topArea.style.height = `${cfg.marginTopPx + headerBoxPx}px`;
  topArea.style.paddingLeft = `${cfg.marginLeftPx}px`;
  topArea.style.paddingRight = `${cfg.marginRightPx}px`;
  topArea.style.paddingTop = `${cfg.marginTopPx}px`;

  if (cfg.headerEnabled) {
    const headerEl = document.createElement('div');
    headerEl.className = 'wp-header-region wp-pg-header';
    headerEl.setAttribute('data-align', cfg.headerAlign);
    headerEl.style.textAlign = cfg.headerAlign;
    headerEl.textContent = formatHeaderFooterText(cfg.headerText, {
      title: cfg.docTitle,
      author: cfg.docAuthor,
      page: brk.pageNum + 1,
      pages: totalPages
    });
    topArea.appendChild(headerEl);
  }
  wrapper.appendChild(topArea);

  return wrapper;
}

export function measurePagination(
  view: EditorView,
  cfg: PaginationRuntimeConfig
): PaginationState {
  if (!cfg.enabled) {
    return { breaks: [], totalPages: 1, lastPageFillerPx: 0, signature: 'disabled' };
  }

  const headerBoxPx = cfg.headerEnabled ? HEADER_BOX_PX : 0;
  const footerBoxPx = cfg.footerEnabled || cfg.showPageNumbers ? FOOTER_BOX_PX : 0;
  const bodyCapacityPx = Math.max(
    140,
    cfg.pageHeightPx - cfg.marginTopPx - cfg.marginBottomPx - headerBoxPx - footerBoxPx
  );

  const breaks: PaginationBreak[] = [];
  let pageNum = 1;
  let usedOnPage = 0;
  let prevMarginBottom = 0;

  const doc = view.state.doc;
  const childCount = doc.childCount;
  let childIdx = 0;

  doc.forEach((node, offset) => {
    const isLastChild = childIdx === childCount - 1;
    childIdx += 1;

    if (node.type.name === 'pageBreak') {
      const fillerPx = Math.max(0, bodyCapacityPx - usedOnPage);
      if (!isLastChild) {
        breaks.push({
          pos: offset + node.nodeSize,
          pageNum,
          fillerPx
        });
        pageNum += 1;
        usedOnPage = 0;
        prevMarginBottom = 0;
      } else {
        // Explicit page break at the end of the document still creates the next page
        breaks.push({
          pos: offset + node.nodeSize,
          pageNum,
          fillerPx
        });
        pageNum += 1;
        usedOnPage = 0;
        prevMarginBottom = 0;
      }
      return;
    }

    const domNode = view.nodeDOM(offset);
    if (!(domNode instanceof HTMLElement)) return;

    const cs = window.getComputedStyle(domNode);
    const mt = parseFloat(cs.marginTop || '0') || 0;
    const mb = parseFloat(cs.marginBottom || '0') || 0;
    const collapsedTop = usedOnPage === 0 ? 0 : Math.max(prevMarginBottom, mt);
    const nodeHeight = domNode.offsetHeight || 0;
    const needed = collapsedTop + nodeHeight;

    if (usedOnPage > 0 && usedOnPage + needed > bodyCapacityPx) {
      const fillerPx = Math.max(0, bodyCapacityPx - usedOnPage);
      breaks.push({
        pos: offset,
        pageNum,
        fillerPx
      });
      pageNum += 1;
      usedOnPage = nodeHeight;
      prevMarginBottom = mb;

      // If a single block itself spans multiple pages, account for additional pages
      while (usedOnPage > bodyCapacityPx) {
        usedOnPage -= bodyCapacityPx;
        pageNum += 1;
      }
    } else {
      usedOnPage += needed;
      prevMarginBottom = mb;
      while (usedOnPage > bodyCapacityPx) {
        usedOnPage -= bodyCapacityPx;
        pageNum += 1;
      }
    }
  });

  const lastPageFillerPx = Math.max(0, Math.round(bodyCapacityPx - usedOnPage));
  const totalPages = Math.max(1, pageNum);
  const signature = `${totalPages}|${lastPageFillerPx}|${cfg.headerEnabled}|${cfg.footerEnabled}|${cfg.showPageNumbers}|${cfg.headerText}|${cfg.footerText}|${cfg.docTitle}|${cfg.docAuthor}|${cfg.headerAlign}|${cfg.footerAlign}|${cfg.pageHeightPx}|${cfg.marginTopPx}|${cfg.marginBottomPx}|${cfg.marginLeftPx}|${cfg.marginRightPx}|${breaks
    .map((b) => `${b.pos}:${Math.round(b.fillerPx)}`)
    .join(',')}`;

  return { breaks, totalPages, lastPageFillerPx, signature };
}

export const PaginationExtension = Extension.create<{
  getConfig: () => PaginationRuntimeConfig;
}>({
  name: 'wpPagination',

  addOptions() {
    return {
      getConfig: () => ({
        enabled: false,
        pageHeightPx: 1123,
        marginTopPx: 96,
        marginBottomPx: 96,
        marginLeftPx: 96,
        marginRightPx: 96,
        headerEnabled: true,
        footerEnabled: true,
        headerText: '',
        footerText: '',
        docTitle: '',
        docAuthor: '',
        headerAlign: 'right',
        footerAlign: 'left',
        showPageNumbers: true
      })
    };
  },

  addProseMirrorPlugins() {
    const getConfig = this.options.getConfig;

    return [
      new Plugin<PaginationState>({
        key: paginationPluginKey,

        state: {
          init: () => ({
            breaks: [],
            totalPages: 1,
            lastPageFillerPx: 0,
            signature: ''
          }),
          apply: (tr, prev) => {
            const next = tr.getMeta(paginationPluginKey) as PaginationState | undefined;
            if (next) return next;
            if (tr.getMeta('recalculatePagination')) {
              return { ...prev, signature: '' };
            }
            if (tr.docChanged && prev.breaks.length > 0) {
              // Map break positions smoothly across edits until next rAF measurement
              const mappedBreaks = prev.breaks.map((b) => ({
                ...b,
                pos: tr.mapping.map(b.pos)
              }));
              return { ...prev, breaks: mappedBreaks };
            }
            return prev;
          }
        },

        props: {
          decorations: (state) => {
            const cfg = getConfig();
            if (!cfg.enabled) return DecorationSet.empty;
            const pluginState = paginationPluginKey.getState(state);
            if (!pluginState || pluginState.breaks.length === 0) {
              return DecorationSet.empty;
            }
            const decos = pluginState.breaks.map((brk) =>
              Decoration.widget(
                brk.pos,
                () => buildBreakWidget(brk, pluginState.totalPages, cfg),
                {
                  side: -1,
                  ignoreSelection: true,
                  key: `pg_${brk.pageNum}_${brk.pos}_${Math.round(brk.fillerPx)}_${pluginState.totalPages}_${cfg.headerEnabled}_${cfg.footerEnabled}_${cfg.headerText}_${cfg.footerText}_${cfg.docTitle}_${cfg.docAuthor}_${cfg.headerAlign}_${cfg.footerAlign}_${cfg.showPageNumbers}_${cfg.marginTopPx}_${cfg.marginBottomPx}_${cfg.marginLeftPx}_${cfg.marginRightPx}`
                }
              )
            );
            return DecorationSet.create(state.doc, decos);
          }
        },

        view: (editorView) => {
          let rafId = 0;
          let destroyed = false;

          const scheduleMeasure = () => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              if (destroyed || !editorView.dom.isConnected) return;
              const cfg = getConfig();
              const prev = paginationPluginKey.getState(editorView.state);
              const next = measurePagination(editorView, cfg);
              if (!prev || prev.signature !== next.signature) {
                const tr = editorView.state.tr
                  .setMeta(paginationPluginKey, next)
                  .setMeta('addToHistory', false);
                editorView.dispatch(tr);
                cfg.onPaginationChange?.({
                  totalPages: next.totalPages,
                  lastPageFillerPx: next.lastPageFillerPx,
                  breaks: next.breaks
                });
              }
            });
          };

          // Initial measurement after mount
          scheduleMeasure();

          const ro =
            typeof ResizeObserver !== 'undefined'
              ? new ResizeObserver(() => scheduleMeasure())
              : null;
          ro?.observe(editorView.dom);

          return {
            update: (view, prevState) => {
              const curSig = paginationPluginKey.getState(view.state)?.signature;
              if (view.state.doc !== prevState.doc || curSig === '') {
                scheduleMeasure();
              }
            },
            destroy: () => {
              destroyed = true;
              if (rafId) cancelAnimationFrame(rafId);
              ro?.disconnect();
            }
          };
        }
      })
    ];
  }
});
