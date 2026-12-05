/**
 * Centralized API Client for Zunme AI Frontend
 * Provides authenticated HTTP transport with environment configuration,
 * token persistence in localStorage, and typed response handling.
 */

import { Conversation, ChatMessage, SavedLibraryItem } from '../types';
import type {
  BrandAssetCategory,
  BrandAssetRecord,
  BrandIdentityRecord,
  BrandWizardDraft
} from '../types/brandTypes';
import type {
  DesignAiCopySuggestions,
  DesignAssetLibraryItem,
  DesignProjectRecord,
  EditableDesignDocument
} from '../types/designTypes';

export const AUTH_TOKEN_KEY = 'zunme_auth_token';

export interface AttachmentItem {
  id: string;
  conversation_id: string;
  filename: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  url: string;
  created_at?: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  description?: string;
  tag?: string;
  priority?: number;
}

export interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  avatar_initials?: string;
  plan_badge?: string;
  created_at?: string;
}

export interface AuthApiResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: BackendUser;
  error?: string;
}

export interface MeApiResponse {
  success: boolean;
  authenticated: boolean;
  user: BackendUser | null;
  isGuest: boolean;
  error?: string;
}

export interface RoleCheckResponse {
  success: boolean;
  authorized: boolean;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  error?: string;
}

export interface NotificationApiItem {
  id: string;
  userId: string | null;
  role: string | null;
  title: string;
  message: string;
  category: string;
  priority: 'high' | 'normal' | 'low';
  iconType: string;
  isRead: boolean;
  time: string;
  createdAt: string;
}

export interface LibraryFolderItem {
  id: string;
  name: string;
  color: string;
  created_at?: string;
}

export interface CrmContact {
  id: string;
  tenantId: string;
  userId: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  role?: string;
  type: 'LEAD' | 'CUSTOMER' | 'PARTNER' | 'VENDOR';
  status: string;
  score: number;
  source: string;
  estimatedValue: number;
  partnerTier?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  deals?: CrmDeal[];
}

export interface CrmDeal {
  id: string;
  tenantId: string;
  userId: string;
  contactId?: string;
  contactName?: string;
  contactEmail?: string;
  contactCompany?: string;
  title: string;
  value: number;
  currency: string;
  stage: 'NEW_LEAD' | 'CONTACTED' | 'QUALIFIED' | 'OPPORTUNITY' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST';
  probability: number;
  expectedCloseDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmMetrics {
  totalPipelineValue: number;
  activeDealsCount: number;
  wonDealsCount: number;
  wonDealsValue: number;
  lostDealsCount: number;
  winRatePercentage: number;
  totalContactsCount: number;
  totalPartnersCount: number;
  newLeadsCount: number;
  averageLeadScore: number;
  totalLeadEstimatedValue: number;
  stageDistribution: Record<string, { count: number; value: number }>;
}

export interface CrmActivity {
  id: string;
  tenantId: string;
  userId: string;
  contactId?: string;
  contactName?: string;
  contactCompany?: string;
  dealId?: string;
  dealTitle?: string;
  dealValue?: number;
  activityType: 'NOTE' | 'CALL' | 'EMAIL' | 'MEETING' | 'STAGE_CHANGE';
  title: string;
  description?: string;
  createdAt: string;
}

export interface CrmTask {
  id: string;
  tenantId: string;
  userId: string;
  relatedType?: 'PROJECT' | 'DEAL' | 'CONTACT';
  relatedId?: string;
  projectName?: string;
  title: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  dueDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmProject {
  id: string;
  tenantId: string;
  userId: string;
  dealId?: string;
  dealTitle?: string;
  dealValue?: number;
  dealStage?: string;
  contactName?: string;
  contactCompany?: string;
  name: string;
  category: string;
  status: string;
  progress: number;
  dueDate?: string;
  description?: string;
  tasksCount?: number;
  completedTasksCount?: number;
  tasks?: CrmTask[];
  createdAt: string;
  updatedAt?: string;
}

export interface CrmAdminStats {
  totalContacts: number;
  totalLeads: number;
  totalPartners: number;
  activeCrmUsers: number;
  totalDeals: number;
  totalPipelineValue: number;
  wonDealsCount: number;
  wonDealsValue: number;
  totalProjects: number;
  completedProjects: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  totalActivities: number;
}

export interface CrmCopilotResponse {
  success: boolean;
  action: string;
  response: string;
  data?: any;
  structuredProspect?: Partial<CrmContact>;
  error?: string;
}

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

class ApiClient {
  private baseUrl: string;

  constructor() {
    const envObj = (import.meta as unknown as { env?: Record<string, string> }).env;
    this.baseUrl = (envObj?.VITE_API_URL) || 'http://localhost:5000/api';
    // Remove trailing slash if present
    if (this.baseUrl.endsWith('/')) {
      this.baseUrl = this.baseUrl.slice(0, -1);
    }
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getToken(): string | null {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  public setToken(token: string): void {
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } catch (err) {
      console.warn('Unable to persist token in localStorage:', err);
    }
  }

  public removeToken(): void {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch (err) {
      console.warn('Unable to clear token from localStorage:', err);
    }
  }

  /**
   * Generic authenticated HTTP request
   */
  public async request<T = unknown>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const token = this.getToken();

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...((options.headers as Record<string, string>) || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    let data: unknown;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const errorMsg =
        (data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string')
          ? (data as { error: string }).error
          : response.statusText || `Request failed with status ${response.status}`;

      // Automatically purge invalid/expired tokens on 401
      if (response.status === 401 && token) {
        this.removeToken();
      }

      throw new ApiError(errorMsg, response.status, data);
    }

    return data as T;
  }

  // --- Authentication Endpoints ---

  public async login(email: string, pass: string): Promise<AuthApiResponse> {
    const res = await this.request<AuthApiResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password: pass })
    });

    if (res.success && res.token) {
      this.setToken(res.token);
    }

