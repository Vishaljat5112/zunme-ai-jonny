import { Extension, Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { CellSelection, TableMap } from '@tiptap/pm/tables';
import { NodeSelection } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { AuthenticatedImageView } from './AuthenticatedImageView';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (size: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    paragraphLayout: {
      setLineHeight: (lineHeight: string) => ReturnType;
      setParagraphSpacing: (spacing: string) => ReturnType;
      indent: () => ReturnType;
      outdent: () => ReturnType;
    };
    customImage: {
      updateImageLayout: (attrs: {
        src?: string;
        width?: string;
        height?: string | null;
        align?: 'left' | 'center' | 'right';
        href?: string | null;
      }) => ReturnType;
    };
    pageBreak: {
      insertPageBreak: () => ReturnType;
    };
    customTableOps: {
      selectTableRow: () => ReturnType;
      selectTableColumn: () => ReturnType;
      selectEntireTable: () => ReturnType;
      distributeColumnsEvenly: (tableWidthPx?: number) => ReturnType;
      setTableProperties: (attrs: Record<string, unknown>) => ReturnType;
      setRowHeight: (height: string | null) => ReturnType;
      setColumnWidthPx: (widthPx: number) => ReturnType;
    };
  }
}

export const FontSize = Extension.create({
  name: 'fontSize',
  addOptions() {
    return { types: ['textStyle'] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.fontSize || null,
            renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {})
          }
        }
      }
    ];
  },
  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run()
    };
  }
});

export const ParagraphLayout = Extension.create({
  name: 'paragraphLayout',
  addOptions() {
    return { types: ['paragraph', 'heading'], maxIndent: 6 };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.lineHeight || null,
            renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {})
          },
          paragraphSpacing: {
            default: null,
            parseHTML: (el) => (el as HTMLElement).style.marginBottom || null,
            renderHTML: (attrs) =>
              attrs.paragraphSpacing ? { style: `margin-bottom: ${attrs.paragraphSpacing}` } : {}
          },
          indent: {
            default: 0,
            parseHTML: (el) => {
              const ml = parseInt((el as HTMLElement).style.marginLeft || '0', 10);
              return Number.isFinite(ml) && ml > 0 ? Math.min(6, Math.round(ml / 28)) : 0;
            },
            renderHTML: (attrs) =>
              attrs.indent && Number(attrs.indent) > 0
                ? { style: `margin-left: ${Number(attrs.indent) * 28}px` }
                : {}
          }
        }
      }
    ];
  },
  addCommands() {
    return {
      setLineHeight:
        (lineHeight: string) =>
        ({ commands }) =>
          this.options.types.every((type: string) => commands.updateAttributes(type, { lineHeight })),
      setParagraphSpacing:
        (paragraphSpacing: string) =>
        ({ commands }) =>
          this.options.types.every((type: string) => commands.updateAttributes(type, { paragraphSpacing })),
      indent:
        () =>
        ({ state, tr, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              const cur = Number(node.attrs.indent || 0);
              if (cur < this.options.maxIndent) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur + 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
      outdent:
        () =>
        ({ state, tr, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              const cur = Number(node.attrs.indent || 0);
              if (cur > 0) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur - 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        }
    };
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => this.editor.commands.indent(),
      'Shift-Tab': () => this.editor.commands.outdent()
    };
  }
});

export const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '100%',
        parseHTML: (el) => (el as HTMLElement).style.width || el.getAttribute('width') || '100%',
        renderHTML: () => ({})
      },
      height: {
        default: null,
        parseHTML: (el) => {
          const h = (el as HTMLElement).style.height;
          return h && h !== 'auto' ? h : el.getAttribute('height') || null;
        },
        renderHTML: () => ({})
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
        renderHTML: (attrs) => ({ 'data-align': attrs.align || 'center' })
      },
      href: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute('data-href') || '';
          if (/^(javascript|vbscript|data|file):/i.test(raw.trim())) return null;
          return raw || null;
        },
        renderHTML: (attrs) => (attrs.href ? { 'data-href': attrs.href } : {})
      }
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const attrs = node.attrs || {};
    const w = attrs.width || '100%';
    const h = attrs.height && attrs.height !== 'auto' ? attrs.height : 'auto';
    const style = `width: ${w}; height: ${h};`;
    return ['img', { ...HTMLAttributes, style }];
  },
  addCommands() {
    return {
      ...this.parent?.(),
      updateImageLayout:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes('image', attrs)
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(AuthenticatedImageView);
  }
});

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break="true"]' }, { tag: 'hr[data-page-break="true"]' }];
  },
  renderHTML() {
    return [
      'div',
      { 'data-page-break': 'true', class: 'wp-page-break', contenteditable: 'false' },
      ['span', {}, 'Page Break']
    ];
  },
  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ chain }) =>
          chain().insertContent({ type: this.name }).run()
    };
  },
  addKeyboardShortcuts() {
    return {
      'Mod-Enter': () => this.editor.commands.insertPageBreak()
    };
  }
});

