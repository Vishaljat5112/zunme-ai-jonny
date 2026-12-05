export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string;
  avatar_initials?: string;
  plan_badge?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  isStreaming?: boolean;
  status?: 'completed' | 'cancelled' | 'failed' | 'pending';
  model?: string;
  attachmentIds?: string[];
}

export interface SearchSource {
  id: string;
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedDate?: string;
}

export interface SearchResult {
  query: string;
  summary: string;
  sources: SearchSource[];
  conversations?: Array<{
    id: string;
    title: string;
    model?: string;
    snippet?: string;
    updated_at?: string;
  }>;
  messages?: Array<{
    message_id: string;
    conversation_id: string;
    conversation_title?: string;
    role: string;
    snippet: string;
    created_at: string;
  }>;
  totalCount?: number;
  timestamp: string;
}

export type ContentCategory = 'TEXT' | 'MARKETING';

export type ContentFormat =
  | 'BLOG_OUTLINE'
  | 'EMAIL_NEWSLETTER'
  | 'SOCIAL_CAPTION'
  | 'PRODUCT_AD'
  | 'VIDEO_SCRIPT'
  | 'ARTICLE_SECTION';

export type ContentTone = 'Professional' | 'Conversational' | 'Persuasive' | 'Bold & Direct' | 'Creative';

export type ContentLength = 'Short (~150 words)' | 'Medium (~500 words)' | 'Detailed (~1,000 words)';

export interface GeneratedContent {
  id: string;
  title: string;
  category: ContentCategory;
  format: ContentFormat;
  tone: ContentTone;
  length: ContentLength;
  content: string;
  wordCount: number;
  createdAt: string;
}

export type LibraryCategory = 'ALL' | 'TEXT' | 'MARKETING' | 'RESEARCH' | 'OFFICE' | 'CHART' | 'VIDEO' | string;

export interface SavedLibraryItem {
  id: string;
  title: string;
  contentType: 'TEXT' | 'MARKETING' | 'RESEARCH' | 'OFFICE' | 'CHART' | 'VIDEO' | string;
  content: string;
  previewText: string;
  folderId?: string | null;
  sourceMetadata?: SearchSource[] | Record<string, unknown>;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: 'ACTIVE' | 'SUSPENDED';
  joinedDate: string;
  conversationsCount: number;
  savedItemsCount: number;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  role: string;
  action: string;
  resource: string;
  ipAddress: string;
  timestamp: string;
  status: 'SUCCESS' | 'WARNING' | 'FAILED';
}

export interface PricingPlan {
  id: string;
  name: string;
  price: string;
  billingPeriod: string;
  description: string;
  features: string[];
  badge?: string;
  isCurrent?: boolean;
  activeSubscribers: number;
}

export interface WarehouseAsset {
  id: string;
  title: string;
  description: string;
  category: 'Prompts' | 'Templates' | 'Workflows' | 'Copy Packs' | 'Scripts' | 'Product Placement';
  creatorName: string;
  creatorAvatar?: string;
  isVerifiedCreator?: boolean;
  tags: string[];
  licensing: 'Standard Community' | 'Commercial Pro' | 'Open Source';
  downloads: number;
  likes: number;
  format: string;
  rating: number;
  createdAt: string;
  isSaved?: boolean;
}

export interface CreatorSubmission {
  id: string;
  title: string;
  type: string;
  category: string;
  status: 'APPROVED' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'DRAFT';
  submittedAt: string;
  downloads: number;
  feedback?: string;
}

export interface SEOKeyword {
  id: string;
  keyword: string;
  searchVolume: string;
  difficulty: 'Easy' | 'Moderate' | 'Hard' | 'Very Hard';
  difficultyScore: number;
  cpc: string;
  intent: 'Informational' | 'Commercial' | 'Transactional' | 'Navigational';
  status: 'Identified' | 'Targeted' | 'In Content' | 'Ranking';
}

