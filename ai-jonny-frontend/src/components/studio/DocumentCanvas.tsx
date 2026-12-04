import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import UnderlineExtension from '@tiptap/extension-underline';
import HighlightExtension from '@tiptap/extension-highlight';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import FontFamily from '@tiptap/extension-font-family';
import TextAlign from '@tiptap/extension-text-align';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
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
import { FontSize, ParagraphLayout, CustomImage, PageBreak } from './tiptapExtensions';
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
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const saveSeqRef = useRef(0);
  const latestAppliedSeqRef = useRef(0);
  const tabIdRef = useRef(`tab_${Math.random().toString(36).slice(2, 10)}`);
  const attBlobCacheRef = useRef<Map<string, string>>(new Map());
  const activeDocIdRef = useRef<string | null>(activeDocId);
  activeDocIdRef.current = activeDocId;

  // Page Setup & View State (serializable for persistence)
  const [pageSettings, setPageSettings] = useState<PageSettings>(() =>
    createDefaultPageSettings(user?.fullName || 'Zunme Author')
  );
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [explicitBreaks, setExplicitBreaks] = useState(0);
  const [contentHeightPx, setContentHeightPx] = useState(600);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Colors
  const [textColor, setTextColor] = useState('#111625');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');

  // Insert Popovers / Inline Controls
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [showTableConfig, setShowTableConfig] = useState(false);
  const [showSpecialChars, setShowSpecialChars] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const imageFileRef = useRef<HTMLInputElement>(null);

  // Find & Replace
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [lastFindIndex, setLastFindIndex] = useState(0);

  const recoveryKey = useMemo(
    () => `wp_recovery_${user?.id || 'anon'}_${activeDocId || 'new'}`,
    [user?.id, activeDocId]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] }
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
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      CustomImage.configure({ inline: false, allowBase64: true }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' }
      }),
      PageBreak
    ],
    content: INITIAL_DOC_CONTENT,
    editorProps: {
      attributes: {
        class: 'canvas-editor-area',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Document Content Canvas'
      }
    },
    onCreate: ({ editor: ed }) => {
      setContentHtml(ed.getHTML());
      setContentText(ed.getText());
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
        setDocTimestamps({ createdAt: item.createdAt, updatedAt: item.updatedAt || item.createdAt });
        if (parsed?.pageSettings) {
          setPageSettings({ ...createDefaultPageSettings(user?.fullName || 'Zunme Author'), ...parsed.pageSettings });
        }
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
        setSaveStatus('saved');
        setSaveErrorText(null);
        setConflictBanner(null);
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

  // Load document by route param or restore latest saved document on mount
  useEffect(() => {
    if (!editor || !user?.id) return;
    let cancelled = false;

    const initLoad = async () => {
      if (initialDocumentId) {
        const item = await storageService.getWordDocument(initialDocumentId);
        if (!cancelled && item) {
          applyLoadedItem(item);
        } else if (!cancelled) {
          showToast('Document not found or unauthorized.', 'error');
        }
        return;
      }

      const lastId = localStorage.getItem(`wp_last_doc_id_${user.id}`);
      if (lastId) {
        const lastItem = await storageService.getWordDocument(lastId);
        if (!cancelled && lastItem) {
          applyLoadedItem(lastItem);
          return;
        }
      }

      const docs = await storageService.listWordDocuments().catch(() => []);
      if (!cancelled && docs.length > 0) {
        applyLoadedItem(docs[0]);
      }
    };

    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [editor, user?.id, initialDocumentId, applyLoadedItem, showToast]);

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

  // Hydrate authenticated attachment images (/api/attachments/:id/file) via Bearer blob fetch
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const imgs = Array.from(sheet.querySelectorAll('img'));
    for (const img of imgs) {
      const rawSrc = img.getAttribute('data-att-src') || img.getAttribute('src') || '';
      const match = rawSrc.match(/\/api\/attachments\/([^/]+)\/file/);
      if (match && match[1]) {
        const attId = match[1];
        img.setAttribute('data-att-src', rawSrc);
        const cached = attBlobCacheRef.current.get(attId);
        if (cached) {
          if (img.src !== cached) img.src = cached;
        } else {
          storageService
            .fetchAttachmentBlob(attId)
            .then((blob) => {
              const objUrl = URL.createObjectURL(blob);
              attBlobCacheRef.current.set(attId, objUrl);
              img.src = objUrl;
            })
            .catch(() => {});
        }
      }
    }
  }, [contentHtml]);

  // Revoke cached object URLs on unmount
  useEffect(() => {
    return () => {
      attBlobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      attBlobCacheRef.current.clear();
    };
  }, []);

  // Safe logout / user-switch cleanup (prevents cross-user draft/blob leakage)
  const prevUserIdRef = useRef<string | undefined>(user?.id);
  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== user?.id) {
      setActiveDocId(null);
      setDocTimestamps({});
      setRecoveryDraft(null);
      setConflictBanner(null);
      setSaveStatus('saved');
      attBlobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      attBlobCacheRef.current.clear();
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
          setDocTimestamps({ createdAt: created.createdAt, updatedAt: created.updatedAt || created.createdAt });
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
            expectedUpdatedAt: docTimestamps.updatedAt,
            forceOverwrite: opts?.forceOverwrite
          });
          setDocTimestamps((prev) => ({ ...prev, updatedAt: updRes.updatedAt || new Date().toISOString() }));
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
      showToast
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
    setDocTimestamps({});
    setPageSettings(createDefaultPageSettings(user?.fullName || 'Zunme Author'));
    editor.commands.setContent('<p></p>');
    setContentHtml(editor.getHTML());
    setContentText(editor.getText());
    setExplicitBreaks(0);
    setSaveStatus('saved');
    setConflictBanner(null);
    if (user?.id) localStorage.removeItem(`wp_last_doc_id_${user.id}`);
    navigate('/user/office/word-processor', { replace: true });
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
        navigate('/user/office/word-processor', { replace: true });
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
      setDocTimestamps({});
      setDocumentTitle(res.title);
      editor.commands.setContent(res.html);
      setContentHtml(editor.getHTML());
      setContentText(editor.getText());
      let breaks = 0;
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'pageBreak') breaks++;
      });
      setExplicitBreaks(breaks);
      setConflictBanner(null);
      setImportWarnings(res.warnings);
      if (user?.id) localStorage.removeItem(`wp_last_doc_id_${user.id}`);
      navigate('/user/office/word-processor', { replace: true });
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
    const byBreaks = explicitBreaks + 1;
    const byHeight = Math.max(1, Math.ceil(contentHeightPx / Math.max(300, pageDims.heightPx)));
    return Math.max(byBreaks, byHeight);
  }, [explicitBreaks, contentHeightPx, pageDims.heightPx]);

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

  // Hyperlink Helpers
  const handleApplyLink = () => {
    if (!editor) return;
    const url = linkUrlInput.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setShowLinkInput(false);
      return;
    }
    if (/^(javascript|vbscript|data):/i.test(url)) {
      showToast('Unsafe URL scheme rejected.', 'error');
      return;
    }
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
    setLinkUrlInput('');
    setShowLinkInput(false);
    showToast('Hyperlink applied.', 'success');
  };

  // Find & Replace
  const findMatches = useMemo(() => {
    if (!editor || !findQuery) return [];
    const matches: Array<{ from: number; to: number }> = [];
    const needle = matchCase ? findQuery : findQuery.toLowerCase();
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      const hay = matchCase ? node.text : node.text.toLowerCase();
      let idx = hay.indexOf(needle);
      while (idx !== -1) {
        matches.push({ from: pos + idx, to: pos + idx + findQuery.length });
        idx = hay.indexOf(needle, idx + needle.length);
      }
    });
    return matches;
  }, [editor, findQuery, matchCase, contentText]);

  const handleFindNext = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches found.', 'info');
      return;
    }
    const idx = lastFindIndex % findMatches.length;
    const m = findMatches[idx];
    editor.chain().focus().setTextSelection({ from: m.from, to: m.to }).run();
    setLastFindIndex((idx + 1) % findMatches.length);
  };

  const handleReplaceCurrent = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches to replace.', 'info');
      return;
    }
    const { from, to } = editor.state.selection;
    const selected = editor.state.doc.textBetween(from, to);
    const isMatch = matchCase ? selected === findQuery : selected.toLowerCase() === findQuery.toLowerCase();
    const target = isMatch ? { from, to } : findMatches[0];
    editor.chain().focus().insertContentAt({ from: target.from, to: target.to }, replaceQuery).run();
    showToast('Replaced occurrence.', 'success');
  };

  const handleReplaceAll = () => {
    if (!editor || findMatches.length === 0) {
      showToast('No matches to replace.', 'info');
      return;
    }
    const tr = editor.state.tr;
    for (let i = findMatches.length - 1; i >= 0; i--) {
      tr.insertText(replaceQuery, findMatches[i].from, findMatches[i].to);
    }
    editor.view.dispatch(tr);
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
  const renderedFooterText = formatHeaderFooterText(pageSettings.footerText, {
    title: documentTitle,
    author: pageSettings.author,
    page: 1,
    pages: estimatedPageCount
  });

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

            <label className="canvas-color-btn" title="Text Color">
              <span style={{ fontSize: '12px', fontWeight: 800, borderBottom: `3px solid ${textColor}` }}>A</span>
              <input
                type="color"
                aria-label="Text Color"
                value={textColor}
                onChange={(e) => {
                  setTextColor(e.target.value);
                  editor?.chain().focus().setColor(e.target.value).run();
                }}
              />
            </label>
            <label className="canvas-color-btn" title="Highlight Color">
              <Highlighter size={14} />
              <input
                type="color"
                aria-label="Highlight Color"
                value={highlightColor}
                onChange={(e) => {
                  setHighlightColor(e.target.value);
                  editor?.chain().focus().toggleHighlight({ color: e.target.value }).run();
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
                className={`btn btn-outline btn-sm ${showLinkInput || editor?.isActive('link') ? 'active' : ''}`}
                onClick={() => {
                  const prevHref = (editor?.getAttributes('link')?.href as string) || '';
                  setLinkUrlInput(prevHref);
                  setShowLinkInput((v) => !v);
                  setShowTableConfig(false);
                  setShowImageInput(false);
                  setShowSpecialChars(false);
                }}
              >
                <Link2 size={14} /> <span>Hyperlink</span>
              </button>

              {editor?.isActive('link') && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => editor.chain().focus().unsetLink().run()}
                >
                  <Unlink size={14} /> <span>Remove Link</span>
                </button>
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
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addRowAfter().run()}>
                  + Row
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteRow().run()}>
                  - Row
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().addColumnAfter().run()}>
                  + Col
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().deleteColumn().run()}>
                  - Col
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().mergeCells().run()}>
                  Merge Cells
                </button>
                <button type="button" className="btn btn-outline btn-sm" onMouseDown={preventFocusLoss} onClick={() => editor?.chain().focus().splitCell().run()}>
                  Split Cell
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

            {isImageActive && (
              <div className="canvas-subbar">
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#6E56CF' }}>Image Layout:</span>
                {(['25%', '50%', '75%', '100%'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onMouseDown={preventFocusLoss}
                    onClick={() => editor?.chain().focus().updateImageLayout({ width: w }).run()}
                  >
                    {w}
                  </button>
                ))}
                {(['left', 'center', 'right'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onMouseDown={preventFocusLoss}
                    onClick={() => editor?.chain().focus().updateImageLayout({ align: a }).run()}
                  >
                    Align {a}
                  </button>
                ))}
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

              <input
                type="text"
                aria-label="Document Author"
                className="input-field"
                style={{ width: '130px', padding: '4px 8px', fontSize: '12px' }}
                placeholder="Author"
                value={pageSettings.author}
                onChange={(e) => updatePageSettings({ author: e.target.value })}
              />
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
                  setLastFindIndex(0);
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
                Find Next ({findMatches.length})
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
                style={{
                  width: `${pageDims.widthPx}px`,
                  minHeight: `${pageDims.heightPx}px`,
                  paddingTop: `${marginPx.top}px`,
                  paddingRight: `${marginPx.right}px`,
                  paddingBottom: `${marginPx.bottom}px`,
                  paddingLeft: `${marginPx.left}px`
                }}
              >
                {pageSettings.headerEnabled && (
                  <div
                    className="wp-header-region"
                    style={{ textAlign: pageSettings.headerAlign }}
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => updatePageSettings({ headerText: e.currentTarget.innerText })}
                  >
                    {renderedHeaderText}
                  </div>
                )}

                <EditorContent editor={editor} />

                {pageSettings.footerEnabled && (
                  <div className="wp-footer-region" style={{ textAlign: pageSettings.footerAlign }}>
                    <span>{renderedFooterText}</span>
                    {pageSettings.showPageNumbers && (
                      <span className="wp-page-number">Page 1 of {estimatedPageCount}</span>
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
                <strong>Print Preview</strong> — {PAGE_DIMENSIONS_MM[pageSettings.pageSize].label}, {pageSettings.orientation}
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
              <div
                className="wp-page-sheet"
                style={{
                  width: `${pageDims.widthPx}px`,
                  minHeight: `${pageDims.heightPx}px`,
                  paddingTop: `${marginPx.top}px`,
                  paddingRight: `${marginPx.right}px`,
                  paddingBottom: `${marginPx.bottom}px`,
                  paddingLeft: `${marginPx.left}px`,
                  margin: '0 auto'
                }}
              >
                {pageSettings.headerEnabled && (
                  <div className="wp-header-region" style={{ textAlign: pageSettings.headerAlign }}>
                    {renderedHeaderText}
                  </div>
                )}
                <div className="canvas-editor-area" dangerouslySetInnerHTML={{ __html: contentHtml }} />
                {pageSettings.footerEnabled && (
                  <div className="wp-footer-region" style={{ textAlign: pageSettings.footerAlign }}>
                    <span>{renderedFooterText}</span>
                    {pageSettings.showPageNumbers && (
                      <span className="wp-page-number">Page 1 of {estimatedPageCount}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
