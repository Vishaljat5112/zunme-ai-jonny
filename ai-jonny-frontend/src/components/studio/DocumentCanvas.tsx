import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import { TextSelection, NodeSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import UnderlineExtension from '@tiptap/extension-underline';
import HighlightExtension from '@tiptap/extension-highlight';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import FontFamily from '@tiptap/extension-font-family';
import TextAlign from '@tiptap/extension-text-align';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Link from '@tiptap/extension-link';
import {
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  List,
  ListOrdered,
  Quote,
  Code,
  Highlighter,
  Undo2,
  Redo2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Indent,
  Outdent,
  RemoveFormatting,
  Table as TableIcon,
  Image as ImageIcon,
  Link2,
  Unlink,
  Minus,
  Search,
  Replace,
  Scissors,
  Clipboard,
  Copy,
  CheckSquare,
  Download,
  Printer,
  Sparkles,
  Check,
  Trash2,
  Omega,
  Maximize2,
  Minimize2,
  Eye,
  FilePlus2,
  Ruler,
  X,
  ZoomIn,
  ZoomOut,
  Save,
  FolderOpen,
  FileText,
  AlertTriangle,
  RefreshCw,
  Pencil,
  Move,
  Upload
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { storageService } from '../../services/storageService';
import { SavedLibraryItem } from '../../types';
import {
  importDocumentFile,
  exportToDocxBlob,
  exportToOdtBlob,
  exportToPdfBlob,
  exportToHtmlBlob,
  tiptapJsonToMarkdown,
  triggerBlobDownload,
  TiptapNode
} from './documentConverter';
import { WordProcessorAiPanel } from './WordProcessorAiPanel';
import {
  FontSize,
  ParagraphLayout,
  CustomImage,
  PageBreak,
  CustomTable,
  CustomTableRow,
  CustomTableCell,
  CustomTableHeader
} from './tiptapExtensions';
import {
  PaginationExtension,
  PaginationRuntimeConfig,
  PaginationBreak,
  measurePagination,
  HEADER_BOX_PX,
  FOOTER_BOX_PX
} from './PaginationExtension';
import {
  PageSettings,
  PageSizeKey,
  MarginPreset,
  PAGE_DIMENSIONS_MM,
  MARGIN_PRESETS_MM,
  MM_TO_PX,
  createDefaultPageSettings,
  getPagePixelSize,
  formatHeaderFooterText
} from './pageLayout';
import './StudioStyles.css';

type RibbonTab = 'File' | 'Home' | 'Insert' | 'Layout' | 'Review' | 'AI Tools';
type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'failed';

interface DocumentCanvasProps {
  initialDocumentId?: string;
}

interface StoredWordPayloadV1 {
  version: 1;
  officeSubtype: 'WORD_PROCESSOR';
  title: string;
  tiptapDoc: Record<string, unknown>;
  pageSettings: PageSettings;
}

const FONT_FAMILIES = [
  { label: 'Default (Inter)', value: '' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' }
];

const FONT_SIZES = ['12px', '14px', '15px', '16px', '18px', '20px', '24px', '28px', '32px'];
const SPECIAL_CHARS = ['©', '®', '™', '§', '¶', '•', '—', '±', '×', '÷', '≤', '≥', '≠', '€', '£', '¥', '→', '←', '✓', '★'];

const INITIAL_DOC_CONTENT = `<h1>The Next Era of AI Workspaces: Autonomous Multi-Turn Execution</h1>

<p>In 2026, the paradigm of modern knowledge work has fundamentally shifted. Standalone chat interfaces and isolated document silos are being actively abandoned in favor of connected, autonomous AI execution environments.</p>

<h2>1. Why Isolated Chatbots Fail</h2>
<p>Traditional large language models suffer from a fatal friction point: <strong>context loss</strong>. You copy research from a browser, paste it into a prompt, generate half-baked copy, and paste it back into your CMS or CRM. Each handover degrades informational fidelity and introduces latency.</p>

<blockquote>"True productivity is not faster typing. True productivity is eliminating the translation tax between discovery, drafting, and deployment."</blockquote>

<h2>2. The Three Pillars of Zunme AI</h2>
<ul>
  <li><strong>Real-time Grounding:</strong> Dynamic web verification ensuring zero hallucination on fast-moving domain entities.</li>
  <li><strong>Multi-Modal Studios:</strong> Unified generation for text, cinematic image diffusion, and structured video scene breakdowns.</li>
  <li><strong>Central Knowledge Warehouse:</strong> Your team's prompt chains, blueprints, and library assets indexed in one secure space.</li>
</ul>

<h3>Technical Architecture Preview</h3>
<pre><code>// Example Zunme AI Agent Invocation Pipeline
const pipeline = new ZunmePipeline({
  grounding: 'realtime-web',
  model: 'zunme-omni-4',
  destination: 'ai-warehouse'
});
await pipeline.execute({ entity: 'SaaS Market 2026' });</code></pre>

<p>By treating research as a first-class continuous data stream, creators and enterprise teams can produce higher-quality output in a fraction of the time.</p>`;

export const DocumentCanvas: React.FC<DocumentCanvasProps> = ({ initialDocumentId }) => {
  const { user, showToast, refreshLibrary } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<RibbonTab>('Home');
  const [, setSelectionTick] = useState(0);
  const [contentHtml, setContentHtml] = useState<string>(INITIAL_DOC_CONTENT);
  const [contentText, setContentText] = useState<string>('');
  const [documentTitle, setDocumentTitle] = useState('Autonomous AI Execution Guidebook');
  const [isCopied, setIsCopied] = useState(false);

  // Step 4: Persistence, Auto-Save, Recovery & Document Management State
  const [activeDocId, setActiveDocId] = useState<string | null>(initialDocumentId || null);
  const [docTimestamps, setDocTimestamps] = useState<{ createdAt?: string; updatedAt?: string }>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveErrorText, setSaveErrorText] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<{ remoteUpdatedAt: string } | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<{ title: string; payloadJson: string; savedAt: number } | null>(null);

  // My Documents Modal State
  const [showDocsModal, setShowDocsModal] = useState(false);
  const [docsList, setDocsList] = useState<SavedLibraryItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsSearch, setDocsSearch] = useState('');
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<SavedLibraryItem | null>(null);
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDocValue, setRenameDocValue] = useState('');
  const [showSaveAsModal, setShowSaveAsModal] = useState(false);
  const [saveAsTitle, setSaveAsTitle] = useState('');
  const [conversionStatus, setConversionStatus] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const importFileRef = useRef<HTMLInputElement>(null);

  // Concurrency & Sequence Guards
  const isHydratingRef = useRef(false);
  const skipNextAutoLoadRef = useRef(false);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const saveSeqRef = useRef(0);
  const latestAppliedSeqRef = useRef(0);
  const tabIdRef = useRef(`tab_${Math.random().toString(36).slice(2, 10)}`);
  const activeDocIdRef = useRef<string | null>(activeDocId);
  activeDocIdRef.current = activeDocId;
  const latestUpdatedAtRef = useRef<string | undefined>(docTimestamps.updatedAt);

  const applyDocTimestamps = useCallback((next: { createdAt?: string; updatedAt?: string }) => {
    latestUpdatedAtRef.current = next.updatedAt ?? next.createdAt;
    setDocTimestamps(next);
  }, []);

  // Page Setup & View State (serializable for persistence)
  const [pageSettings, setPageSettings] = useState<PageSettings>(() =>
    createDefaultPageSettings(user?.fullName || 'Zunme Author')
  );
  const paginationConfigRef = useRef<PaginationRuntimeConfig>({
    enabled: true,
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
  });
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [explicitBreaks, setExplicitBreaks] = useState(0);
  const [contentHeightPx, setContentHeightPx] = useState(600);
  const [paginatedInfo, setPaginatedInfo] = useState<{
    totalPages: number;
    lastPageFillerPx: number;
    breaks: PaginationBreak[];
  }>({
    totalPages: 1,
    lastPageFillerPx: 0,
    breaks: []
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Colors
  const [textColor, setTextColor] = useState('#111625');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');
  const savedColorSelRef = useRef<{ from: number; to: number } | null>(null);

  // Insert Popovers / Inline Controls
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [showTableConfig, setShowTableConfig] = useState(false);
  const [showTableProps, setShowTableProps] = useState(false);
  const [tableColWidthInput, setTableColWidthInput] = useState(140);
  const [tableRowHeightInput, setTableRowHeightInput] = useState(40);
  const [cellBgColor, setCellBgColor] = useState('#EEF2FF');
  const [hoveredTableInfo, setHoveredTableInfo] = useState<{ pos: number; top: number; left: number } | null>(null);
  const [hoveredLinkInfo, setHoveredLinkInfo] = useState<{ href: string; kind: 'text' | 'image'; top: number; left: number } | null>(null);
  const linkHideTimerRef = useRef<number | null>(null);
  const [tableDropLineTop, setTableDropLineTop] = useState<number | null>(null);
  const [showSpecialChars, setShowSpecialChars] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTextInput, setLinkTextInput] = useState('');
  const [linkErrorText, setLinkErrorText] = useState<string | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const savedLinkTargetRef = useRef<
    | { kind: 'image'; href: string | null }
    | { kind: 'text'; from: number; to: number; text: string; href: string | null }
    | null
  >(null);
  const [imgWidthInput, setImgWidthInput] = useState('320');
  const [imgHeightInput, setImgHeightInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const replaceImageFileRef = useRef<HTMLInputElement>(null);

  // Find & Replace
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [lastFindIndex, setLastFindIndex] = useState(-1);

  const recoveryKey = useMemo(
    () => `wp_recovery_${user?.id || 'anon'}_${activeDocId || 'new'}`,
    [user?.id, activeDocId]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false
      }),
      UnderlineExtension,
      HighlightExtension.configure({ multicolor: true }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      ParagraphLayout,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Subscript,
      Superscript,
      CustomTable.configure({
        resizable: true,
        allowTableNodeSelection: true,
        handleWidth: 6,
        cellMinWidth: 40,
        lastColumnResizable: true
      }),
      CustomTableRow,
      CustomTableHeader,
      CustomTableCell,
      CustomImage.configure({ inline: false, allowBase64: true }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        protocols: ['http', 'https', 'mailto', 'tel'],
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' }
      }),
      PageBreak,
      PaginationExtension.configure({
        getConfig: () => paginationConfigRef.current
      })
    ],
    content: INITIAL_DOC_CONTENT,
    editorProps: {
      attributes: {
        class: 'canvas-editor-area',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Document Content Canvas'
      },
      handleClick: (_view, _pos, event) => {
        const target = event.target as HTMLElement | null;
        const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
        if (anchor) {
          event.preventDefault();
          const href = (anchor.getAttribute('href') || '').trim();
          if (event.ctrlKey || event.metaKey) {
            if (/^(https?:|mailto:|tel:)/i.test(href)) {
              window.open(href, '_blank', 'noopener,noreferrer');
            }
            return true;
          }
          // Return false on normal click so ProseMirror places caret inside the link for editing
          return false;
        }
        return false;
      }
    },
    onCreate: ({ editor: ed }) => {
      setContentHtml(ed.getHTML());
      setContentText(ed.getText());
    },
    onSelectionUpdate: () => {
      setSelectionTick((t) => (t + 1) % 100000);
    },
    onUpdate: ({ editor: ed }) => {
      setContentHtml(ed.getHTML());
      setContentText(ed.getText());
      let breaks = 0;
      ed.state.doc.descendants((node) => {
        if (node.type.name === 'pageBreak') breaks++;
      });
      setExplicitBreaks(breaks);
      if (!isHydratingRef.current) {
        saveSeqRef.current += 1;
        setSaveStatus('unsaved');
      }
    }
  });

  // Live Word & Character Statistics
  const stats = useMemo(() => {
    const text = contentText || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const readingTimeMin = Math.max(1, Math.ceil(words / 200));
    return { words, chars, readingTimeMin };
  }, [contentText]);

  const buildSerializedPayload = useCallback(
    (titleOverride?: string): string => {
      const payload: StoredWordPayloadV1 = {
        version: 1,
        officeSubtype: 'WORD_PROCESSOR',
        title: (titleOverride ?? documentTitle).trim() || 'Untitled Document',
        tiptapDoc: (editor?.getJSON() as Record<string, unknown>) || { type: 'doc', content: [] },
        pageSettings
      };
      return JSON.stringify(payload);
    },
    [documentTitle, editor, pageSettings]
  );

  const applyLoadedItem = useCallback(
    (item: SavedLibraryItem) => {
      if (!editor) return;
      isHydratingRef.current = true;
      try {
        let parsed: Partial<StoredWordPayloadV1> | null = null;
        try {
          parsed = JSON.parse(item.content) as Partial<StoredWordPayloadV1>;
        } catch {
          parsed = null;
        }
        setActiveDocId(item.id);
        setDocumentTitle(item.title || parsed?.title || 'Untitled Document');
        applyDocTimestamps({ createdAt: item.createdAt, updatedAt: item.updatedAt || item.createdAt });
        const defaultSettings = createDefaultPageSettings(user?.fullName || 'Zunme Author');
        setPageSettings(
          parsed?.pageSettings
            ? {
                ...defaultSettings,
                ...parsed.pageSettings,
                margins: { ...defaultSettings.margins, ...(parsed.pageSettings.margins || {}) }
              }
            : defaultSettings
        );
        if (parsed?.tiptapDoc && parsed.tiptapDoc.type === 'doc') {
          editor.commands.setContent(parsed.tiptapDoc);
        } else {
          editor.commands.setContent(item.content || '<p></p>');
        }
        setContentHtml(editor.getHTML());
        setContentText(editor.getText());
        let breaks = 0;
        editor.state.doc.descendants((node) => {
          if (node.type.name === 'pageBreak') breaks++;
        });
        setExplicitBreaks(breaks);
        saveSeqRef.current = 0;
        latestAppliedSeqRef.current = 0;
        setSaveStatus('saved');
        setSaveErrorText(null);
        setConflictBanner(null);
        setImportWarnings([]);
        if (user?.id) {
          localStorage.setItem(`wp_last_doc_id_${user.id}`, item.id);
        }
      } finally {
        setTimeout(() => {
          isHydratingRef.current = false;
        }, 50);
      }
    },
    [editor, user?.fullName, user?.id]
  );

  const applyLoadedItemRef = useRef(applyLoadedItem);
  applyLoadedItemRef.current = applyLoadedItem;

  // Load document by route param or restore latest saved document on mount
  useEffect(() => {
    if (!editor || !user?.id) return;
    let cancelled = false;

    const initLoad = async () => {
      if (initialDocumentId) {
        skipNextAutoLoadRef.current = false;
        const item = await storageService.getWordDocument(initialDocumentId);
        if (!cancelled && item) {
          applyLoadedItemRef.current(item);
        } else if (!cancelled) {
          showToastRef.current('Document not found or unauthorized.', 'error');
        }
        return;
      }

      if (skipNextAutoLoadRef.current) {
        skipNextAutoLoadRef.current = false;
        return;
      }

      const lastId = localStorage.getItem(`wp_last_doc_id_${user.id}`);
      if (lastId) {
        const lastItem = await storageService.getWordDocument(lastId);
        if (!cancelled && lastItem) {
          applyLoadedItemRef.current(lastItem);
          return;
        }
      }

      const docs = await storageService.listWordDocuments().catch(() => []);
      if (!cancelled && docs.length > 0) {
        applyLoadedItemRef.current(docs[0]);
      }
    };

    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [editor, user?.id, initialDocumentId]);

  // Check for local recovery draft if unsaved edits exist from a previous failed session
  useEffect(() => {
    try {
      const raw = localStorage.getItem(recoveryKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { title: string; payloadJson: string; savedAt: number };
        if (parsed?.payloadJson) setRecoveryDraft(parsed);
      } else {
        setRecoveryDraft(null);
      }
    } catch {
      setRecoveryDraft(null);
    }
  }, [recoveryKey]);

  // Multi-tab conflict detection via BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('zunme_wp_docs');
    ch.onmessage = (ev) => {
      const msg = ev.data as { docId?: string; tabId?: string; updatedAt?: string };
      if (msg?.docId && msg.docId === activeDocIdRef.current && msg.tabId !== tabIdRef.current) {
        setConflictBanner({ remoteUpdatedAt: msg.updatedAt || new Date().toISOString() });
      }
    };
    return () => ch.close();
  }, []);

  // Persist recovery draft locally when unsaved or failed
  useEffect(() => {
    if (!editor || (saveStatus !== 'unsaved' && saveStatus !== 'failed')) return;
    try {
      localStorage.setItem(
        recoveryKey,
        JSON.stringify({
          title: documentTitle,
          payloadJson: buildSerializedPayload(),
          savedAt: Date.now()
        })
      );
    } catch {}
  }, [editor, saveStatus, recoveryKey, documentTitle, buildSerializedPayload]);

  // Warn before leaving page with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStatus === 'unsaved' || saveStatus === 'failed') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveStatus]);

  // Safe logout / user-switch cleanup (prevents cross-user draft leakage)
  const prevUserIdRef = useRef<string | undefined>(user?.id);
  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== user?.id) {
      setActiveDocId(null);
      applyDocTimestamps({});
      setRecoveryDraft(null);
      setConflictBanner(null);
      setSaveStatus('saved');
    }
    prevUserIdRef.current = user?.id;
  }, [user?.id]);

  // Core serialized save routine (prevents duplicate creates, overlapping saves, and stale overwrites)
  const performSave = useCallback(
    async (opts?: { forceNew?: boolean; forceOverwrite?: boolean; titleOverride?: string; silent?: boolean }) => {
      if (!editor || !user?.id) return;
      if (isSavingRef.current) {
        pendingSaveRef.current = true;
        return;
      }

      isSavingRef.current = true;
      const targetSeq = saveSeqRef.current;
      const targetTitle = (opts?.titleOverride ?? documentTitle).trim() || 'Untitled Document';
      const payloadJson = buildSerializedPayload(targetTitle);
      const previewText = (editor.getText() || 'Empty Word Processor document').trim();
      setSaveStatus('saving');
      setSaveErrorText(null);

      try {
        let savedId = activeDocIdRef.current;
        if (!savedId || opts?.forceNew) {
          const created = await storageService.saveWordDocument({
            title: targetTitle,
            payloadJson,
            previewText,
            wordCount: stats.words,
            charCount: stats.chars,
            pageSize: pageSettings.pageSize,
            orientation: pageSettings.orientation
          });
          savedId = created.id;
          setActiveDocId(savedId);
          applyDocTimestamps({ createdAt: created.createdAt, updatedAt: created.updatedAt || created.createdAt });
          localStorage.setItem(`wp_last_doc_id_${user.id}`, savedId);
          navigate(`/user/office/word-processor/${savedId}`, { replace: true });
        } else {
          const updRes = await storageService.updateWordDocument(savedId, {
            title: targetTitle,
            payloadJson,
            previewText,
            wordCount: stats.words,
            charCount: stats.chars,
            pageSize: pageSettings.pageSize,
            orientation: pageSettings.orientation,
            expectedUpdatedAt: latestUpdatedAtRef.current,
            forceOverwrite: opts?.forceOverwrite
          });
          const nextUpdatedAt = updRes.updatedAt || new Date().toISOString();
          latestUpdatedAtRef.current = nextUpdatedAt;
          setDocTimestamps((prev) => ({ ...prev, updatedAt: nextUpdatedAt }));
        }

        if (targetSeq >= latestAppliedSeqRef.current) {
          latestAppliedSeqRef.current = targetSeq;
        }

        if (saveSeqRef.current === targetSeq) {
          setSaveStatus('saved');
          localStorage.removeItem(recoveryKey);
          setRecoveryDraft(null);
          setConflictBanner(null);
        } else {
          // Newer edits arrived while saving; queue follow-up save
          pendingSaveRef.current = true;
        }

        if (typeof BroadcastChannel !== 'undefined' && savedId) {
          const ch = new BroadcastChannel('zunme_wp_docs');
          ch.postMessage({ docId: savedId, tabId: tabIdRef.current, updatedAt: new Date().toISOString() });
          ch.close();
        }

        await refreshLibrary();
        if (!opts?.silent) {
          showToast('Document saved to My Library.', 'success');
        }
      } catch (err: unknown) {
        const apiErr = err as { status?: number; data?: { conflict?: boolean; serverUpdatedAt?: string } };
        if (apiErr?.status === 409) {
          setSaveStatus('failed');
          setSaveErrorText('Conflict detected: document was modified in another session.');
          setConflictBanner({ remoteUpdatedAt: apiErr.data?.serverUpdatedAt || new Date().toISOString() });
          showToast('Save blocked: document was updated elsewhere. Reload or overwrite.', 'warning');
          return;
        }
        setSaveStatus('failed');
        const msg = err instanceof Error ? err.message : 'Network error while saving document.';
        setSaveErrorText(msg);
        if (!opts?.silent) showToast(msg, 'error');
      } finally {
        isSavingRef.current = false;
        if (pendingSaveRef.current) {
          pendingSaveRef.current = false;
          setTimeout(() => {
            void performSave({ silent: true });
          }, 250);
        }
      }
    },
    [
      editor,
      user?.id,
      documentTitle,
      buildSerializedPayload,
      stats.words,
      stats.chars,
      pageSettings.pageSize,
      pageSettings.orientation,
      navigate,
      recoveryKey,
      refreshLibrary,
      showToast,
      applyDocTimestamps
    ]
  );

  // Debounced Auto-Save (1.8s after edits when document is active)
  useEffect(() => {
    if (saveStatus !== 'unsaved' || !activeDocId) return;
    const timer = setTimeout(() => {
      void performSave({ silent: true });
    }, 1800);
    return () => clearTimeout(timer);
  }, [saveStatus, activeDocId, performSave]);

  // Ctrl+S / Cmd+S keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void performSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performSave]);

  // Document Management Handlers
  const loadMyDocuments = async (search = docsSearch) => {
    setDocsLoading(true);
    try {
      const items = await storageService.listWordDocuments(search);
      setDocsList(items);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load documents.', 'error');
    } finally {
      setDocsLoading(false);
    }
  };

  const handleOpenMyDocsModal = () => {
    setShowDocsModal(true);
    void loadMyDocuments('');
  };

  const handleNewDocument = () => {
    if (saveStatus === 'unsaved' && !window.confirm('You have unsaved changes. Start a new document anyway?')) {
      return;
    }
    if (!editor) return;
    isHydratingRef.current = true;
    setActiveDocId(null);
    setDocumentTitle('Untitled Document');
    applyDocTimestamps({});
    setPageSettings(createDefaultPageSettings(user?.fullName || 'Zunme Author'));
    editor.commands.setContent('<p></p>');
    setContentHtml(editor.getHTML());
    setContentText(editor.getText());
    setExplicitBreaks(0);
    saveSeqRef.current = 0;
    latestAppliedSeqRef.current = 0;
    setSaveStatus('saved');
    setSaveErrorText(null);
    setConflictBanner(null);
    setImportWarnings([]);
    setRecoveryDraft(null);
    if (user?.id) localStorage.removeItem(`wp_last_doc_id_${user.id}`);
    if (initialDocumentId) {
      skipNextAutoLoadRef.current = true;
      navigate('/user/office/word-processor', { replace: true });
    }
    setTimeout(() => {
      isHydratingRef.current = false;
    }, 50);
    showToast('Started new blank document.', 'info');
  };

  const handleDuplicateDoc = async (docId: string) => {
    try {
      const copy = await storageService.duplicateWordDocument(docId);
      showToast(`Duplicated as "${copy.title}".`, 'success');
      await loadMyDocuments();
      await refreshLibrary();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to duplicate document.', 'error');
    }
  };

  const handleRenameDocSubmit = async (docId: string) => {
    const trimmed = renameDocValue.trim();
    if (!trimmed) return;
    try {
      await storageService.updateWordDocument(docId, { title: trimmed });
      if (docId === activeDocId) setDocumentTitle(trimmed);
      setRenamingDocId(null);
      await loadMyDocuments();
      await refreshLibrary();
      showToast('Document renamed.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to rename document.', 'error');
    }
  };

  const handleDeleteDocConfirm = async () => {
    if (!confirmDeleteDoc) return;
    const delId = confirmDeleteDoc.id;
    try {
      await storageService.deleteAsset(delId);
      setConfirmDeleteDoc(null);
      if (delId === activeDocId) {
        setActiveDocId(null);
        if (initialDocumentId) {
          skipNextAutoLoadRef.current = true;
          navigate('/user/office/word-processor', { replace: true });
        }
      }
      await loadMyDocuments();
      await refreshLibrary();
      showToast('Document deleted from My Library.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete document.', 'error');
    }
  };

  // Step 5: Document Import & Export Handlers
  const handleImportDocumentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;

    if (saveStatus === 'unsaved' && !window.confirm('You have unsaved changes. Import into a new unsaved document?')) {
      return;
    }

    setConversionStatus(`Importing ${file.name}...`);
    setImportWarnings([]);
    try {
      const res = await importDocumentFile(file);
      isHydratingRef.current = true;
      setActiveDocId(null);
      applyDocTimestamps({});
      setPageSettings(createDefaultPageSettings(user?.fullName || 'Zunme Author'));
      setDocumentTitle(res.title);
      editor.commands.setContent(res.html);
      setContentHtml(editor.getHTML());
      setContentText(editor.getText());
      let breaks = 0;
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'pageBreak') breaks++;
      });
      setExplicitBreaks(breaks);
      setSaveErrorText(null);
      setConflictBanner(null);
      setImportWarnings(res.warnings);
      if (user?.id) localStorage.removeItem(`wp_last_doc_id_${user.id}`);
      if (initialDocumentId) {
        skipNextAutoLoadRef.current = true;
        navigate('/user/office/word-processor', { replace: true });
      }
      setTimeout(() => {
        isHydratingRef.current = false;
        saveSeqRef.current += 1;
        setSaveStatus('unsaved');
      }, 50);
      showToast(`Imported "${file.name}" (${res.format.toUpperCase()}) into a new document.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to import document.', 'error');
    } finally {
      setConversionStatus(null);
    }
  };

  const handleExportFormat = async (fmt: 'docx' | 'odt' | 'pdf' | 'txt' | 'md' | 'html') => {
    if (!editor) return;
    const baseName = documentTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'document';
    const docJson = editor.getJSON() as TiptapNode;
    setConversionStatus(`Exporting ${fmt.toUpperCase()}...`);
    try {
      if (fmt === 'docx') {
        const blob = await exportToDocxBlob(docJson, documentTitle, pageSettings);
        triggerBlobDownload(blob, `${baseName}.docx`);
      } else if (fmt === 'odt') {
        const blob = await exportToOdtBlob(docJson, documentTitle, pageSettings);
        triggerBlobDownload(blob, `${baseName}.odt`);
      } else if (fmt === 'pdf') {
        const blob = await exportToPdfBlob(docJson, documentTitle, pageSettings);
        triggerBlobDownload(blob, `${baseName}.pdf`);
      } else if (fmt === 'html') {
        const blob = exportToHtmlBlob(editor.getHTML(), documentTitle, pageSettings);
        triggerBlobDownload(blob, `${baseName}.html`);
      } else if (fmt === 'md') {
        const md = tiptapJsonToMarkdown(docJson, documentTitle);
        triggerBlobDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${baseName}.md`);
      } else if (fmt === 'txt') {
        const txt = `${documentTitle}\n\n${editor.getText()}`;
        triggerBlobDownload(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `${baseName}.txt`);
      }
      showToast(`Exported ${baseName}.${fmt} successfully.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : `Failed to export ${fmt.toUpperCase()}.`, 'error');
    } finally {
      setConversionStatus(null);
    }
  };

  // Measure editor sheet height for honest estimated page count
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const measure = () => {
      setContentHeightPx(el.scrollHeight || 600);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [contentHtml, pageSettings.pageSize, pageSettings.orientation, pageSettings.margins]);

  const pageDims = useMemo(() => getPagePixelSize(pageSettings), [pageSettings]);
  const marginPx = useMemo(
    () => ({
      top: Math.round(pageSettings.margins.top * MM_TO_PX),
      right: Math.round(pageSettings.margins.right * MM_TO_PX),
      bottom: Math.round(pageSettings.margins.bottom * MM_TO_PX),
      left: Math.round(pageSettings.margins.left * MM_TO_PX)
    }),
    [pageSettings.margins]
  );

  const estimatedPageCount = useMemo(() => {
    if (pageSettings.viewMode === 'print-layout') {
      return Math.max(1, paginatedInfo.totalPages);
    }
    const byBreaks = explicitBreaks + 1;
    const byHeight = Math.max(1, Math.ceil(contentHeightPx / Math.max(300, pageDims.heightPx)));
    return Math.max(byBreaks, byHeight);
  }, [pageSettings.viewMode, paginatedInfo.totalPages, explicitBreaks, contentHeightPx, pageDims.heightPx]);

  const updatePageSettings = (patch: Partial<PageSettings>) => {
    setPageSettings((prev) => ({ ...prev, ...patch }));
    if (!isHydratingRef.current) {
      saveSeqRef.current += 1;
      setSaveStatus('unsaved');
    }
  };

  const handleMarginPresetChange = (preset: MarginPreset) => {
    if (preset === 'custom') {
      updatePageSettings({ marginPreset: 'custom' });
    } else {
      updatePageSettings({
        marginPreset: preset,
        margins: { ...MARGIN_PRESETS_MM[preset] }
      });
    }
  };

  const handleFitToWidth = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const available = Math.max(320, vp.clientWidth - 48);
    const pct = Math.max(50, Math.min(200, Math.floor((available / pageDims.widthPx) * 100)));
    updatePageSettings({ zoom: pct });
  };

  const handleFitToPage = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const availW = Math.max(320, vp.clientWidth - 48);
    const availH = Math.max(320, vp.clientHeight - 64);
    const pctW = (availW / pageDims.widthPx) * 100;
    const pctH = (availH / pageDims.heightPx) * 100;
    const pct = Math.max(50, Math.min(200, Math.floor(Math.min(pctW, pctH))));
    updatePageSettings({ zoom: pct });
  };

  const preventFocusLoss = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const handleCopySelection = async () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, '\n') || editor.getText();
    try {
      await navigator.clipboard.writeText(selectedText);
      showToast('Copied selection to clipboard.', 'success');
    } catch {
      document.execCommand('copy');
      showToast('Copied selection.', 'info');
    }
  };

  const handleCutSelection = async () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    if (from === to) {
      showToast('Select text first to cut.', 'info');
      return;
    }
    const selectedText = editor.state.doc.textBetween(from, to, '\n');
    try {
      await navigator.clipboard.writeText(selectedText);
    } catch {
      document.execCommand('copy');
    }
    editor.chain().focus().deleteSelection().run();
    showToast('Cut selection to clipboard.', 'info');
  };

  const handlePasteClipboard = async () => {
    if (!editor) return;
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        editor.chain().focus().insertContent(clipText).run();
      } else {
        showToast('Clipboard is empty.', 'info');
      }
    } catch {
      showToast('Use Ctrl+V / Cmd+V to paste directly into the editor.', 'info');
    }
  };

  // Export Tools
  const handleExportMarkdown = () => {
    const temp = document.createElement('div');
    temp.innerHTML = contentHtml;
    const md = `# ${documentTitle}\n\n${temp.innerText}`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${documentTitle.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'document'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Document downloaded as Markdown (.md)', 'success');
  };

  const handleExportPlainText = () => {
    const temp = document.createElement('div');
    temp.innerHTML = contentHtml;
    const txt = `${documentTitle}\n\n${temp.innerText}`;
    const blob = new Blob([txt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${documentTitle.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'document'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Document downloaded as Plain Text (.txt)', 'success');
  };

  const handleCopyHtml = () => {
    navigator.clipboard.writeText(contentHtml);
    setIsCopied(true);
    showToast('Formatted HTML copied to clipboard', 'info');
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Step 4: Permanent Authenticated Image Storage + Safe URL check
  const handleInsertImageUrl = () => {
    if (!editor || !imageUrlInput.trim()) return;
    const url = imageUrlInput.trim();
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/api/attachments/')) {
      showToast('Only https://, http://, or authenticated attachment URLs are allowed.', 'error');
      return;
    }
    editor.chain().focus().setImage({ src: url }).run();
    setImageUrlInput('');
    setShowImageInput(false);
    showToast('Image inserted into document.', 'success');
  };

  const handleLocalImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    setIsUploadingImage(true);
    try {
      const uploaded = await storageService.uploadWordImage(file);
      editor.chain().focus().setImage({ src: uploaded.url }).run();
      setShowImageInput(false);
      showToast('Image uploaded to secure attachment storage.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleReplaceImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    setIsUploadingImage(true);
    try {
      const uploaded = await storageService.uploadWordImage(file);
      editor.chain().focus().updateImageLayout({ src: uploaded.url }).run();
      showToast('Image replaced cleanly.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Image replacement failed.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Table Movement (Move Table Up / Down via ProseMirror transaction)
  const handleMoveTable = (direction: 'up' | 'down') => {
    if (!editor) return;
    const { state } = editor;
    const { $from } = state.selection;
    let tableDepth = -1;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === 'table') {
        tableDepth = d;
        break;
      }
    }
    const selTablePos =
      tableDepth >= 1
        ? $from.before(tableDepth)
        : state.selection instanceof NodeSelection && state.selection.node.type.name === 'table'
        ? state.selection.from
        : null;
    if (selTablePos === null) return;

    const resolved = state.doc.resolve(selTablePos);
    const parent = resolved.parent;
    const index = resolved.index(resolved.depth);
    const tableNode = state.doc.nodeAt(selTablePos);
    if (!tableNode) return;

    if (direction === 'up' && index > 0) {
      const prevPos = resolved.posAtIndex(index - 1, resolved.depth);
      const tr = state.tr;
      tr.delete(selTablePos, selTablePos + tableNode.nodeSize);
      tr.insert(prevPos, tableNode);
      const targetPos = Math.min(prevPos + 2, tr.doc.content.size);
      tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos)));
      editor.view.dispatch(tr);
      return;
    }

    if (direction === 'down' && index < parent.childCount - 1) {
      const nextNode = parent.child(index + 1);
      const nextStart = selTablePos + tableNode.nodeSize;
      const tr = state.tr;
      tr.delete(nextStart, nextStart + nextNode.nodeSize);
      tr.insert(selTablePos, nextNode);
      const newTablePos = selTablePos + nextNode.nodeSize;
      const targetPos = Math.min(newTablePos + 2, tr.doc.content.size);
      tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos)));
      editor.view.dispatch(tr);
    }
  };

  // Draggable top-left table move handle & row-border height resize
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom;

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Prevent text selection when dragging column resize handle
      if (dom.classList.contains('resize-cursor')) {
        document.body.classList.add('wp-resizing-table');
        const up = () => {
          document.body.classList.remove('wp-resizing-table');
          window.removeEventListener('mouseup', up);
        };
        window.addEventListener('mouseup', up);
        return;
      }

      // Row-border vertical resize
      const trEl = target.closest('tr');
      if (trEl && dom.contains(trEl)) {
        const rect = trEl.getBoundingClientRect();
        if (Math.abs(e.clientY - rect.bottom) <= 4) {
          e.preventDefault();
          const startY = e.clientY;
          const startH = trEl.offsetHeight;
          const pos = editor.view.posAtDOM(trEl, 0);
          document.body.classList.add('wp-resizing-table');

          const onMove = (ev: MouseEvent) => {
            const nextH = Math.max(24, Math.round(startH + (ev.clientY - startY)));
            trEl.style.height = `${nextH}px`;
          };
          const onUp = (ev: MouseEvent) => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            document.body.classList.remove('wp-resizing-table');
            const finalH = Math.max(24, Math.round(startH + (ev.clientY - startY)));
            try {
              const $p = editor.state.doc.resolve(pos);
              for (let d = $p.depth; d > 0; d--) {
                const n = $p.node(d);
                if (n.type.name === 'tableRow') {
                  const tx = editor.state.tr.setNodeMarkup($p.before(d), undefined, {
                    ...n.attrs,
                    rowHeight: `${finalH}px`
                  });
                  editor.view.dispatch(tx);
                  break;
                }
              }
            } catch {
              // ignore if row moved
            }
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }
      }
    };

    dom.addEventListener('mousedown', onMouseDown);
    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      document.body.classList.remove('wp-resizing-table');
    };
  }, [editor]);

  const scheduleHideLinkTooltip = useCallback(() => {
    if (linkHideTimerRef.current) window.clearTimeout(linkHideTimerRef.current);
    linkHideTimerRef.current = window.setTimeout(() => {
      setHoveredLinkInfo(null);
    }, 220);
  }, []);

  const openSafeExternalUrl = useCallback(
    (rawHref: string | null | undefined) => {
      const trimmed = (rawHref || '').trim();
      if (!trimmed || !/^(https?:|mailto:|tel:)/i.test(trimmed)) {
        showToast('Blocked unsafe or unsupported URL protocol.', 'error');
        return;
      }
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    },
    [showToast]
  );

  const handleSheetMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!editor || !sheetRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Track hovered text link or linked image for floating Open Link tooltip
      if (!target.closest('.wp-link-tooltip')) {
        const anchorEl = target.closest('.canvas-editor-area a[href]') as HTMLElement | null;
        const linkedImgEl = target.closest('.wp-image-frame img[data-href]') as HTMLElement | null;
        const linkTargetEl = anchorEl || linkedImgEl;
        if (linkTargetEl) {
          const href = (linkTargetEl.getAttribute('href') || linkTargetEl.getAttribute('data-href') || '').trim();
          if (href) {
            if (linkHideTimerRef.current) {
              window.clearTimeout(linkHideTimerRef.current);
              linkHideTimerRef.current = null;
            }
            const sheetRect = sheetRef.current.getBoundingClientRect();
            const r = linkTargetEl.getBoundingClientRect();
            const s = Math.max(0.25, pageSettings.zoom / 100);
            setHoveredLinkInfo({
              href,
              kind: linkedImgEl ? 'image' : 'text',
              top: (r.bottom - sheetRect.top) / s + 6,
              left: Math.max(8, (r.left - sheetRect.left) / s)
            });
          }
        } else if (hoveredLinkInfo) {
          scheduleHideLinkTooltip();
        }
      }

      if (target.closest('.wp-table-move-handle')) return;
      const tableEl = target.closest('.canvas-editor-area table') as HTMLElement | null;
      if (!tableEl) {
        setHoveredTableInfo(null);
        return;
      }
      try {
        const sheetRect = sheetRef.current.getBoundingClientRect();
        const tblRect = tableEl.getBoundingClientRect();
        const s = Math.max(0.25, pageSettings.zoom / 100);
        const rawPos = editor.view.posAtDOM(tableEl, 0);
        const $p = editor.state.doc.resolve(rawPos);
        let tblPos = -1;
        for (let d = $p.depth; d > 0; d--) {
          if ($p.node(d).type.name === 'table') {
            tblPos = $p.before(d);
            break;
          }
        }
        if (tblPos >= 0) {
          setHoveredTableInfo({
            pos: tblPos,
            top: (tblRect.top - sheetRect.top) / s,
            left: (tblRect.left - sheetRect.left) / s
          });
        }
      } catch {
        setHoveredTableInfo(null);
      }
    },
    [editor, pageSettings.zoom, hoveredLinkInfo, scheduleHideLinkTooltip]
  );

  const handleTableMoveHandleMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!editor || !hoveredTableInfo || !sheetRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const tablePos = hoveredTableInfo.pos;
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let targetDropPos: number | null = null;
    document.body.classList.add('wp-resizing-table');

    const onMove = (ev: MouseEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 5) moved = true;
      if (!moved || !sheetRef.current) return;
      const coords = editor.view.posAtCoords({ left: ev.clientX, top: ev.clientY });
      if (!coords) return;
      const $pos = editor.state.doc.resolve(coords.pos);
      if ($pos.depth >= 1) {
        const blockStart = $pos.before(1);
        const blockEnd = $pos.after(1);
        const domNode = editor.view.nodeDOM(blockStart);
        if (domNode instanceof HTMLElement) {
          const r = domNode.getBoundingClientRect();
          const sheetRect = sheetRef.current.getBoundingClientRect();
          const s = Math.max(0.25, pageSettings.zoom / 100);
          const placeBefore = ev.clientY < r.top + r.height / 2;
          targetDropPos = placeBefore ? blockStart : blockEnd;
          setTableDropLineTop(((placeBefore ? r.top : r.bottom) - sheetRect.top) / s);
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.classList.remove('wp-resizing-table');
      setTableDropLineTop(null);

      if (!moved) {
        const tr = editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, tablePos));
        editor.view.dispatch(tr);
        editor.view.focus();
        return;
      }

      if (targetDropPos !== null && targetDropPos !== tablePos) {
        const tableNode = editor.state.doc.nodeAt(tablePos);
        if (tableNode && targetDropPos !== tablePos + tableNode.nodeSize) {
          const tr = editor.state.tr;
          const mappedInsertPos = targetDropPos > tablePos ? targetDropPos - tableNode.nodeSize : targetDropPos;
          tr.delete(tablePos, tablePos + tableNode.nodeSize);
          tr.insert(Math.max(0, Math.min(mappedInsertPos, tr.doc.content.size)), tableNode);
          const finalPos = Math.min(mappedInsertPos + 2, tr.doc.content.size);
          tr.setSelection(TextSelection.near(tr.doc.resolve(finalPos)));
          editor.view.dispatch(tr);
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Hyperlink Validation & Helpers
  const validateAndNormalizeHref = (rawUrl: string): { ok: true; href: string | null } | { ok: false; error: string } => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return { ok: true, href: null };
    if (/^(javascript|vbscript|data|file):/i.test(trimmed)) {
      return { ok: false, error: 'Unsafe URL protocol rejected (javascript:, data:, vbscript:, file: are blocked).' };
    }
    if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+/i.test(trimmed) || /^tel:[+\d().\-\s]{3,}$/i.test(trimmed)) {
      return { ok: true, href: trimmed };
    }
    if (/^(mailto|tel):/i.test(trimmed)) {
      return { ok: false, error: 'Invalid mailto: or tel: link format.' };
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:/i.test(trimmed)) {
      return { ok: false, error: 'Unsupported URL scheme. Use https://, http://, mailto:, or tel:.' };
    }
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      if (!parsed.hostname || !['http:', 'https:'].includes(parsed.protocol)) {
        return { ok: false, error: 'Enter a valid http:// or https:// URL.' };
      }
      return { ok: true, href: parsed.toString() };
    } catch {
      return { ok: false, error: 'Invalid URL format.' };
    }
  };

  const handleOpenLinkDialog = (forImage = false) => {
    if (!editor) return;
    setLinkErrorText(null);
    if (forImage || editor.isActive('image')) {
      const imgHref = (editor.getAttributes('image')?.href as string) || '';
      savedLinkTargetRef.current = { kind: 'image', href: imgHref || null };
      setLinkUrlInput(imgHref);
      setLinkTextInput('Selected Image');
      setShowLinkDialog(true);
      setShowLinkInput(false);
      return;
    }

    if (editor.isActive('link')) {
      editor.chain().extendMarkRange('link').run();
    }
    const { from, to } = editor.state.selection;
    const selectedText = from < to ? editor.state.doc.textBetween(from, to, ' ') : '';
    const prevHref = (editor.getAttributes('link')?.href as string) || '';
    savedLinkTargetRef.current = {
      kind: 'text',
      from,
      to,
      text: selectedText,
      href: prevHref || null
    };
    setLinkUrlInput(prevHref);
    setLinkTextInput(selectedText);
    setShowLinkDialog(true);
    setShowLinkInput(false);
  };

  const handleApplyLink = () => {
    if (!editor) return;
    const validation = validateAndNormalizeHref(linkUrlInput);
    if (!validation.ok) {
      setLinkErrorText(validation.error);
      showToast(validation.error, 'error');
      return;
    }

    const target = savedLinkTargetRef.current;
    setLinkErrorText(null);

    if (target?.kind === 'image' || editor.isActive('image')) {
      editor.chain().focus().updateImageLayout({ href: validation.href }).run();
      setShowLinkDialog(false);
      setShowLinkInput(false);
      showToast(validation.href ? 'Image hyperlink updated.' : 'Image hyperlink removed.', 'success');
      return;
    }

    if (!validation.href) {
      if (target && target.kind === 'text') {
        editor.chain().focus().setTextSelection({ from: target.from, to: target.to }).extendMarkRange('link').unsetLink().run();
      } else {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
      }
      setShowLinkDialog(false);
      setShowLinkInput(false);
      showToast('Hyperlink removed.', 'info');
      return;
    }

    const from = target?.kind === 'text' ? target.from : editor.state.selection.from;
    const to = target?.kind === 'text' ? target.to : editor.state.selection.to;

    if (from < to) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from, to })
        .extendMarkRange('link')
        .setLink({ href: validation.href })
        .run();
    } else {
      const displayLabel = linkTextInput.trim() || validation.href;
      editor
        .chain()
        .focus()
        .setTextSelection(from)
        .insertContent({
          type: 'text',
          text: displayLabel,
          marks: [{ type: 'link', attrs: { href: validation.href } }]
        })
        .run();
    }
    setLinkUrlInput('');
    setLinkTextInput('');
    setShowLinkDialog(false);
    setShowLinkInput(false);
    showToast('Hyperlink applied.', 'success');
  };

  const handleRemoveLink = () => {
    if (!editor) return;
    const target = savedLinkTargetRef.current;
    if (target?.kind === 'image' || editor.isActive('image')) {
      editor.chain().focus().updateImageLayout({ href: null }).run();
    } else if (target?.kind === 'text') {
      editor.chain().focus().setTextSelection({ from: target.from, to: target.to }).extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    }
    setLinkUrlInput('');
    setShowLinkDialog(false);
    setShowLinkInput(false);
    showToast('Hyperlink removed without deleting content.', 'info');
  };

  // Find & Replace (cross-mark textblock search + scroll-safe ProseMirror transactions)
  const findMatches = useMemo(() => {
    if (!editor || !findQuery) return [];
    const matches: Array<{ from: number; to: number }> = [];
    const needle = matchCase ? findQuery : findQuery.toLowerCase();
    editor.state.doc.descendants((node, pos) => {
      if (!node.isTextblock) return true;
      let blockText = '';
      const charToDocPos: number[] = [];
      node.descendants((child, childRelPos) => {
        if (child.isText && child.text) {
          const docStart = pos + 1 + childRelPos;
          for (let i = 0; i < child.text.length; i++) {
            charToDocPos.push(docStart + i);
          }
          blockText += child.text;
        } else if (child.type.name === 'hardBreak') {
          charToDocPos.push(pos + 1 + childRelPos);
          blockText += '\n';
        }
        return true;
      });
      if (!blockText) return false;
      const hay = matchCase ? blockText : blockText.toLowerCase();
      let idx = hay.indexOf(needle);
      while (idx !== -1) {
        const from = charToDocPos[idx];
        const to = charToDocPos[idx + needle.length - 1] + 1;
        if (typeof from === 'number' && typeof to === 'number') {
          matches.push({ from, to });
        }
        idx = hay.indexOf(needle, idx + Math.max(1, needle.length));
      }
      return false;
    });
    return matches;
  }, [editor, findQuery, matchCase, contentText]);

  const handleFindNext = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches found.', 'info');
      return;
    }
    const nextIdx = lastFindIndex < 0 ? 0 : (lastFindIndex + 1) % findMatches.length;
    const m = findMatches[nextIdx];
    const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, m.from, m.to)).scrollIntoView();
    editor.view.dispatch(tr);
    setLastFindIndex(nextIdx);
  };

  const handleReplaceCurrent = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches to replace.', 'info');
      return;
    }
    const prevScrollTop = viewportRef.current?.scrollTop ?? 0;
    const { from, to } = editor.state.selection;
    const selected = from < to ? editor.state.doc.textBetween(from, to) : '';
    const isSelMatch =
      from < to && (matchCase ? selected === findQuery : selected.toLowerCase() === findQuery.toLowerCase());
    const idx = lastFindIndex >= 0 && lastFindIndex < findMatches.length ? lastFindIndex : 0;
    const target = isSelMatch ? { from, to } : findMatches[idx];

    const tr = editor.state.tr.insertText(replaceQuery, target.from, target.to);
    const afterPos = Math.min(target.from + replaceQuery.length, tr.doc.content.size);
    tr.setSelection(TextSelection.create(tr.doc, target.from, afterPos));
    editor.view.dispatch(tr);

    if (findMatches.length <= 1) {
      setLastFindIndex(-1);
    } else {
      setLastFindIndex(idx % (findMatches.length - 1));
    }
    requestAnimationFrame(() => {
      if (viewportRef.current) viewportRef.current.scrollTop = prevScrollTop;
    });
    showToast('Replaced occurrence.', 'success');
  };

  const handleReplaceAll = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches to replace.', 'info');
      return;
    }
    const prevScrollTop = viewportRef.current?.scrollTop ?? 0;
    const tr = editor.state.tr;
    for (let i = findMatches.length - 1; i >= 0; i--) {
      tr.insertText(replaceQuery, findMatches[i].from, findMatches[i].to);
    }
    editor.view.dispatch(tr);
    setLastFindIndex(-1);
    requestAnimationFrame(() => {
      if (viewportRef.current) viewportRef.current.scrollTop = prevScrollTop;
    });
    showToast(`Replaced ${findMatches.length} occurrence(s).`, 'success');
  };

  const currentHeadingValue = editor?.isActive('heading', { level: 1 })
    ? 'h1'
    : editor?.isActive('heading', { level: 2 })
    ? 'h2'
    : editor?.isActive('heading', { level: 3 })
    ? 'h3'
    : 'p';

  const currentFontFamily = (editor?.getAttributes('textStyle')?.fontFamily as string) || '';
  const currentFontSize = (editor?.getAttributes('textStyle')?.fontSize as string) || '15px';
  const isTableActive = Boolean(editor?.isActive('table'));
  const isImageActive = Boolean(editor?.isActive('image'));

  const scale = pageSettings.zoom / 100;
  const renderedHeaderText = formatHeaderFooterText(pageSettings.headerText, {
    title: documentTitle,
    author: pageSettings.author,
    page: 1,
    pages: estimatedPageCount
  });
  const renderedFooterText = pageSettings.footerEnabled
    ? formatHeaderFooterText(pageSettings.footerText, {
        title: documentTitle,
        author: pageSettings.author,
        page: estimatedPageCount,
        pages: estimatedPageCount
      })
    : '';

  const printPreviewPages = useMemo(() => {
    if (!showPrintPreview || !editor || editor.isDestroyed) return [];
    const activeState =
      pageSettings.viewMode === 'print-layout'
        ? { breaks: paginatedInfo.breaks, totalPages: paginatedInfo.totalPages }
        : measurePagination(editor.view, { ...paginationConfigRef.current, enabled: true });

    const breaks = activeState.breaks || [];
    const total = Math.max(1, activeState.totalPages || breaks.length + 1);
    const pages: Array<{ pageNum: number; headerText: string; footerText: string; bodyHtml: string }> = [];
    const doc = editor.state.doc;

    for (let p = 1; p <= total; p++) {
      const startPos = p === 1 ? 0 : breaks[p - 2]?.pos ?? doc.content.size;
      const endPos = p <= breaks.length ? breaks[p - 1].pos : doc.content.size;
      const htmlChunks: string[] = [];

      doc.forEach((node, offset) => {
        if (node.type.name === 'pageBreak') return;
        if (offset >= startPos && offset < endPos) {
          const domNode = editor.view.nodeDOM(offset);
          if (domNode instanceof HTMLElement) {
            const clone = domNode.cloneNode(true) as HTMLElement;
            clone.querySelectorAll('.wp-no-print').forEach((el) => el.remove());
            htmlChunks.push(clone.outerHTML);
          }
        }
      });

      pages.push({
        pageNum: p,
        headerText: pageSettings.headerEnabled
          ? formatHeaderFooterText(pageSettings.headerText, {
              title: documentTitle,
              author: pageSettings.author,
              page: p,
              pages: total
            })
          : '',
        footerText: pageSettings.footerEnabled
          ? formatHeaderFooterText(pageSettings.footerText, {
              title: documentTitle,
              author: pageSettings.author,
              page: p,
              pages: total
            })
          : '',
        bodyHtml: htmlChunks.join('')
      });
    }
    return pages;
  }, [showPrintPreview, editor, paginatedInfo, pageSettings, documentTitle, contentHtml]);

  paginationConfigRef.current = {
    enabled: pageSettings.viewMode === 'print-layout',
    pageHeightPx: pageDims.heightPx,
    marginTopPx: marginPx.top,
    marginBottomPx: marginPx.bottom,
    marginLeftPx: marginPx.left,
    marginRightPx: marginPx.right,
    headerEnabled: pageSettings.headerEnabled,
    footerEnabled: pageSettings.footerEnabled,
    headerText: pageSettings.headerText,
    footerText: pageSettings.footerText,
    docTitle: documentTitle,
    docAuthor: pageSettings.author,
    headerAlign: pageSettings.headerAlign,
    footerAlign: pageSettings.footerAlign,
    showPageNumbers: pageSettings.showPageNumbers,
    onPaginationChange: setPaginatedInfo
  };

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    try {
      const tr = editor.state.tr
        .setMeta('recalculatePagination', true)
        .setMeta('addToHistory', false);
      editor.view.dispatch(tr);
    } catch {
      // ignore if view not mounted yet
    }
  }, [editor, pageSettings, documentTitle]);

  const printStyleCss = `@media print { @page { size: ${pageDims.widthMm}mm ${pageDims.heightMm}mm; margin: ${pageSettings.margins.top}mm ${pageSettings.margins.right}mm ${pageSettings.margins.bottom}mm ${pageSettings.margins.left}mm; } }`;

  const rulerTicks = useMemo(() => {
    const count = Math.floor(pageDims.widthMm / 10);
    return Array.from({ length: count + 1 }, (_, i) => ({
      mm: i * 10,
      px: i * 10 * MM_TO_PX,
      isMajor: i % 2 === 0
    }));
  }, [pageDims.widthMm]);

  return (
    <div className={`canvas-wrapper ${isFullScreen ? 'canvas-fullscreen' : ''}`}>
      <style>{printStyleCss}</style>

      {/* Top Document Title, Save Status & Quick Actions */}
      <div className="canvas-header-bar wp-no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '220px' }}>
          <input
            type="text"
            value={documentTitle}
            onChange={(e) => {
              setDocumentTitle(e.target.value);
              saveSeqRef.current += 1;
              setSaveStatus('unsaved');
            }}
            className="canvas-title-input"
            placeholder="Untitled Document..."
            aria-label="Document Title"
          />
          <span
            className={`wp-save-pill ${saveStatus}`}
            title={saveErrorText || undefined}
          >
            {saveStatus === 'saving' && 'Saving...'}
            {saveStatus === 'saved' && (activeDocId ? 'Saved' : 'Ready')}
            {saveStatus === 'unsaved' && 'Unsaved'}
            {saveStatus === 'failed' && 'Save Failed'}
          </span>
          {saveStatus === 'failed' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void performSave()}>
              <RefreshCw size={12} /> <span>Retry</span>
            </button>
          )}
        </div>

        <div className="canvas-header-actions">
          <button
            type="button"
            className={`btn btn-outline btn-sm ${aiPanelOpen ? 'active' : ''}`}
            onClick={() => setAiPanelOpen((v) => !v)}
            title="Toggle AI Writing Assistant"
          >
            <Sparkles size={13} color="#6E56CF" />
            <span>AI Assistant</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleOpenMyDocsModal}>
            <FolderOpen size={13} />
            <span>My Documents</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void performSave()}>
            <Save size={13} />
            <span>{activeDocId ? 'Save' : 'Save to Library'}</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowPrintPreview(true)}
            title="Print Preview"
          >
            <Eye size={13} />
            <span>Print Preview</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setIsFullScreen((v) => !v)}
            title={isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
            aria-label={isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {isFullScreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCopyHtml}>
            {isCopied ? <Check size={13} color="#059669" /> : <Copy size={13} />}
            <span>{isCopied ? 'Copied' : 'HTML'}</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportPlainText}>
            <Download size={13} />
            <span>.TXT</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportMarkdown}>
            <Download size={13} />
            <span>.MD</span>
          </button>
        </div>
      </div>

      {/* Multi-Tab Conflict / Recovery Banners */}
      {conflictBanner && (
        <div className="wp-alert-banner warning wp-no-print">
          <span>
            <AlertTriangle size={14} style={{ display: 'inline', marginRight: '6px' }} />
            Another tab updated this document ({new Date(conflictBanner.remoteUpdatedAt).toLocaleTimeString()}).
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                if (!activeDocId) return;
                const latest = await storageService.getWordDocument(activeDocId);
                if (latest) applyLoadedItem(latest);
              }}
            >
              Reload Latest
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setConflictBanner(null);
                void performSave({ forceOverwrite: true });
              }}
            >
              Overwrite
            </button>
          </div>
        </div>
      )}

      {recoveryDraft && (
        <div className="wp-alert-banner info wp-no-print">
          <span>
            Unsaved recovery draft found from {new Date(recoveryDraft.savedAt).toLocaleTimeString()} (&ldquo;{recoveryDraft.title}&rdquo;).
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                try {
                  const parsed = JSON.parse(recoveryDraft.payloadJson) as Partial<StoredWordPayloadV1>;
                  if (parsed?.tiptapDoc && editor) {
                    setDocumentTitle(recoveryDraft.title);
                    if (parsed.pageSettings) setPageSettings(parsed.pageSettings);
                    editor.commands.setContent(parsed.tiptapDoc);
                    setSaveStatus('unsaved');
                  }
                } catch {}
                setRecoveryDraft(null);
              }}
            >
              Recover Draft
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                localStorage.removeItem(recoveryKey);
                setRecoveryDraft(null);
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {importWarnings.length > 0 && (
        <div className="wp-alert-banner info wp-no-print">
          <span>{importWarnings.join(' ')}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setImportWarnings([])}>
            Dismiss
          </button>
        </div>
      )}

      {/* Word-Style Ribbon Tabs */}
      <div className="canvas-ribbon-tabs wp-no-print" role="tablist" aria-label="Word Processor Ribbon">
        {(['File', 'Home', 'Insert', 'Layout', 'Review', 'AI Tools'] as RibbonTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`canvas-ribbon-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'AI Tools' && <Sparkles size={12} style={{ marginRight: '4px' }} />}
            <span>{tab}</span>
          </button>
        ))}
      </div>

      {/* Ribbon Content */}
      <div className="canvas-toolbar wp-no-print">
        {activeTab === 'File' && (
          <div className="canvas-tool-group" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleNewDocument}>
              <FileText size={14} /> <span>New Document</span>
            </button>
            <button
            type="button"
            className={`btn btn-outline btn-sm ${aiPanelOpen ? 'active' : ''}`}
            onClick={() => setAiPanelOpen((v) => !v)}
            title="Toggle AI Writing Assistant"
          >
            <Sparkles size={13} color="#6E56CF" />
            <span>AI Assistant</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleOpenMyDocsModal}>
              <FolderOpen size={14} /> <span>My Documents</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={Boolean(conversionStatus)}
              onClick={() => importFileRef.current?.click()}
            >
              <Upload size={14} /> <span>Import Document</span>
            </button>
            <input
              ref={importFileRef}
              type="file"
              accept=".docx,.odt,.pdf,.md,.markdown,.txt"
              style={{ display: 'none' }}
              onChange={handleImportDocumentChange}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void performSave()}>
              <Save size={14} /> <span>Save</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSaveAsTitle(`${documentTitle} (Copy)`);
                setShowSaveAsModal(true);
              }}
            >
              <Copy size={14} /> <span>Save As</span>
            </button>

            <div className="canvas-divider" />

            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('docx')}>
              <Download size={14} /> <span>Export DOCX</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('odt')}>
              <Download size={14} /> <span>Export ODT</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('pdf')}>
              <Download size={14} /> <span>Export PDF</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('md')}>
              <Download size={14} /> <span>Export .MD</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('txt')}>
              <Download size={14} /> <span>Export .TXT</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={Boolean(conversionStatus)} onClick={() => void handleExportFormat('html')}>
              <Download size={14} /> <span>Export HTML</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowPrintPreview(true)}>
              <Eye size={14} /> <span>Print Preview</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <Printer size={14} /> <span>Print</span>
            </button>
            {conversionStatus && <span className="canvas-step-badge">{conversionStatus}</span>}
          </div>
        )}

        {activeTab === 'Home' && (
          <div className="canvas-tool-group">
            <button
              type="button"
              className="canvas-tool-btn"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              onMouseDown={preventFocusLoss}
              disabled={!editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              className="canvas-tool-btn"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              onMouseDown={preventFocusLoss}
              disabled={!editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <Redo2 size={15} />
            </button>

            <div className="canvas-divider" />

            <button type="button" className="canvas-tool-btn" title="Cut" aria-label="Cut" onMouseDown={preventFocusLoss} onClick={handleCutSelection}>
              <Scissors size={15} />
            </button>
            <button type="button" className="canvas-tool-btn" title="Copy" aria-label="Copy" onMouseDown={preventFocusLoss} onClick={handleCopySelection}>
              <Copy size={15} />
            </button>
            <button type="button" className="canvas-tool-btn" title="Paste" aria-label="Paste" onMouseDown={preventFocusLoss} onClick={handlePasteClipboard}>
              <Clipboard size={15} />
            </button>
            <button
              type="button"
              className="canvas-tool-btn"
              title="Select All (Ctrl+A)"
              aria-label="Select All"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().selectAll().run()}
            >
              <CheckSquare size={15} />
            </button>

            <div className="canvas-divider" />

            <select
              aria-label="Block Style"
              className="canvas-select"
              value={currentHeadingValue}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'p') editor?.chain().focus().setParagraph().run();
                else if (v === 'h1') editor?.chain().focus().toggleHeading({ level: 1 }).run();
                else if (v === 'h2') editor?.chain().focus().toggleHeading({ level: 2 }).run();
                else if (v === 'h3') editor?.chain().focus().toggleHeading({ level: 3 }).run();
              }}
            >
              <option value="p">Normal</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>

            <select
              aria-label="Font Family"
              className="canvas-select"
              value={currentFontFamily}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) editor?.chain().focus().unsetFontFamily().run();
                else editor?.chain().focus().setFontFamily(val).run();
              }}
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.label} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Font Size"
              className="canvas-select"
              value={currentFontSize}
              onChange={(e) => editor?.chain().focus().setFontSize(e.target.value).run()}
            >
              {FONT_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>

            <div className="canvas-divider" />

            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('heading', { level: 1 }) ? 'active' : ''}`}
              title="Heading 1"
              aria-label="Heading 1"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
            >
              <Heading1 size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('heading', { level: 2 }) ? 'active' : ''}`}
              title="Heading 2"
              aria-label="Heading 2"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            >
              <Heading2 size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('heading', { level: 3 }) ? 'active' : ''}`}
              title="Heading 3"
              aria-label="Heading 3"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
            >
              <Heading3 size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('bold') ? 'active' : ''}`}
              title="Bold (Ctrl+B)"
              aria-label="Bold"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('italic') ? 'active' : ''}`}
              title="Italic (Ctrl+I)"
              aria-label="Italic"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <Italic size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('underline') ? 'active' : ''}`}
              title="Underline (Ctrl+U)"
              aria-label="Underline"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
            >
              <Underline size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('strike') ? 'active' : ''}`}
              title="Strikethrough"
              aria-label="Strikethrough"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleStrike().run()}
            >
              <Strikethrough size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('subscript') ? 'active' : ''}`}
              title="Subscript"
              aria-label="Subscript"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleSubscript().run()}
            >
              <SubscriptIcon size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('superscript') ? 'active' : ''}`}
              title="Superscript"
              aria-label="Superscript"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleSuperscript().run()}
            >
              <SuperscriptIcon size={15} />
            </button>

            <div className="canvas-divider" />

            <label
              className="canvas-color-btn"
              title="Text Color"
              onMouseDown={() => {
                if (editor) {
                  savedColorSelRef.current = {
                    from: editor.state.selection.from,
                    to: editor.state.selection.to
                  };
                }
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 800, borderBottom: `3px solid ${textColor}` }}>A</span>
              <input
                type="color"
                aria-label="Text Color"
                value={textColor}
                onFocus={() => {
                  if (editor && !savedColorSelRef.current) {
                    savedColorSelRef.current = {
                      from: editor.state.selection.from,
                      to: editor.state.selection.to
                    };
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setTextColor(val);
                  if (editor) {
                    const sel = savedColorSelRef.current;
                    if (sel && sel.to > sel.from) {
                      editor.chain().focus().setTextSelection(sel).setColor(val).run();
                    } else {
                      editor.chain().focus().setColor(val).run();
                    }
                  }
                }}
              />
            </label>
            <label
              className="canvas-color-btn"
              title="Highlight Color"
              onMouseDown={() => {
                if (editor) {
                  savedColorSelRef.current = {
                    from: editor.state.selection.from,
                    to: editor.state.selection.to
                  };
                }
              }}
            >
              <Highlighter size={14} />
              <input
                type="color"
                aria-label="Highlight Color"
                value={highlightColor}
                onFocus={() => {
                  if (editor && !savedColorSelRef.current) {
                    savedColorSelRef.current = {
                      from: editor.state.selection.from,
                      to: editor.state.selection.to
                    };
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setHighlightColor(val);
                  if (editor) {
                    const sel = savedColorSelRef.current;
                    if (sel && sel.to > sel.from) {
                      editor.chain().focus().setTextSelection(sel).setHighlight({ color: val }).run();
                    } else {
                      editor.chain().focus().setHighlight({ color: val }).run();
                    }
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="canvas-tool-btn"
              title="Clear Formatting"
              aria-label="Clear Formatting"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
            >
              <RemoveFormatting size={15} />
            </button>

            <div className="canvas-divider" />

            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive({ textAlign: 'left' }) ? 'active' : ''}`}
              title="Align Left"
              aria-label="Align Left"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().setTextAlign('left').run()}
            >
              <AlignLeft size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive({ textAlign: 'center' }) ? 'active' : ''}`}
              title="Align Center"
              aria-label="Align Center"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().setTextAlign('center').run()}
            >
              <AlignCenter size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive({ textAlign: 'right' }) ? 'active' : ''}`}
              title="Align Right"
              aria-label="Align Right"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().setTextAlign('right').run()}
            >
              <AlignRight size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive({ textAlign: 'justify' }) ? 'active' : ''}`}
              title="Justify"
              aria-label="Justify"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
            >
              <AlignJustify size={15} />
            </button>

            <div className="canvas-divider" />

            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('bulletList') ? 'active' : ''}`}
              title="Bulleted List"
              aria-label="Bulleted List"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <List size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('orderedList') ? 'active' : ''}`}
              title="Numbered List"
              aria-label="Numbered List"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={15} />
            </button>
            <button
              type="button"
              className="canvas-tool-btn"
              title="Increase Indent"
              aria-label="Increase Indent"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().indent().run()}
            >
              <Indent size={15} />
            </button>
            <button
              type="button"
              className="canvas-tool-btn"
              title="Decrease Indent"
              aria-label="Decrease Indent"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().outdent().run()}
            >
              <Outdent size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('blockquote') ? 'active' : ''}`}
              title="Blockquote"
              aria-label="Blockquote"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            >
              <Quote size={15} />
            </button>
            <button
              type="button"
              className={`canvas-tool-btn ${editor?.isActive('codeBlock') ? 'active' : ''}`}
              title="Code Block"
              aria-label="Code Block"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            >
              <Code size={15} />
            </button>
          </div>
        )}

        {activeTab === 'Insert' && (
          <div className="canvas-tool-group" style={{ flexDirection: 'column', alignItems: 'flex-start', width: '100%' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().insertPageBreak().run()}
              >
                <FilePlus2 size={14} /> <span>Page Break</span>
              </button>

              <button
                type="button"
                className={`btn btn-outline btn-sm ${showTableConfig ? 'active' : ''}`}
                onClick={() => {
                  setShowTableConfig((v) => !v);
                  setShowImageInput(false);
                  setShowLinkInput(false);
                  setShowSpecialChars(false);
                }}
              >
                <TableIcon size={14} /> <span>Insert Table</span>
              </button>

              <button
                type="button"
                className={`btn btn-outline btn-sm ${showImageInput ? 'active' : ''}`}
                onClick={() => {
                  setShowImageInput((v) => !v);
                  setShowTableConfig(false);
                  setShowLinkInput(false);
                  setShowSpecialChars(false);
                }}
              >
                <ImageIcon size={14} /> <span>Insert Image</span>
              </button>

              <button
                type="button"
                className={`btn btn-outline btn-sm ${showLinkDialog || showLinkInput || editor?.isActive('link') ? 'active' : ''}`}
                onMouseDown={preventFocusLoss}
                onClick={() => handleOpenLinkDialog(false)}
              >
                <Link2 size={14} /> <span>Hyperlink</span>
              </button>

              {editor?.isActive('link') && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onMouseDown={preventFocusLoss}
                    onClick={() => openSafeExternalUrl(editor.getAttributes('link')?.href as string)}
                  >
                    <span>Open Link</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onMouseDown={preventFocusLoss}
                    onClick={handleRemoveLink}
                  >
                    <Unlink size={14} /> <span>Remove Link</span>
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              >
                <Minus size={14} /> <span>Horizontal Line</span>
              </button>

              <button
                type="button"
                className={`btn btn-outline btn-sm ${showSpecialChars ? 'active' : ''}`}
                onClick={() => {
                  setShowSpecialChars((v) => !v);
                  setShowTableConfig(false);
                  setShowImageInput(false);
                  setShowLinkInput(false);
                }}
              >
                <Omega size={14} /> <span>Special Characters</span>
              </button>
            </div>

            {showTableConfig && (
              <div className="canvas-subbar">
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Rows:
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tableRows}
                    onChange={(e) => setTableRows(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    className="canvas-mini-input"
                  />
                </label>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Cols:
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={tableCols}
                    onChange={(e) => setTableCols(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    className="canvas-mini-input"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    editor?.chain().focus().insertTable({ rows: tableRows, cols: tableCols, withHeaderRow: true }).run();
                    setShowTableConfig(false);
                  }}
                >
                  Create {tableRows}×{tableCols} Table
                </button>
              </div>
            )}

            {isTableActive && (
              <div className="canvas-subbar">
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Table Tools:</span>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addRowBefore().run()}>
                  + Row Above
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addRowAfter().run()}>
                  + Row Below
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addColumnBefore().run()}>
                  + Col Left
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addColumnAfter().run()}>
                  + Col Right
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteRow().run()}>
                  - Row
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteColumn().run()}>
                  - Col
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectTableRow().run()}>
                  Select Row
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectTableColumn().run()}>
                  Select Col
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectEntireTable().run()}>
                  Select Table
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().mergeCells().run()}>
                  Merge Cells
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().splitCell().run()}>
                  Split Cell
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onMouseDown={preventFocusLoss}
                  onClick={() => editor?.chain().focus().distributeColumnsEvenly(Math.max(360, pageDims.widthPx - marginPx.left - marginPx.right - 20)).run()}
                >
                  Distribute Cols
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => handleMoveTable('up')}>
                  Move Up
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => handleMoveTable('down')}>
                  Move Down
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => setShowTableProps((v) => !v)}>
                  Table Properties
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteTable().run()}>
                  Delete Table
                </button>
              </div>
            )}

            {showImageInput && (
              <div className="canvas-subbar">
                <input
                  type="text"
                  className="input-field"
                  style={{ width: '260px', padding: '5px 10px', fontSize: '12px' }}
                  placeholder="Image URL (https://...)"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertImageUrl}>
                  Insert URL
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isUploadingImage}
                  onClick={() => imageFileRef.current?.click()}
                >
                  {isUploadingImage ? 'Uploading...' : 'Upload Permanent Image'}
                </button>
                <input ref={imageFileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" style={{ display: 'none' }} onChange={handleLocalImageFile} />
              </div>
            )}

            {showLinkInput && (
              <div className="canvas-subbar">
                <input
                  type="text"
                  className="input-field"
                  style={{ width: '280px', padding: '5px 10px', fontSize: '12px' }}
                  placeholder="https://example.com"
                  value={linkUrlInput}
                  onChange={(e) => setLinkUrlInput(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyLink}>
                  Apply Link
                </button>
              </div>
            )}

            {showSpecialChars && (
              <div className="canvas-subbar" style={{ flexWrap: 'wrap' }}>
                {SPECIAL_CHARS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    className="canvas-tool-btn"
                    onMouseDown={preventFocusLoss}
                    onClick={() => editor?.chain().focus().insertContent(ch).run()}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Layout' && (
          <div className="canvas-tool-group" style={{ flexDirection: 'column', alignItems: 'flex-start', width: '100%' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Page Size:
                <select
                  aria-label="Page Size"
                  className="canvas-select"
                  value={pageSettings.pageSize}
                  onChange={(e) => updatePageSettings({ pageSize: e.target.value as PageSizeKey })}
                >
                  {(Object.keys(PAGE_DIMENSIONS_MM) as PageSizeKey[]).map((key) => (
                    <option key={key} value={key}>
                      {PAGE_DIMENSIONS_MM[key].label}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Orientation:
                <select
                  aria-label="Page Orientation"
                  className="canvas-select"
                  value={pageSettings.orientation}
                  onChange={(e) => updatePageSettings({ orientation: e.target.value as 'portrait' | 'landscape' })}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Margins:
                <select
                  aria-label="Margin Preset"
                  className="canvas-select"
                  value={pageSettings.marginPreset}
                  onChange={(e) => handleMarginPresetChange(e.target.value as MarginPreset)}
                >
                  <option value="normal">Normal (25.4mm)</option>
                  <option value="narrow">Narrow (12.7mm)</option>
                  <option value="wide">Wide (38.1mm L/R)</option>
                  <option value="custom">Custom (mm)</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Line:
                <select
                  aria-label="Line Spacing"
                  className="canvas-select"
                  defaultValue="1.7"
                  onChange={(e) => editor?.chain().focus().setLineHeight(e.target.value).run()}
                >
                  <option value="1.0">1.0</option>
                  <option value="1.15">1.15</option>
                  <option value="1.5">1.5</option>
                  <option value="1.7">1.7</option>
                  <option value="2.0">2.0</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Paragraph:
                <select
                  aria-label="Paragraph Spacing"
                  className="canvas-select"
                  defaultValue="14px"
                  onChange={(e) => editor?.chain().focus().setParagraphSpacing(e.target.value).run()}
                >
                  <option value="0px">0px</option>
                  <option value="8px">8px</option>
                  <option value="14px">14px</option>
                  <option value="22px">22px</option>
                </select>
              </label>

              <button
                type="button"
                className={`btn btn-outline btn-sm ${pageSettings.showRuler ? 'active' : ''}`}
                onClick={() => updatePageSettings({ showRuler: !pageSettings.showRuler })}
              >
                <Ruler size={13} /> <span>Ruler</span>
              </button>
            </div>

            {pageSettings.marginPreset === 'custom' && (
              <div className="canvas-subbar">
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Custom Margins (mm):</span>
                {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                  <label key={side} style={{ fontSize: '12px', fontWeight: 600, textTransform: 'capitalize' }}>
                    {side}:
                    <input
                      type="number"
                      min={5}
                      max={80}
                      aria-label={`Margin ${side}`}
                      value={pageSettings.margins[side]}
                      onChange={(e) =>
                        updatePageSettings({
                          margins: {
                            ...pageSettings.margins,
                            [side]: Math.max(5, Math.min(80, Number(e.target.value) || 5))
                          }
                        })
                      }
                      className="canvas-mini-input"
                    />
                  </label>
                ))}
              </div>
            )}

            <div className="canvas-subbar">
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={pageSettings.headerEnabled}
                  onChange={(e) => updatePageSettings({ headerEnabled: e.target.checked })}
                />
                Header
              </label>
              <input
                type="text"
                aria-label="Header Text"
                className="input-field"
                style={{ width: '160px', padding: '4px 8px', fontSize: '12px' }}
                value={pageSettings.headerText}
                onChange={(e) => updatePageSettings({ headerText: e.target.value })}
                disabled={!pageSettings.headerEnabled}
              />
              <select
                aria-label="Header Alignment"
                className="canvas-select"
                value={pageSettings.headerAlign}
                onChange={(e) => updatePageSettings({ headerAlign: e.target.value as 'left' | 'center' | 'right' })}
                disabled={!pageSettings.headerEnabled}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={pageSettings.footerEnabled}
                  onChange={(e) => updatePageSettings({ footerEnabled: e.target.checked })}
                />
                Footer
              </label>
              <input
                type="text"
                aria-label="Footer Text"
                className="input-field"
                style={{ width: '160px', padding: '4px 8px', fontSize: '12px' }}
                value={pageSettings.footerText}
                onChange={(e) => updatePageSettings({ footerText: e.target.value })}
                disabled={!pageSettings.footerEnabled}
              />
              <select
                aria-label="Footer Alignment"
                className="canvas-select"
                value={pageSettings.footerAlign}
                onChange={(e) => updatePageSettings({ footerAlign: e.target.value as 'left' | 'center' | 'right' })}
                disabled={!pageSettings.footerEnabled}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={pageSettings.showPageNumbers}
                  onChange={(e) => updatePageSettings({ showPageNumbers: e.target.checked })}
                />
                Page #
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                Author:
                <input
                  type="text"
                  aria-label="Document Author"
                  className="input-field"
                  style={{ width: '130px', padding: '4px 8px', fontSize: '12px' }}
                  placeholder="Document Author"
                  value={pageSettings.author}
                  onChange={(e) => updatePageSettings({ author: e.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'Review' && (
          <div className="canvas-tool-group" style={{ flexWrap: 'wrap', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <Search size={14} color="#6E56CF" />
              <input
                type="text"
                className="input-field"
                style={{ width: '170px', padding: '5px 10px', fontSize: '12px' }}
                placeholder="Find text..."
                aria-label="Find text"
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value);
                  setLastFindIndex(-1);
                }}
              />
              <input
                type="text"
                className="input-field"
                style={{ width: '170px', padding: '5px 10px', fontSize: '12px' }}
                placeholder="Replace with..."
                aria-label="Replace with"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#4B5565' }}>
                <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />
                Match case
              </label>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleFindNext}>
                Find Next ({lastFindIndex >= 0 && findMatches.length > 0 ? `${lastFindIndex + 1}/${findMatches.length}` : findMatches.length})
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleReplaceCurrent}>
                <Replace size={13} /> <span>Replace</span>
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleReplaceAll}>
                Replace All
              </button>
            </div>
          </div>
        )}

        {activeTab === 'AI Tools' && (
          <div className="canvas-tool-group">
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#6E56CF', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} />
              AI Writing Assistant:
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setAiPanelOpen((v) => !v)}
            >
              <Sparkles size={13} />
              <span>{aiPanelOpen ? 'Hide AI Assistant' : 'Open AI Assistant Panel'}</span>
            </button>
            <span className="canvas-step-badge">Awaiting AI Gateway provider configuration</span>
          </div>
        )}

        {isImageActive && (
          <div className="canvas-subbar" aria-label="Contextual Image Toolbar">
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Image Tools:</span>
            {(['left', 'center', 'right'] as const).map((a) => (
              <button
                key={a}
                type="button"
                className={`btn btn-outline btn-sm ${editor?.getAttributes('image')?.align === a ? 'active' : ''}`}
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().updateImageLayout({ align: a }).run()}
              >
                Align {a[0].toUpperCase() + a.slice(1)}
              </button>
            ))}
            {(['25%', '50%', '75%', '100%'] as const).map((w) => (
              <button
                key={w}
                type="button"
                className="btn btn-outline btn-sm"
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().updateImageLayout({ width: w, height: null }).run()}
              >
                {w}
              </button>
            ))}
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              W:
              <input
                type="number"
                min={48}
                max={900}
                aria-label="Image Width Px"
                className="canvas-mini-input"
                value={imgWidthInput}
                onChange={(e) => setImgWidthInput(e.target.value)}
              />
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              H:
              <input
                type="number"
                min={36}
                max={1200}
                placeholder="auto"
                aria-label="Image Height Px"
                className="canvas-mini-input"
                value={imgHeightInput}
                onChange={(e) => setImgHeightInput(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => {
                const wNum = Math.max(48, Math.min(900, Number(imgWidthInput) || 240));
                const hNum = Number(imgHeightInput);
                editor
                  ?.chain()
                  .focus()
                  .updateImageLayout({
                    width: `${wNum}px`,
                    height: Number.isFinite(hNum) && hNum >= 36 ? `${Math.round(hNum)}px` : null
                  })
                  .run();
              }}
            >
              Resize
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().updateImageLayout({ width: '100%', height: null }).run()}
            >
              Reset Size
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isUploadingImage}
              onMouseDown={preventFocusLoss}
              onClick={() => replaceImageFileRef.current?.click()}
            >
              Replace Image
            </button>
            <input
              ref={replaceImageFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={handleReplaceImageFile}
            />
            <button
              type="button"
              className={`btn btn-outline btn-sm ${editor?.getAttributes('image')?.href ? 'active' : ''}`}
              onMouseDown={preventFocusLoss}
              onClick={() => handleOpenLinkDialog(true)}
            >
              <Link2 size={13} /> <span>{editor?.getAttributes('image')?.href ? 'Edit Hyperlink' : 'Add Hyperlink'}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().deleteSelection().run()}
            >
              <Trash2 size={13} /> <span>Delete Image</span>
            </button>
          </div>
        )}

        {(editor?.isActive('link') || (isImageActive && Boolean(editor?.getAttributes('image')?.href))) && (
          <div className="canvas-subbar" aria-label="Contextual Link Bar">
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Active Link:</span>
            <span
              style={{
                fontSize: '12px',
                color: '#334155',
                maxWidth: '340px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {(isImageActive
                ? (editor?.getAttributes('image')?.href as string)
                : (editor?.getAttributes('link')?.href as string)) || ''}
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => handleOpenLinkDialog(isImageActive)}
            >
              Edit Link
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => {
                const href = isImageActive
                  ? (editor?.getAttributes('image')?.href as string)
                  : (editor?.getAttributes('link')?.href as string);
                openSafeExternalUrl(href);
              }}
            >
              Open Link
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={handleRemoveLink}
            >
              <Unlink size={13} /> <span>Remove Link</span>
            </button>
          </div>
        )}

        {isTableActive && activeTab !== 'Insert' && (
          <div className="canvas-subbar" aria-label="Contextual Table Tools">
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Table Tools:</span>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addRowBefore().run()}>
              + Row Above
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addRowAfter().run()}>
              + Row Below
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addColumnBefore().run()}>
              + Col Left
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addColumnAfter().run()}>
              + Col Right
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteRow().run()}>
              - Row
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteColumn().run()}>
              - Col
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectTableRow().run()}>
              Select Row
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectTableColumn().run()}>
              Select Col
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().selectEntireTable().run()}>
              Select Table
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().mergeCells().run()}>
              Merge Cells
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().splitCell().run()}>
              Split Cell
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onMouseDown={preventFocusLoss}
              onClick={() => editor?.chain().focus().distributeColumnsEvenly(Math.max(360, pageDims.widthPx - marginPx.left - marginPx.right - 20)).run()}
            >
              Distribute Cols
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => handleMoveTable('up')}>
              Move Up
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => handleMoveTable('down')}>
              Move Down
            </button>
            <button type="button" className={`btn btn-outline btn-sm ${showTableProps ? 'active' : ''}`} onMouseDown={preventFocusLoss} onClick={() => setShowTableProps((v) => !v)}>
              Table Properties
            </button>
            <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteTable().run()}>
              Delete Table
            </button>
          </div>
        )}

        {isTableActive && (
          <div className="canvas-subbar" aria-label="Cell Formatting">
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Cell Format:</span>
            {(['left', 'center', 'right'] as const).map((al) => (
              <button
                key={al}
                type="button"
                className="btn btn-outline btn-sm"
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().setCellAttribute('textAlign', al).run()}
              >
                Cell {al[0].toUpperCase() + al.slice(1)}
              </button>
            ))}
            {(['top', 'middle', 'bottom'] as const).map((va) => (
              <button
                key={va}
                type="button"
                className="btn btn-outline btn-sm"
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().setCellAttribute('verticalAlign', va).run()}
              >
                V-{va[0].toUpperCase() + va.slice(1)}
              </button>
            ))}
            <label
              className="canvas-color-btn"
              title="Cell Background Color"
              style={{ width: 'auto', padding: '0 8px', gap: '4px', fontSize: '11px', fontWeight: 600 }}
              onMouseDown={() => {
                if (editor) {
                  savedColorSelRef.current = { from: editor.state.selection.from, to: editor.state.selection.to };
                }
              }}
            >
              <span>Cell Fill</span>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: cellBgColor, border: '1px solid #CBD5E1' }} />
              <input
                type="color"
                aria-label="Cell Background Color"
                value={cellBgColor}
                onChange={(e) => {
                  const val = e.target.value;
                  setCellBgColor(val);
                  editor?.chain().focus().setCellAttribute('backgroundColor', val).run();
                }}
              />
            </label>
          </div>
        )}

        {isTableActive && showTableProps && (
          <div className="canvas-subbar" aria-label="Table Properties">
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Table Properties:</span>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Width:
              <select
                aria-label="Table Width"
                className="canvas-select"
                style={{ marginLeft: '4px' }}
                value={(editor?.getAttributes('table')?.tableWidth as string) || '100%'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ tableWidth: e.target.value }).run()}
              >
                <option value="100%">100%</option>
                <option value="75%">75%</option>
                <option value="50%">50%</option>
                <option value="500px">500px</option>
                <option value="360px">360px</option>
              </select>
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Align:
              <select
                aria-label="Table Alignment"
                className="canvas-select"
                style={{ marginLeft: '4px' }}
                value={(editor?.getAttributes('table')?.tableAlign as string) || 'left'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ tableAlign: e.target.value }).run()}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Padding:
              <select
                aria-label="Cell Padding"
                className="canvas-select"
                style={{ marginLeft: '4px' }}
                value={(editor?.getAttributes('table')?.cellPadding as string) || '8px 10px'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ cellPadding: e.target.value }).run()}
              >
                <option value="4px 6px">Compact</option>
                <option value="8px 10px">Normal</option>
                <option value="12px 16px">Relaxed</option>
              </select>
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Spacing:
              <select
                aria-label="Cell Spacing"
                className="canvas-select"
                style={{ marginLeft: '4px' }}
                value={(editor?.getAttributes('table')?.cellSpacing as string) || '0px'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ cellSpacing: e.target.value }).run()}
              >
                <option value="0px">0px</option>
                <option value="2px">2px</option>
                <option value="4px">4px</option>
                <option value="6px">6px</option>
              </select>
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Border:
              <select
                aria-label="Border Style"
                className="canvas-select"
                style={{ marginLeft: '4px' }}
                value={(editor?.getAttributes('table')?.borderStyle as string) || 'solid'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ borderStyle: e.target.value }).run()}
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">None</option>
              </select>
            </label>
            <select
              aria-label="Border Width"
              className="canvas-select"
              value={(editor?.getAttributes('table')?.borderWidth as string) || '1px'}
              onChange={(e) => editor?.chain().focus().setTableProperties({ borderWidth: e.target.value }).run()}
            >
              <option value="1px">1px</option>
              <option value="2px">2px</option>
              <option value="3px">3px</option>
            </select>
            <label className="canvas-color-btn" title="Table Border Color">
              <span style={{ fontSize: '10px', fontWeight: 700 }}>Bdr</span>
              <input
                type="color"
                aria-label="Border Color"
                value={(editor?.getAttributes('table')?.borderColor as string) || '#CBD5E1'}
                onChange={(e) => editor?.chain().focus().setTableProperties({ borderColor: e.target.value }).run()}
              />
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Col W:
              <input
                type="number"
                min={40}
                max={800}
                aria-label="Column Width Px"
                className="canvas-mini-input"
                value={tableColWidthInput}
                onChange={(e) => setTableColWidthInput(Number(e.target.value) || 80)}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ marginLeft: '4px' }}
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().setColumnWidthPx(tableColWidthInput).run()}
              >
                Set
              </button>
            </label>
            <label style={{ fontSize: '11px', fontWeight: 600 }}>
              Row H:
              <input
                type="number"
                min={24}
                max={400}
                aria-label="Row Height Px"
                className="canvas-mini-input"
                value={tableRowHeightInput}
                onChange={(e) => setTableRowHeightInput(Number(e.target.value) || 40)}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ marginLeft: '4px' }}
                onMouseDown={preventFocusLoss}
                onClick={() => editor?.chain().focus().setRowHeight(`${tableRowHeightInput}px`).run()}
              >
                Set
              </button>
            </label>
          </div>
        )}
      </div>

      {/* Microsoft Word-Style Workspace + Collapsible AI Assistant Panel */}
      <div className="wp-main-split">
        <div ref={viewportRef} className="wp-workspace-viewport">
        {pageSettings.viewMode === 'print-layout' ? (
          <div
            className="wp-zoom-outer"
            style={{
              width: `${Math.round(pageDims.widthPx * scale)}px`,
              minHeight: `${Math.round(Math.max(pageDims.heightPx, contentHeightPx) * scale) + 40}px`
            }}
          >
            <div
              className="wp-zoom-inner"
              style={{
                width: `${pageDims.widthPx}px`,
                transform: `scale(${scale})`,
                transformOrigin: 'top left'
              }}
            >
              {pageSettings.showRuler && (
                <div className="wp-ruler wp-no-print" aria-label="Document Ruler">
                  <div className="wp-ruler-margin left" style={{ width: `${marginPx.left}px` }} />
                  <div className="wp-ruler-margin right" style={{ width: `${marginPx.right}px` }} />
                  {rulerTicks.map((t) => (
                    <div
                      key={t.mm}
                      className={`wp-ruler-tick ${t.isMajor ? 'major' : ''}`}
                      style={{ left: `${t.px}px` }}
                    >
                      {t.isMajor && t.mm > 0 && <span>{t.mm / 10}</span>}
                    </div>
                  ))}
                </div>
              )}

              <div
                ref={sheetRef}
                className="wp-page-sheet"
                onMouseMove={handleSheetMouseMove}
                onMouseLeave={() => {
                  setHoveredTableInfo(null);
                  scheduleHideLinkTooltip();
                }}
                style={{
                  width: `${pageDims.widthPx}px`,
                  minHeight: `${pageDims.heightPx}px`,
                  paddingTop: `${marginPx.top}px`,
                  paddingRight: `${marginPx.right}px`,
                  paddingBottom: `${marginPx.bottom}px`,
                  paddingLeft: `${marginPx.left}px`
                }}
              >
                {hoveredLinkInfo && (
                  <div
                    className="wp-link-tooltip wp-no-print"
                    role="tooltip"
                    aria-label="Hyperlink Preview Tooltip"
                    style={{
                      top: `${hoveredLinkInfo.top}px`,
                      left: `${hoveredLinkInfo.left}px`
                    }}
                    onMouseEnter={() => {
                      if (linkHideTimerRef.current) {
                        window.clearTimeout(linkHideTimerRef.current);
                        linkHideTimerRef.current = null;
                      }
                    }}
                    onMouseLeave={scheduleHideLinkTooltip}
                  >
                    <span className="wp-link-tooltip-url" title={hoveredLinkInfo.href}>
                      {hoveredLinkInfo.href}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onMouseDown={preventFocusLoss}
                      onClick={() => openSafeExternalUrl(hoveredLinkInfo.href)}
                    >
                      Open Link
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onMouseDown={preventFocusLoss}
                      onClick={() => {
                        setHoveredLinkInfo(null);
                        handleOpenLinkDialog(hoveredLinkInfo.kind === 'image');
                      }}
                    >
                      Edit
                    </button>
                    <span style={{ fontSize: '10.5px', color: '#64748B' }}>Ctrl+Click</span>
                  </div>
                )}
                {hoveredTableInfo && (
                  <button
                    type="button"
                    className="wp-table-move-handle wp-no-print"
                    aria-label="Move or Select Table"
                    title="Drag to move table or click to select table"
                    style={{
                      top: `${Math.max(4, hoveredTableInfo.top - 10)}px`,
                      left: `${Math.max(4, hoveredTableInfo.left - 18)}px`
                    }}
                    onMouseDown={handleTableMoveHandleMouseDown}
                  >
                    <Move size={12} />
                  </button>
                )}
                {tableDropLineTop !== null && (
                  <div
                    className="wp-table-drop-line wp-no-print"
                    style={{ top: `${tableDropLineTop}px` }}
                  />
                )}
                {pageSettings.headerEnabled && (
                  <div
                    className="wp-header-region"
                    data-align={pageSettings.headerAlign}
                    style={{
                      textAlign: pageSettings.headerAlign,
                      height: `${HEADER_BOX_PX}px`
                    }}
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const edited = e.currentTarget.innerText.trim();
                      if (edited !== renderedHeaderText.trim()) {
                        updatePageSettings({ headerText: e.currentTarget.innerText });
                      }
                    }}
                  >
                    {renderedHeaderText}
                  </div>
                )}

                <EditorContent editor={editor} />

                <div
                  className="wp-last-page-filler"
                  style={{ height: `${paginatedInfo.lastPageFillerPx}px` }}
                />

                {(pageSettings.footerEnabled || pageSettings.showPageNumbers) && (
                  <div
                    className="wp-footer-region"
                    data-align={pageSettings.footerAlign}
                    style={{
                      textAlign: pageSettings.footerAlign,
                      height: `${FOOTER_BOX_PX}px`
                    }}
                  >
                    {pageSettings.footerAlign === 'center' && <span className="wp-footer-spacer" />}
                    <span className="wp-footer-text">{renderedFooterText}</span>
                    {pageSettings.showPageNumbers && (
                      <span className="wp-page-number">
                        Page {estimatedPageCount} of {estimatedPageCount}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div ref={sheetRef} className="wp-web-sheet">
            <EditorContent editor={editor} />
          </div>
        )}
        </div>

        <WordProcessorAiPanel
          isOpen={aiPanelOpen}
          onClose={() => setAiPanelOpen(false)}
          selectedText={
            editor ? editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, '\n') : ''
          }
          documentText={contentText}
          onReplaceSelection={(txt) => editor?.chain().focus().insertContent(txt).run()}
          onInsertBelow={(txt) => editor?.chain().focus().insertContent(`\n${txt}`).run()}
          onInsertIntoDocument={(txt) => editor?.chain().focus().insertContent(txt).run()}
        />
      </div>

      {/* Bottom Status Bar + View & Zoom Controls */}
      <div className="canvas-statusbar wp-no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span className="canvas-stat-pill">Pages (est.): <strong>{estimatedPageCount}</strong></span>
          <span>•</span>
          <span className="canvas-stat-pill">Words: <strong>{stats.words}</strong></span>
          <span>•</span>
          <span className="canvas-stat-pill">Characters: <strong>{stats.chars}</strong></span>
          {docTimestamps.updatedAt && (
            <>
              <span>•</span>
              <span className="canvas-stat-pill">
                Updated: <strong>{new Date(docTimestamps.updatedAt).toLocaleString()}</strong>
              </span>
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-outline btn-sm ${pageSettings.viewMode === 'print-layout' ? 'active' : ''}`}
            onClick={() => updatePageSettings({ viewMode: 'print-layout' })}
          >
            Print Layout
          </button>
          <button
            type="button"
            className={`btn btn-outline btn-sm ${pageSettings.viewMode === 'web-layout' ? 'active' : ''}`}
            onClick={() => updatePageSettings({ viewMode: 'web-layout' })}
          >
            Web Layout
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleFitToWidth}>
            Fit Width
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleFitToPage}>
            Fit Page
          </button>
          <button
            type="button"
            className="canvas-tool-btn"
            aria-label="Zoom Out"
            onClick={() => updatePageSettings({ zoom: Math.max(50, pageSettings.zoom - 10) })}
          >
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            min={50}
            max={200}
            step={5}
            aria-label="Zoom"
            value={pageSettings.zoom}
            onChange={(e) => updatePageSettings({ zoom: Number(e.target.value) })}
            style={{ width: '80px' }}
          />
          <button
            type="button"
            className="canvas-tool-btn"
            aria-label="Zoom In"
            onClick={() => updatePageSettings({ zoom: Math.min(200, pageSettings.zoom + 10) })}
          >
            <ZoomIn size={14} />
          </button>
          <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '40px' }}>{pageSettings.zoom}%</span>
        </div>
      </div>

      {/* My Documents Modal */}
      {showDocsModal && (
        <div className="wp-preview-overlay wp-no-print" role="dialog" aria-label="My Documents">
          <div className="wp-preview-modal" style={{ maxWidth: '760px', height: '78vh' }}>
            <div className="wp-preview-header">
              <strong>My Word Processor Documents ({docsList.length})</strong>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setShowDocsModal(false);
                    handleNewDocument();
                  }}
                >
                  <FileText size={13} /> <span>New Document</span>
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowDocsModal(false)}>
                  <X size={14} /> <span>Close</span>
                </button>
              </div>
            </div>
            <div style={{ padding: '12px 18px', borderBottom: '1px solid #E2E8F0', display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input-field"
                placeholder="Search documents by title..."
                aria-label="Search documents"
                value={docsSearch}
                onChange={(e) => {
                  setDocsSearch(e.target.value);
                  void loadMyDocuments(e.target.value);
                }}
                style={{ flex: 1 }}
              />
            </div>
            <div className="wp-preview-body" style={{ padding: '16px 18px' }}>
              {docsLoading ? (
                <div style={{ fontSize: '13px', color: '#64748B' }}>Loading your documents...</div>
              ) : docsList.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#64748B' }}>
                  No saved Word Processor documents found. Click Save to Library to save your current document.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {docsList.map((doc) => (
                    <div key={doc.id} className="wp-doc-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {renamingDocId === doc.id ? (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              type="text"
                              className="input-field"
                              value={renameDocValue}
                              onChange={(e) => setRenameDocValue(e.target.value)}
                              style={{ padding: '4px 8px', fontSize: '13px' }}
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleRenameDocSubmit(doc.id)}>
                              Save
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setRenamingDocId(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#111625' }}>
                              {doc.title} {doc.id === activeDocId && <span className="badge badge-primary" style={{ marginLeft: '6px' }}>Active</span>}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                              Last modified: {new Date(doc.updatedAt || doc.createdAt).toLocaleString()}
                            </div>
                          </>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            applyLoadedItem(doc);
                            setShowDocsModal(false);
                            navigate(`/user/office/word-processor/${doc.id}`, { replace: true });
                          }}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Rename"
                          onClick={() => {
                            setRenamingDocId(doc.id);
                            setRenameDocValue(doc.title);
                          }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Duplicate"
                          onClick={() => void handleDuplicateDoc(doc.id)}
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Delete"
                          onClick={() => setConfirmDeleteDoc(doc)}
                        >
                          <Trash2 size={12} color="#EF4444" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save As Modal */}
      {showSaveAsModal && (
        <div className="wp-preview-overlay wp-no-print" role="dialog" aria-label="Save As">
          <div className="wp-preview-modal" style={{ maxWidth: '420px', height: 'auto' }}>
            <div className="wp-preview-header">
              <strong>Save Document As</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowSaveAsModal(false)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                type="text"
                className="input-field"
                value={saveAsTitle}
                onChange={(e) => setSaveAsTitle(e.target.value)}
                placeholder="New document title..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowSaveAsModal(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={async () => {
                    const t = saveAsTitle.trim();
                    if (!t) return;
                    setDocumentTitle(t);
                    setShowSaveAsModal(false);
                    await performSave({ forceNew: true, titleOverride: t });
                  }}
                >
                  Save Copy
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hyperlink Dialog */}
      {showLinkDialog && (
        <div className="wp-preview-overlay wp-no-print" role="dialog" aria-label="Hyperlink Dialog">
          <div className="wp-preview-modal" style={{ maxWidth: '460px', height: 'auto' }}>
            <div className="wp-preview-header">
              <strong>
                {savedLinkTargetRef.current?.kind === 'image'
                  ? 'Image Hyperlink'
                  : savedLinkTargetRef.current?.href
                  ? 'Edit Hyperlink'
                  : 'Insert Hyperlink'}
              </strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setShowLinkDialog(false);
                  setLinkErrorText(null);
                }}
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {savedLinkTargetRef.current?.kind === 'text' && savedLinkTargetRef.current.from === savedLinkTargetRef.current.to && (
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  Display Text
                  <input
                    type="text"
                    className="input-field"
                    aria-label="Hyperlink Text"
                    placeholder="Link label (defaults to URL)"
                    value={linkTextInput}
                    onChange={(e) => setLinkTextInput(e.target.value)}
                  />
                </label>
              )}
              {savedLinkTargetRef.current?.kind === 'text' && savedLinkTargetRef.current.from < savedLinkTargetRef.current.to && (
                <div style={{ fontSize: '12px', color: '#475569', background: '#F8FAFC', padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                  <strong>Selected Text:</strong> {savedLinkTargetRef.current.text}
                </div>
              )}
              {savedLinkTargetRef.current?.kind === 'image' && (
                <div style={{ fontSize: '12px', color: '#475569', background: '#F8FAFC', padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                  Target: <strong>Selected Image</strong> (Ctrl+Click image in editor to open)
                </div>
              )}
              <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                URL (https://, http://, mailto:, tel:)
                <input
                  type="text"
                  className="input-field"
                  aria-label="Hyperlink URL"
                  placeholder="https://example.com or mailto:team@example.com"
                  value={linkUrlInput}
                  onChange={(e) => {
                    setLinkUrlInput(e.target.value);
                    setLinkErrorText(null);
                  }}
                />
              </label>
              {linkErrorText && (
                <div role="alert" style={{ fontSize: '12px', color: '#B91C1C', background: '#FEF2F2', padding: '6px 10px', borderRadius: '6px', border: '1px solid #FCA5A5' }}>
                  {linkErrorText}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {savedLinkTargetRef.current?.href && (
                    <>
                      <button type="button" className="btn btn-outline btn-sm" onClick={handleRemoveLink}>
                        <Unlink size={13} /> <span>Remove Link</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          const v = validateAndNormalizeHref(linkUrlInput);
                          if (v.ok && v.href) {
                            window.open(v.href, '_blank', 'noopener,noreferrer');
                          }
                        }}
                      >
                        <span>Open Link</span>
                      </button>
                    </>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setShowLinkDialog(false);
                      setLinkErrorText(null);
                    }}
                  >
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyLink}>
                    Apply Link
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteDoc && (
        <div className="wp-preview-overlay wp-no-print" role="dialog" aria-label="Confirm Delete Document">
          <div className="wp-preview-modal" style={{ maxWidth: '420px', height: 'auto' }}>
            <div className="wp-preview-header">
              <strong>Delete Document?</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDeleteDoc(null)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: '18px', fontSize: '13px', color: '#475569' }}>
              Are you sure you want to delete <strong>{confirmDeleteDoc.title}</strong>? Shared image attachments will remain safely preserved.
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDeleteDoc(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary btn-sm" style={{ background: '#EF4444' }} onClick={() => void handleDeleteDocConfirm()}>
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print Preview Modal */}
      {showPrintPreview && (
        <div className="wp-preview-overlay wp-no-print" role="dialog" aria-label="Print Preview">
          <div className="wp-preview-modal">
            <div className="wp-preview-header">
              <div>
                <strong>Print Preview</strong> — {PAGE_DIMENSIONS_MM[pageSettings.pageSize].label}, {pageSettings.orientation} ({printPreviewPages.length} {printPreviewPages.length === 1 ? 'Page' : 'Pages'})
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> <span>Print Now</span>
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowPrintPreview(false)} aria-label="Close Print Preview">
                  <X size={14} /> <span>Close</span>
                </button>
              </div>
            </div>
            <div className="wp-preview-body">
              {printPreviewPages.map((pg) => (
                <div
                  key={pg.pageNum}
                  className="wp-page-sheet wp-preview-page"
                  data-preview-page={pg.pageNum}
                  style={{
                    width: `${pageDims.widthPx}px`,
                    height: `${pageDims.heightPx}px`,
                    paddingTop: `${marginPx.top}px`,
                    paddingRight: `${marginPx.right}px`,
                    paddingBottom: `${marginPx.bottom}px`,
                    paddingLeft: `${marginPx.left}px`,
                    margin: '0 auto'
                  }}
                >
                  {pageSettings.headerEnabled && (
                    <div
                      className="wp-header-region"
                      data-align={pageSettings.headerAlign}
                      style={{ textAlign: pageSettings.headerAlign, height: `${HEADER_BOX_PX}px` }}
                    >
                      {pg.headerText}
                    </div>
                  )}
                  <div
                    className="canvas-editor-area wp-preview-page-body"
                    dangerouslySetInnerHTML={{ __html: pg.bodyHtml }}
                  />
                  {(pageSettings.footerEnabled || pageSettings.showPageNumbers) && (
                    <div
                      className="wp-footer-region"
                      data-align={pageSettings.footerAlign}
                      style={{ textAlign: pageSettings.footerAlign, height: `${FOOTER_BOX_PX}px` }}
                    >
                      {pageSettings.footerAlign === 'center' && <span className="wp-footer-spacer" />}
                      <span className="wp-footer-text">{pg.footerText}</span>
                      {pageSettings.showPageNumbers && (
                        <span className="wp-page-number">
                          Page {pg.pageNum} of {printPreviewPages.length}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
