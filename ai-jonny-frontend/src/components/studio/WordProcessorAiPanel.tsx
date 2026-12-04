import React, { useState, useRef } from 'react';
import {
  Sparkles,
  X,
  FileUp,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Loader2,
  Replace,
  ArrowDownToLine,
  PlusCircle,
  Ban
} from 'lucide-react';
import {
  WORD_AI_ACTIONS,
  WordAiActionType,
  WordAiAttachmentRef,
  WordAiContextScope,
  WordAiProviderAdapter,
  WordAiRequest
} from './aiAssistantTypes';

interface WordProcessorAiPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
  documentText: string;
  providerAdapter?: WordAiProviderAdapter;
  onReplaceSelection: (text: string) => void;
  onInsertBelow: (text: string) => void;
  onInsertIntoDocument: (text: string) => void;
}

const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Arabic', 'Hindi', 'Japanese', 'Portuguese'];
const TONES = ['Professional', 'Executive', 'Clear & Concise', 'Academic', 'Persuasive', 'Friendly'];

export const WordProcessorAiPanel: React.FC<WordProcessorAiPanelProps> = ({
  isOpen,
  onClose,
  selectedText,
  documentText,
  providerAdapter,
  onReplaceSelection,
  onInsertBelow,
  onInsertIntoDocument
}) => {
  const [selectedAction, setSelectedAction] = useState<WordAiActionType>('rewrite_text');
  const [contextScope, setContextScope] = useState<WordAiContextScope>('selection');
  const [customPrompt, setCustomPrompt] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [writingTone, setWritingTone] = useState('Professional');
  const [attachments, setAttachments] = useState<WordAiAttachmentRef[]>([]);
  const [responseText, setResponseText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!isOpen) return null;

  const isProviderConfigured = Boolean(providerAdapter?.isConfigured);

  const handleRunAction = async (actionOverride?: WordAiActionType) => {
    const action = actionOverride || selectedAction;
    setSelectedAction(action);

    if (!providerAdapter || !providerAdapter.isConfigured) {
      setErrorMsg('AI provider is not configured. Connect an AI Gateway provider in a later step to enable live responses.');
      return;
    }

    const request: WordAiRequest = {
      action,
      contextScope,
      selectedText,
      documentContext: documentText,
      customPrompt,
      targetLanguage,
      writingTone,
      attachmentRefs: attachments
    };

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await providerAdapter.execute(request, ctrl.signal);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setResponseText(res.content || '');
      }
    } catch (err: unknown) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMsg(err instanceof Error ? err.message : 'AI request failed.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsLoading(false);
  };

  const handlePdfAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Only PDF files are supported for AI PDF analysis.');
      return;
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: `pdf_${Date.now()}`,
        name: file.name,
        mimeType: 'application/pdf',
        sizeBytes: file.size
      }
    ]);
    setErrorMsg(null);
  };

  const handleCopyResponse = () => {
    if (!responseText) return;
    navigator.clipboard.writeText(responseText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside className="wp-ai-panel wp-no-print" aria-label="Word Processor AI Assistant">
      <div className="wp-ai-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} color="#6E56CF" />
          <strong>AI Writing Assistant</strong>
        </div>
        <button type="button" className="canvas-tool-btn" onClick={onClose} aria-label="Close AI Assistant">
          <X size={15} />
        </button>
      </div>

      <div className="wp-ai-status-banner">
        <AlertCircle size={14} color="#B45309" />
        <span>
          {isProviderConfigured
            ? `Connected: ${providerAdapter?.providerName || 'AI Gateway'}`
            : 'Awaiting AI Gateway provider configuration (live AI disabled — no simulated responses).'}
        </span>
      </div>

      <div className="wp-ai-panel-body">
        {/* Context Scope & Selected Text Preview */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">Context Scope</label>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${contextScope === 'selection' ? 'active' : ''}`}
              onClick={() => setContextScope('selection')}
              style={{ flex: 1 }}
            >
              Selected Text
            </button>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${contextScope === 'document' ? 'active' : ''}`}
              onClick={() => setContextScope('document')}
              style={{ flex: 1 }}
            >
              Entire Document
            </button>
          </div>
          <div className="wp-ai-preview-box">
            {contextScope === 'selection'
              ? selectedText
                ? `"${selectedText.slice(0, 180)}${selectedText.length > 180 ? '...' : ''}"`
                : 'No text selected in editor.'
              : `Document context (${documentText.length} chars)`}
          </div>
        </div>

        {/* 14 AI Actions */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">AI Actions</label>
          <div className="wp-ai-actions-grid">
            {WORD_AI_ACTIONS.map((act) => (
              <button
                key={act.id}
                type="button"
                className={`wp-ai-action-chip ${selectedAction === act.id ? 'active' : ''}`}
                disabled={!isProviderConfigured || isLoading}
                title={isProviderConfigured ? act.description : `${act.label} — awaiting AI provider configuration`}
                onClick={() => void handleRunAction(act.id)}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tone & Language */}
        <div className="wp-ai-section" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div>
            <label className="wp-ai-label">Tone</label>
            <select className="canvas-select" style={{ width: '100%' }} value={writingTone} onChange={(e) => setWritingTone(e.target.value)}>
              {TONES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="wp-ai-label">Language</label>
            <select className="canvas-select" style={{ width: '100%' }} value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        {/* PDF Attachment Preview */}
        <div className="wp-ai-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="wp-ai-label">PDF Reference</label>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => pdfInputRef.current?.click()}>
              <FileUp size={12} /> <span>Attach PDF</span>
            </button>
            <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" style={{ display: 'none' }} onChange={handlePdfAttach} />
          </div>
          {attachments.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
              {attachments.map((att) => (
                <div key={att.id} className="wp-ai-attachment-pill">
                  <span>{att.name} ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB)</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
                    aria-label="Remove PDF"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Custom AI Prompt */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">Custom Prompt</label>
          <textarea
            className="input-field"
            rows={3}
            placeholder="Describe what you want AI to write, edit, or analyze..."
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            style={{ fontSize: '12.5px', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1 }}
              disabled={!isProviderConfigured || isLoading}
              title={isProviderConfigured ? 'Run AI Assistant' : 'Disabled until AI provider is configured'}
              onClick={() => void handleRunAction()}
            >
              {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              <span>{isLoading ? 'Generating...' : 'Run AI Action'}</span>
            </button>
            {isLoading && (
              <button type="button" className="btn btn-outline btn-sm" onClick={handleCancel}>
                <Ban size={13} /> <span>Cancel</span>
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="wp-alert-banner warning" style={{ borderRadius: '8px', fontSize: '12px' }}>
            {errorMsg}
          </div>
        )}

        {/* AI Response Preview & Insert/Accept/Reject Controls */}
        <div className="wp-ai-section">
          <label className="wp-ai-label">AI Response Preview</label>
          <textarea
            className="input-field"
            rows={4}
            readOnly
            value={responseText}
            placeholder="AI output will appear here once a live provider is connected."
            style={{ fontSize: '12.5px', background: '#FAFBFD' }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={!responseText} onClick={() => onReplaceSelection(responseText)}>
              <Replace size={12} /> <span>Replace Selected</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText} onClick={() => onInsertBelow(responseText)}>
              <ArrowDownToLine size={12} /> <span>Insert Below</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText} onClick={() => onInsertIntoDocument(responseText)}>
              <PlusCircle size={12} /> <span>Insert into Doc</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText} onClick={handleCopyResponse}>
              {copied ? <Check size={12} color="#059669" /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText} onClick={() => { onInsertBelow(responseText); setResponseText(''); }}>
              <span>Accept</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!responseText} onClick={() => setResponseText('')}>
              <span>Reject</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!isProviderConfigured || isLoading} onClick={() => void handleRunAction()}>
              <RefreshCw size={12} /> <span>Regenerate</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