export interface BusinessProject {
  id: string;
  name: string;
  category: 'Marketing Campaign' | 'Product Launch' | 'Brand Rebrand' | 'SEO Revamp';
  status: 'IN_PROGRESS' | 'PLANNED' | 'COMPLETED' | 'ON_HOLD';
  dueDate: string;
  progress: number;
  description: string;
  tasksCount: number;
}

export interface BrandProfileData {
  brandName: string;
  tagline: string;
  voiceTone: string;
  targetAudience: string;
  coreValues: string;
  missionStatement: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  platform: 'Blog' | 'LinkedIn' | 'Twitter / X' | 'Newsletter' | 'Instagram';
  date: string;
  status: 'Scheduled' | 'Draft' | 'Published';
  format: string;
}

export interface PlatformIntegration {
  id: string;
  name: string;
  category: 'Search API' | 'LLM Engine' | 'CRM' | 'Storage' | 'Analytics';
  status: 'CONNECTED' | 'DISCONNECTED' | 'MAINTENANCE';
  connectedAt?: string;
  latency?: string;
  description: string;
}

export interface VideoModelStatus {
  key: string;
  name: string;
  task: 't2v' | 'i2v';
  model_id: string;
  license: string;
  min_vram_gb: number;
  status: 'ready' | 'loaded' | 'unavailable' | 'unconfigured';
  loaded_in_vram: boolean;
  reason?: string | null;
}

export interface VideoHealthResponse {
  success: boolean;
  engineReachable: boolean;
  error?: string;
  engine: {
    status: 'healthy' | 'degraded';
    gpu_available: boolean;
    redis_connected: boolean;
    worker_running: boolean;
    ffmpeg_available: boolean;
    ffprobe_available: boolean;
    storage_provider: string;
    storage_ready: boolean;
    details?: Record<string, unknown>;
  } | null;
  gpu: {
    cuda_available: boolean;
    torch_installed: boolean;
    device_count: number;
    devices: Array<{ index: number; name: string; total_vram_mb: number; free_vram_mb?: number | null }>;
    reason?: string | null;
  } | null;
  models: VideoModelStatus[];
  exportInfrastructure?: {
    ffmpegAvailable: boolean;
    redisConnected: boolean;
    storageProvider: string;
    schemaReady?: boolean;
  };
  upload: {
    maxVideoUploadMb: number;
    maxSourceImageMb: number;
    ffprobeAvailable: boolean;
  };
}

export interface VideoAsset {
  id: string;
  projectId?: string | null;
  assetRole?: 'source_image' | 'uploaded_video' | 'generated_video' | 'exported_video' | 'thumbnail';
  title: string;
  kind: 'uploaded' | 'generated' | 'exported';
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  fps: number | null;
  durationSeconds: number | null;
  codec: string | null;
  model: string | null;
  prompt: string | null;
  jobId: string | null;
  createdAt: string;
  streamUrl: string;
  thumbnailUrl?: string | null;
}

export interface VideoJobStatus {
  jobId: string;
  jobType: 't2v' | 'i2v';
  model: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  statusMessage?: string | null;
  error?: string | null;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string | null;
}

export interface VideoEditConfig {
  trimStartSec: number;
  trimEndSec: number | null;
  resolution: '480p' | '720p' | '1080p';
  aspectRatio: '16:9' | '9:16' | '1:1';
  fps: 16 | 24 | 30;
}

export interface VideoProject {
  id: string;
  title: string;
  description: string;
  status: 'DRAFT' | 'ACTIVE' | 'PROCESSING' | 'READY' | 'FAILED' | 'ARCHIVED';
  activeAssetId: string | null;
  editConfig: VideoEditConfig;
  assetCount: number;
  exportCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VideoExportJob {
  id: string;
  projectId: string;
  sourceAssetId: string | null;
  outputAssetId: string | null;
  trimStartSec: number;
  trimEndSec: number | null;
  resolution: '480p' | '720p' | '1080p';
  aspectRatio: '16:9' | '9:16' | '1:1';
  fps: 16 | 24 | 30;
  outputFormat: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  errorMessage?: string | null;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
  downloadUrl: string | null;
  outputStreamUrl: string | null;
}