function findTableAncestor($pos: any): { depth: number; pos: number; node: any } | null {
  for (let d = $pos.depth; d > 0; d--) {
    const n = $pos.node(d);
    if (n.type.name === 'table') {
      return { depth: d, pos: $pos.before(d), node: n };
    }
  }
  return null;
}

export const CustomTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tableWidth: {
        default: '100%',
        parseHTML: (el) => el.getAttribute('data-table-width') || '100%',
        renderHTML: (attrs) => ({ 'data-table-width': attrs.tableWidth || '100%' })
      },
      tableAlign: {
        default: 'left',
        parseHTML: (el) => el.getAttribute('data-table-align') || 'left',
        renderHTML: (attrs) => ({ 'data-table-align': attrs.tableAlign || 'left' })
      },
      cellPadding: {
        default: '8px 10px',
        parseHTML: (el) => el.getAttribute('data-cell-padding') || '8px 10px',
        renderHTML: (attrs) => ({ 'data-cell-padding': attrs.cellPadding || '8px 10px' })
      },
      cellSpacing: {
        default: '0px',
        parseHTML: (el) => el.getAttribute('data-cell-spacing') || '0px',
        renderHTML: (attrs) => ({ 'data-cell-spacing': attrs.cellSpacing || '0px' })
      },
      borderStyle: {
        default: 'solid',
        parseHTML: (el) => el.getAttribute('data-border-style') || 'solid',
        renderHTML: (attrs) => ({ 'data-border-style': attrs.borderStyle || 'solid' })
      },
      borderColor: {
        default: '#CBD5E1',
        parseHTML: (el) => el.getAttribute('data-border-color') || '#CBD5E1',
        renderHTML: (attrs) => ({ 'data-border-color': attrs.borderColor || '#CBD5E1' })
      },
      borderWidth: {
        default: '1px',
        parseHTML: (el) => el.getAttribute('data-border-width') || '1px',
        renderHTML: (attrs) => ({ 'data-border-width': attrs.borderWidth || '1px' })
      }
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const attrs = node.attrs || {};
    const spacing = attrs.cellSpacing || '0px';
    const collapse = spacing === '0px' ? 'collapse' : 'separate';
    const cssVars = [
      `--wp-table-width: ${attrs.tableWidth || '100%'}`,
      `--wp-cell-pad: ${attrs.cellPadding || '8px 10px'}`,
      `--wp-cell-spacing: ${spacing}`,
      `--wp-border-collapse: ${collapse}`,
      `--wp-border-style: ${attrs.borderStyle || 'solid'}`,
      `--wp-border-color: ${attrs.borderColor || '#CBD5E1'}`,
      `--wp-border-width: ${attrs.borderWidth || '1px'}`
    ].join('; ');
    const prevStyle = typeof HTMLAttributes.style === 'string' && HTMLAttributes.style ? `${HTMLAttributes.style}; ` : '';
    return ['table', { ...HTMLAttributes, style: `${prevStyle}${cssVars}` }, ['tbody', 0]];
  },
  addCommands() {
    return {
      ...this.parent?.(),
      setTableProperties:
        (attrs) =>
        ({ state, tr, dispatch }) => {
          const tbl = findTableAncestor(state.selection.$from);
          const targetPos = tbl ? tbl.pos : state.selection instanceof NodeSelection && state.selection.node.type.name === 'table' ? state.selection.from : null;
          const targetNode = tbl ? tbl.node : state.selection instanceof NodeSelection && state.selection.node.type.name === 'table' ? state.selection.node : null;
          if (targetPos === null || !targetNode) return false;
          tr.setNodeMarkup(targetPos, undefined, { ...targetNode.attrs, ...attrs });
          if (dispatch) dispatch(tr);
          return true;
        },
      selectTableRow:
        () =>
        ({ state, tr, dispatch }) => {
          const { $from } = state.selection;
          const tbl = findTableAncestor($from);
          if (!tbl) return false;
          const map = TableMap.get(tbl.node);
          let cellPos = -1;
          for (let d = $from.depth; d > tbl.depth; d--) {
            const n = $from.node(d);
            if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
              cellPos = $from.before(d) - tbl.pos - 1;
              break;
            }
          }
          if (cellPos < 0) return false;
          const rect = map.findCell(cellPos);
          const rowStart = map.positionAt(rect.top, 0, tbl.node) + tbl.pos + 1;
          const rowEnd = map.positionAt(rect.top, map.width - 1, tbl.node) + tbl.pos + 1;
          tr.setSelection(CellSelection.rowSelection(tr.doc.resolve(rowStart), tr.doc.resolve(rowEnd)));
          if (dispatch) dispatch(tr);
          return true;
        },
      selectTableColumn:
        () =>
        ({ state, tr, dispatch }) => {
          const { $from } = state.selection;
          const tbl = findTableAncestor($from);
          if (!tbl) return false;
          const map = TableMap.get(tbl.node);
          let cellPos = -1;
          for (let d = $from.depth; d > tbl.depth; d--) {
            const n = $from.node(d);
            if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
              cellPos = $from.before(d) - tbl.pos - 1;
              break;
            }
          }
          if (cellPos < 0) return false;
          const rect = map.findCell(cellPos);
          const colStart = map.positionAt(0, rect.left, tbl.node) + tbl.pos + 1;
          const colEnd = map.positionAt(map.height - 1, rect.left, tbl.node) + tbl.pos + 1;
          tr.setSelection(CellSelection.colSelection(tr.doc.resolve(colStart), tr.doc.resolve(colEnd)));
          if (dispatch) dispatch(tr);
          return true;
        },
      selectEntireTable:
        () =>
        ({ state, tr, dispatch }) => {
          const tbl = findTableAncestor(state.selection.$from);
          if (!tbl) return false;
          tr.setSelection(NodeSelection.create(tr.doc, tbl.pos));
          if (dispatch) dispatch(tr);
          return true;
        },
      distributeColumnsEvenly:
        (tableWidthPx = 600) =>
        ({ state, tr, dispatch }) => {
          const tbl = findTableAncestor(state.selection.$from);
          if (!tbl) return false;
          const map = TableMap.get(tbl.node);
          const evenWidth = Math.max(50, Math.floor(tableWidthPx / Math.max(1, map.width)));
          const seen = new Set<number>();
          for (let i = 0; i < map.map.length; i++) {
            const cellRelPos = map.map[i];
            if (seen.has(cellRelPos)) continue;
            seen.add(cellRelPos);
            const cellNode = tbl.node.nodeAt(cellRelPos);
            if (!cellNode) continue;
            const colspan = Number(cellNode.attrs.colspan || 1);
            const colwidth = Array.from({ length: colspan }, () => evenWidth);
            tr.setNodeMarkup(tbl.pos + 1 + cellRelPos, undefined, { ...cellNode.attrs, colwidth });
          }
          if (dispatch) dispatch(tr);
          return true;
        },
      setRowHeight:
        (height) =>
        ({ state, tr, dispatch }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d > 0; d--) {
            const n = $from.node(d);
            if (n.type.name === 'tableRow') {
              tr.setNodeMarkup($from.before(d), undefined, { ...n.attrs, rowHeight: height });
              if (dispatch) dispatch(tr);
              return true;
            }
          }
          return false;
        },
      setColumnWidthPx:
        (widthPx) =>
        ({ state, tr, dispatch }) => {
          const { $from } = state.selection;
          const tbl = findTableAncestor($from);
          if (!tbl) return false;
          const map = TableMap.get(tbl.node);
          let cellPos = -1;
          for (let d = $from.depth; d > tbl.depth; d--) {
            const n = $from.node(d);
            if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
              cellPos = $from.before(d) - tbl.pos - 1;
              break;
            }
          }
          if (cellPos < 0) return false;
          const rect = map.findCell(cellPos);
          const clamped = Math.max(40, Math.min(900, Math.round(widthPx)));
          const seen = new Set<number>();
          for (let r = 0; r < map.height; r++) {
            const relPos = map.map[r * map.width + rect.left];
            if (seen.has(relPos)) continue;
            seen.add(relPos);
            const cellNode = tbl.node.nodeAt(relPos);
            if (!cellNode) continue;
            const colspan = Number(cellNode.attrs.colspan || 1);
            const existing = Array.isArray(cellNode.attrs.colwidth) ? [...cellNode.attrs.colwidth] : Array.from({ length: colspan }, () => clamped);
            existing[0] = clamped;
            tr.setNodeMarkup(tbl.pos + 1 + relPos, undefined, { ...cellNode.attrs, colwidth: existing });
          }
          if (dispatch) dispatch(tr);
          return true;
        }
    };
  }
});