    return res;
  }

  public async personaLogin(roleOrPersona: string): Promise<AuthApiResponse> {
    const res = await this.request<AuthApiResponse>('/auth/persona-login', {
      method: 'POST',
      body: JSON.stringify({ persona: roleOrPersona, role: roleOrPersona })
    });

    if (res.success && res.token) {
      this.setToken(res.token);
    }

    return res;
  }

  public async register(name: string, email: string, pass: string): Promise<AuthApiResponse> {
    const res = await this.request<AuthApiResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password: pass })
    });

    if (res.success && res.token) {
      this.setToken(res.token);
    }

    return res;
  }

  public async getMe(): Promise<MeApiResponse> {
    return this.request<MeApiResponse>('/auth/me', {
      method: 'GET'
    });
  }

  public async checkAdminRole(): Promise<RoleCheckResponse> {
    return this.request<RoleCheckResponse>('/auth/admin-check', {
      method: 'GET'
    });
  }

  public async checkSuperAdminRole(): Promise<RoleCheckResponse> {
    return this.request<RoleCheckResponse>('/auth/superadmin-check', {
      method: 'GET'
    });
  }

  public async updateProfile(name: string): Promise<BackendUser> {
    const res = await this.request<{ success: boolean; user: BackendUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name: name.trim() })
    });
    return res.user;
  }

  public async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  }

  public logout(): void {
    this.removeToken();
  }

  // --- Conversations Endpoints ---

  public async getConversations(): Promise<Conversation[]> {
    const res = await this.request<{ success: boolean; conversations: Array<{ id: string; title: string; created_at: string; updated_at: string }> }>('/conversations', {
      method: 'GET'
    });
    return (res.conversations || []).map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.created_at,
      updatedAt: c.updated_at
    }));
  }

  public async createConversation(id?: string, title?: string, model?: string): Promise<Conversation> {
    const res = await this.request<{ success: boolean; conversation: { id: string; title: string; created_at: string; updated_at: string } }>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ id, title: title || 'New Conversation', model })
    });
    return {
      id: res.conversation.id,
      title: res.conversation.title,
      createdAt: res.conversation.created_at,
      updatedAt: res.conversation.updated_at
    };
  }

  public async renameConversation(id: string, title: string): Promise<Conversation> {
    const res = await this.request<{
      success: boolean;
      conversation: { id: string; title: string; created_at: string; updated_at: string };
    }>(`/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: title.trim() })
    });
    return {
      id: res.conversation.id,
      title: res.conversation.title,
      createdAt: res.conversation.created_at,
      updatedAt: res.conversation.updated_at
    };
  }

  public async deleteConversation(id: string): Promise<void> {
    await this.request(`/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  // --- Messages & Streaming Endpoints ---

  public async getMessages(conversationId: string): Promise<ChatMessage[]> {
    const res = await this.request<{
      success: boolean;
      messages: Array<{
        id: string;
        conversation_id: string;
        role: 'user' | 'assistant';
        content: string;
        status?: string;
        model?: string;
        created_at: string;
      }>;
    }>(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'GET'
    });

    return (res.messages || []).map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      role: m.role,
      content: m.content,
      createdAt: m.created_at,
      status: (m.status as ChatMessage['status']) || 'completed',
      model: m.model
    }));
  }

  /**
   * SSE Streaming Message Dispatcher
   */
  public async sendMessageStream({
    conversationId,
    content,
    model,
    attachmentIds = [],
    webSearch = false,
    history = [],
    onChunk,
    onDone,
    onError,
    signal
  }: {
    conversationId: string;
    content: string;
    model?: string;
    attachmentIds?: string[];
    webSearch?: boolean;
    history?: Array<{ role: string; content: string }>;
    onChunk?: (delta: string) => void;
    onDone?: (message: ChatMessage) => void;
    onError?: (err: string) => void;
    signal?: AbortSignal;
  }): Promise<ChatMessage> {
    const url = `${this.baseUrl}/conversations/${encodeURIComponent(conversationId)}/messages`;
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        content,
        model,
        stream: true,
        attachmentIds,
        webSearch,
        history
      }),
      signal
    });

    if (!response.ok) {
      let errText = response.statusText;
      try {
        const errJson = await response.json();
        errText = errJson.error || errText;
      } catch {}
      throw new ApiError(errText, response.status);
    }

    if (!response.body) {
      throw new ApiError('Response body is null', 500);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let accumulatedContent = '';
    let buffer = '';
    let completedMessage: ChatMessage | null = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let currentEvent = '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('event:')) {
            currentEvent = trimmed.replace('event:', '').trim();
          } else if (trimmed.startsWith('data:')) {
            const dataStr = trimmed.replace('data:', '').trim();
            try {
              const data = JSON.parse(dataStr);
              if (currentEvent === 'chunk' && data.delta) {
                accumulatedContent += data.delta;
                onChunk?.(data.delta);
              } else if (currentEvent === 'done' && data.message) {
                completedMessage = {
                  id: data.message.id || `msg_a_${Date.now()}`,
                  conversationId,
                  role: 'assistant',
                  content: data.message.content || accumulatedContent,
                  createdAt: data.message.created_at || new Date().toISOString(),
                  status: 'completed',
                  model: data.message.model || model
                };
                onDone?.(completedMessage);
              } else if (currentEvent === 'error') {
                const errMsg = data.error || 'AI generation error';
                onError?.(errMsg);
              }
            } catch {}
          }
        }
      }
    } catch (readErr: unknown) {
      if ((readErr as Error)?.name === 'AbortError') {
        console.warn('Stream generation aborted by user.');
      } else {
        onError?.((readErr as Error)?.message || 'Stream read error');
        throw readErr;
      }
    }

    return (
      completedMessage || {
        id: `msg_a_${Date.now()}`,
        conversationId,
        role: 'assistant',
        content: accumulatedContent,
        createdAt: new Date().toISOString(),
        status: 'completed',
        model
      }
    );
  }

  // --- Attachments & File Upload Endpoints ---

  public async uploadFiles(conversationId: string, files: File[]): Promise<AttachmentItem[]> {
    const formData = new FormData();
    formData.append('conversationId', conversationId);
    for (const file of files) {
      formData.append('files', file);
    }

    const res = await this.request<{ success: boolean; attachments: AttachmentItem[] }>('/attachments/upload', {
      method: 'POST',
      body: formData
    });

    return res.attachments || [];
  }

  public uploadFilesWithProgress(
    conversationId: string,
    files: File[],
    onProgress?: (percent: number) => void
  ): Promise<AttachmentItem[]> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('conversationId', conversationId);
      for (const file of files) {
        formData.append('files', file);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${this.baseUrl}/attachments/upload`);
      const token = this.getToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
            resolve(parsed.attachments || []);
          } else {
            reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error while uploading file.'));
      xhr.send(formData);
    });
  }

  public getAttachmentUrl(id: string): string {
    return `${this.baseUrl}/attachments/${encodeURIComponent(id)}/file`;
  }

  public async fetchAttachmentBlob(id: string): Promise<Blob> {
    const url = this.getAttachmentUrl(id);
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      throw new ApiError(`Failed to retrieve attachment (${response.status})`, response.status);
    }
    return response.blob();
  }

  public async deleteAttachment(id: string): Promise<void> {
    await this.request(`/attachments/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  // --- Notifications Endpoints ---

  public async getNotifications(): Promise<{ notifications: NotificationApiItem[]; unreadCount: number }> {
    const res = await this.request<{ success: boolean; notifications: NotificationApiItem[]; unreadCount: number }>('/notifications', {
      method: 'GET'
    });
    return { notifications: res.notifications || [], unreadCount: res.unreadCount || 0 };
  }

  public async markNotificationRead(id: string): Promise<void> {
    await this.request(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH'
    });
  }

  public async markAllNotificationsRead(): Promise<void> {
    await this.request('/notifications/mark-all-read', {
      method: 'POST'
    });
  }

  public async deleteNotification(id: string): Promise<void> {
    await this.request(`/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  public async clearAllNotifications(): Promise<void> {
    await this.request('/notifications/clear-all', {
      method: 'DELETE'
    });
  }

  // --- Saved Library Endpoints ---

  public async getLibraryItems(category?: string, search?: string): Promise<SavedLibraryItem[]> {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.append('category', category);
    if (search && search.trim()) params.append('search', search.trim());
    const queryStr = params.toString() ? `?${params.toString()}` : '';

    const res = await this.request<{ success: boolean; items: Array<{
      id: string;
      title: string;
      contentType: string;
      content: string;
      previewText: string;
      folderId?: string | null;
      sourceMetadata?: unknown;
      tags?: string[];
      createdAt: string;
    }> }>(`/library${queryStr}`, {
      method: 'GET'
    });

    return (res.items || []).map((it) => ({
      id: it.id,
      title: it.title,
      contentType: it.contentType,
      content: it.content,
      previewText: it.previewText,
      folderId: it.folderId,
      sourceMetadata: it.sourceMetadata as SavedLibraryItem['sourceMetadata'],
      tags: it.tags || [],
      createdAt: it.createdAt
    }));
  }

  public async getLibraryItem(id: string): Promise<SavedLibraryItem> {
    const res = await this.request<{ success: boolean; item: SavedLibraryItem }>(`/library/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
    return res.item;
  }

  public async createLibraryItem(item: Omit<SavedLibraryItem, 'id' | 'createdAt'>): Promise<SavedLibraryItem> {
    const res = await this.request<{ success: boolean; item: SavedLibraryItem }>('/library', {
      method: 'POST',
      body: JSON.stringify(item)
    });
    return res.item;
  }

  public async updateLibraryItem(
    id: string,
    updates: Partial<Pick<SavedLibraryItem, 'title' | 'content' | 'previewText' | 'folderId' | 'tags' | 'sourceMetadata'>> & {
      expectedUpdatedAt?: string;
      forceOverwrite?: boolean;
    }
  ): Promise<{ success: boolean; id: string; updatedAt?: string }> {
    return this.request<{ success: boolean; id: string; updatedAt?: string }>(`/library/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  public async deleteLibraryItem(id: string): Promise<void> {
    await this.request(`/library/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  public async getLibraryFolders(): Promise<LibraryFolderItem[]> {
    const res = await this.request<{ success: boolean; folders: LibraryFolderItem[] }>('/library/folders', {
      method: 'GET'
    });
    return res.folders || [];
  }

  public async createLibraryFolder(name: string, color?: string): Promise<LibraryFolderItem> {
    const res = await this.request<{ success: boolean; folder: LibraryFolderItem }>('/library/folders', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), color })
    });
    return res.folder;
  }

  // --- AI Models & System Metadata ---

  public async getModels(): Promise<{ provider: string; available: boolean; models: ModelInfo[] }> {
    return this.request<{ provider: string; available: boolean; models: ModelInfo[] }>('/models', {
      method: 'GET'
    });
  }

  // --- EgoLytics BFOV Charts Admin & Module Controls ---

  public async getChartsStats(): Promise<{
    success: boolean;
    stats: {
      totalCharts: number;
      uniqueCreators: number;
      lastCreatedAt: string | null;
      modeBreakdown: Record<string, number>;
      recentCharts: Array<{
        id: string;
        userId: string;
        title: string;
        diagramMode?: string;
        nodeCount?: number;
        edgeCount?: number;
        createdAt: string;
      }>;
    };
  }> {
    return this.request('/admin/charts/stats', { method: 'GET' });
  }

  public async getChartsSettings(): Promise<{ success: boolean; settings: { chartsEnabled: boolean } }> {
    return this.request('/admin/charts/settings', { method: 'GET' });
  }

  public async updateChartsSettings(chartsEnabled: boolean): Promise<{ success: boolean; message: string; settings: { chartsEnabled: boolean } }> {
    return this.request('/admin/charts/settings', {
      method: 'PATCH',
      body: JSON.stringify({ chartsEnabled })
    });
  }

  public async getChartsStatus(): Promise<{ success: boolean; enabled: boolean; module: string }> {
    return this.request('/charts/status', { method: 'GET' });
  }

  // --- CRM nErgy Enterprise Bridge Methods ---

  public async getCrmMetrics(): Promise<{ success: boolean; metrics: CrmMetrics }> {
    return this.request('/crm/metrics', { method: 'GET' });
  }

  public async getCrmContacts(params?: { type?: string; status?: string; search?: string; limit?: number; offset?: number }): Promise<{
    success: boolean;
    contacts: CrmContact[];
    total: number;
  }> {
    const query = new URLSearchParams();
    if (params?.type && params.type !== 'ALL') query.set('type', params.type);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return this.request(`/crm/contacts${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  public async getCrmContactById(id: string): Promise<{ success: boolean; contact: CrmContact }> {
    return this.request(`/crm/contacts/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  public async createCrmContact(data: Partial<CrmContact>): Promise<{ success: boolean; contact: CrmContact }> {
    return this.request('/crm/contacts', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async bulkImportCrmContacts(contacts: any[]): Promise<{ success: boolean; importedCount: number; errors: string[] }> {
    return this.request('/crm/contacts/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ contacts })
    });
  }

  public async updateCrmContact(id: string, updates: Partial<CrmContact>): Promise<{ success: boolean; contact: CrmContact }> {
    return this.request(`/crm/contacts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async deleteCrmContact(id: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/crm/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async getCrmDeals(params?: { stage?: string; contactId?: string }): Promise<{ success: boolean; deals: CrmDeal[]; count: number }> {
    const query = new URLSearchParams();
    if (params?.stage && params.stage !== 'ALL') query.set('stage', params.stage);
    if (params?.contactId) query.set('contactId', params.contactId);
    const qs = query.toString();
    return this.request(`/crm/deals${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  public async createCrmDeal(data: Partial<CrmDeal>): Promise<{ success: boolean; deal: CrmDeal }> {
    return this.request('/crm/deals', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateCrmDealStage(id: string, stage: string): Promise<{ success: boolean; deal: CrmDeal }> {
    return this.request(`/crm/deals/${encodeURIComponent(id)}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage })
    });
  }

  public async updateCrmDeal(id: string, updates: Partial<CrmDeal>): Promise<{ success: boolean; deal: CrmDeal }> {
    return this.request(`/crm/deals/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async deleteCrmDeal(id: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/crm/deals/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // --- CRM Activities ---

  public async getCrmActivities(params?: { contactId?: string; dealId?: string; activityType?: string; limit?: number; offset?: number }): Promise<{ success: boolean; activities: CrmActivity[]; count: number }> {
    const query = new URLSearchParams();
    if (params?.contactId) query.set('contactId', params.contactId);
    if (params?.dealId) query.set('dealId', params.dealId);
    if (params?.activityType && params.activityType !== 'ALL') query.set('activityType', params.activityType);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return this.request(`/crm/activities${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  public async createCrmActivity(data: Partial<CrmActivity>): Promise<{ success: boolean; activity: CrmActivity }> {
    return this.request('/crm/activities', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async deleteCrmActivity(id: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/crm/activities/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // --- CRM Projects ---

  public async getCrmProjects(params?: { status?: string; dealId?: string; limit?: number; offset?: number }): Promise<{ success: boolean; projects: CrmProject[]; count: number }> {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.dealId) query.set('dealId', params.dealId);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return this.request(`/crm/projects${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  public async getCrmProjectById(id: string): Promise<{ success: boolean; project: CrmProject }> {
    return this.request(`/crm/projects/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  public async createCrmProject(data: Partial<CrmProject>): Promise<{ success: boolean; project: CrmProject }> {
    return this.request('/crm/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateCrmProject(id: string, updates: Partial<CrmProject>): Promise<{ success: boolean; project: CrmProject }> {
    return this.request(`/crm/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async deleteCrmProject(id: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/crm/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async convertCrmDealToProject(dealId: string, data?: { projectName?: string; category?: string; dueDate?: string; description?: string }): Promise<{ success: boolean; project: CrmProject }> {
    return this.request(`/crm/deals/${encodeURIComponent(dealId)}/convert-to-project`, {
      method: 'POST',
      body: JSON.stringify(data || {})
    });
  }

  // --- CRM Tasks ---

  public async getCrmTasks(params?: { relatedType?: string; relatedId?: string; status?: string; limit?: number; offset?: number }): Promise<{ success: boolean; tasks: CrmTask[]; count: number }> {
    const query = new URLSearchParams();
    if (params?.relatedType) query.set('relatedType', params.relatedType);
    if (params?.relatedId) query.set('relatedId', params.relatedId);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return this.request(`/crm/tasks${qs ? `?${qs}` : ''}`, { method: 'GET' });
  }

  public async createCrmTask(data: Partial<CrmTask>): Promise<{ success: boolean; task: CrmTask }> {
    return this.request('/crm/tasks', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateCrmTask(id: string, updates: Partial<CrmTask>): Promise<{ success: boolean; task: CrmTask }> {
    return this.request(`/crm/tasks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async deleteCrmTask(id: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/crm/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // --- CRM Module Controls, Admin Telemetry & AI Copilot ---

  public async getCrmStatus(): Promise<{ success: boolean; enabled: boolean; module: string }> {
    return this.request('/crm/status', { method: 'GET' });
  }

  public async getAdminCrmStats(): Promise<{ success: boolean; stats: CrmAdminStats }> {
    return this.request('/admin/crm/stats', { method: 'GET' });
  }

  public async getAdminCrmSettings(): Promise<{ success: boolean; enabled: boolean }> {
    return this.request('/admin/crm/settings', { method: 'GET' });
  }

  public async updateAdminCrmSettings(enabled: boolean): Promise<{ success: boolean; enabled: boolean }> {
    return this.request('/admin/crm/settings', {
      method: 'PATCH',
      body: JSON.stringify({ enabled })
    });
  }

  public async askCrmCopilot(data: { action?: string; query?: string; context?: any }): Promise<CrmCopilotResponse> {
    return this.request('/crm/ai/copilot', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // --- AI Search & Search History Endpoints ---

  public async search(
    query: string,
    limit = 20
  ): Promise<{
    success: boolean;
    query: string;
    summary: string;
    sources: Array<{
      id: string;
      title: string;
      url: string;
      domain: string;
      snippet: string;
      publishedDate?: string;
    }>;
    conversations: Array<{
      id: string;
      title: string;
      model?: string;
      snippet?: string;
      updated_at?: string;
    }>;
    messages: Array<{
      message_id: string;
      conversation_id: string;
      conversation_title?: string;
      role: string;
      snippet: string;
      created_at: string;
    }>;
    totalCount: number;
    timestamp: string;
  }> {
    const params = new URLSearchParams({ q: query.trim(), limit: String(limit) });
    return this.request(`/search?${params.toString()}`, { method: 'GET' });
  }

  public async getSearchHistory(limit = 15): Promise<
    Array<{ id: string; query: string; result_count: number; created_at: string }>
  > {
    const res = await this.request<{
      success: boolean;
      history: Array<{ id: string; query: string; result_count: number; created_at: string }>;
    }>(`/search/history?limit=${limit}`, { method: 'GET' });
    return res.history || [];
  }

  public async deleteSearchHistoryItem(id: string): Promise<void> {
    await this.request(`/search/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async clearSearchHistory(): Promise<void> {
    await this.request('/search/history', { method: 'DELETE' });
  }

  // --- Image Generation Endpoints ---

  public async getImageHealth(): Promise<{
    success: boolean;
    comfyUI: { healthy: boolean; error?: string };
    config?: { url?: string; defaultModel?: string };
  }> {
    return this.request('/images/health', { method: 'GET' });
  }

  public async generateImage(params: {
    prompt: string;
    negativePrompt?: string;
    conversationId?: string;
    width?: number;
    height?: number;
    steps?: number;
    cfg?: number;
  }): Promise<{
    success: boolean;
    image?: {
      url: string;
      filename: string;
      prompt: string;
      promptId?: string;
      sizeBytes?: number;
    };
    error?: string;
  }> {
    return this.request('/images/generate', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  public async fetchGeneratedImageBlob(filename: string): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${this.baseUrl}/images/file/${encodeURIComponent(filename)}`, {
      method: 'GET',
      headers
    });
    if (!response.ok) {
      throw new ApiError(`Failed to fetch generated image (${response.status})`, response.status);
    }
    return response.blob();
  }

  // --- AI Warehouse Endpoints ---

  public async getWarehouseTemplates(params?: {
    category?: string;
    search?: string;
  }): Promise<{ success: boolean; templates: Array<Record<string, unknown>>; count: number }> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/warehouse/templates${q}`, { method: 'GET' });
  }

  public async createWarehouseTemplate(data: {
    title: string;
    description?: string;
    category?: string;
    licensing?: string;
    format?: string;
    tags?: string[];
  }): Promise<{ success: boolean; id: string; message?: string }> {
    return this.request('/warehouse/templates', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async deployWarehouseTemplate(id: string): Promise<{ success: boolean; message?: string }> {
    return this.request(`/warehouse/templates/${encodeURIComponent(id)}/deploy`, {
      method: 'POST'
    });
  }

  public async getWarehouseDeployments(): Promise<{ success: boolean; deployments: Array<Record<string, unknown>> }> {
    return this.request('/warehouse/deployments', { method: 'GET' });
  }

  // --- Creator Studio Endpoints ---

  public async getCreatorProfile(): Promise<{ success: boolean; profile: Record<string, unknown> }> {
    return this.request('/creator/profile', { method: 'GET' });
  }

  public async updateCreatorProfile(data: {
    displayName?: string;
    bio?: string;
    tierLevel?: string;
  }): Promise<{ success: boolean; message?: string }> {
    return this.request('/creator/profile', {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async getCreatorSubmissions(): Promise<{ success: boolean; submissions: Array<Record<string, unknown>> }> {
    return this.request('/creator/submissions', { method: 'GET' });
  }

  public async createCreatorSubmission(data: {
    title: string;
    type?: string;
    category: string;
  }): Promise<{ success: boolean; submission: Record<string, unknown> }> {
    return this.request('/creator/submissions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getCreatorEarnings(): Promise<{
    success: boolean;
    totalEarnings?: string | number;
    pendingBalance?: string | number;
  }> {
    return this.request('/creator/earnings', { method: 'GET' });
  }

  public async getCreatorPayouts(): Promise<{ success: boolean; payouts: Array<Record<string, unknown>> }> {
    return this.request('/creator/payouts', { method: 'GET' });
  }

  public async requestCreatorPayout(amount: number): Promise<{ success: boolean; payout?: Record<string, unknown> }> {
    return this.request('/creator/payouts', {
      method: 'POST',
      body: JSON.stringify({ amount })
    });
  }

  // --- SEO Workspace Endpoints ---

  public async getSeoKeywords(): Promise<{ success: boolean; keywords: Array<Record<string, unknown>> }> {
    return this.request('/seo/keywords', { method: 'GET' });
  }

  public async createSeoKeyword(data: {
    keyword: string;
    searchVolume?: string;
    difficulty?: string;
    difficultyScore?: number;
    cpc?: string;
    intent?: string;
    status?: string;
    projectId?: string;
  }): Promise<{ success: boolean; keyword: Record<string, unknown> }> {
    return this.request('/seo/keywords', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateSeoKeyword(
    id: string,
    data: { status?: string; searchVolume?: string; difficulty?: string }
  ): Promise<{ success: boolean; id: string }> {
    return this.request(`/seo/keywords/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async deleteSeoKeyword(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/seo/keywords/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async getSeoProjects(): Promise<{ success: boolean; projects: Array<Record<string, unknown>> }> {
    return this.request('/seo/projects', { method: 'GET' });
  }

  public async createSeoProject(data: {
    name: string;
    domain: string;
    targetCountry?: string;
  }): Promise<{ success: boolean; project: Record<string, unknown> }> {
    return this.request('/seo/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async crawlSeoUrl(url: string): Promise<Record<string, unknown>> {
    return this.request('/seo/crawl', {
      method: 'POST',
      body: JSON.stringify({ url })
    });
  }

  // --- Zunme Ads Endpoints ---

  public async getAdCampaigns(): Promise<{ success: boolean; campaigns: Array<Record<string, unknown>> }> {
    return this.request('/ads/campaigns', { method: 'GET' });
  }

  public async createAdCampaign(data: {
    name: string;
    objective?: string;
    budgetAmount?: number;
    budgetType?: string;
    startDate?: string;
  }): Promise<{ success: boolean; campaign: Record<string, unknown> }> {
    return this.request('/ads/campaigns', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateAdCampaign(
    id: string,
    data: { name?: string; status?: string; budgetAmount?: number }
  ): Promise<{ success: boolean; id: string }> {
    return this.request(`/ads/campaigns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async deleteAdCampaign(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/ads/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // --- Social Scheduler Endpoints ---

  public async getSocialOAuthStatus(): Promise<{
    success: boolean;
    platforms: Record<string, { configured: boolean; label: string; requiredEnvVars: string[]; callbackUrl: string; scopes: string[]; supportsRefresh: boolean }>;
  }> {
    return this.request('/social/oauth/status', { method: 'GET' });
  }

  public async authorizeSocialOAuth(platform: string): Promise<{
    success: boolean;
    authUrl: string;
    state: string;
    platform: string;
    callbackUrl: string;
  }> {
    return this.request(`/social/oauth/${encodeURIComponent(platform)}/authorize`, { method: 'GET' });
  }

  public async refreshSocialAccount(id: string): Promise<{ success: boolean; account: Record<string, unknown> }> {
    return this.request(`/social/accounts/${encodeURIComponent(id)}/refresh`, { method: 'POST' });
  }

  public async getSocialAccounts(): Promise<{ success: boolean; accounts: Array<Record<string, unknown>> }> {
    return this.request('/social/accounts', { method: 'GET' });
  }

  public async connectSocialAccount(data: {
    platform: string;
    accountName: string;
    profileUrl: string;
    description?: string;
    accountHandle?: string;
    avatarUrl?: string;
  }): Promise<{ success: boolean; account: Record<string, unknown> }> {
    return this.request('/social/accounts/connect', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateSocialAccount(
    id: string,
    data: {
      platform?: string;
      accountName?: string;
      profileUrl?: string;
      description?: string;
    }
  ): Promise<{ success: boolean; account: Record<string, unknown> }> {
    return this.request(`/social/accounts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async disconnectSocialAccount(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/social/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async getSocialPosts(): Promise<{ success: boolean; posts: Array<Record<string, unknown>> }> {
    return this.request('/social/posts', { method: 'GET' });
  }

  public async createSocialPost(data: {
    platform: string;
    platforms?: string[];
    title: string;
    content?: string;
    format?: string;
    hasMedia?: boolean;
    attachmentId?: string | null;
    mediaUrl?: string | null;
    mediaType?: string | null;
    scheduledDate: string;
    scheduledTime?: string;
    status?: string;
  }): Promise<{ success: boolean; post: Record<string, unknown> }> {
    return this.request('/social/posts', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateSocialPost(
    id: string,
    data: {
      platform?: string;
      platforms?: string[];
      title?: string;
      content?: string;
      format?: string;
      hasMedia?: boolean;
      attachmentId?: string | null;
      mediaUrl?: string | null;
      mediaType?: string | null;
      clearMedia?: boolean;
      status?: string;
      scheduledDate?: string;
      scheduledTime?: string;
    }
  ): Promise<{ success: boolean; id: string; post?: Record<string, unknown> }> {
    return this.request(`/social/posts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async deleteSocialPost(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/social/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async getSocialAnalytics(params?: {
    range?: '7d' | '30d' | '90d' | 'custom' | 'all';
    startDate?: string;
    endDate?: string;
    platform?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    success: boolean;
    overview: {
      totalPosts: number;
      draftPosts: number;
      scheduledPosts: number;
      publishedPosts: number;
      failedPosts: number;
      totalAccounts: number;
      manuallyAddedAccounts: number;
      oauthConnectedAccounts: number;
    };
    byStatus: Record<string, number>;
    byPlatform: Array<{
      platform: string;
      total: number;
      draft: number;
      scheduled: number;
      published: number;
      failed: number;
      accountsCount: number;
      manuallyAddedCount: number;
      oauthConnectedCount: number;
    }>;
    postsOverTime: Array<{ date: string; count: number }>;
    liveMetricsStatus: { available: boolean; message: string };
    pagination: { page: number; limit: number; total: number; totalPages: number };
    posts: Array<{
      id: string;
      title: string;
      content: string;
      platform: string;
      platforms: string[];
      status: string;
      createdDate: string;
      scheduledDate: string;
      scheduledTime: string;
      views: number | null;
      likes: number | null;
      comments: number | null;
      shares: number | null;
      engagementRate: number | null;
      metricsAvailable: boolean;
    }>;
  }> {
    const qs = new URLSearchParams();
    if (params?.range) qs.set('range', params.range);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.platform) qs.set('platform', params.platform);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/social/analytics${suffix}`, { method: 'GET' });
  }

  public async exportSocialAnalyticsCsv(params?: {
    range?: '7d' | '30d' | '90d' | 'custom' | 'all';
    startDate?: string;
    endDate?: string;
    platform?: string;
  }): Promise<Blob> {
    const qs = new URLSearchParams();
    if (params?.range) qs.set('range', params.range);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.platform) qs.set('platform', params.platform);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${this.baseUrl}/social/analytics/export${suffix}`, {
      method: 'GET',
      headers
    });
    if (!response.ok) {
      throw new ApiError(`Failed to export CSV (${response.status})`, response.status);
    }
    return response.blob();
  }

  // --- Social Media Campaign Endpoints ---

  public async getSocialCampaigns(): Promise<{
    success: boolean;
    overview: {
      totalCampaigns: number;
      activeCampaigns: number;
      draftCampaigns: number;
      pausedCampaigns: number;
      completedCampaigns: number;
      totalPostsAssigned: number;
    };
    campaigns: Array<{
      id: string;
      name: string;
      description: string;
      objective: string;
      targetAudience: string;
      startDate: string;
      endDate: string;
      platforms: string[];
      status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
      postCount: number;
      draftCount: number;
      scheduledCount: number;
      publishedCount: number;
      failedCount: number;
    }>;
  }> {
    return this.request('/social/campaigns', { method: 'GET' });
  }

  public async createSocialCampaign(data: {
    name: string;
    description?: string;
    objective: string;
    targetAudience?: string;
    startDate: string;
    endDate: string;
    platforms: string[];
    status?: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  }): Promise<{ success: boolean; campaign: Record<string, unknown> }> {
    return this.request('/social/campaigns', { method: 'POST', body: JSON.stringify(data) });
  }

  public async getSocialCampaignDetail(id: string): Promise<{
    success: boolean;
    campaign: {
      id: string;
      name: string;
      description: string;
      objective: string;
      targetAudience: string;
      startDate: string;
      endDate: string;
      platforms: string[];
      status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
      postCount: number;
    };
    posts: Array<Record<string, unknown>>;
    liveMetricsStatus: { available: boolean; message: string };
  }> {
    return this.request(`/social/campaigns/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  public async updateSocialCampaign(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      objective: string;
      targetAudience: string;
      startDate: string;
      endDate: string;
      platforms: string[];
      status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
    }>
  ): Promise<{ success: boolean; campaign: Record<string, unknown> }> {
    return this.request(`/social/campaigns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async deleteSocialCampaign(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/social/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async assignPostToSocialCampaign(campaignId: string, postId: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/social/campaigns/${encodeURIComponent(campaignId)}/posts`, {
      method: 'POST',
      body: JSON.stringify({ postId })
    });
  }

  public async removePostFromSocialCampaign(campaignId: string, postId: string): Promise<{ success: boolean }> {
    return this.request(`/social/campaigns/${encodeURIComponent(campaignId)}/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE'
    });
  }

  public async exportSocialCampaignCsv(campaignId: string): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${this.baseUrl}/social/campaigns/${encodeURIComponent(campaignId)}/export`, {
      method: 'GET',
      headers
    });
    if (!response.ok) {
      throw new ApiError(`Failed to export campaign CSV (${response.status})`, response.status);
    }
    return response.blob();
  }

  public async getSocialTeam(): Promise<{
    success: boolean;
    myRole: 'CREATOR' | 'REVIEWER' | 'ADMIN' | 'GUEST';
    members: Array<{ id: string; name: string; email: string; systemRole: string; teamRole: 'CREATOR' | 'REVIEWER' | 'ADMIN' }>;
  }> {
    return this.request('/social/team');
  }

  public async updateSocialTeamMemberRole(userId: string, teamRole: 'CREATOR' | 'REVIEWER' | 'ADMIN'): Promise<{ success: boolean; member: any }> {
    return this.request(`/social/team/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ teamRole })
    });
  }

  public async getSocialApprovals(status?: string): Promise<{
    success: boolean;
    myRole: 'CREATOR' | 'REVIEWER' | 'ADMIN' | 'GUEST';
    counts: { all: number; DRAFT: number; PENDING_APPROVAL: number; APPROVED: number; REJECTED: number; CHANGES_REQUESTED: number };
    posts: any[];
  }> {
    const query = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/social/approvals${query}`);
  }

  public async getSocialPostApprovalDetails(postId: string): Promise<{
    success: boolean;
    myRole: 'CREATOR' | 'REVIEWER' | 'ADMIN' | 'GUEST';
    post: any;
    comments: any[];
    history: any[];
  }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/approval`);
  }

  public async assignSocialPostTeam(postId: string, data: { assignedCreatorId?: string | null; assignedReviewerId?: string | null }): Promise<{ success: boolean; post: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/assign`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async submitSocialPostForApproval(postId: string, data?: { reviewerId?: string | null; comment?: string }): Promise<{ success: boolean; post: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/submit-approval`, {
      method: 'POST',
      body: JSON.stringify(data || {})
    });
  }

  public async reviewSocialPost(postId: string, data: { decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED'; comment?: string }): Promise<{ success: boolean; post: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/review`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async addSocialPostComment(postId: string, comment: string): Promise<{ success: boolean; comment: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment })
    });
  }

  public async assignSocialCampaignReviewer(campaignId: string, data: { reviewerId?: string | null; applyToPosts?: boolean }): Promise<{ success: boolean; campaignId: string; assignedReviewerId: string | null }> {
    return this.request(`/social/campaigns/${encodeURIComponent(campaignId)}/assign-reviewer`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getSocialNotifications(): Promise<{ success: boolean; unreadCount: number; notifications: any[] }> {
    return this.request('/social/notifications');
  }

  public async markSocialNotificationRead(notificationId: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/social/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH'
    });
  }

  public async markAllSocialNotificationsRead(): Promise<{ success: boolean }> {
    return this.request('/social/notifications/read-all', {
      method: 'POST'
    });
  }

  public async getSocialAutomationSettings(): Promise<{
    success: boolean;
    settings: {
      timezone: string;
      reminder24hEnabled: boolean;
      reminder1hEnabled: boolean;
      reminderDueEnabled: boolean;
      reminderOverdueEnabled: boolean;
    };
  }> {
    return this.request('/social/settings/automation');
  }

  public async updateSocialAutomationSettings(data: {
    timezone: string;
    reminder24hEnabled: boolean;
    reminder1hEnabled: boolean;
    reminderDueEnabled: boolean;
    reminderOverdueEnabled: boolean;
  }): Promise<{ success: boolean; settings: any }> {
    return this.request('/social/settings/automation', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async getSocialAutomationOverview(params?: {
    platform?: string;
    campaignId?: string;
    status?: string;
    date?: string;
  }): Promise<{
    success: boolean;
    timezone: string;
    todayInUserTz: string;
    upcoming: any[];
    dueToday: any[];
    overdue: any[];
    pendingApproval: any[];
    reminderHistory: any[];
    schedulerStatus: { last_run_at: string; last_result_json: string } | null;
  }> {
    const qs = new URLSearchParams();
    if (params?.platform && params.platform !== 'ALL') qs.set('platform', params.platform);
    if (params?.campaignId && params.campaignId !== 'ALL') qs.set('campaignId', params.campaignId);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/social/automation/overview${suffix}`);
  }

  public async rescheduleSocialPost(postId: string, data: { scheduledDate: string; scheduledTime?: string; timezone?: string }): Promise<{ success: boolean; post: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/reschedule`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async cancelSocialPost(postId: string): Promise<{ success: boolean; post: any }> {
    return this.request(`/social/posts/${encodeURIComponent(postId)}/cancel`, {
      method: 'POST'
    });
  }

  public async runSocialAutomationCheck(nowUtc?: string): Promise<{ success: boolean; result: any }> {
    return this.request('/social/automation/run-check', {
      method: 'POST',
      body: JSON.stringify(nowUtc ? { nowUtc } : {})
    });
  }

  public async generateSocialAiContent(data: {
    mode: 'captions' | 'hashtags' | 'full_post';
    topic: string;
    description?: string;
    targetAudience?: string;
    platform?: string;
    tone?: 'professional' | 'friendly' | 'creative' | 'promotional';
    length?: 'short' | 'medium' | 'long';
    objective?: string;
  }): Promise<{
    success: boolean;
    provider: string;
    mode: string;
    platform: string;
    platformMaxChars: number;
    title: string;
    caption: string;
    captions: string[];
    hashtags: string[];
    callToAction: string;
  }> {
    return this.request('/social/ai/generate', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // --- Zunme Store Endpoints ---

  public async getStoreProducts(params?: {
    category?: string;
    search?: string;
  }): Promise<{ success: boolean; products: Array<Record<string, unknown>> }> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/store/products${q}`, { method: 'GET' });
  }

  public async getStoreCategories(): Promise<{ success: boolean; categories: Array<Record<string, unknown>> }> {
    return this.request('/store/categories', { method: 'GET' });
  }

  public async createStoreOrder(
    items: Array<{ productId: string; quantity: number }>
  ): Promise<{
    success: boolean;
    orderId: string;
    totalAmount: number;
    status: string;
    paymentStatus: string;
    paymentGateway: string;
    message: string;
  }> {
    return this.request('/store/orders', {
      method: 'POST',
      body: JSON.stringify({ items })
    });
  }

  public async getStoreOrders(): Promise<{ success: boolean; orders: Array<Record<string, unknown>> }> {
    return this.request('/store/orders', { method: 'GET' });
  }

  // --- Merchant Zone Endpoints ---

  public async getMerchantProfile(): Promise<{ success: boolean; profile: Record<string, unknown> }> {
    return this.request('/merchant/profile', { method: 'GET' });
  }

  public async updateMerchantProfile(data: {
    storeName?: string;
    payoutAccount?: string;
  }): Promise<{ success: boolean; message?: string }> {
    return this.request('/merchant/profile', {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async getMerchantTransactions(): Promise<{ success: boolean; transactions: Array<Record<string, unknown>> }> {
    return this.request('/merchant/transactions', { method: 'GET' });
  }

  // --- zBox Mail Endpoints ---

  public async getMailAccounts(): Promise<{ success: boolean; accounts: Array<Record<string, unknown>> }> {
    return this.request('/mail/accounts', { method: 'GET' });
  }

  public async getMailFolders(): Promise<{ success: boolean; folders: Array<Record<string, unknown>> }> {
    return this.request('/mail/folders', { method: 'GET' });
  }

  public async getMailMessages(folder?: string): Promise<{ success: boolean; messages: Array<Record<string, unknown>> }> {
    const q = folder ? `?folder=${encodeURIComponent(folder)}` : '';
    return this.request(`/mail/inbox${q}`, { method: 'GET' });
  }

  public async sendMailMessage(data: {
    toAddress: string;
    subject: string;
    body?: string;
  }): Promise<{ success: boolean; draftId?: string; deliveryStatus?: string; error?: string }> {
    return this.request('/mail/send', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // --- External Integrations ---

  public async getIntegrationsList(): Promise<{ success: boolean; integrations: Array<Record<string, unknown>> }> {
    return this.request('/integration/list', { method: 'GET' });
  }

  // --- Admin & Super Admin Governance Endpoints ---

  public async getAdminMetrics(): Promise<{ success: boolean; metrics: Record<string, unknown> }> {
    return this.request('/admin/metrics', { method: 'GET' });
  }

  public async getAdminUsers(): Promise<{ success: boolean; users: Array<Record<string, unknown>> }> {
    return this.request('/admin/users', { method: 'GET' });
  }

  public async updateAdminUser(
    id: string,
    data: { status?: 'ACTIVE' | 'SUSPENDED'; role?: string }
  ): Promise<{ success: boolean; message?: string }> {
    return this.request(`/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async getAdminAuditLogs(): Promise<{ success: boolean; auditLogs: Array<Record<string, unknown>> }> {
    return this.request('/admin/audit-logs', { method: 'GET' });
  }

  public async getAdminSettings(): Promise<{ success: boolean; settings: Record<string, unknown> }> {
    return this.request('/admin/settings', { method: 'GET' });
  }

  public async updateAdminSettings(updates: Record<string, unknown>): Promise<{ success: boolean; updatedKeys?: string[] }> {
    return this.request('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  public async getAdminPlans(): Promise<{ success: boolean; plans: Array<Record<string, unknown>> }> {
    return this.request('/admin/plans', { method: 'GET' });
  }

  public async createAdminPlan(data: {
    name: string;
    price: number;
    billingPeriod?: string;
    description?: string;
    features?: string[];
    badge?: string;
  }): Promise<{ success: boolean; planId: string }> {
    return this.request('/admin/plans', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateAdminPlan(id: string, data: Record<string, unknown>): Promise<{ success: boolean; id: string }> {
    return this.request(`/admin/plans/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async deleteAdminPlan(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/admin/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async getAdminUsage(): Promise<{ success: boolean; usage: Array<Record<string, unknown>> }> {
    return this.request('/admin/usage', { method: 'GET' });
  }

  public async getMyUsage(): Promise<{ success: boolean; usage: Record<string, unknown> }> {
    return this.request('/usage/me', { method: 'GET' });
  }

  public async getMySubscription(): Promise<{ success: boolean; subscription: Record<string, unknown> | null; planBadge?: string }> {
    return this.request('/subscriptions/me', { method: 'GET' });
  }

  public async getUserSupportTickets(): Promise<{ success: boolean; tickets: Array<Record<string, unknown>> }> {
    return this.request('/support/tickets', { method: 'GET' });
  }

  public async createSupportTicket(data: {
    subject: string;
    category?: string;
    message: string;
    priority?: string;
  }): Promise<{ success: boolean; ticket: Record<string, unknown> }> {
    return this.request('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getAdminSupportTickets(): Promise<{ success: boolean; tickets: Array<Record<string, unknown>> }> {
    return this.request('/admin/support/tickets', { method: 'GET' });
  }

  public async updateAdminSupportTicket(
    id: string,
    data: { status?: string; priority?: string }
  ): Promise<{ success: boolean; id: string }> {
    return this.request(`/admin/support/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  public async addSupportTicketMessage(id: string, message: string): Promise<{ success: boolean; messageId: string }> {
    return this.request(`/support/tickets/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message })
    });
  }

  public async getAdminReportsOverview(): Promise<{
    success: boolean;
    features: Array<Record<string, unknown>>;
    telemetry: Record<string, unknown>;
  }> {
    return this.request('/admin/reports/overview', { method: 'GET' });
  }

  public async getAdminCreatorSubmissions(): Promise<{ success: boolean; submissions: Array<Record<string, unknown>> }> {
    return this.request('/admin/creator/submissions', { method: 'GET' });
  }

  public async reviewAdminCreatorSubmission(
    id: string,
    status: 'APPROVED' | 'REJECTED',
    feedback?: string
  ): Promise<{ success: boolean; id: string }> {
    return this.request(`/admin/creator/submissions/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, feedback })
    });
  }

  public async deleteWarehouseTemplate(id: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/warehouse/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // --- Video Creation Studio Endpoints (MP-03) ---

  public resolveVideoStreamUrl(streamUrl: string, download = false): string {
    if (!streamUrl) return '';
    const base = this.baseUrl;
    const resolved = streamUrl.startsWith('/api/')
      ? `${base}${streamUrl.slice(4)}`
      : streamUrl.startsWith('/')
      ? `${base}${streamUrl}`
      : streamUrl;
    if (!download) return resolved;
    const sep = resolved.includes('?') ? '&' : '?';
    return `${resolved}${sep}download=1`;
  }

  public async getVideoHealth(): Promise<import('../types').VideoHealthResponse> {
    return this.request('/videos/health', { method: 'GET' });
  }

  public async getVideoAssets(): Promise<{ success: boolean; assets: import('../types').VideoAsset[]; count: number }> {
    return this.request('/videos/assets', { method: 'GET' });
  }

  public async generateTextToVideo(payload: {
    prompt: string;
    negativePrompt?: string;
    model: string;
    durationSeconds: 3 | 5;
    fps: 16 | 24;
    aspectRatio: '16:9' | '9:16' | '1:1';
    resolution: '480p' | '720p';
    numInferenceSteps?: number;
    guidanceScale?: number;
    seed?: number | null;
    projectId?: string | null;
  }): Promise<{ success: boolean; job: import('../types').VideoJobStatus }> {
    return this.request('/videos/generate/text', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async generateImageToVideo(formData: FormData): Promise<{
    success: boolean;
    sourceImage?: { storageKey: string; width: number | null; height: number | null; format: string };
    job: import('../types').VideoJobStatus;
  }> {
    return this.request('/videos/generate/image', {
      method: 'POST',
      body: formData
    });
  }

  public async uploadVideoFile(
    file: File,
    title?: string,
    onProgress?: (pct: number) => void,
    projectId?: string | null
  ): Promise<{ success: boolean; asset: import('../types').VideoAsset; ffprobeAvailable: boolean }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${this.baseUrl}/videos/upload`, true);
      const token = this.getToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.withCredentials = true;

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        let data: { success?: boolean; error?: string; asset?: import('../types').VideoAsset; ffprobeAvailable?: boolean } = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data.success && data.asset) {
          resolve({
            success: true,
            asset: data.asset,
            ffprobeAvailable: Boolean(data.ffprobeAvailable)
          });
        } else {
          reject(new ApiError(data.error || `Video upload failed (${xhr.status})`, xhr.status, data));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error while uploading video.', 0));
      };

      const formData = new FormData();
      formData.append('video', file);
      if (title && title.trim()) {
        formData.append('title', title.trim());
      }
      if (projectId && projectId.trim()) {
        formData.append('projectId', projectId.trim());
      }
      xhr.send(formData);
    });
  }

  public async getVideoJobStatus(jobId: string): Promise<{
    success: boolean;
    job: import('../types').VideoJobStatus;
    asset: import('../types').VideoAsset | null;
  }> {
    return this.request(`/videos/jobs/${encodeURIComponent(jobId)}`, { method: 'GET' });
  }

  public async cancelVideoJob(jobId: string): Promise<{ success: boolean; job: Partial<import('../types').VideoJobStatus> }> {
    return this.request(`/videos/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' });
  }

  public async getVideoAsset(assetId: string): Promise<{ success: boolean; asset: import('../types').VideoAsset }> {
    return this.request(`/videos/assets/${encodeURIComponent(assetId)}`, { method: 'GET' });
  }

  // --- Video Projects, Assets, Editing & Exports (MP-04) ---

  public async createVideoProject(data: {
    title: string;
    description?: string;
  }): Promise<{ success: boolean; project: import('../types').VideoProject }> {
    return this.request('/videos/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getVideoProjects(): Promise<{ success: boolean; projects: import('../types').VideoProject[]; count: number }> {
    return this.request('/videos/projects', { method: 'GET' });
  }

  public async getVideoProject(projectId: string): Promise<{
    success: boolean;
    project: import('../types').VideoProject;
    assets: import('../types').VideoAsset[];
    exports: import('../types').VideoExportJob[];
  }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}`, { method: 'GET' });
  }

  public async updateVideoProject(
    projectId: string,
    updates: {
      title?: string;
      description?: string;
      activeAssetId?: string | null;
      editConfig?: import('../types').VideoEditConfig;
    }
  ): Promise<{ success: boolean; project: import('../types').VideoProject }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  }

  public async deleteVideoProject(projectId: string): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
  }

  public async attachAssetToVideoProject(
    projectId: string,
    assetId: string
  ): Promise<{ success: boolean; asset: import('../types').VideoAsset }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}/assets`, {
      method: 'POST',
      body: JSON.stringify({ assetId })
    });
  }

  public async deleteProjectAsset(
    projectId: string,
    assetId: string
  ): Promise<{ success: boolean; deletedId: string }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}`, {
      method: 'DELETE'
    });
  }

  public async createVideoExport(
    projectId: string,
    payload: {
      sourceAssetId: string;
      trimStartSec: number;
      trimEndSec: number | null;
      resolution: '480p' | '720p' | '1080p';
      aspectRatio: '16:9' | '9:16' | '1:1';
      fps: 16 | 24 | 30;
      outputFormat?: 'mp4';
    }
  ): Promise<{ success: boolean; exportJob: import('../types').VideoExportJob }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}/exports`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async getProjectExports(
    projectId: string
  ): Promise<{ success: boolean; exports: import('../types').VideoExportJob[]; count: number }> {
    return this.request(`/videos/projects/${encodeURIComponent(projectId)}/exports`, { method: 'GET' });
  }

  public async getVideoExportStatus(
    exportId: string
  ): Promise<{ success: boolean; exportJob: import('../types').VideoExportJob }> {
    return this.request(`/videos/exports/${encodeURIComponent(exportId)}`, { method: 'GET' });
  }

  public async cancelVideoExport(
    exportId: string
  ): Promise<{ success: boolean; exportJob: import('../types').VideoExportJob }> {
    return this.request(`/videos/exports/${encodeURIComponent(exportId)}/cancel`, { method: 'POST' });
  }

  public async downloadVideoExportBlob(exportId: string): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${this.baseUrl}/videos/exports/${encodeURIComponent(exportId)}/download`, {
      method: 'GET',
      headers,
      credentials: 'include'
    });
    if (!response.ok) {
      let errMsg = `Export download failed (${response.status})`;
      try {
        const data = await response.json();
        if (data?.error) errMsg = data.error;
      } catch {}
      throw new ApiError(errMsg, response.status);
    }
    return response.blob();
  }

  // --- Brand Identity & Brand Assets Studio (MP-03) ---

  public async listBrands(): Promise<{ success: boolean; brands: BrandIdentityRecord[]; count: number }> {
    return this.request('/brands', { method: 'GET' });
  }

  public async getBrand(brandId: string): Promise<{
    success: boolean;
    brand: BrandIdentityRecord;
    assets: BrandAssetRecord[];
  }> {
    return this.request(`/brands/${encodeURIComponent(brandId)}`, { method: 'GET' });
  }

  public async createBrand(payload: Partial<BrandWizardDraft>): Promise<{
    success: boolean;
    brand: BrandIdentityRecord;
  }> {
    return this.request('/brands', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async updateBrand(brandId: string, payload: Partial<BrandWizardDraft>): Promise<{
    success: boolean;
    brand: BrandIdentityRecord;
  }> {
    return this.request(`/brands/${encodeURIComponent(brandId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  public async deleteBrand(brandId: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/brands/${encodeURIComponent(brandId)}`, {
      method: 'DELETE'
    });
  }

  public async listBrandAssets(params?: {
    brandId?: string;
    category?: BrandAssetCategory | 'all';
  }): Promise<{ success: boolean; assets: BrandAssetRecord[]; count: number }> {
    const qs = new URLSearchParams();
    if (params?.brandId) qs.set('brandId', params.brandId);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/brands/assets${suffix}`, { method: 'GET' });
  }

  public async uploadBrandAssetFile(params: {
    file: File;
    title?: string;
    category: BrandAssetCategory;
    brandId?: string | null;
  }): Promise<{ success: boolean; asset: BrandAssetRecord }> {
    const formData = new FormData();
    formData.append('file', params.file);
    formData.append('category', params.category);
    if (params.title?.trim()) formData.append('title', params.title.trim());
    if (params.brandId) formData.append('brandId', params.brandId);
    return this.request('/brands/assets', {
      method: 'POST',
      body: formData
    });
  }

  public async createBrandAssetSpec(params: {
    title: string;
    category: BrandAssetCategory;
    brandId?: string | null;
    assetUrl?: string;
    spec?: Record<string, unknown>;
  }): Promise<{ success: boolean; asset: BrandAssetRecord }> {
    return this.request('/brands/assets', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  public async deleteBrandAsset(assetId: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/brands/assets/${encodeURIComponent(assetId)}`, {
      method: 'DELETE'
    });
  }

  public async generateBrandAiSuggestions(params: {
    brandName: string;
    industry?: string;
    targetAudience?: string;
    archetype?: string;
    mode?: 'positioning' | 'guidelines';
  }): Promise<{ success: boolean; content: string; provider: string }> {
    return this.request('/brands/ai/suggestions', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  // --- Creative Design Studio & Advertising Creatives (MP-04) ---

  public async listDesigns(params?: {
    category?: string;
    search?: string;
  }): Promise<{ success: boolean; designs: DesignProjectRecord[]; count: number }> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/designs${suffix}`, { method: 'GET' });
  }

  public async getDesign(designId: string): Promise<{ success: boolean; design: DesignProjectRecord }> {
    return this.request(`/designs/${encodeURIComponent(designId)}`, { method: 'GET' });
  }

  public async createDesign(payload: {
    title: string;
    category?: string;
    templateId?: string | null;
    templateName?: string;
    brandId?: string | null;
    brandName?: string | null;
    width: number;
    height: number;
    aspectLabel?: string;
    thumbnailUrl?: string;
    document: EditableDesignDocument;
    tags?: string[];
  }): Promise<{ success: boolean; design: DesignProjectRecord }> {
    return this.request('/designs', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async updateDesign(
    designId: string,
    payload: {
      title?: string;
      category?: string;
      brandId?: string | null;
      width?: number;
      height?: number;
      aspectLabel?: string;
      thumbnailUrl?: string;
      document?: EditableDesignDocument;
      expectedUpdatedAt?: string;
      forceOverwrite?: boolean;
      tags?: string[];
    }
  ): Promise<{ success: boolean; design: DesignProjectRecord }> {
    return this.request(`/designs/${encodeURIComponent(designId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  public async duplicateDesign(designId: string): Promise<{ success: boolean; design: DesignProjectRecord }> {
    return this.request(`/designs/${encodeURIComponent(designId)}/duplicate`, {
      method: 'POST'
    });
  }

  public async deleteDesign(designId: string): Promise<{ success: boolean; id: string }> {
    return this.request(`/designs/${encodeURIComponent(designId)}`, {
      method: 'DELETE'
    });
  }

  public async listDesignAssets(): Promise<{ success: boolean; assets: DesignAssetLibraryItem[]; count: number }> {
    return this.request('/designs/assets', { method: 'GET' });
  }

  public async uploadDesignAsset(file: File, title?: string): Promise<{ success: boolean; asset: DesignAssetLibraryItem }> {
    const formData = new FormData();
    formData.append('file', file);
    if (title?.trim()) formData.append('title', title.trim());
    return this.request('/designs/assets', {
      method: 'POST',
      body: formData
    });
  }

  public async deleteDesignAsset(assetId: string, force = false): Promise<{ success: boolean; id: string }> {
    const q = force ? '?force=true' : '';
    return this.request(`/designs/assets/${encodeURIComponent(assetId)}${q}`, {
      method: 'DELETE'
    });
  }

  public async generateDesignAiCopy(params: {
    topic?: string;
    existingText?: string;
    mode?: 'campaign_pack' | 'rewrite';
    category?: string;
    brandName?: string;
    tone?: string;
  }): Promise<{ success: boolean; provider: string; suggestions: DesignAiCopySuggestions }> {
    return this.request('/designs/ai/copy', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }
}

export const apiClient = new ApiClient();
