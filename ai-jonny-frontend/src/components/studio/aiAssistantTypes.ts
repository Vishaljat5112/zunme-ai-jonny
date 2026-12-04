export type WordAiActionType =
  | 'generate_content'
  | 'rewrite_text'
  | 'improve_writing'
  | 'fix_grammar'
  | 'make_professional'
  | 'summarize_document'
  | 'explain_in_detail'
  | 'generate_ideas'
  | 'expand_content'
  | 'shorten_content'
  | 'translate_content'
  | 'analyze_pdf'
  | 'ask_questions'
  | 'custom_prompt';

export type WordAiContextScope = 'selection' | 'document';

export interface WordAiAttachmentRef {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
}

export interface WordAiRequest {
  action: WordAiActionType;
  contextScope: WordAiContextScope;
  selectedText: string;
  documentContext: string;
  customPrompt: string;
  targetLanguage: string;
  writingTone: string;
  attachmentRefs: WordAiAttachmentRef[];
}

export interface WordAiResponse {
  content: string;
  provider?: string;
  model?: string;
  error?: string;
}

/**
 * Provider-independent adapter contract for future connection to
 * Zunme AI Gateway (OpenAI, Gemini, Grok, Ollama, etc.).
 */
export interface WordAiProviderAdapter {
  isConfigured: boolean;
  providerName?: string;
  execute(request: WordAiRequest, signal?: AbortSignal): Promise<WordAiResponse>;
}

export const WORD_AI_ACTIONS: Array<{ id: WordAiActionType; label: string; description: string }> = [
  { id: 'generate_content', label: 'Generate Content', description: 'Draft new content from prompt' },
  { id: 'rewrite_text', label: 'Rewrite Text', description: 'Rephrase selected or document text' },
  { id: 'improve_writing', label: 'Improve Writing', description: 'Enhance clarity and flow' },
  { id: 'fix_grammar', label: 'Fix Grammar & Spelling', description: 'Correct grammar and punctuation' },
  { id: 'make_professional', label: 'Make Professional', description: 'Adopt executive business tone' },
  { id: 'summarize_document', label: 'Summarize Document', description: 'Extract key takeaways' },
  { id: 'explain_in_detail', label: 'Explain in Detail', description: 'Elaborate on complex concepts' },
  { id: 'generate_ideas', label: 'Generate Ideas', description: 'Brainstorm outlines and angles' },
  { id: 'expand_content', label: 'Expand Content', description: 'Add supporting detail' },
  { id: 'shorten_content', label: 'Shorten Content', description: 'Make text concise' },
  { id: 'translate_content', label: 'Translate Content', description: 'Translate to target language' },
  { id: 'analyze_pdf', label: 'Analyze PDF', description: 'Analyze attached PDF reference' },
  { id: 'ask_questions', label: 'Ask Questions About Document', description: 'Q&A over document context' },
  { id: 'custom_prompt', label: 'Custom AI Prompt', description: 'Run custom instruction' }
];