export const CustomTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      rowHeight: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.height || null,
        renderHTML: (attrs) => (attrs.rowHeight ? { style: `height: ${attrs.rowHeight}` } : {})
      }
    };
  }
});

function cellExtraAttributes() {
  return {
    backgroundColor: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.backgroundColor || null,
      renderHTML: (attrs: Record<string, any>) =>
        attrs.backgroundColor ? { style: `background-color: ${attrs.backgroundColor}` } : {}
    },
    textAlign: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.textAlign || null,
      renderHTML: (attrs: Record<string, any>) =>
        attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {}
    },
    verticalAlign: {
      default: 'top',
      parseHTML: (el: HTMLElement) => el.style.verticalAlign || 'top',
      renderHTML: (attrs: Record<string, any>) =>
        attrs.verticalAlign && attrs.verticalAlign !== 'top'
          ? { style: `vertical-align: ${attrs.verticalAlign}` }
          : {}
    },
    borderColor: {
      default: null,
      parseHTML: (el: HTMLElement) => el.style.borderColor || null,
      renderHTML: (attrs: Record<string, any>) =>
        attrs.borderColor ? { style: `border-color: ${attrs.borderColor}` } : {}
    }
  };
}

export const CustomTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...cellExtraAttributes()
    };
  }
});

export const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...cellExtraAttributes()
    };
  }
});
