import { Extension, Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';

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
      updateImageLayout: (attrs: { width?: string; align?: 'left' | 'center' | 'right' }) => ReturnType;
    };
    pageBreak: {
      insertPageBreak: () => ReturnType;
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
        renderHTML: (attrs) => ({ style: `width: ${attrs.width || '100%'}; height: auto;` })
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
        renderHTML: (attrs) => ({ 'data-align': attrs.align || 'center' })
      }
    };
  },
  addCommands() {
    return {
      ...this.parent?.(),
      updateImageLayout:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes('image', attrs)
    };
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
