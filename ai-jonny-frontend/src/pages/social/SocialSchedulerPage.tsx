import React, { useState, useEffect, useMemo } from 'react';
import { aiService } from '../../services/aiService';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Share2,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  BarChart2,
  Plus,
  Trash2,
  Edit3,
  Eye,
  RefreshCw,
  Sparkles,
  Upload,
  Image as ImageIcon,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  Layers,
  ArrowUpRight,
  Zap,
  Globe,
  MessageCircle,
  ThumbsUp,
  ExternalLink,
  LifeBuoy,
  Settings as SettingsIcon,
  ShieldCheck,
  Bell,
  Users,
  History
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { PlatformConnectionModal } from '../../components/modals/PlatformConnectionModal';
import '../../styles/dashboard.css';
import './SocialSchedulerPage.css';

type SocialPlatform = 'instagram' | 'facebook' | 'linkedin' | 'twitter' | 'youtube' | 'tiktok';
type TabType = 'calendar' | 'queue' | 'composer' | 'accounts' | 'campaigns' | 'approvals' | 'automation' | 'analytics' | 'settings' | 'support';
type ApprovalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED';

interface ScheduledPost {
  id: string;
  title: string;
  content: string;
  platforms: SocialPlatform[];
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  status: 'SCHEDULED' | 'PUBLISHED' | 'DRAFT' | 'FAILED';
  hasMedia: boolean;
  attachmentId?: string | null;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video';
  approvalStatus?: ApprovalStatus;
  assignedCreatorId?: string | null;
  assignedReviewerId?: string | null;
  creatorName?: string | null;
  reviewerName?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  optimalScore?: number;
  engagementStats?: {
    impressions: number;
    likes: number;
    shares: number;
  };
}

function formatLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ConnectedAccount {
  id: string;
  platform: SocialPlatform;
  name: string;
  handle: string;
  platformName: string;
  avatarBg: string;
  avatarUrl?: string | null;
  profileUrl?: string | null;
  description?: string | null;
  accentColor: string;
  status: 'MANUALLY ADDED' | 'CONNECTED' | 'DISCONNECTED' | 'NEEDS_REAUTH' | 'NOT_CONFIGURED';
  oauthConnected: boolean;
  lastSynced: string;
}

export const SocialSchedulerPage: React.FC = () => {
  const { showToast } = useApp();
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const slugToTab: Record<string, TabType> = {
    'calendar': 'calendar',
    'dashboard': 'calendar',
    'overview': 'calendar',
    'queue': 'queue',
    'publishing-queue': 'queue',
    'channels': 'accounts',
    'accounts': 'accounts',
    'campaigns': 'campaigns',
    'approvals': 'approvals',
    'approval-queue': 'approvals',
    'automation': 'automation',
    'reminders': 'automation',
    'analytics': 'analytics',
    'channel-analytics': 'analytics',
    'settings': 'settings',
    'support': 'support',
    'help-support': 'support'
  };

  const tabToSlug: Record<TabType, string> = {
    'calendar': 'calendar',
    'queue': 'queue',
    'composer': 'calendar',
    'accounts': 'channels',
    'campaigns': 'campaigns',
    'approvals': 'approvals',
    'automation': 'automation',
    'analytics': 'analytics',
    'settings': 'settings',
    'support': 'support'
  };

  const resolveCurrentTab = (): TabType => {
    if (section && slugToTab[section.toLowerCase()]) {
      return slugToTab[section.toLowerCase()];
    }
    const tabParam = searchParams.get('tab');
    if (tabParam && ['calendar', 'queue', 'composer', 'accounts', 'campaigns', 'approvals', 'automation', 'analytics', 'settings', 'support'].includes(tabParam)) {
      return tabParam as TabType;
    }
    return 'calendar';
  };

  const [activeTab, setActiveTabState] = useState<TabType>(resolveCurrentTab);

  useEffect(() => {
    setActiveTabState(resolveCurrentTab());
  }, [section, searchParams]);

  const setActiveTab = (tab: TabType) => {
    setActiveTabState(tab);
    const slug = tabToSlug[tab];
    navigate(`/social/${slug}`);
  };

  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'FAILED'>('ALL');
  const [calendarSearch, setCalendarSearch] = useState('');
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);

  // Social Media Analytics State (Backend MySQL)
  const [analyticsRange, setAnalyticsRange] = useState<'7d' | '30d' | '90d' | 'custom' | 'all'>('all');
  const [analyticsStartDate, setAnalyticsStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return formatLocalDateStr(d);
  });
  const [analyticsEndDate, setAnalyticsEndDate] = useState(() => formatLocalDateStr(new Date()));
  const [analyticsPlatform, setAnalyticsPlatform] = useState<string>('ALL');
  const [analyticsPage, setAnalyticsPage] = useState(1);
  const [analyticsData, setAnalyticsData] = useState<Awaited<ReturnType<typeof apiClient.getSocialAnalytics>> | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  // Social Media Campaign Management State (Task 9)
  type CampaignItem = Awaited<ReturnType<typeof apiClient.getSocialCampaigns>>['campaigns'][number];
  type CampaignOverview = Awaited<ReturnType<typeof apiClient.getSocialCampaigns>>['overview'];
  const [campaignsData, setCampaignsData] = useState<CampaignItem[]>([]);
  const [campaignOverview, setCampaignOverview] = useState<CampaignOverview>({
    totalCampaigns: 0,
    activeCampaigns: 0,
    draftCampaigns: 0,
    pausedCampaigns: 0,
    completedCampaigns: 0,
    totalPostsAssigned: 0
  });
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);
  const [selectedCampaignDetail, setSelectedCampaignDetail] = useState<{
    campaign: CampaignItem;
    posts: ScheduledPost[];
  } | null>(null);
  const [campaignSubView, setCampaignSubView] = useState<'posts' | 'calendar'>('posts');
  const [assignPostId, setAssignPostId] = useState('');
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [campName, setCampName] = useState('');
  const [campDesc, setCampDesc] = useState('');
  const [campObjective, setCampObjective] = useState('Brand Awareness');
  const [campAudience, setCampAudience] = useState('');
  const [campStartDate, setCampStartDate] = useState(() => formatLocalDateStr(new Date()));
  const [campEndDate, setCampEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return formatLocalDateStr(d);
  });
  const [campPlatforms, setCampPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook', 'linkedin']);
  const [campStatus, setCampStatus] = useState<'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED'>('DRAFT');
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [deleteConfirmCampaign, setDeleteConfirmCampaign] = useState<{ id: string; name: string } | null>(null);
  const [activeCampaignForComposer, setActiveCampaignForComposer] = useState<string | null>(null);

  const mapRawDbPost = (p: Record<string, unknown>): ScheduledPost => {
    let parsedPlatforms: SocialPlatform[] = [String(p.platform || 'linkedin').toLowerCase() as SocialPlatform];
    if (typeof p.platforms_json === 'string' && p.platforms_json.trim()) {
      try {
        const arr = JSON.parse(p.platforms_json);
        if (Array.isArray(arr) && arr.length > 0) {
          parsedPlatforms = arr.map((item) => String(item).toLowerCase() as SocialPlatform);
        }
      } catch {}
    }
    const rawStatus = String(p.status || 'SCHEDULED').toUpperCase();
    const normalizedStatus: ScheduledPost['status'] =
      rawStatus === 'PUBLISHED' ? 'PUBLISHED' : rawStatus === 'DRAFT' ? 'DRAFT' : rawStatus === 'FAILED' ? 'FAILED' : 'SCHEDULED';
    return {
      id: String(p.id),
      title: String(p.title || ''),
      content: String(p.content || ''),
      platforms: parsedPlatforms,
      scheduledDate: String(p.scheduled_date || formatLocalDateStr(new Date())).split('T')[0],
      scheduledTime: String(p.scheduled_time || '09:00'),
      status: normalizedStatus,
      hasMedia: Boolean(p.has_media),
      attachmentId: p.attachment_id ? String(p.attachment_id) : null,
      mediaUrl: p.media_url ? String(p.media_url) : null,
      mediaType: p.media_type === 'video' ? 'video' : (p.has_media ? 'image' : undefined),
      approvalStatus: (String(p.approval_status || 'DRAFT').toUpperCase() as ApprovalStatus),
      assignedCreatorId: p.assigned_creator_id ? String(p.assigned_creator_id) : (p.user_id ? String(p.user_id) : null),
      assignedReviewerId: p.assigned_reviewer_id ? String(p.assigned_reviewer_id) : null,
      creatorName: p.creator_name ? String(p.creator_name) : (p.creator_email ? String(p.creator_email) : null),
      reviewerName: p.reviewer_name ? String(p.reviewer_name) : (p.reviewer_email ? String(p.reviewer_email) : null),
      campaignId: p.campaign_id ? String(p.campaign_id) : null,
      campaignName: p.campaign_name ? String(p.campaign_name) : null
    };
  };

  // Content Approval & Team Collaboration State (Task 10)
  type TeamMemberItem = Awaited<ReturnType<typeof apiClient.getSocialTeam>>['members'][number];
  const [mySocialRole, setMySocialRole] = useState<'CREATOR' | 'REVIEWER' | 'ADMIN' | 'GUEST'>('CREATOR');
  const [teamMembers, setTeamMembers] = useState<TeamMemberItem[]>([]);
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [approvalPosts, setApprovalPosts] = useState<ScheduledPost[]>([]);
  const [approvalCounts, setApprovalCounts] = useState({
    all: 0,
    DRAFT: 0,
    PENDING_APPROVAL: 0,
    APPROVED: 0,
    REJECTED: 0,
    CHANGES_REQUESTED: 0
  });
  const [isLoadingApprovals, setIsLoadingApprovals] = useState(false);
  const [approvalsError, setApprovalsError] = useState<string | null>(null);

  const [socialNotifications, setSocialNotifications] = useState<any[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);

  const [approvalModal, setApprovalModal] = useState<{
    post: ScheduledPost;
    comments: any[];
    history: any[];
    myRole: 'CREATOR' | 'REVIEWER' | 'ADMIN' | 'GUEST';
  } | null>(null);
  const [isLoadingApprovalModal, setIsLoadingApprovalModal] = useState(false);
  const [reviewCommentText, setReviewCommentText] = useState('');
  const [modalAssignCreatorId, setModalAssignCreatorId] = useState('');
  const [modalAssignReviewerId, setModalAssignReviewerId] = useState('');
  const [isSubmittingApprovalAction, setIsSubmittingApprovalAction] = useState(false);

  const getApprovalBadgeStyle = (status?: ApprovalStatus) => {
    switch (status) {
      case 'APPROVED':
        return { bg: '#DCFCE7', color: '#15803D', label: 'APPROVED' };
      case 'PENDING_APPROVAL':
        return { bg: '#FEF3C7', color: '#B45309', label: 'PENDING APPROVAL' };
      case 'REJECTED':
        return { bg: '#FFE4E6', color: '#BE123C', label: 'REJECTED' };
      case 'CHANGES_REQUESTED':
        return { bg: '#FFEDD5', color: '#C2410C', label: 'CHANGES REQUESTED' };
      default:
        return { bg: '#F1F5F9', color: '#475569', label: 'DRAFT' };
    }
  };

  const loadSocialTeam = async () => {
    try {
      const res = await apiClient.getSocialTeam();
      setMySocialRole(res.myRole);
      setTeamMembers(res.members || []);
    } catch {
      // ignore if unauthenticated
    }
  };

  const loadSocialNotifications = async () => {
    try {
      const res = await apiClient.getSocialNotifications();
      setSocialNotifications(res.notifications || []);
      setUnreadNotificationsCount(res.unreadCount || 0);
    } catch {
      // ignore if unauthenticated
    }
  };

  const loadApprovalQueue = async (filter: 'ALL' | ApprovalStatus = approvalFilter) => {
    setIsLoadingApprovals(true);
    setApprovalsError(null);
    try {
      const res = await apiClient.getSocialApprovals(filter === 'ALL' ? undefined : filter);
      setMySocialRole(res.myRole);
      setApprovalCounts(res.counts);
      setApprovalPosts((res.posts || []).map(mapRawDbPost));
    } catch (err) {
      setApprovalsError(err instanceof Error ? err.message : 'Failed to load approval queue.');
    } finally {
      setIsLoadingApprovals(false);
    }
  };

  const openPostApprovalModal = async (postId: string) => {
    setIsLoadingApprovalModal(true);
    try {
      const res = await apiClient.getSocialPostApprovalDetails(postId);
      const mapped = mapRawDbPost(res.post);
      setApprovalModal({
        post: mapped,
        comments: res.comments || [],
        history: res.history || [],
        myRole: res.myRole
      });
      setModalAssignCreatorId(mapped.assignedCreatorId || '');
      setModalAssignReviewerId(mapped.assignedReviewerId || '');
      setReviewCommentText('');
      if (teamMembers.length === 0) {
        loadSocialTeam();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load approval details.', 'error');
    } finally {
      setIsLoadingApprovalModal(false);
    }
  };

  const handleAssignPostTeam = async () => {
    if (!approvalModal) return;
    setIsSubmittingApprovalAction(true);
    try {
      await apiClient.assignSocialPostTeam(approvalModal.post.id, {
        assignedCreatorId: modalAssignCreatorId || null,
        assignedReviewerId: modalAssignReviewerId || null
      });
      showToast('Team assignments updated.', 'success');
      await openPostApprovalModal(approvalModal.post.id);
      if (activeTab === 'approvals') await loadApprovalQueue(approvalFilter);
      await loadSocialNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign team members.', 'error');
    } finally {
      setIsSubmittingApprovalAction(false);
    }
  };

  const handleSubmitForApproval = async (postId: string, reviewerId?: string | null, comment?: string) => {
    setIsSubmittingApprovalAction(true);
    try {
      await apiClient.submitSocialPostForApproval(postId, {
        reviewerId: reviewerId || undefined,
        comment: comment?.trim() || undefined
      });
      showToast('Post submitted for approval.', 'success');
      if (approvalModal?.post.id === postId) {
        await openPostApprovalModal(postId);
      }
      if (activeTab === 'approvals') await loadApprovalQueue(approvalFilter);
      if (selectedCampaignDetail) await openCampaignDetail(selectedCampaignDetail.campaign.id);
      await loadSocialNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit for approval.', 'error');
    } finally {
      setIsSubmittingApprovalAction(false);
    }
  };

  const handleReviewDecision = async (decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED') => {
    if (!approvalModal) return;
    if ((decision === 'REJECTED' || decision === 'CHANGES_REQUESTED') && !reviewCommentText.trim()) {
      showToast('Please enter a comment explaining the rejection or requested changes.', 'warning');
      return;
    }
    setIsSubmittingApprovalAction(true);
    try {
      await apiClient.reviewSocialPost(approvalModal.post.id, {
        decision,
        comment: reviewCommentText.trim() || undefined
      });
      showToast(`Post marked as ${decision.replace('_', ' ')}.`, 'success');
      setReviewCommentText('');
      await openPostApprovalModal(approvalModal.post.id);
      if (activeTab === 'approvals') await loadApprovalQueue(approvalFilter);
      if (selectedCampaignDetail) await openCampaignDetail(selectedCampaignDetail.campaign.id);
      await loadSocialNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review decision.', 'error');
    } finally {
      setIsSubmittingApprovalAction(false);
    }
  };

  const handleAddApprovalComment = async () => {
    if (!approvalModal || !reviewCommentText.trim()) return;
    setIsSubmittingApprovalAction(true);
    try {
      await apiClient.addSocialPostComment(approvalModal.post.id, reviewCommentText.trim());
      setReviewCommentText('');
      await openPostApprovalModal(approvalModal.post.id);
      showToast('Comment added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add comment.', 'error');
    } finally {
      setIsSubmittingApprovalAction(false);
    }
  };

  const handleUpdateTeamRole = async (userId: string, teamRole: 'CREATOR' | 'REVIEWER' | 'ADMIN') => {
    try {
      await apiClient.updateSocialTeamMemberRole(userId, teamRole);
      showToast(`Updated team role to ${teamRole}.`, 'success');
      await loadSocialTeam();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update team role.', 'error');
    }
  };

  const handleAssignCampaignReviewer = async (campaignId: string, reviewerId: string) => {
    try {
      await apiClient.assignSocialCampaignReviewer(campaignId, { reviewerId: reviewerId || null, applyToPosts: true });
      showToast('Campaign reviewer updated.', 'success');
      await openCampaignDetail(campaignId);
      await loadCampaigns();
      await loadSocialNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign campaign reviewer.', 'error');
    }
  };

  const handleMarkNotificationRead = async (notif: any) => {
    try {
      if (!notif.is_read) {
        await apiClient.markSocialNotificationRead(notif.id);
        await loadSocialNotifications();
      }
      if (notif.post_id) {
        setIsNotifDropdownOpen(false);
        await openPostApprovalModal(notif.post_id);
      }
    } catch {}
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiClient.markAllSocialNotificationsRead();
      await loadSocialNotifications();
    } catch {}
  };

  // Scheduling Automation & Reminder System State (Task 11)
  type AutomationOverviewData = Awaited<ReturnType<typeof apiClient.getSocialAutomationOverview>>;
  const [automationOverview, setAutomationOverview] = useState<AutomationOverviewData | null>(null);
  const [isLoadingAutomation, setIsLoadingAutomation] = useState(false);
  const [automationError, setAutomationError] = useState<string | null>(null);
  const [autoFilterPlatform, setAutoFilterPlatform] = useState<string>('ALL');
  const [autoFilterCampaign, setAutoFilterCampaign] = useState<string>('ALL');
  const [autoFilterStatus, setAutoFilterStatus] = useState<string>('ALL');
  const [autoFilterDate, setAutoFilterDate] = useState<string>('');
  const [isRunningAutoCheck, setIsRunningAutoCheck] = useState(false);

  const [automationSettings, setAutomationSettings] = useState({
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    reminder24hEnabled: true,
    reminder1hEnabled: true,
    reminderDueEnabled: true,
    reminderOverdueEnabled: true
  });
  const [isSavingAutoSettings, setIsSavingAutoSettings] = useState(false);

  const [rescheduleModal, setRescheduleModal] = useState<{
    postId: string;
    title: string;
    scheduledDate: string;
    scheduledTime: string;
    timezone: string;
  } | null>(null);
  const [isSavingReschedule, setIsSavingReschedule] = useState(false);

  const loadAutomationSettings = async () => {
    try {
      const res = await apiClient.getSocialAutomationSettings();
      if (res.settings) setAutomationSettings(res.settings);
    } catch {}
  };

  const loadAutomationOverview = async () => {
    setIsLoadingAutomation(true);
    setAutomationError(null);
    try {
      const res = await apiClient.getSocialAutomationOverview({
        platform: autoFilterPlatform,
        campaignId: autoFilterCampaign,
        status: autoFilterStatus,
        date: autoFilterDate || undefined
      });
      setAutomationOverview(res);
    } catch (err) {
      setAutomationError(err instanceof Error ? err.message : 'Failed to load scheduling automation data.');
    } finally {
      setIsLoadingAutomation(false);
    }
  };

  const handleSaveAutomationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAutoSettings(true);
    try {
      const res = await apiClient.updateSocialAutomationSettings(automationSettings);
      if (res.settings) setAutomationSettings(res.settings);
      showToast('Timezone & reminder preferences saved.', 'success');
      if (activeTab === 'automation') await loadAutomationOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save automation settings.', 'error');
    } finally {
      setIsSavingAutoSettings(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleModal) return;
    setIsSavingReschedule(true);
    try {
      await apiClient.rescheduleSocialPost(rescheduleModal.postId, {
        scheduledDate: rescheduleModal.scheduledDate,
        scheduledTime: rescheduleModal.scheduledTime,
        timezone: rescheduleModal.timezone
      });
      showToast('Post rescheduled and reminders updated.', 'success');
      setRescheduleModal(null);
      await refreshPosts();
      if (activeTab === 'automation') await loadAutomationOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reschedule post.', 'error');
    } finally {
      setIsSavingReschedule(false);
    }
  };

  const handleCancelScheduledPost = async (postId: string) => {
    try {
      await apiClient.cancelSocialPost(postId);
      showToast('Scheduled post cancelled. Future reminders stopped.', 'success');
      await refreshPosts();
      if (activeTab === 'automation') await loadAutomationOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel scheduled post.', 'error');
    }
  };

  const handleRunAutomationCheckNow = async () => {
    setIsRunningAutoCheck(true);
    try {
      const res = await apiClient.runSocialAutomationCheck();
      const created = res.result?.remindersCreated ?? 0;
      showToast(`Scheduler check complete (${created} new reminder${created === 1 ? '' : 's'}).`, 'success');
      await loadAutomationOverview();
      await loadSocialNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Scheduler check failed.', 'error');
    } finally {
      setIsRunningAutoCheck(false);
    }
  };

  const loadCampaigns = async () => {
    setIsLoadingCampaigns(true);
    setCampaignsError(null);
    try {
      const res = await apiClient.getSocialCampaigns();
      setCampaignsData(res.campaigns || []);
      if (res.overview) setCampaignOverview(res.overview);
    } catch (err) {
      setCampaignsError(err instanceof Error ? err.message : 'Failed to load campaigns.');
    } finally {
      setIsLoadingCampaigns(false);
    }
  };

  const openCampaignDetail = async (campaignId: string) => {
    try {
      const res = await apiClient.getSocialCampaignDetail(campaignId);
      setSelectedCampaignDetail({
        campaign: res.campaign as CampaignItem,
        posts: (res.posts || []).map(mapRawDbPost)
      });
      setAssignPostId('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load campaign details.', 'error');
    }
  };

  useEffect(() => {
    loadSocialNotifications();
    loadSocialTeam();
    loadAutomationSettings();
  }, []);

  useEffect(() => {
    if (activeTab === 'campaigns') {
      loadCampaigns();
    }
    if (activeTab === 'approvals') {
      loadApprovalQueue(approvalFilter);
      loadSocialTeam();
    }
    if (activeTab === 'automation') {
      loadAutomationOverview();
      loadAutomationSettings();
      if (campaignsData.length === 0) loadCampaigns();
    }
    if (activeTab === 'settings') {
      loadAutomationSettings();
    }
  }, [activeTab]);

  const openCampaignModal = (existing?: CampaignItem) => {
    if (existing) {
      setEditingCampaignId(existing.id);
      setCampName(existing.name);
      setCampDesc(existing.description || '');
      setCampObjective(existing.objective || 'Brand Awareness');
      setCampAudience(existing.targetAudience || '');
      setCampStartDate(existing.startDate);
      setCampEndDate(existing.endDate);
      setCampPlatforms((existing.platforms.length > 0 ? existing.platforms : ['instagram']) as SocialPlatform[]);
      setCampStatus(existing.status);
    } else {
      setEditingCampaignId(null);
      setCampName('');
      setCampDesc('');
      setCampObjective('Brand Awareness');
      setCampAudience('');
      setCampStartDate(formatLocalDateStr(new Date()));
      const d = new Date();
      d.setDate(d.getDate() + 14);
      setCampEndDate(formatLocalDateStr(d));
      setCampPlatforms(['instagram', 'facebook', 'linkedin']);
      setCampStatus('DRAFT');
    }
    setIsCampaignModalOpen(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) {
      showToast('Campaign Name is required.', 'warning');
      return;
    }
    if (campStartDate > campEndDate) {
      showToast('Start Date cannot be after End Date.', 'warning');
      return;
    }
    setIsSavingCampaign(true);
    try {
      if (editingCampaignId) {
        await apiClient.updateSocialCampaign(editingCampaignId, {
          name: campName.trim(),
          description: campDesc.trim(),
          objective: campObjective,
          targetAudience: campAudience.trim(),
          startDate: campStartDate,
          endDate: campEndDate,
          platforms: campPlatforms,
          status: campStatus
        });
        showToast(`Campaign "${campName.trim()}" updated.`, 'success');
        if (selectedCampaignDetail?.campaign.id === editingCampaignId) {
          await openCampaignDetail(editingCampaignId);
        }
      } else {
        await apiClient.createSocialCampaign({
          name: campName.trim(),
          description: campDesc.trim(),
          objective: campObjective,
          targetAudience: campAudience.trim(),
          startDate: campStartDate,
          endDate: campEndDate,
          platforms: campPlatforms,
          status: campStatus
        });
        showToast(`Campaign "${campName.trim()}" created in MySQL.`, 'success');
      }
      setIsCampaignModalOpen(false);
      await loadCampaigns();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save campaign.', 'error');
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleCampaignStatusChange = async (id: string, nextStatus: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED') => {
    try {
      await apiClient.updateSocialCampaign(id, { status: nextStatus });
      await loadCampaigns();
      if (selectedCampaignDetail?.campaign.id === id) {
        await openCampaignDetail(id);
      }
      showToast(`Campaign status updated to ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update campaign status.', 'error');
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      await apiClient.deleteSocialCampaign(id);
      if (selectedCampaignDetail?.campaign.id === id) {
        setSelectedCampaignDetail(null);
      }
      await loadCampaigns();
      showToast('Campaign deleted from MySQL.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete campaign.', 'error');
    }
  };

  const handleAssignExistingPost = async () => {
    if (!selectedCampaignDetail || !assignPostId) return;
    try {
      await apiClient.assignPostToSocialCampaign(selectedCampaignDetail.campaign.id, assignPostId);
      await openCampaignDetail(selectedCampaignDetail.campaign.id);
      await loadCampaigns();
      showToast('Post assigned to campaign.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign post.', 'error');
    }
  };

  const handleRemoveCampaignPost = async (postId: string) => {
    if (!selectedCampaignDetail) return;
    try {
      await apiClient.removePostFromSocialCampaign(selectedCampaignDetail.campaign.id, postId);
      await openCampaignDetail(selectedCampaignDetail.campaign.id);
      await loadCampaigns();
      showToast('Post removed from campaign.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove post from campaign.', 'error');
    }
  };

  const handleExportCampaignCsv = async (campaignId: string) => {
    try {
      const blob = await apiClient.exportSocialCampaignCsv(campaignId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `campaign-${campaignId}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Campaign CSV exported.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export campaign CSV.', 'error');
    }
  };

  const loadAnalytics = async (pageOverride?: number) => {
    if (analyticsRange === 'custom' && (!analyticsStartDate || !analyticsEndDate || analyticsStartDate > analyticsEndDate)) {
      setAnalyticsError('Please select a valid Start Date and End Date (Start <= End).');
      return;
    }
    setIsLoadingAnalytics(true);
    setAnalyticsError(null);
    try {
      const res = await apiClient.getSocialAnalytics({
        range: analyticsRange,
        startDate: analyticsRange === 'custom' ? analyticsStartDate : undefined,
        endDate: analyticsRange === 'custom' ? analyticsEndDate : undefined,
        platform: analyticsPlatform,
        page: pageOverride ?? analyticsPage,
        limit: 10
      });
      setAnalyticsData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load analytics from server.';
      setAnalyticsError(msg);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'analytics') {
      loadAnalytics();
    }
  }, [activeTab, analyticsRange, analyticsStartDate, analyticsEndDate, analyticsPlatform, analyticsPage]);

  const handleExportAnalyticsCsv = async () => {
    setIsExportingCsv(true);
    try {
      const blob = await apiClient.exportSocialAnalyticsCsv({
        range: analyticsRange,
        startDate: analyticsRange === 'custom' ? analyticsStartDate : undefined,
        endDate: analyticsRange === 'custom' ? analyticsEndDate : undefined,
        platform: analyticsPlatform
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zunme-social-analytics-${analyticsRange}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Analytics CSV exported successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export CSV.', 'error');
    } finally {
      setIsExportingCsv(false);
    }
  };

  // Drag-and-Drop & Post Detail Modal State
  const [draggedPostId, setDraggedPostId] = useState<string | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const [detailPost, setDetailPost] = useState<ScheduledPost | null>(null);
  const [detailMediaUrl, setDetailMediaUrl] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('09:00');
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Calendar navigation state (defaults to actual local date)
  const [currentCalendarDate, setCurrentCalendarDate] = useState(() => new Date());

  const todayStr = formatLocalDateStr(new Date());
  const calendarYear = currentCalendarDate.getFullYear();
  const calendarMonthIndex = currentCalendarDate.getMonth();
  const selectedDayStr = formatLocalDateStr(currentCalendarDate);

  const currentCalendarLabel = useMemo(() => {
    if (calendarView === 'day') {
      return currentCalendarDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    }
    if (calendarView === 'week') {
      const start = new Date(currentCalendarDate);
      start.setDate(start.getDate() - start.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startLabel = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const endLabel = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `${startLabel} – ${endLabel}`;
    }
    return currentCalendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [currentCalendarDate, calendarView]);

  const handlePrevPeriod = () => {
    if (calendarView === 'day') {
      const d = new Date(currentCalendarDate);
      d.setDate(d.getDate() - 1);
      setCurrentCalendarDate(d);
    } else if (calendarView === 'week') {
      const d = new Date(currentCalendarDate);
      d.setDate(d.getDate() - 7);
      setCurrentCalendarDate(d);
    } else {
      setCurrentCalendarDate(new Date(calendarYear, calendarMonthIndex - 1, 1));
    }
  };

  const handleNextPeriod = () => {
    if (calendarView === 'day') {
      const d = new Date(currentCalendarDate);
      d.setDate(d.getDate() + 1);
      setCurrentCalendarDate(d);
    } else if (calendarView === 'week') {
      const d = new Date(currentCalendarDate);
      d.setDate(d.getDate() + 7);
      setCurrentCalendarDate(d);
    } else {
      setCurrentCalendarDate(new Date(calendarYear, calendarMonthIndex + 1, 1));
    }
  };

  const handleTodayPeriod = () => {
    setCurrentCalendarDate(new Date());
  };

  // Modal State for Composer
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatform>('instagram');

  // Composer Form State
  const [composeTitle, setComposeTitle] = useState('');
  const [composeContent, setComposeContent] = useState('');
  const [composeHashtags, setComposeHashtags] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook', 'linkedin']);
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [scheduledTime, setScheduledTime] = useState('09:30');
  const [hasMediaAttachment, setHasMediaAttachment] = useState(false);
  const [mediaAttachmentId, setMediaAttachmentId] = useState<string | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaFileName, setMediaFileName] = useState<string | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const [isAiOptimizing, setIsAiOptimizing] = useState(false);

  // AI Social Content Generator State (inside Composer)
  const [isAiGeneratorOpen, setIsAiGeneratorOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDescription, setAiDescription] = useState('');
  const [aiTargetAudience, setAiTargetAudience] = useState('');
  const [aiPlatform, setAiPlatform] = useState<SocialPlatform>('instagram');
  const [aiTone, setAiTone] = useState<'professional' | 'friendly' | 'creative' | 'promotional'>('professional');
  const [aiLength, setAiLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [aiObjective, setAiObjective] = useState('Engagement');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiProviderUsed, setAiProviderUsed] = useState<string | null>(null);
  const [aiGeneratedTitle, setAiGeneratedTitle] = useState('');
  const [aiGeneratedCaptions, setAiGeneratedCaptions] = useState<string[]>([]);
  const [aiSelectedCaptionIdx, setAiSelectedCaptionIdx] = useState(0);
  const [aiEditableCaption, setAiEditableCaption] = useState('');
  const [aiGeneratedHashtags, setAiGeneratedHashtags] = useState<string[]>([]);
  const [aiSelectedHashtags, setAiSelectedHashtags] = useState<string[]>([]);
  const [aiGeneratedCta, setAiGeneratedCta] = useState('');

  const handleRunAiGenerator = async (mode: 'full_post' | 'captions' | 'hashtags') => {
    if (!aiTopic.trim()) {
      const msg = 'Please enter a Topic before generating AI content.';
      setAiError(msg);
      showToast(msg, 'warning');
      return;
    }
    setAiError(null);
    setIsGeneratingAi(true);
    try {
      const res = await apiClient.generateSocialAiContent({
        mode,
        topic: aiTopic.trim(),
        description: aiDescription.trim() || undefined,
        targetAudience: aiTargetAudience.trim() || undefined,
        platform: aiPlatform,
        tone: aiTone,
        length: aiLength,
        objective: aiObjective
      });
      setAiProviderUsed(res.provider || null);

      if (mode === 'captions' || mode === 'full_post') {
        const list = res.captions && res.captions.length > 0 ? res.captions : (res.caption ? [res.caption] : []);
        setAiGeneratedCaptions(list);
        setAiSelectedCaptionIdx(0);
        const first = list[0] || '';
        setAiEditableCaption(res.callToAction ? `${first}\n\n${res.callToAction}` : first);
      }
      if (mode === 'hashtags' || mode === 'full_post') {
        const unique = Array.from(new Set(res.hashtags || []));
        setAiGeneratedHashtags(unique);
        setAiSelectedHashtags(unique);
      }
      if (mode === 'full_post') {
        if (res.title) setAiGeneratedTitle(res.title);
        setAiGeneratedCta(res.callToAction || '');
      }
      showToast(`AI ${mode.replace('_', ' ')} generated via ${res.provider}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI generation failed.';
      setAiError(msg);
      showToast(msg, 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const toggleAiHashtag = (tag: string) => {
    setAiSelectedHashtags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const removeAiHashtag = (tag: string) => {
    setAiGeneratedHashtags((prev) => prev.filter((t) => t !== tag));
    setAiSelectedHashtags((prev) => prev.filter((t) => t !== tag));
  };

  const handleApplyAiToComposer = (applyType: 'all' | 'caption' | 'hashtags') => {
    if ((applyType === 'all' || applyType === 'caption') && aiEditableCaption.trim()) {
      setComposeContent(aiEditableCaption.trim());
    }
    if (applyType === 'all' && aiGeneratedTitle.trim()) {
      setComposeTitle(aiGeneratedTitle.trim());
    }
    if ((applyType === 'all' || applyType === 'hashtags') && aiSelectedHashtags.length > 0) {
      const existing = composeHashtags.split(/\s+/).filter(Boolean);
      const merged = Array.from(new Set([...existing, ...aiSelectedHashtags]));
      setComposeHashtags(merged.join(' '));
    }
    if (!selectedPlatforms.includes(aiPlatform)) {
      setSelectedPlatforms((prev) => [...prev, aiPlatform]);
    }
    setPreviewPlatform(aiPlatform);
    showToast('Generated AI content applied to Composer.', 'success');
  };

  // Asset Picker (Library) State
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false);
  const [libraryAssets, setLibraryAssets] = useState<Array<{ id: string; title: string; contentType?: string; content: string; previewText?: string }>>([]);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);

  // Delete Post Confirmation State
  const [deleteConfirmPost, setDeleteConfirmPost] = useState<{ id: string; title: string } | null>(null);

  // Modal State for Manual Channel Linking (Add / Edit)
  const [isAddChannelOpen, setIsAddChannelOpen] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [newChannelPlatform, setNewChannelPlatform] = useState<SocialPlatform>('instagram');
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelProfileUrl, setNewChannelProfileUrl] = useState('');
  const [newChannelDescription, setNewChannelDescription] = useState('');
  const [isSavingChannel, setIsSavingChannel] = useState(false);
  const [deleteConfirmChannel, setDeleteConfirmChannel] = useState<{ id: string; name: string } | null>(null);

  const openChannelForm = (platform: SocialPlatform = 'instagram', existing?: ConnectedAccount) => {
    if (existing) {
      setEditingChannelId(existing.id);
      setNewChannelPlatform(existing.platform);
      setNewChannelName(existing.name);
      setNewChannelProfileUrl(existing.profileUrl || '');
      setNewChannelDescription(existing.description || '');
    } else {
      setEditingChannelId(null);
      setNewChannelPlatform(platform);
      setNewChannelName('');
      setNewChannelProfileUrl('');
      setNewChannelDescription('');
    }
    setIsAddChannelOpen(true);
  };

  // Reusable Platform Connection Dialog State
  const [connectionModal, setConnectionModal] = useState<{
    isOpen: boolean;
    platformId: string;
    platformName: string;
    category?: string;
    currentStatus: 'CONNECTED' | 'DISCONNECTED' | 'NEEDS_REAUTH' | 'NOT_CONFIGURED';
    purposeDescription?: string;
    knownPermissions?: string[];
    accountId?: string;
  } | null>(null);

  const openPlatformConnectionDialog = (acc: ConnectedAccount) => {
    const permMap: Record<string, string[]> = {
      twitter: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
      linkedin: ['openid', 'profile', 'w_member_social'],
      instagram: ['instagram_business_basic', 'instagram_business_content_publish'],
      facebook: ['public_profile', 'pages_show_list', 'pages_read_engagement', 'pages_manage_posts'],
      youtube: ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/youtube.upload'],
      tiktok: ['user.info.basic', 'video.upload', 'video.publish']
    };
    setConnectionModal({
      isOpen: true,
      platformId: acc.platform,
      platformName: acc.platformName,
      category: 'Social Media Channel',
      currentStatus: acc.status === 'MANUALLY ADDED' ? 'NOT_CONFIGURED' : acc.status,
      purposeDescription: `Manual profile link for ${acc.platformName} (no API or OAuth required).`,
      knownPermissions: permMap[acc.platform] || ['profile.basic'],
      accountId: acc.id
    });
  };

  const handleModalConnect = () => {
    if (!connectionModal?.platformId) return;
    const platformId = connectionModal.platformId as SocialPlatform;
    setConnectionModal(null);
    openChannelForm(platformId);
  };

  const handleModalDisconnect = async () => {
    if (!connectionModal?.accountId) return;
    try {
      await apiClient.disconnectSocialAccount(connectionModal.accountId);
      await refreshAccounts();
      showToast(`${connectionModal.platformName} removed from database`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to disconnect channel', 'error');
    } finally {
      setConnectionModal(null);
    }
  };

  // Scheduled Posts & Connected Accounts hydrated from /api/social/*
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);

  // Synchronize events and search params for Schedule Post and tab navigation
  useEffect(() => {
    const handleOpenComposer = () => {
      setEditingPostId(null);
      setComposeTitle('');
      setComposeContent('');
      setSelectedPlatforms(['twitter', 'linkedin']);
      setScheduledDate('2026-10-18');
      setScheduledTime('09:30');
      setHasMediaAttachment(false);
      setIsComposerOpen(true);
    };

    const handleSwitchTab = (e: any) => {
      if (e.detail && ['calendar', 'queue', 'composer', 'accounts', 'analytics', 'settings', 'support'].includes(e.detail)) {
        setActiveTab(e.detail as TabType);
      }
    };

    window.addEventListener('open-social-composer', handleOpenComposer);
    window.addEventListener('switch-social-tab', handleSwitchTab);

    if (searchParams.get('compose') === 'true') {
      handleOpenComposer();
    }
    const tabParam = searchParams.get('tab');
    if (tabParam && ['calendar', 'queue', 'composer', 'accounts', 'analytics', 'settings', 'support'].includes(tabParam)) {
      setActiveTab(tabParam as TabType);
    }

    return () => {
      window.removeEventListener('open-social-composer', handleOpenComposer);
      window.removeEventListener('switch-social-tab', handleSwitchTab);
    };
  }, [searchParams]);

  // Platform styling helpers
  const getPlatformIcon = (platform: SocialPlatform, size: number = 14) => {
    switch (platform) {
      case 'twitter':
        return <Globe size={size} />;
      case 'facebook':
        return <Globe size={size} />;
      case 'linkedin':
        return <Share2 size={size} />;
      case 'instagram':
        return <ImageIcon size={size} />;
      case 'youtube':
        return <ExternalLink size={size} />;
      case 'tiktok':
        return <Zap size={size} />;
      default:
        return <Share2 size={size} />;
    }
  };

  const getPlatformLabel = (platform: SocialPlatform) => {
    switch (platform) {
      case 'instagram': return 'Instagram';
      case 'facebook': return 'Facebook';
      case 'linkedin': return 'LinkedIn';
      case 'twitter': return 'X (Twitter)';
      case 'youtube': return 'YouTube';
      case 'tiktok': return 'TikTok';
    }
  };

  const getPlatformBadgeColor = (platform: SocialPlatform) => {
    switch (platform) {
      case 'instagram': return '#E11D48';
      case 'facebook': return '#1877F2';
      case 'linkedin': return '#0A66C2';
      case 'twitter': return '#0284C7';
      case 'youtube': return '#DC2626';
      case 'tiktok': return '#111625';
    }
  };

  const getPlatformAvatarBg = (platform: SocialPlatform) => {
    switch (platform) {
      case 'instagram': return 'linear-gradient(135deg, #F58529, #D62976, #962FBF, #4F5BD5)';
      case 'facebook': return '#1877F2';
      case 'linkedin': return '#0A66C2';
      case 'twitter': return '#0F1419';
      case 'youtube': return '#FF0000';
      case 'tiktok': return '#000000';
      default: return '#6E56CF';
    }
  };

  const resetComposerForm = () => {
    setEditingPostId(null);
    setComposeTitle('');
    setComposeContent('');
    setComposeHashtags('');
    setSelectedPlatforms(['instagram', 'facebook', 'linkedin']);
    setPreviewPlatform('instagram');
    setScheduledDate(new Date().toISOString().split('T')[0]);
    setScheduledTime('09:30');
    setHasMediaAttachment(false);
    setMediaAttachmentId(null);
    setMediaUrl(null);
    setMediaType(null);
    setMediaPreviewUrl(null);
    setMediaFileName(null);
    setUploadProgress(0);
    setUploadError(null);
  };

  // Load authenticated blob preview for an attachment ID
  const loadAttachmentPreview = async (attId: string) => {
    try {
      const blob = await apiClient.fetchAttachmentBlob(attId);
      const objUrl = URL.createObjectURL(blob);
      setMediaPreviewUrl(objUrl);
    } catch {
      setMediaPreviewUrl(null);
    }
  };

  // Open Post Composer in Edit Mode
  const handleOpenEditPost = (post: ScheduledPost) => {
    setEditingPostId(post.id);
    setComposeTitle(post.title);
    setComposeContent(post.content);
    setComposeHashtags('');
    const plts = post.platforms.length > 0 ? post.platforms : (['instagram'] as SocialPlatform[]);
    setSelectedPlatforms(plts);
    setPreviewPlatform(plts[0]);
    setScheduledDate(post.scheduledDate);
    setScheduledTime(post.scheduledTime);
    setHasMediaAttachment(post.hasMedia);
    setMediaAttachmentId(post.attachmentId || null);
    setMediaUrl(post.mediaUrl || null);
    setMediaType(post.mediaType || null);
    setMediaFileName(post.attachmentId ? `Attachment (${post.attachmentId.slice(0, 8)})` : (post.mediaUrl ? 'Library Asset' : null));
    setUploadProgress(0);
    setUploadError(null);
    if (post.attachmentId) {
      loadAttachmentPreview(post.attachmentId);
    } else if (post.mediaUrl && (post.mediaUrl.startsWith('http') || post.mediaUrl.startsWith('/'))) {
      setMediaPreviewUrl(post.mediaUrl);
    } else {
      setMediaPreviewUrl(null);
    }
    setIsComposerOpen(true);
  };

  // Handle real image/video upload via /api/attachments/upload
  const handleMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    const allowedImageExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
    const allowedVideoExts = ['.mp4', '.mov', '.mkv', '.webm'];
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    const isImage = allowedImageExts.includes(ext) && file.type.startsWith('image/');
    const isVideo = allowedVideoExts.includes(ext) && file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      const msg = `Unsupported file '${file.name}'. Allowed: JPG, PNG, GIF, WEBP, SVG, MP4, MOV, MKV, WEBM.`;
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      const msg = 'File exceeds 25 MB upload limit.';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsUploadingMedia(true);
    setUploadProgress(0);
    try {
      const uploaded = await apiClient.uploadFilesWithProgress('social_media_assets', [file], (pct) => {
        setUploadProgress(pct);
      });
      if (!uploaded || uploaded.length === 0) {
        throw new Error('Server did not return an attachment record.');
      }
      const att = uploaded[0];
      const detectedType: 'image' | 'video' = att.mime_type?.startsWith('video/') || isVideo ? 'video' : 'image';
      setHasMediaAttachment(true);
      setMediaAttachmentId(att.id);
      setMediaUrl(att.url || `/api/attachments/${att.id}/file`);
      setMediaType(detectedType);
      setMediaFileName(att.original_name || file.name);
      await loadAttachmentPreview(att.id);
      showToast(`${detectedType === 'video' ? 'Video' : 'Image'} "${file.name}" uploaded successfully.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Media upload failed.';
      setUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setIsUploadingMedia(false);
    }
  };

  // Open Library Asset Picker
  const handleOpenAssetPicker = async () => {
    setIsAssetPickerOpen(true);
    setIsLoadingAssets(true);
    try {
      const items = await apiClient.getLibraryItems();
      setLibraryAssets(items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load saved library assets.', 'error');
    } finally {
      setIsLoadingAssets(false);
    }
  };

  const handleSelectLibraryAsset = (item: { id: string; title: string; contentType?: string; content: string }) => {
    const urlMatch = item.content.match(/(https?:\/\/[^\s"'<>]+|\/api\/images\/file\/[^\s"'<>]+|\/api\/attachments\/[^\s"'<>]+)/i);
    const extractedUrl = urlMatch ? urlMatch[1] : null;
    if (!extractedUrl) {
      showToast('Selected library item does not contain an image or video URL.', 'warning');
      return;
    }
    const isVid = /\.(mp4|mov|webm|mkv)(\?|$)/i.test(extractedUrl) || item.contentType === 'VIDEO';
    setHasMediaAttachment(true);
    setMediaAttachmentId(null);
    setMediaUrl(extractedUrl);
    setMediaType(isVid ? 'video' : 'image');
    setMediaPreviewUrl(extractedUrl);
    setMediaFileName(item.title || 'Library Asset');
    setUploadError(null);
    setIsAssetPickerOpen(false);
    showToast(`Attached asset "${item.title}" from library.`, 'success');
  };

  const handleClearMedia = () => {
    setHasMediaAttachment(false);
    setMediaAttachmentId(null);
    setMediaUrl(null);
    setMediaType(null);
    setMediaPreviewUrl(null);
    setMediaFileName(null);
    setUploadProgress(0);
    setUploadError(null);
  };

  // Toggle platform selection in composer
  const togglePlatform = (p: SocialPlatform) => {
    if (selectedPlatforms.includes(p)) {
      if (selectedPlatforms.length === 1) {
        showToast('At least one target platform must remain selected', 'warning');
        return;
      }
      setSelectedPlatforms(selectedPlatforms.filter((item) => item !== p));
    } else {
      setSelectedPlatforms([...selectedPlatforms, p]);
    }
  };

  // AI Repurposing Optimization
  const handleAiRepurpose = async () => {
    if (!composeContent.trim()) {
      showToast('Please enter some content before running AI optimization', 'info');
      return;
    }
    setIsAiOptimizing(true);
    try {
      const prompt = `Rewrite and optimize this social post with an engaging hook and clear call-to-action for ${selectedPlatforms.join(', ') || 'social media'}:\n\n${composeContent.trim()}`;
      const res = await aiService.generateCompletion(prompt);
      const text = res?.content || '';
      if (text.trim()) {
        setComposeContent(text.trim());
        showToast('AI synthesized platform hooks and tailored caption styling.', 'success');
      } else {
        showToast('AI returned an empty optimization response.', 'warning');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'AI provider unavailable for caption optimization.', 'error');
    } finally {
      setIsAiOptimizing(false);
    }
  };

  // Submit Schedule, Draft, or Update existing post (persisted in MySQL)
  const submitPostWithStatus = async (targetStatus: 'SCHEDULED' | 'DRAFT') => {
    if (!composeContent.trim()) {
      showToast('Post content is required', 'error');
      return;
    }

    const combinedContent = composeHashtags.trim()
      ? `${composeContent.trim()}\n\n${composeHashtags.trim()}`
      : composeContent.trim();

    const finalTitle = composeTitle.trim() || composeContent.trim().slice(0, 36) + (composeContent.trim().length > 36 ? '...' : '');
    const primaryPlatform = selectedPlatforms[0] || 'instagram';

    setIsSubmittingPost(true);
    try {
      if (editingPostId) {
        const res = await apiClient.updateSocialPost(editingPostId, {
          platform: primaryPlatform,
          platforms: selectedPlatforms,
          title: finalTitle,
          content: combinedContent,
          format: hasMediaAttachment ? (mediaType === 'video' ? 'Video Post' : 'Image Post') : 'Post',
          scheduledDate,
          scheduledTime,
          hasMedia: hasMediaAttachment,
          attachmentId: mediaAttachmentId,
          mediaUrl,
          mediaType,
          clearMedia: !hasMediaAttachment,
          status: targetStatus
        });
        if (!res.success) {
          throw new Error('Failed to update post');
        }
        await refreshPosts();
        showToast(
          targetStatus === 'DRAFT'
            ? 'Draft updated in MySQL.'
            : `Post updated & scheduled in MySQL for ${scheduledDate} at ${scheduledTime}`,
          'success'
        );
      } else {
        const res = await apiClient.createSocialPost({
          platform: primaryPlatform,
          platforms: selectedPlatforms,
          title: finalTitle,
          content: combinedContent,
          format: hasMediaAttachment ? (mediaType === 'video' ? 'Video Post' : 'Image Post') : 'Post',
          hasMedia: hasMediaAttachment,
          attachmentId: mediaAttachmentId,
          mediaUrl,
          mediaType,
          scheduledDate,
          scheduledTime,
          status: targetStatus
        });
        if (!res.success) {
          throw new Error('Failed to create post');
        }
        if (activeCampaignForComposer && res.post?.id) {
          try {
            await apiClient.assignPostToSocialCampaign(activeCampaignForComposer, String(res.post.id));
            await openCampaignDetail(activeCampaignForComposer);
            await loadCampaigns();
          } catch {}
          setActiveCampaignForComposer(null);
        }
        await refreshPosts();
        showToast(
          targetStatus === 'DRAFT'
            ? 'Post saved as Draft in MySQL.'
            : `Post saved & scheduled in MySQL for ${scheduledDate} at ${scheduledTime}`,
          'success'
        );
      }

      setIsComposerOpen(false);
      resetComposerForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save post to database', 'error');
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPostWithStatus('SCHEDULED');
  };

  // Save or Update Manual Social Channel (persisted in MySQL with status = 'MANUALLY ADDED')
  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) {
      showToast('Account Name is required', 'warning');
      return;
    }
    const cleanUrl = newChannelProfileUrl.trim();
    if (!cleanUrl || !/^https?:\/\/.+/i.test(cleanUrl)) {
      showToast('Please enter a valid Profile URL starting with https:// or http://', 'warning');
      return;
    }

    setIsSavingChannel(true);
    try {
      if (editingChannelId) {
        const res = await apiClient.updateSocialAccount(editingChannelId, {
          platform: newChannelPlatform,
          accountName: newChannelName.trim(),
          profileUrl: cleanUrl,
          description: newChannelDescription.trim()
        });
        if (!res.success) throw new Error('Failed to update channel');
        await refreshAccounts();
        showToast(`"${newChannelName.trim()}" updated in MySQL.`, 'success');
      } else {
        const res = await apiClient.connectSocialAccount({
          platform: newChannelPlatform,
          accountName: newChannelName.trim(),
          profileUrl: cleanUrl,
          description: newChannelDescription.trim() || undefined
        });
        if (!res.success) throw new Error('Failed to save channel');
        await refreshAccounts();
        showToast(`"${newChannelName.trim()}" saved as MANUALLY ADDED.`, 'success');
      }
      setIsAddChannelOpen(false);
      setEditingChannelId(null);
      setNewChannelName('');
      setNewChannelProfileUrl('');
      setNewChannelDescription('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save channel to database', 'error');
    } finally {
      setIsSavingChannel(false);
    }
  };

  const handleDeleteChannel = async (id: string) => {
    try {
      await apiClient.disconnectSocialAccount(id);
      await refreshAccounts();
      showToast('Channel deleted from MySQL', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete channel', 'error');
    }
  };

  const refreshPosts = async () => {
    setIsLoadingPosts(true);
    try {
      const res = await apiClient.getSocialPosts();
      if (Array.isArray(res.posts)) {
        const dbPosts: ScheduledPost[] = res.posts.map((p) => {
          let parsedPlatforms: SocialPlatform[] = [String(p.platform || 'linkedin').toLowerCase() as SocialPlatform];
          if (typeof p.platforms_json === 'string' && p.platforms_json.trim()) {
            try {
              const arr = JSON.parse(p.platforms_json);
              if (Array.isArray(arr) && arr.length > 0) {
                parsedPlatforms = arr.map((item) => String(item).toLowerCase() as SocialPlatform);
              }
            } catch {}
          }
          const rawStatus = String(p.status || 'SCHEDULED').toUpperCase();
          const normalizedStatus: ScheduledPost['status'] =
            rawStatus === 'PUBLISHED'
              ? 'PUBLISHED'
              : rawStatus === 'DRAFT'
                ? 'DRAFT'
                : rawStatus === 'FAILED'
                  ? 'FAILED'
                  : 'SCHEDULED';

          return {
            id: String(p.id),
            title: String(p.title || ''),
            content: String(p.content || ''),
            platforms: parsedPlatforms,
            scheduledDate: String(p.scheduled_date || formatLocalDateStr(new Date())).split('T')[0],
            scheduledTime: String(p.scheduled_time || '09:00'),
            status: normalizedStatus,
            hasMedia: Boolean(p.has_media),
            attachmentId: p.attachment_id ? String(p.attachment_id) : null,
            mediaUrl: p.media_url ? String(p.media_url) : null,
            mediaType: p.media_type === 'video' ? 'video' : (p.has_media ? 'image' : undefined)
          };
        });
        setPosts(dbPosts);
      }
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const refreshAccounts = async () => {
    const res = await apiClient.getSocialAccounts();
    if (Array.isArray(res.accounts)) {
      const dbAccs: ConnectedAccount[] = res.accounts.map((a) => {
        const plat = String(a.platform || 'linkedin').toLowerCase() as SocialPlatform;
        return {
          id: String(a.id),
          platform: plat,
          name: String(a.account_name || a.account_handle || a.platform || 'Account'),
          handle: String(a.account_handle || '@account'),
          platformName: getPlatformLabel(plat),
          avatarBg: getPlatformAvatarBg(plat),
          avatarUrl: a.avatar_url ? String(a.avatar_url) : null,
          profileUrl: a.profile_url ? String(a.profile_url) : null,
          description: a.description ? String(a.description) : null,
          accentColor: getPlatformBadgeColor(plat),
          status: 'MANUALLY ADDED',
          oauthConnected: false,
          lastSynced: a.connected_at ? new Date(String(a.connected_at)).toLocaleDateString() : 'Saved'
        };
      });
      setAccounts(dbAccs);
    }
  };

  useEffect(() => {
    refreshPosts().catch(() => {});
    refreshAccounts().catch(() => {});
  }, []);

  // Publish Now: external OAuth publishing is not configured locally
  const handlePublishNow = async (id: string) => {
    try {
      await apiClient.updateSocialPost(id, { status: 'SCHEDULED' });
      await refreshPosts();
    } catch {}
    showToast('External social OAuth publishing is not configured locally. Post remains saved as Scheduled in MySQL.', 'warning');
  };

  // Delete Post
  const handleDeletePost = async (id: string) => {
    try {
      await apiClient.deleteSocialPost(id);
      await refreshPosts();
      showToast('Scheduled post deleted from MySQL', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete post', 'error');
    }
  };

  // Open Post Detail Modal
  const handleOpenPostDetail = async (post: ScheduledPost) => {
    setDetailPost(post);
    setRescheduleDate(post.scheduledDate);
    setRescheduleTime(post.scheduledTime || '09:00');
    setDetailMediaUrl(null);
    if (post.attachmentId) {
      try {
        const blob = await apiClient.fetchAttachmentBlob(post.attachmentId);
        setDetailMediaUrl(URL.createObjectURL(blob));
      } catch {
        setDetailMediaUrl(null);
      }
    } else if (post.mediaUrl && (post.mediaUrl.startsWith('http') || post.mediaUrl.startsWith('/'))) {
      setDetailMediaUrl(post.mediaUrl);
    }
  };

  const handleOpenComposerForDate = (dateStr: string, timeStr = '09:30') => {
    resetComposerForm();
    setScheduledDate(dateStr);
    setScheduledTime(timeStr);
    setIsComposerOpen(true);
  };

  // Drag-and-Drop Rescheduling (with rollback on failure; blocks PUBLISHED posts)
  const handleDropPostOnDate = async (targetDateStr: string) => {
    setDragOverDateStr(null);
    if (!draggedPostId) return;
    const post = posts.find((p) => p.id === draggedPostId);
    setDraggedPostId(null);
    if (!post || post.scheduledDate === targetDateStr) return;

    if (post.status === 'PUBLISHED') {
      showToast('Published posts cannot be rescheduled.', 'warning');
      return;
    }

    const previousPosts = posts;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, scheduledDate: targetDateStr } : p)));

    try {
      await apiClient.updateSocialPost(post.id, { scheduledDate: targetDateStr });
      await refreshPosts();
      showToast(`"${post.title}" rescheduled to ${targetDateStr}.`, 'success');
    } catch (err) {
      setPosts(previousPosts);
      showToast(err instanceof Error ? err.message : 'Failed to reschedule post; restored previous date.', 'error');
    }
  };

  const handleQuickReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailPost) return;
    if (detailPost.status === 'PUBLISHED') {
      showToast('Published posts cannot be rescheduled.', 'warning');
      return;
    }
    setIsRescheduling(true);
    try {
      await apiClient.updateSocialPost(detailPost.id, {
        scheduledDate: rescheduleDate,
        scheduledTime: rescheduleTime
      });
      await refreshPosts();
      setDetailPost((prev) => (prev ? { ...prev, scheduledDate: rescheduleDate, scheduledTime: rescheduleTime } : null));
      showToast(`Post rescheduled to ${rescheduleDate} at ${rescheduleTime}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reschedule post.', 'error');
    } finally {
      setIsRescheduling(false);
    }
  };

  // Filter posts (Platform + Status + Search)
  const filteredPosts = useMemo(() => {
    const q = calendarSearch.trim().toLowerCase();
    return posts.filter((p) => {
      if (platformFilter !== 'ALL' && !p.platforms.includes(platformFilter as SocialPlatform)) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, platformFilter, statusFilter, calendarSearch]);

  const queuedPosts = filteredPosts.filter((p) => p.status === 'SCHEDULED');
  const draftPosts = filteredPosts.filter((p) => p.status === 'DRAFT');
  const publishedPosts = filteredPosts.filter((p) => p.status === 'PUBLISHED');

  // Calendar cells generation for responsive monthly calendar
  interface CalendarCell {
    dayNum: number;
    dateStr: string;
    dayLabel?: string;
    isCurrentMonth: boolean;
    isToday: boolean;
    isWeekend: boolean;
    dayPosts: ScheduledPost[];
  }

  const calendarCells = useMemo<CalendarCell[]>(() => {
    const firstDayOfWeek = new Date(calendarYear, calendarMonthIndex, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
    const daysInPrevMonth = new Date(calendarYear, calendarMonthIndex, 0).getDate();

    const cells: CalendarCell[] = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const prevMonthIndex = calendarMonthIndex === 0 ? 11 : calendarMonthIndex - 1;
      const prevYear = calendarMonthIndex === 0 ? calendarYear - 1 : calendarYear;
      const dateStr = `${prevYear}-${String(prevMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayPosts = filteredPosts
        .filter((p) => p.scheduledDate === dateStr)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
      cells.push({
        dayNum: day,
        dateStr,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isWeekend: cells.length % 7 === 0 || cells.length % 7 === 6,
        dayPosts
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${calendarYear}-${String(calendarMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayPosts = filteredPosts
        .filter((p) => p.scheduledDate === dateStr)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
      const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
      cells.push({
        dayNum: day,
        dateStr,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        dayPosts
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailingCount = 7 - remainder;
      for (let day = 1; day <= trailingCount; day++) {
        const nextMonthIndex = calendarMonthIndex === 11 ? 0 : calendarMonthIndex + 1;
        const nextYear = calendarMonthIndex === 11 ? calendarYear + 1 : calendarYear;
        const dateStr = `${nextYear}-${String(nextMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayPosts = filteredPosts
          .filter((p) => p.scheduledDate === dateStr)
          .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
        const dayOfWeek = cells.length % 7;
        cells.push({
          dayNum: day,
          dateStr,
          isCurrentMonth: false,
          isToday: dateStr === todayStr,
          isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
          dayPosts
        });
      }
    }

    return cells;
  }, [calendarYear, calendarMonthIndex, filteredPosts, todayStr]);

  const weekCells = useMemo<CalendarCell[]>(() => {
    const start = new Date(currentCalendarDate);
    start.setDate(start.getDate() - start.getDay());
    const result: CalendarCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = formatLocalDateStr(d);
      const dayPosts = filteredPosts
        .filter((p) => p.scheduledDate === dateStr)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
      result.push({
        dayNum: d.getDate(),
        dateStr,
        dayLabel: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        isCurrentMonth: d.getMonth() === calendarMonthIndex,
        isToday: dateStr === todayStr,
        isWeekend: i === 0 || i === 6,
        dayPosts
      });
    }
    return result;
  }, [currentCalendarDate, calendarMonthIndex, filteredPosts, todayStr]);

  const dayViewPosts = useMemo(() => {
    return filteredPosts
      .filter((p) => p.scheduledDate === selectedDayStr)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [filteredPosts, selectedDayStr]);

  return (
    <div className="dashboard-page-container">
      {/* Page Header (Compact & Executive) */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1 className="social-page-title" style={{ fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <Share2 size={22} color="#6E56CF" />
            Social Content Command Center
          </h1>
        </div>

        <div className="dashboard-header-actions" style={{ position: 'relative' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setIsNotifDropdownOpen((prev) => !prev);
              loadSocialNotifications();
            }}
            aria-label="Social Approval Notifications"
            style={{ position: 'relative' }}
          >
            <Bell size={14} />
            <span>Notifications</span>
            {unreadNotificationsCount > 0 && (
              <span className="badge" style={{ background: '#E11D48', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '999px' }}>
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {isNotifDropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '42px',
                right: 0,
                width: '340px',
                maxHeight: '420px',
                overflowY: 'auto',
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                boxShadow: '0 14px 35px rgba(15, 23, 42, 0.16)',
                zIndex: 60,
                padding: '12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <strong style={{ fontSize: '13px', color: '#111625' }}>Approval Notifications</strong>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {unreadNotificationsCount > 0 && (
                    <button type="button" className="btn-ghost" style={{ fontSize: '11px', color: '#6E56CF' }} onClick={handleMarkAllNotificationsRead}>
                      Mark all read
                    </button>
                  )}
                  <button type="button" className="btn-ghost" onClick={() => setIsNotifDropdownOpen(false)}>
                    <X size={14} />
                  </button>
                </div>
              </div>
              {socialNotifications.length === 0 ? (
                <div style={{ padding: '20px 10px', textAlign: 'center', color: '#64748B', fontSize: '12px' }}>
                  No notifications yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {socialNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleMarkNotificationRead(n)}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        background: n.is_read ? '#FFFFFF' : '#F5F3FF',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>{n.title}</span>
                        {!n.is_read && <span style={{ width: '7px', height: '7px', borderRadius: '999px', background: '#6E56CF' }} />}
                      </div>
                      <p style={{ fontSize: '11.5px', color: '#475569', margin: '4px 0 0' }}>{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setActiveTab('accounts')}
          >
            <Globe size={14} />
            <span>Connected Channels ({accounts.filter((a) => a.status === 'CONNECTED').length})</span>
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setIsComposerOpen(true)}
          >
            <Plus size={14} />
            <span>Schedule Post</span>
          </button>
        </div>
      </div>

      {/* Top Level Navigation Tabs */}
      <div className="tabs-nav-bar social-scheduler-tabs">
        <button
          className={`tab-item-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          <CalendarIcon size={14} />
          <span>Calendar</span>
          <span className="tab-counter-badge">{posts.length}</span>
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'queue' ? 'active' : ''}`}
          onClick={() => setActiveTab('queue')}
        >
          <Clock size={14} />
          <span className="tab-text-full">Publishing Queue</span>
          <span className="tab-text-short">Queue</span>
          <span className="tab-counter-badge">{queuedPosts.length}</span>
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'accounts' ? 'active' : ''}`}
          onClick={() => setActiveTab('accounts')}
        >
          <Globe size={14} />
          <span>Channels</span>
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'campaigns' ? 'active' : ''}`}
          onClick={() => setActiveTab('campaigns')}
        >
          <Sparkles size={14} />
          <span>Campaigns</span>
          <span className="tab-counter-badge">{campaignsData.length}</span>
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'approvals' ? 'active' : ''}`}
          onClick={() => setActiveTab('approvals')}
        >
          <ShieldCheck size={14} />
          <span>Approvals &amp; Team</span>
          {approvalCounts.PENDING_APPROVAL > 0 && (
            <span className="tab-counter-badge">{approvalCounts.PENDING_APPROVAL}</span>
          )}
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'automation' ? 'active' : ''}`}
          onClick={() => setActiveTab('automation')}
        >
          <Zap size={14} />
          <span>Automation</span>
          {(automationOverview?.overdue?.length || 0) > 0 && (
            <span className="tab-counter-badge" style={{ background: '#FFE4E6', color: '#BE123C' }}>
              {automationOverview?.overdue?.length}
            </span>
          )}
        </button>

        <button
          className={`tab-item-btn ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart2 size={14} />
          <span>Analytics</span>
        </button>
      </div>

      {/* Tab: Calendar View */}
      {activeTab === 'calendar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="social-calendar-card">
            {/* Calendar Toolbar */}
            <div className="social-calendar-toolbar">
              <div className="calendar-nav-group">
                <h2 className="calendar-month-title">
                  {currentCalendarLabel}
                </h2>
                <div className="calendar-nav-buttons">
                  <button
                    className="calendar-nav-btn"
                    onClick={handlePrevPeriod}
                    title={`Previous ${calendarView}`}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="calendar-nav-btn"
                    onClick={handleNextPeriod}
                    title={`Next ${calendarView}`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
                <button
                  className="calendar-today-btn"
                  onClick={handleTodayPeriod}
                  title={`Jump to Today (${todayStr})`}
                >
                  Today
                </button>

                {/* Month / Week / Day View Switcher */}
                <div className="calendar-view-switcher" role="group" aria-label="Calendar view mode">
                  {(['month', 'week', 'day'] as const).map((viewMode) => (
                    <button
                      key={viewMode}
                      type="button"
                      className={`calendar-view-btn ${calendarView === viewMode ? 'active' : ''}`}
                      onClick={() => setCalendarView(viewMode)}
                    >
                      {viewMode === 'month' ? 'Month' : viewMode === 'week' ? 'Week' : 'Day'}
                    </button>
                  ))}
                </div>

                <div className="calendar-stat-pill">
                  <CalendarIcon size={13} color="#6E56CF" />
                  <span>{filteredPosts.length} posts ({queuedPosts.length} scheduled)</span>
                </div>
              </div>

              {/* Search + Status + Platform Filters */}
              <div className="calendar-filters-group" style={{ width: '100%', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="filter-label">Channel:</span>
                  {[
                    { key: 'ALL', label: 'All', color: '#6E56CF' },
                    { key: 'instagram', label: 'Instagram', color: '#E11D48' },
                    { key: 'facebook', label: 'Facebook', color: '#1877F2' },
                    { key: 'linkedin', label: 'LinkedIn', color: '#0A66C2' },
                    { key: 'twitter', label: 'X', color: '#0284C7' },
                    { key: 'youtube', label: 'YouTube', color: '#DC2626' },
                    { key: 'tiktok', label: 'TikTok', color: '#111625' }
                  ].map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setPlatformFilter(item.key)}
                      className={`channel-filter-btn ${platformFilter === item.key ? 'active' : ''}`}
                    >
                      {item.key !== 'ALL' && (
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: platformFilter === item.key ? '#FFFFFF' : item.color
                          }}
                        />
                      )}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <select
                    className="input-field"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                    aria-label="Filter by post status"
                    style={{ width: 'auto', padding: '5px 10px', fontSize: '12px', height: '32px' }}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="DRAFT">Drafts</option>
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="FAILED">Failed</option>
                  </select>

                  <input
                    type="search"
                    className="input-field"
                    placeholder="Search title or caption..."
                    value={calendarSearch}
                    onChange={(e) => setCalendarSearch(e.target.value)}
                    aria-label="Search calendar posts"
                    style={{ width: '200px', padding: '5px 10px', fontSize: '12px', height: '32px' }}
                  />
                </div>
              </div>
            </div>

            {isLoadingPosts ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#5F6B85', fontSize: '13px' }}>
                Loading scheduled posts from MySQL...
              </div>
            ) : calendarView === 'month' ? (
              /* MONTHLY VIEW */
              <div className="calendar-grid-wrapper">
                <div className="calendar-grid-container">
                  <div className="calendar-weekday-row">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d} className="calendar-weekday-cell">
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="calendar-days-grid">
                    {calendarCells.map((cell) => {
                      const isOutside = !cell.isCurrentMonth;
                      const isToday = cell.isToday;
                      const isWeekend = cell.isWeekend;
                      const isDragOver = dragOverDateStr === cell.dateStr;

                      return (
                        <div
                          key={cell.dateStr}
                          className={`calendar-day-cell ${isOutside ? 'outside-month' : ''} ${isToday ? 'is-today' : ''} ${isWeekend ? 'weekend' : ''} ${isDragOver ? 'drag-over' : ''}`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverDateStr !== cell.dateStr) setDragOverDateStr(cell.dateStr);
                          }}
                          onDragLeave={() => {
                            if (dragOverDateStr === cell.dateStr) setDragOverDateStr(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropPostOnDate(cell.dateStr);
                          }}
                          onClick={() => handleOpenComposerForDate(cell.dateStr)}
                        >
                          <div className="day-cell-top">
                            <span className="day-number-badge">{cell.dayNum}</span>
                            <div className="day-cell-actions">
                              {cell.dayPosts.length > 0 && (
                                <span className="day-count-badge">{cell.dayPosts.length}</span>
                              )}
                              <button
                                className="day-quick-add-btn"
                                title={`Create post for ${cell.dateStr}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenComposerForDate(cell.dateStr);
                                }}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="day-events-list">
                            {cell.dayPosts.slice(0, 2).map((post) => {
                              const primaryPlatform = post.platforms[0] || 'instagram';
                              const platformColor = getPlatformBadgeColor(primaryPlatform);
                              const canDrag = post.status !== 'PUBLISHED';
                              return (
                                <div
                                  key={post.id}
                                  draggable={canDrag}
                                  onDragStart={(e) => {
                                    if (!canDrag) return;
                                    e.stopPropagation();
                                    setDraggedPostId(post.id);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedPostId(null);
                                    setDragOverDateStr(null);
                                  }}
                                  className={`calendar-event-pill status-${post.status.toLowerCase()}`}
                                  style={{ borderLeft: `3px solid ${platformColor}`, cursor: canDrag ? 'grab' : 'pointer' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenPostDetail(post);
                                  }}
                                  title={`${post.title} (${post.scheduledTime}) [${post.status}]`}
                                >
                                  <span className="event-platform-indicator" style={{ background: platformColor }} />
                                  <span className="event-pill-time">{post.scheduledTime}</span>
                                  <span className="event-pill-title">{post.title}</span>
                                  {post.hasMedia && <ImageIcon size={10} />}
                                </div>
                              );
                            })}
                            {cell.dayPosts.length > 2 && (
                              <div
                                style={{ fontSize: '9.5px', fontWeight: '800', color: '#6E56CF', paddingLeft: '2px', cursor: 'pointer' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const [y, m, d] = cell.dateStr.split('-').map(Number);
                                  setCurrentCalendarDate(new Date(y, m - 1, d));
                                  setCalendarView('day');
                                }}
                              >
                                +{cell.dayPosts.length - 2} more
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : calendarView === 'week' ? (
              /* WEEKLY VIEW */
              <div className="calendar-week-grid">
                {weekCells.map((cell) => {
                  const isDragOver = dragOverDateStr === cell.dateStr;
                  return (
                    <div
                      key={cell.dateStr}
                      className={`calendar-week-col ${cell.isToday ? 'is-today' : ''} ${isDragOver ? 'drag-over' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverDateStr !== cell.dateStr) setDragOverDateStr(cell.dateStr);
                      }}
                      onDragLeave={() => {
                        if (dragOverDateStr === cell.dateStr) setDragOverDateStr(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropPostOnDate(cell.dateStr);
                      }}
                    >
                      <div className="calendar-week-col-header">
                        <span style={{ fontSize: '12px', fontWeight: '800', color: cell.isToday ? '#6E56CF' : '#0F172A' }}>
                          {cell.dayLabel}
                        </span>
                        <button
                          type="button"
                          className="day-quick-add-btn"
                          title={`Create post for ${cell.dateStr}`}
                          onClick={() => handleOpenComposerForDate(cell.dateStr)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                        {cell.dayPosts.length === 0 ? (
                          <div style={{ fontSize: '11px', color: '#94A3B8', textAlign: 'center', padding: '16px 6px' }}>
                            No posts
                          </div>
                        ) : (
                          cell.dayPosts.map((post) => {
                            const primaryPlatform = post.platforms[0] || 'instagram';
                            const platformColor = getPlatformBadgeColor(primaryPlatform);
                            const canDrag = post.status !== 'PUBLISHED';
                            return (
                              <div
                                key={post.id}
                                draggable={canDrag}
                                onDragStart={() => canDrag && setDraggedPostId(post.id)}
                                onDragEnd={() => {
                                  setDraggedPostId(null);
                                  setDragOverDateStr(null);
                                }}
                                onClick={() => handleOpenPostDetail(post)}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  background: '#FFFFFF',
                                  border: '1px solid #E2E8F0',
                                  borderLeft: `3px solid ${platformColor}`,
                                  cursor: canDrag ? 'grab' : 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '4px'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                                  <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#6E56CF' }}>{post.scheduledTime}</span>
                                  <span className={`badge ${post.status === 'PUBLISHED' ? 'badge-success' : post.status === 'FAILED' ? 'badge-danger' : 'badge-neutral'}`} style={{ fontSize: '9px', padding: '1px 6px' }}>
                                    {post.status}
                                  </span>
                                </div>
                                <div style={{ fontSize: '12px', fontWeight: '700', color: '#0F172A' }}>{post.title}</div>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                                  {post.platforms.map((plt) => (
                                    <span key={plt} style={{ fontSize: '10px', color: getPlatformBadgeColor(plt), fontWeight: '700' }}>
                                      {getPlatformLabel(plt)}
                                    </span>
                                  ))}
                                  {post.hasMedia && <ImageIcon size={11} color="#64748B" />}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* DAILY VIEW */
              <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A', margin: 0 }}>
                      Schedule for {selectedDayStr}
                    </h3>
                    <span style={{ fontSize: '12px', color: '#64748B' }}>
                      {dayViewPosts.length} post{dayViewPosts.length === 1 ? '' : 's'} scheduled or drafted
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => handleOpenComposerForDate(selectedDayStr)}
                  >
                    <Plus size={14} />
                    <span>Create Post for {selectedDayStr}</span>
                  </button>
                </div>

                {dayViewPosts.length === 0 ? (
                  <div style={{ padding: '36px 20px', textAlign: 'center', background: '#FAFBFD', borderRadius: '12px', border: '1px dashed #CBD5E1', color: '#5F6B85' }}>
                    <p style={{ fontSize: '13px', margin: '0 0 12px' }}>No posts scheduled for {selectedDayStr}.</p>
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => handleOpenComposerForDate(selectedDayStr)}>
                      <Plus size={13} /> Schedule a Post
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {dayViewPosts.map((post) => (
                      <div
                        key={post.id}
                        onClick={() => handleOpenPostDetail(post)}
                        style={{
                          padding: '14px 16px',
                          background: '#FAFBFD',
                          border: '1px solid #E2E8F0',
                          borderRadius: '12px',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '14px',
                          flexWrap: 'wrap',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ flex: 1, minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '12px', fontWeight: '800', color: '#6E56CF', background: '#EFEBFC', padding: '2px 8px', borderRadius: '6px' }}>
                              {post.scheduledTime}
                            </span>
                            <span className={`badge ${post.status === 'PUBLISHED' ? 'badge-success' : post.status === 'FAILED' ? 'badge-danger' : 'badge-neutral'}`} style={{ fontSize: '10px' }}>
                              {post.status}
                            </span>
                            {post.platforms.map((plt) => (
                              <span key={plt} style={{ fontSize: '11px', fontWeight: '700', color: getPlatformBadgeColor(plt), background: '#FFFFFF', border: `1px solid ${getPlatformBadgeColor(plt)}30`, padding: '2px 8px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                {getPlatformIcon(plt, 11)}
                                <span>{getPlatformLabel(plt)}</span>
                              </span>
                            ))}
                            {post.hasMedia && (
                              <span style={{ fontSize: '11px', color: '#5F6B85', background: '#E8ECF5', padding: '2px 8px', borderRadius: '6px' }}>
                                {post.mediaType === 'video' ? 'Video' : 'Image'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>{post.title}</div>
                          <div style={{ fontSize: '12.5px', color: '#5F6B85', whiteSpace: 'pre-wrap' }}>
                            {post.content.slice(0, 180)}{post.content.length > 180 ? '...' : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }} onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => handleOpenEditPost(post)}>
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                            onClick={() => setDeleteConfirmPost({ id: post.id, title: post.title })}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Calendar Legend & Quick Guide */}
            <div className="calendar-legend-bar">
              <div className="calendar-legend-items">
                <div className="calendar-legend-item">
                  <span className="legend-dot" style={{ background: '#E11D48' }} />
                  <span>Instagram</span>
                </div>
                <div className="calendar-legend-item">
                  <span className="legend-dot" style={{ background: '#1877F2' }} />
                  <span>Facebook</span>
                </div>
                <div className="calendar-legend-item">
                  <span className="legend-dot" style={{ background: '#0A66C2' }} />
                  <span>LinkedIn</span>
                </div>
                <div className="calendar-legend-item">
                  <span className="legend-dot" style={{ background: '#0284C7' }} />
                  <span>X (Twitter)</span>
                </div>
              </div>

              <div className="calendar-legend-hint">
                <Sparkles size={12} color="#6E56CF" />
                <span>Drag &amp; drop Draft/Scheduled posts to reschedule. Click any post for details.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Publishing Queue */}
      {activeTab === 'queue' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* Queue Statistics (Real MySQL Data) */}
          <div className="cards-grid-4" style={{ alignItems: 'stretch' }}>
            <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#6E56CF', textTransform: 'uppercase' }}>
                Scheduled Queue
              </div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#111625', lineHeight: 1.2 }}>
                {queuedPosts.length} Posts
              </div>
              <div style={{ fontSize: '11px', color: '#5F6B85', marginTop: 'auto', paddingTop: '2px' }}>
                Saved in MySQL queue
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#059669', textTransform: 'uppercase' }}>
                Published / Drafts
              </div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#111625', lineHeight: 1.2 }}>
                {publishedPosts.length} / {draftPosts.length}
              </div>
              <div style={{ fontSize: '11px', color: '#5F6B85', marginTop: 'auto', paddingTop: '2px' }}>
                {publishedPosts.length} published • {draftPosts.length} drafts
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#0284C7', textTransform: 'uppercase' }}>
                Next Scheduled
              </div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#111625', lineHeight: 1.2 }}>
                {queuedPosts[0] ? `${queuedPosts[0].scheduledDate} ${queuedPosts[0].scheduledTime}` : 'None'}
              </div>
              <div style={{ fontSize: '11px', color: '#5F6B85', marginTop: 'auto', paddingTop: '2px' }}>
                {queuedPosts[0] ? queuedPosts[0].platforms.map(getPlatformLabel).join(', ') : 'No upcoming posts'}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#D97706', textTransform: 'uppercase' }}>
                Saved Channels
              </div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#111625', lineHeight: 1.2 }}>
                {accounts.length} Channels
              </div>
              <div style={{ fontSize: '11px', color: '#5F6B85', marginTop: 'auto', paddingTop: '2px' }}>
                {accounts.filter((a) => a.oauthConnected).length} OAuth connected
              </div>
            </div>
          </div>

          {/* Queue List Cards */}
          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <Clock size={18} color="#6E56CF" />
                Upcoming Scheduled Broadcasts
              </div>
              <span className="badge badge-primary">{queuedPosts.length} In Pipeline</span>
            </div>

            {queuedPosts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 20px', color: '#5F6B85' }}>
                <Clock size={36} color="#8C97B0" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>
                  No posts currently in queue
                </h3>
                <p style={{ fontSize: '13px', marginBottom: '16px' }}>
                  Compose your first cross-platform post to populate your automated publishing schedule.
                </p>
                <button className="btn btn-primary btn-sm" onClick={() => setIsComposerOpen(true)}>
                  <Plus size={14} /> Compose New Post
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {queuedPosts.map((post) => (
                  <div
                    key={post.id}
                    style={{
                      padding: '16px',
                      background: '#FAFBFD',
                      border: '1px solid #E8ECF5',
                      borderRadius: '14px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '16px'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '280px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', fontWeight: '800', color: '#6E56CF', background: '#EFEBFC', padding: '2px 8px', borderRadius: '6px' }}>
                          {post.scheduledDate} at {post.scheduledTime}
                        </span>

                        {post.platforms.map((plt) => (
                          <span
                            key={plt}
                            style={{
                              fontSize: '11px',
                              fontWeight: '700',
                              color: getPlatformBadgeColor(plt),
                              background: '#FFFFFF',
                              border: `1px solid ${getPlatformBadgeColor(plt)}30`,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            {getPlatformIcon(plt, 12)}
                            <span>{getPlatformLabel(plt)}</span>
                          </span>
                        ))}

                        {post.hasMedia && (
                          <span style={{ fontSize: '11px', color: '#5F6B85', background: '#E8ECF5', padding: '2px 8px', borderRadius: '6px' }}>
                            Media Attached ({post.mediaType})
                          </span>
                        )}

                        {(() => {
                          const ap = getApprovalBadgeStyle(post.approvalStatus);
                          return (
                            <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '999px', background: ap.bg, color: ap.color }}>
                              {ap.label}
                            </span>
                          );
                        })()}
                      </div>

                      <h4 style={{ fontSize: '14.5px', fontWeight: '800', color: '#111625', marginBottom: '6px' }}>
                        {post.title}
                      </h4>
                      <p style={{ fontSize: '13px', color: '#5F6B85', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                        {post.content}
                      </p>
                      {(post.creatorName || post.reviewerName) && (
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '6px' }}>
                          Creator: {post.creatorName || 'Owner'} • Reviewer: {post.reviewerName || 'Unassigned'}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => openPostApprovalModal(post.id)}
                        title="Open approval workflow, comments, and team assignment"
                      >
                        <ShieldCheck size={13} />
                        <span>Approval</span>
                      </button>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => handlePublishNow(post.id)}
                        title="Publish immediately to all selected channels"
                      >
                        <Send size={13} />
                        <span>Publish Now</span>
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => handleOpenEditPost(post)}
                        title="Edit post parameters"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                        onClick={() => setDeleteConfirmPost({ id: post.id, title: post.title })}
                        title="Delete scheduled post"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Drafts List */}
          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <Edit3 size={18} color="#D97706" />
                Saved Drafts
              </div>
              <span className="badge badge-neutral">{draftPosts.length} Drafts</span>
            </div>

            {draftPosts.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>
                No drafts saved in MySQL. Use &quot;Save as Draft&quot; in the Post Composer to save work in progress.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {draftPosts.map((post) => (
                  <div
                    key={post.id}
                    style={{
                      padding: '14px 16px',
                      background: '#FAFBFD',
                      border: '1px solid #E8ECF5',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '260px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: '#B45309', background: '#FEF3C7', padding: '2px 8px', borderRadius: '6px' }}>
                          DRAFT • Target {post.scheduledDate} {post.scheduledTime}
                        </span>
                        {post.platforms.map((plt) => (
                          <span
                            key={plt}
                            style={{
                              fontSize: '11px',
                              fontWeight: '700',
                              color: getPlatformBadgeColor(plt),
                              background: '#FFFFFF',
                              border: `1px solid ${getPlatformBadgeColor(plt)}30`,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            {getPlatformIcon(plt, 12)}
                            <span>{getPlatformLabel(plt)}</span>
                          </span>
                        ))}
                        {post.hasMedia && (
                          <span style={{ fontSize: '11px', color: '#5F6B85', background: '#E8ECF5', padding: '2px 8px', borderRadius: '6px' }}>
                            Media Attached ({post.mediaType || 'image'})
                          </span>
                        )}
                      </div>
                      <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#111625', marginBottom: '4px' }}>
                        {post.title}
                      </h4>
                      <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0, whiteSpace: 'pre-wrap' }}>
                        {post.content}
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => handleOpenEditPost(post)}
                        title="Edit draft"
                      >
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                        onClick={() => setDeleteConfirmPost({ id: post.id, title: post.title })}
                        title="Delete draft"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Connected Channels (Manual Channel Linking - No API / No OAuth) */}
      {activeTab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <div className="glass-panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  <Globe size={18} color="#6E56CF" />
                  Social Media Channels
                </div>
                <div className="panel-subtitle">
                  Link your social media profiles manually without API keys or OAuth. Saved channels are stored per user in MySQL.
                </div>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => openChannelForm('instagram')}
              >
                <Plus size={14} /> Add Channel
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '20px' }}>
              {(['instagram', 'facebook', 'linkedin', 'twitter', 'youtube', 'tiktok'] as SocialPlatform[]).map((plt) => (
                <div
                  key={plt}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: '#FAFBFD',
                    border: '1px solid #E8ECF5',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: getPlatformAvatarBg(plt), color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {getPlatformIcon(plt, 16)}
                    </div>
                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#111625' }}>{getPlatformLabel(plt)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => openChannelForm(plt)}
                    style={{ width: '100%' }}
                  >
                    <Plus size={12} />
                    <span>Connect {getPlatformLabel(plt)}</span>
                  </button>
                </div>
              ))}
            </div>

            {accounts.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', background: '#FAFBFD', borderRadius: '12px', border: '1px dashed #CBD5E1', color: '#5F6B85', fontSize: '13px' }}>
                No social channels saved yet. Click any platform above to link a profile manually.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    style={{
                      padding: '18px',
                      borderRadius: '16px',
                      background: '#FAFBFD',
                      border: '1px solid #E8ECF5',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '12px',
                            background: acc.avatarBg,
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {getPlatformIcon(acc.platform, 18)}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h4 style={{ fontSize: '15px', fontWeight: '800', color: '#111625', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {acc.name}
                          </h4>
                          <span style={{ fontSize: '12px', color: '#5F6B85' }}>
                            {acc.platformName}
                          </span>
                        </div>
                      </div>

                      <span className="badge badge-neutral" style={{ fontSize: '10px', flexShrink: 0 }}>
                        MANUALLY ADDED
                      </span>
                    </div>

                    <div style={{ padding: '10px 12px', background: '#FFFFFF', borderRadius: '10px', border: '1px solid #E8ECF5', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '11px', color: '#8C97B0' }}>Profile URL</span>
                      <span style={{ fontSize: '12px', color: '#111625', wordBreak: 'break-all' }}>
                        {acc.profileUrl || acc.handle}
                      </span>
                      {acc.description && (
                        <p style={{ fontSize: '12px', color: '#5F6B85', margin: '4px 0 0', lineHeight: 1.4 }}>
                          {acc.description}
                        </p>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      {acc.profileUrl ? (
                        <a
                          href={acc.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline"
                          style={{ textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} />
                          <span>Open Profile</span>
                        </a>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#8C97B0' }}>Added {acc.lastSynced}</span>
                      )}
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => openChannelForm(acc.platform, acc)}
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                          onClick={() => setDeleteConfirmChannel({ id: acc.id, name: acc.name })}
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Analytics View (Real MySQL Analytics Dashboard) */}
      {activeTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* Honest Manual Channel Notice */}
          <div style={{ padding: '12px 16px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12.5px', color: '#92400E' }}>
              <AlertCircle size={16} color="#D97706" />
              <span>
                <strong>Live platform analytics are unavailable for manually added accounts.</strong> Metrics below reflect your actual internal Zunme AI MySQL records (`social_posts` &amp; `social_accounts`).
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={handleExportAnalyticsCsv}
              disabled={isExportingCsv}
            >
              <ArrowUpRight size={13} />
              <span>{isExportingCsv ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          </div>

          {/* Date & Platform Filter Bar */}
          <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  { id: '7d', label: 'Last 7 Days' },
                  { id: '30d', label: 'Last 30 Days' },
                  { id: '90d', label: 'Last 90 Days' },
                  { id: 'all', label: 'All Time' },
                  { id: 'custom', label: 'Custom Range' }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${analyticsRange === opt.id ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setAnalyticsPage(1);
                    setAnalyticsRange(opt.id);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {analyticsRange === 'custom' && (
                <>
                  <input
                    type="date"
                    className="input-field"
                    value={analyticsStartDate}
                    onChange={(e) => {
                      setAnalyticsPage(1);
                      setAnalyticsStartDate(e.target.value);
                    }}
                    style={{ width: 'auto', padding: '5px 10px', fontSize: '12px' }}
                  />
                  <span style={{ fontSize: '12px', color: '#64748B' }}>to</span>
                  <input
                    type="date"
                    className="input-field"
                    value={analyticsEndDate}
                    onChange={(e) => {
                      setAnalyticsPage(1);
                      setAnalyticsEndDate(e.target.value);
                    }}
                    style={{ width: 'auto', padding: '5px 10px', fontSize: '12px' }}
                  />
                </>
              )}
              <select
                className="input-field"
                value={analyticsPlatform}
                onChange={(e) => {
                  setAnalyticsPage(1);
                  setAnalyticsPlatform(e.target.value);
                }}
                aria-label="Filter analytics by platform"
                style={{ width: 'auto', padding: '5px 10px', fontSize: '12px' }}
              >
                <option value="ALL">All Platforms</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="linkedin">LinkedIn</option>
                <option value="twitter">X (Twitter)</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
              </select>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => loadAnalytics()} disabled={isLoadingAnalytics}>
                <RefreshCw size={12} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {analyticsError && (
            <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', color: '#B91C1C', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={15} />
              <span>{analyticsError}</span>
            </div>
          )}

          {isLoadingAnalytics && !analyticsData ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#5F6B85', fontSize: '13px' }}>
              Loading analytics from MySQL...
            </div>
          ) : (
            <>
              {/* Overview KPI Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'Total Posts', value: analyticsData?.overview.totalPosts ?? 0, sub: 'In selected range', color: '#6E56CF' },
                  { label: 'Draft Posts', value: analyticsData?.overview.draftPosts ?? 0, sub: 'Saved drafts', color: '#D97706' },
                  { label: 'Scheduled Posts', value: analyticsData?.overview.scheduledPosts ?? 0, sub: 'Pending schedule', color: '#0284C7' },
                  { label: 'Published Posts', value: analyticsData?.overview.publishedPosts ?? 0, sub: 'Published records', color: '#059669' },
                  { label: 'Failed Posts', value: analyticsData?.overview.failedPosts ?? 0, sub: 'Failed deliveries', color: '#E11D48' },
                  {
                    label: 'Saved Accounts',
                    value: analyticsData?.overview.totalAccounts ?? 0,
                    sub: `${analyticsData?.overview.manuallyAddedAccounts ?? 0} MANUALLY ADDED • ${analyticsData?.overview.oauthConnectedAccounts ?? 0} OAuth`,
                    color: '#111625'
                  }
                ].map((kpi) => (
                  <div key={kpi.label} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: kpi.color, textTransform: 'uppercase' }}>
                      {kpi.label}
                    </span>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#111625' }}>
                      {kpi.value}
                    </div>
                    <div style={{ fontSize: '11px', color: '#5F6B85' }}>
                      {kpi.sub}
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts: Posts Over Time + Posts by Status */}
              <div className="cards-grid-2">
                <div className="glass-panel">
                  <div className="panel-header">
                    <div className="panel-title">
                      <TrendingUp size={18} color="#6E56CF" />
                      Posts Over Time (Scheduled / Created)
                    </div>
                    <span className="badge badge-primary">{analyticsData?.postsOverTime.length ?? 0} Dates</span>
                  </div>
                  {!analyticsData || analyticsData.postsOverTime.length === 0 ? (
                    <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>
                      No posts found in this date range.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '140px', paddingTop: '12px', overflowX: 'auto' }}>
                      {(() => {
                        const maxCount = Math.max(1, ...analyticsData.postsOverTime.map((d) => d.count));
                        return analyticsData.postsOverTime.map((pt) => (
                          <div key={pt.date} style={{ flex: '1 0 42px', display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '4px' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#6E56CF' }}>{pt.count}</span>
                            <div
                              style={{
                                width: '100%',
                                maxWidth: '34px',
                                height: `${Math.max(12, Math.round((pt.count / maxCount) * 90))}%`,
                                background: '#6E56CF',
                                borderRadius: '6px 6px 0 0'
                              }}
                              title={`${pt.date}: ${pt.count} posts`}
                            />
                            <span style={{ fontSize: '9.5px', color: '#64748B', whiteSpace: 'nowrap' }}>{pt.date.slice(5)}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>

                <div className="glass-panel">
                  <div className="panel-header">
                    <div className="panel-title">
                      <BarChart2 size={18} color="#6E56CF" />
                      Posts by Status
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {(
                      [
                        { key: 'DRAFT', label: 'Draft', color: '#D97706' },
                        { key: 'SCHEDULED', label: 'Scheduled', color: '#0284C7' },
                        { key: 'PUBLISHED', label: 'Published', color: '#059669' },
                        { key: 'FAILED', label: 'Failed', color: '#E11D48' }
                      ] as const
                    ).map((st) => {
                      const total = analyticsData?.overview.totalPosts || 0;
                      const count = analyticsData?.byStatus?.[st.key] ?? 0;
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      return (
                        <div key={st.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                            <span style={{ fontWeight: '700', color: '#111625' }}>{st.label}</span>
                            <span style={{ color: '#5F6B85' }}>{count} ({pct}%)</span>
                          </div>
                          <div style={{ width: '100%', height: '8px', borderRadius: '4px', background: '#E8ECF5', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: st.color, borderRadius: '4px' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Platform-wise Analytics (All 6 Platforms) */}
              <div className="glass-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <Globe size={18} color="#6E56CF" />
                    Platform-Wise Breakdown (All 6 Channels)
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  {(analyticsData?.byPlatform || []).map((plat) => {
                    const pKey = plat.platform as SocialPlatform;
                    return (
                      <div key={plat.platform} style={{ padding: '14px', borderRadius: '12px', background: '#FAFBFD', border: '1px solid #E8ECF5', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: getPlatformAvatarBg(pKey), color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {getPlatformIcon(pKey, 14)}
                            </div>
                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#111625' }}>{getPlatformLabel(pKey)}</span>
                          </div>
                          <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                            {plat.accountsCount} {plat.oauthConnectedCount > 0 ? 'OAuth' : 'Manual'}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Total Posts: <strong>{plat.total}</strong></span>
                          <span>Scheduled: <strong>{plat.scheduled}</strong></span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Drafts: {plat.draft}</span>
                          <span>Published: {plat.published}</span>
                          <span>Failed: {plat.failed}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Post Performance Table (Paginated) */}
              <div className="glass-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <BarChart2 size={18} color="#6E56CF" />
                    Post Performance &amp; Telemetry
                  </div>
                  <span className="badge badge-neutral">
                    {analyticsData?.pagination.total ?? 0} Posts
                  </span>
                </div>

                {!analyticsData || analyticsData.posts.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>
                    No posts match the selected filters.
                  </p>
                ) : (
                  <>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>
                            <th style={{ padding: '10px 8px' }}>Post</th>
                            <th style={{ padding: '10px 8px' }}>Platform(s)</th>
                            <th style={{ padding: '10px 8px' }}>Status</th>
                            <th style={{ padding: '10px 8px' }}>Created</th>
                            <th style={{ padding: '10px 8px' }}>Scheduled</th>
                            <th style={{ padding: '10px 8px' }}>Views</th>
                            <th style={{ padding: '10px 8px' }}>Likes</th>
                            <th style={{ padding: '10px 8px' }}>Comments</th>
                            <th style={{ padding: '10px 8px' }}>Shares</th>
                            <th style={{ padding: '10px 8px' }}>Eng. Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analyticsData.posts.map((post) => (
                            <tr key={post.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '10px 8px', maxWidth: '220px' }}>
                                <div style={{ fontWeight: '700', color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {post.title}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {post.content}
                                </div>
                              </td>
                              <td style={{ padding: '10px 8px' }}>
                                {post.platforms.map((plt) => getPlatformLabel(plt as SocialPlatform)).join(', ')}
                              </td>
                              <td style={{ padding: '10px 8px' }}>
                                <span className={`badge ${post.status === 'PUBLISHED' ? 'badge-success' : post.status === 'FAILED' ? 'badge-danger' : 'badge-neutral'}`} style={{ fontSize: '10px' }}>
                                  {post.status}
                                </span>
                              </td>
                              <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>{post.createdDate}</td>
                              <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>{post.scheduledDate} {post.scheduledTime}</td>
                              <td style={{ padding: '10px 8px', color: '#94A3B8' }}>{post.views ?? 'N/A'}</td>
                              <td style={{ padding: '10px 8px', color: '#94A3B8' }}>{post.likes ?? 'N/A'}</td>
                              <td style={{ padding: '10px 8px', color: '#94A3B8' }}>{post.comments ?? 'N/A'}</td>
                              <td style={{ padding: '10px 8px', color: '#94A3B8' }}>{post.shares ?? 'N/A'}</td>
                              <td style={{ padding: '10px 8px', color: '#94A3B8' }}>{post.engagementRate ?? 'N/A'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {analyticsData.pagination.totalPages > 1 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #F1F5F9' }}>
                        <span style={{ fontSize: '12px', color: '#64748B' }}>
                          Page {analyticsData.pagination.page} of {analyticsData.pagination.totalPages}
                        </span>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            disabled={analyticsData.pagination.page <= 1}
                            onClick={() => setAnalyticsPage((p) => Math.max(1, p - 1))}
                          >
                            Previous
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            disabled={analyticsData.pagination.page >= analyticsData.pagination.totalPages}
                            onClick={() => setAnalyticsPage((p) => p + 1)}
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab: Social Media Campaign Management (Task 9) */}
      {activeTab === 'campaigns' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* 6 Campaign Dashboard KPI Cards (MySQL) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Total Campaigns', value: campaignOverview.totalCampaigns, color: '#6E56CF' },
              { label: 'Active Campaigns', value: campaignOverview.activeCampaigns, color: '#059669' },
              { label: 'Draft Campaigns', value: campaignOverview.draftCampaigns, color: '#D97706' },
              { label: 'Paused Campaigns', value: campaignOverview.pausedCampaigns, color: '#0284C7' },
              { label: 'Completed Campaigns', value: campaignOverview.completedCampaigns, color: '#475569' },
              { label: 'Total Posts Assigned', value: campaignOverview.totalPostsAssigned, color: '#E11D48' }
            ].map((kpi) => (
              <div key={kpi.label} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: kpi.color, textTransform: 'uppercase' }}>
                  {kpi.label}
                </span>
                <div style={{ fontSize: '24px', fontWeight: '900', color: '#111625' }}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {campaignsError && (
            <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', color: '#B91C1C', fontSize: '13px' }}>
              {campaignsError}
            </div>
          )}

          {selectedCampaignDetail ? (
            /* CAMPAIGN DETAIL, POSTS, CALENDAR & PERFORMANCE VIEW */
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="panel-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => setSelectedCampaignDetail(null)}
                    style={{ marginBottom: '8px' }}
                  >
                    <ChevronLeft size={14} /> Back to Campaigns
                  </button>
                  <div className="panel-title" style={{ fontSize: '18px' }}>
                    <span>{selectedCampaignDetail.campaign.name}</span>
                    <span className={`badge ${selectedCampaignDetail.campaign.status === 'ACTIVE' ? 'badge-success' : selectedCampaignDetail.campaign.status === 'COMPLETED' ? 'badge-primary' : 'badge-neutral'}`}>
                      {selectedCampaignDetail.campaign.status}
                    </span>
                  </div>
                  <div className="panel-subtitle">
                    {selectedCampaignDetail.campaign.objective} • {selectedCampaignDetail.campaign.startDate} to {selectedCampaignDetail.campaign.endDate}
                    {selectedCampaignDetail.campaign.targetAudience ? ` • Audience: ${selectedCampaignDetail.campaign.targetAudience}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {selectedCampaignDetail.campaign.status !== 'ACTIVE' && (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => handleCampaignStatusChange(selectedCampaignDetail.campaign.id, 'ACTIVE')}>
                      {selectedCampaignDetail.campaign.status === 'PAUSED' ? 'Resume' : 'Activate'}
                    </button>
                  )}
                  {selectedCampaignDetail.campaign.status === 'ACTIVE' && (
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => handleCampaignStatusChange(selectedCampaignDetail.campaign.id, 'PAUSED')}>
                      Pause
                    </button>
                  )}
                  {selectedCampaignDetail.campaign.status !== 'COMPLETED' && (
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => handleCampaignStatusChange(selectedCampaignDetail.campaign.id, 'COMPLETED')}>
                      Complete
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => openCampaignModal(selectedCampaignDetail.campaign)}>
                    <Edit3 size={12} /> Edit
                  </button>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => handleExportCampaignCsv(selectedCampaignDetail.campaign.id)}>
                    <ArrowUpRight size={12} /> Export CSV
                  </button>
                </div>
              </div>

              {selectedCampaignDetail.campaign.description && (
                <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>{selectedCampaignDetail.campaign.description}</p>
              )}

              {/* Honest Manual-Channel Analytics Notice */}
              <div style={{ padding: '10px 14px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', fontSize: '12px', color: '#92400E', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={15} color="#D97706" />
                <span>Live platform analytics are unavailable for manually added accounts without API integration. Showing actual MySQL post assignments &amp; approval statuses (Approval does not auto-publish).</span>
              </div>

              {/* Campaign Reviewer & Pending Approvals Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 14px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <ShieldCheck size={15} color="#6E56CF" />
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>Campaign Reviewer:</span>
                  <select
                    className="input-field"
                    value={(selectedCampaignDetail.campaign as any).assignedReviewerId || ''}
                    onChange={(e) => handleAssignCampaignReviewer(selectedCampaignDetail.campaign.id, e.target.value)}
                    style={{ padding: '5px 10px', fontSize: '12px', maxWidth: '240px' }}
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.teamRole})
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '12px' }}>
                  <span style={{ color: '#B45309', fontWeight: '700' }}>
                    Pending Approvals: {selectedCampaignDetail.posts.filter((p) => p.approvalStatus === 'PENDING_APPROVAL').length}
                  </span>
                  <span style={{ color: '#15803D', fontWeight: '700' }}>
                    Approved: {selectedCampaignDetail.posts.filter((p) => p.approvalStatus === 'APPROVED').length}
                  </span>
                </div>
              </div>

              {/* Assign Existing Post OR Create Campaign Post */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
                  <select
                    className="input-field"
                    value={assignPostId}
                    onChange={(e) => setAssignPostId(e.target.value)}
                    style={{ maxWidth: '300px', padding: '6px 10px', fontSize: '12px' }}
                  >
                    <option value="">Select existing post to assign...</option>
                    {posts.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.status}] {p.title} ({p.scheduledDate})
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-sm btn-outline" disabled={!assignPostId} onClick={handleAssignExistingPost}>
                    <Plus size={13} /> Assign Existing Post
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div className="calendar-view-switcher">
                    <button type="button" className={`calendar-view-btn ${campaignSubView === 'posts' ? 'active' : ''}`} onClick={() => setCampaignSubView('posts')}>
                      Posts &amp; Performance
                    </button>
                    <button type="button" className={`calendar-view-btn ${campaignSubView === 'calendar' ? 'active' : ''}`} onClick={() => setCampaignSubView('calendar')}>
                      Campaign Calendar
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      resetComposerForm();
                      setActiveCampaignForComposer(selectedCampaignDetail.campaign.id);
                      if (selectedCampaignDetail.campaign.platforms.length > 0) {
                        setSelectedPlatforms(selectedCampaignDetail.campaign.platforms as SocialPlatform[]);
                      }
                      setScheduledDate(selectedCampaignDetail.campaign.startDate);
                      setIsComposerOpen(true);
                    }}
                  >
                    <Plus size={13} /> Create Campaign Post
                  </button>
                </div>
              </div>

              {selectedCampaignDetail.posts.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: '#5F6B85', fontSize: '13px', background: '#FAFBFD', borderRadius: '10px', border: '1px dashed #CBD5E1' }}>
                  No posts assigned to this campaign yet. Assign an existing post or create a new campaign post.
                </div>
              ) : campaignSubView === 'calendar' ? (
                /* Campaign Calendar Grouped by Scheduled Date */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {Array.from(
                    selectedCampaignDetail.posts.reduce((acc, post) => {
                      const arr = acc.get(post.scheduledDate) || [];
                      arr.push(post);
                      acc.set(post.scheduledDate, arr);
                      return acc;
                    }, new Map<string, ScheduledPost[]>())
                  )
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([dateStr, dayPosts]) => (
                      <div key={dateStr} style={{ padding: '12px 14px', background: '#FAFBFD', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                        <div style={{ fontSize: '13px', fontWeight: '800', color: '#6E56CF', marginBottom: '8px' }}>
                          {dateStr} ({dayPosts.length} post{dayPosts.length === 1 ? '' : 's'})
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {dayPosts.map((post) => (
                            <div
                              key={post.id}
                              style={{ padding: '10px 12px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
                            >
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#6E56CF' }}>{post.scheduledTime}</span>
                                  <span className="badge badge-neutral" style={{ fontSize: '10px' }}>{post.status}</span>
                                  <strong style={{ fontSize: '13px', color: '#111625' }}>{post.title}</strong>
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                                  {post.platforms.map(getPlatformLabel).join(', ')}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button type="button" className="btn btn-sm btn-outline" onClick={() => handleOpenEditPost(post)}>
                                  <Edit3 size={12} /> Edit in Composer
                                </button>
                                <button type="button" className="btn btn-sm btn-outline" style={{ color: '#E11D48' }} onClick={() => handleRemoveCampaignPost(post.id)}>
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                /* Campaign Posts & Performance Table */
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '10px 8px' }}>Post</th>
                        <th style={{ padding: '10px 8px' }}>Platforms</th>
                        <th style={{ padding: '10px 8px' }}>Schedule</th>
                        <th style={{ padding: '10px 8px' }}>Approval</th>
                        <th style={{ padding: '10px 8px' }}>Scheduled</th>
                        <th style={{ padding: '10px 8px' }}>Views / Likes / Shares</th>
                        <th style={{ padding: '10px 8px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCampaignDetail.posts.map((post) => {
                        const apBadge = getApprovalBadgeStyle(post.approvalStatus);
                        return (
                        <tr key={post.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ fontWeight: '700', color: '#111625' }}>{post.title}</div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>{post.content.slice(0, 70)}</div>
                          </td>
                          <td style={{ padding: '10px 8px' }}>{post.platforms.map(getPlatformLabel).join(', ')}</td>
                          <td style={{ padding: '10px 8px' }}>
                            <span className="badge badge-neutral" style={{ fontSize: '10px' }}>{post.status}</span>
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            <span style={{ fontSize: '10px', fontWeight: '700', padding: '3px 8px', borderRadius: '999px', background: apBadge.bg, color: apBadge.color }}>
                              {apBadge.label}
                            </span>
                          </td>
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>{post.scheduledDate} {post.scheduledTime}</td>
                          <td style={{ padding: '10px 8px', color: '#94A3B8' }}>N/A (No API)</td>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button type="button" className="btn btn-sm btn-outline" onClick={() => openPostApprovalModal(post.id)} title="Approval & Comments">
                                <ShieldCheck size={12} />
                              </button>
                              <button type="button" className="btn btn-sm btn-outline" onClick={() => handleOpenEditPost(post)}>
                                <Edit3 size={12} />
                              </button>
                              <button type="button" className="btn btn-sm btn-outline" style={{ color: '#E11D48' }} onClick={() => handleRemoveCampaignPost(post.id)}>
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            /* CAMPAIGNS LIST VIEW */
            <div className="glass-panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">
                    <Sparkles size={18} color="#6E56CF" />
                    Social Media Campaigns
                  </div>
                  <div className="panel-subtitle">
                    Organize multi-platform social posts, schedules, and CSV reports into campaigns stored in MySQL.
                  </div>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => openCampaignModal()}>
                  <Plus size={14} /> Create Campaign
                </button>
              </div>

              {isLoadingCampaigns ? (
                <div style={{ padding: '32px', textAlign: 'center', color: '#5F6B85', fontSize: '13px' }}>
                  Loading campaigns from MySQL...
                </div>
              ) : campaignsData.length === 0 ? (
                <div style={{ padding: '36px 20px', textAlign: 'center', background: '#FAFBFD', borderRadius: '12px', border: '1px dashed #CBD5E1', color: '#5F6B85' }}>
                  <p style={{ fontSize: '13px', margin: '0 0 12px' }}>No social media campaigns created yet.</p>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => openCampaignModal()}>
                    <Plus size={13} /> Create First Campaign
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                  {campaignsData.map((camp) => (
                    <div
                      key={camp.id}
                      style={{
                        padding: '18px',
                        borderRadius: '14px',
                        background: '#FAFBFD',
                        border: '1px solid #E8ECF5',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <h4 style={{ fontSize: '15px', fontWeight: '800', color: '#111625', margin: '0 0 4px' }}>{camp.name}</h4>
                          <span style={{ fontSize: '12px', color: '#5F6B85' }}>{camp.objective} • {camp.startDate} → {camp.endDate}</span>
                        </div>
                        <span className={`badge ${camp.status === 'ACTIVE' ? 'badge-success' : camp.status === 'COMPLETED' ? 'badge-primary' : 'badge-neutral'}`} style={{ fontSize: '10px' }}>
                          {camp.status}
                        </span>
                      </div>

                      {camp.description && (
                        <p style={{ fontSize: '12px', color: '#475569', margin: 0 }}>{camp.description}</p>
                      )}

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {camp.platforms.map((plt) => (
                          <span key={plt} style={{ fontSize: '11px', fontWeight: '700', color: getPlatformBadgeColor(plt as SocialPlatform), background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '2px 8px', borderRadius: '6px' }}>
                            {getPlatformLabel(plt as SocialPlatform)}
                          </span>
                        ))}
                      </div>

                      <div style={{ fontSize: '12px', color: '#475569', display: 'flex', justifyContent: 'space-between', padding: '8px 10px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                        <span>Assigned Posts: <strong>{camp.postCount}</strong></span>
                        <span>Sched: {camp.scheduledCount} • Draft: {camp.draftCount}</span>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => openCampaignDetail(camp.id)}>
                            <Eye size={12} /> View
                          </button>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => openCampaignModal(camp)}>
                            <Edit3 size={12} /> Edit
                          </button>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => handleExportCampaignCsv(camp.id)}>
                            CSV
                          </button>
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {camp.status === 'ACTIVE' ? (
                            <button type="button" className="btn btn-sm btn-outline" onClick={() => handleCampaignStatusChange(camp.id, 'PAUSED')}>
                              Pause
                            </button>
                          ) : camp.status !== 'COMPLETED' ? (
                            <button type="button" className="btn btn-sm btn-outline" onClick={() => handleCampaignStatusChange(camp.id, 'ACTIVE')}>
                              {camp.status === 'PAUSED' ? 'Resume' : 'Activate'}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                            onClick={() => setDeleteConfirmCampaign({ id: camp.id, name: camp.name })}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: Approvals & Team Collaboration (Task 10) */}
      {activeTab === 'approvals' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="glass-panel">
            <div className="panel-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div className="panel-title">
                  <ShieldCheck size={18} color="#6E56CF" />
                  <span>Content Approval Queue</span>
                  <span className="badge badge-neutral" style={{ fontSize: '11px', marginLeft: '6px' }}>Your Role: {mySocialRole}</span>
                </div>
                <div className="panel-subtitle">
                  Review, approve, reject, or request changes on social posts. Approval verifies content readiness and never auto-publishes externally.
                </div>
              </div>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => loadApprovalQueue(approvalFilter)}>
                <RefreshCw size={13} /> Refresh Queue
              </button>
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
              {(
                [
                  { key: 'ALL', label: 'All Posts', count: approvalCounts.all },
                  { key: 'PENDING_APPROVAL', label: 'Pending Approval', count: approvalCounts.PENDING_APPROVAL },
                  { key: 'APPROVED', label: 'Approved', count: approvalCounts.APPROVED },
                  { key: 'CHANGES_REQUESTED', label: 'Changes Requested', count: approvalCounts.CHANGES_REQUESTED },
                  { key: 'REJECTED', label: 'Rejected', count: approvalCounts.REJECTED },
                  { key: 'DRAFT', label: 'Draft', count: approvalCounts.DRAFT }
                ] as const
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  className={`btn btn-sm ${approvalFilter === pill.key ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setApprovalFilter(pill.key);
                    loadApprovalQueue(pill.key);
                  }}
                >
                  <span>{pill.label}</span>
                  <span style={{ opacity: 0.85, fontWeight: 700 }}>({pill.count})</span>
                </button>
              ))}
            </div>

            {isLoadingApprovals ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
                Loading approval queue from MySQL...
              </div>
            ) : approvalsError ? (
              <div style={{ padding: '16px', background: '#FFF1F2', border: '1px solid #FECDD3', borderRadius: '10px', color: '#BE123C', fontSize: '13px' }}>
                {approvalsError}
              </div>
            ) : approvalPosts.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748B', fontSize: '13px', background: '#FAFBFD', borderRadius: '10px', border: '1px dashed #CBD5E1' }}>
                No posts match the selected approval filter.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '10px 8px' }}>Post &amp; Campaign</th>
                      <th style={{ padding: '10px 8px' }}>Creator</th>
                      <th style={{ padding: '10px 8px' }}>Reviewer</th>
                      <th style={{ padding: '10px 8px' }}>Approval Status</th>
                      <th style={{ padding: '10px 8px' }}>Scheduled</th>
                      <th style={{ padding: '10px 8px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvalPosts.map((post) => {
                      const badge = getApprovalBadgeStyle(post.approvalStatus);
                      const canSubmit = post.approvalStatus === 'DRAFT' || post.approvalStatus === 'CHANGES_REQUESTED' || post.approvalStatus === 'REJECTED';
                      return (
                        <tr key={post.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ fontWeight: '700', color: '#111625' }}>{post.title}</div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>
                              {post.platforms.map(getPlatformLabel).join(', ')}
                              {post.campaignName ? ` • Campaign: ${post.campaignName}` : ''}
                            </div>
                          </td>
                          <td style={{ padding: '10px 8px', color: '#334155' }}>{post.creatorName || post.assignedCreatorId || 'Owner'}</td>
                          <td style={{ padding: '10px 8px', color: '#334155' }}>{post.reviewerName || 'Unassigned'}</td>
                          <td style={{ padding: '10px 8px' }}>
                            <span style={{ fontSize: '10px', fontWeight: '700', padding: '3px 8px', borderRadius: '999px', background: badge.bg, color: badge.color }}>
                              {badge.label}
                            </span>
                          </td>
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>{post.scheduledDate} {post.scheduledTime}</td>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-sm btn-outline" onClick={() => openPostApprovalModal(post.id)}>
                                <MessageCircle size={12} /> Review &amp; History
                              </button>
                              {canSubmit && (
                                <button type="button" className="btn btn-sm btn-primary" onClick={() => handleSubmitForApproval(post.id, post.assignedReviewerId)}>
                                  <Send size={12} /> {post.approvalStatus === 'DRAFT' ? 'Submit' : 'Resubmit'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Team Roles & Permissions Panel */}
          <div className="glass-panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  <Users size={18} color="#6E56CF" />
                  <span>Team Roles &amp; Permissions</span>
                </div>
                <div className="panel-subtitle">
                  Creators prepare &amp; submit posts. Reviewers evaluate assigned posts. Admins manage team roles &amp; assignments.
                </div>
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 8px' }}>Member</th>
                    <th style={{ padding: '10px 8px' }}>Email</th>
                    <th style={{ padding: '10px 8px' }}>System Role</th>
                    <th style={{ padding: '10px 8px' }}>Social Collaboration Role</th>
                  </tr>
                </thead>
                <tbody>
                  {teamMembers.map((member) => (
                    <tr key={member.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: '600', color: '#111625' }}>{member.name}</td>
                      <td style={{ padding: '10px 8px', color: '#64748B' }}>{member.email}</td>
                      <td style={{ padding: '10px 8px' }}><span className="badge badge-neutral" style={{ fontSize: '10px' }}>{member.systemRole}</span></td>
                      <td style={{ padding: '10px 8px' }}>
                        {mySocialRole === 'ADMIN' && member.systemRole !== 'ADMIN' && member.systemRole !== 'SUPER_ADMIN' ? (
                          <select
                            className="input-field"
                            value={member.teamRole}
                            onChange={(e) => handleUpdateTeamRole(member.id, e.target.value as 'CREATOR' | 'REVIEWER' | 'ADMIN')}
                            style={{ padding: '4px 8px', fontSize: '12px', maxWidth: '160px' }}
                          >
                            <option value="CREATOR">CREATOR</option>
                            <option value="REVIEWER">REVIEWER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        ) : (
                          <span className="badge badge-neutral" style={{ fontSize: '10px' }}>{member.teamRole}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Scheduling Automation & Reminders (Task 11) */}
      {activeTab === 'automation' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="glass-panel">
            <div className="panel-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div className="panel-title">
                  <Zap size={18} color="#6E56CF" />
                  <span>Scheduling Automation &amp; Reminder Monitor</span>
                  <span className="badge badge-neutral" style={{ fontSize: '11px', marginLeft: '6px' }}>
                    Timezone: {automationOverview?.timezone || automationSettings.timezone}
                  </span>
                </div>
                <div className="panel-subtitle">
                  Database-driven UTC scheduling monitor. Due-time notifications remind you to publish manually on linked channels — posts are never auto-published externally.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={loadAutomationOverview} disabled={isLoadingAutomation}>
                  <RefreshCw size={13} /> Refresh
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={handleRunAutomationCheckNow} disabled={isRunningAutoCheck}>
                  <Zap size={13} /> {isRunningAutoCheck ? 'Checking...' : 'Run Reminder Check'}
                </button>
              </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
              <select className="input-field" value={autoFilterPlatform} onChange={(e) => setAutoFilterPlatform(e.target.value)} style={{ maxWidth: '160px', padding: '6px 10px', fontSize: '12px' }}>
                <option value="ALL">All Platforms</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="linkedin">LinkedIn</option>
                <option value="twitter">X (Twitter)</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
              </select>
              <select className="input-field" value={autoFilterCampaign} onChange={(e) => setAutoFilterCampaign(e.target.value)} style={{ maxWidth: '200px', padding: '6px 10px', fontSize: '12px' }}>
                <option value="ALL">All Campaigns</option>
                {campaignsData.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select className="input-field" value={autoFilterStatus} onChange={(e) => setAutoFilterStatus(e.target.value)} style={{ maxWidth: '160px', padding: '6px 10px', fontSize: '12px' }}>
                <option value="ALL">All Statuses</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="DRAFT">DRAFT</option>
                <option value="CANCELLED">CANCELLED</option>
                <option value="FAILED">FAILED</option>
              </select>
              <input
                type="date"
                className="input-field"
                value={autoFilterDate}
                onChange={(e) => setAutoFilterDate(e.target.value)}
                style={{ maxWidth: '160px', padding: '6px 10px', fontSize: '12px' }}
              />
              <button type="button" className="btn btn-sm btn-primary" onClick={loadAutomationOverview}>
                <Filter size={12} /> Apply Filters
              </button>
              {autoFilterDate && (
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setAutoFilterDate('')}>
                  Clear Date
                </button>
              )}
            </div>

            {isLoadingAutomation ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
                Loading scheduled posts &amp; reminder status from MySQL...
              </div>
            ) : automationError ? (
              <div style={{ padding: '16px', background: '#FFF1F2', border: '1px solid #FECDD3', borderRadius: '10px', color: '#BE123C', fontSize: '13px' }}>
                {automationError}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* KPI Summary Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'Upcoming Scheduled', val: automationOverview?.upcoming?.length || 0, color: '#6E56CF' },
                    { label: 'Due Today', val: automationOverview?.dueToday?.length || 0, color: '#0284C7' },
                    { label: 'Overdue Posts', val: automationOverview?.overdue?.length || 0, color: '#BE123C' },
                    { label: 'Pending Approval', val: automationOverview?.pendingApproval?.length || 0, color: '#B45309' },
                    { label: 'Reminders Sent', val: automationOverview?.reminderHistory?.length || 0, color: '#15803D' }
                  ].map((k) => (
                    <div key={k.label} style={{ padding: '12px 14px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>{k.label}</div>
                      <div style={{ fontSize: '22px', fontWeight: '900', color: k.color, marginTop: '4px' }}>{k.val}</div>
                    </div>
                  ))}
                </div>

                {/* Section Helper Renderer */}
                {(
                  [
                    { key: 'overdue', title: 'Overdue Posts (Awaiting Manual Publishing)', items: automationOverview?.overdue || [], badgeBg: '#FFE4E6', badgeColor: '#BE123C', empty: 'No overdue posts.' },
                    { key: 'dueToday', title: 'Due Today', items: automationOverview?.dueToday || [], badgeBg: '#E0F2FE', badgeColor: '#0369A1', empty: 'No posts due today.' },
                    { key: 'upcoming', title: 'Upcoming Scheduled Posts', items: automationOverview?.upcoming || [], badgeBg: '#EDE9FE', badgeColor: '#6D28D9', empty: 'No upcoming scheduled posts.' },
                    { key: 'pendingApproval', title: 'Pending Approval', items: automationOverview?.pendingApproval || [], badgeBg: '#FEF3C7', badgeColor: '#B45309', empty: 'No posts pending approval.' }
                  ] as const
                ).map((sec) => (
                  <div key={sec.key} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px', background: '#FFFFFF' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <strong style={{ fontSize: '14px', color: '#111625' }}>{sec.title} ({sec.items.length})</strong>
                    </div>
                    {sec.items.length === 0 ? (
                      <div style={{ fontSize: '12.5px', color: '#64748B' }}>{sec.empty}</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {sec.items.map((p: any) => (
                          <div key={p.id} style={{ padding: '10px 12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '999px', background: sec.badgeBg, color: sec.badgeColor }}>
                                  {p.status}
                                </span>
                                <strong style={{ fontSize: '13px', color: '#111625' }}>{p.title}</strong>
                                <span style={{ fontSize: '11.5px', color: '#64748B' }}>
                                  {p.display_date} {p.display_time} ({p.display_timezone})
                                </span>
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '3px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                <span>Platform: {p.platform}</span>
                                {p.campaign_name && <span>Campaign: {p.campaign_name}</span>}
                                <span>Approval: {p.approval_status || 'DRAFT'}</span>
                                <span>Reminders Sent: {(p.reminders || []).map((r: any) => r.reminder_type).join(', ') || 'None yet'}</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-sm btn-outline" onClick={() => openPostApprovalModal(p.id)}>
                                <Eye size={12} /> Details
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => setRescheduleModal({
                                  postId: p.id,
                                  title: p.title,
                                  scheduledDate: p.display_date || p.scheduled_date,
                                  scheduledTime: p.display_time || p.scheduled_time || '09:00',
                                  timezone: automationOverview?.timezone || automationSettings.timezone
                                })}
                              >
                                <Clock size={12} /> Reschedule
                              </button>
                              {p.status !== 'CANCELLED' && (
                                <button type="button" className="btn btn-sm btn-outline" style={{ color: '#BE123C' }} onClick={() => handleCancelScheduledPost(p.id)}>
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Reminder History */}
                <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px', background: '#FFFFFF' }}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#111625', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Bell size={15} color="#6E56CF" /> Reminder History ({automationOverview?.reminderHistory?.length || 0})
                  </div>
                  {!automationOverview?.reminderHistory?.length ? (
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>No reminders have been triggered yet.</div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '11px', textTransform: 'uppercase' }}>
                            <th style={{ padding: '8px' }}>Type</th>
                            <th style={{ padding: '8px' }}>Post</th>
                            <th style={{ padding: '8px' }}>Message</th>
                            <th style={{ padding: '8px' }}>Status</th>
                            <th style={{ padding: '8px' }}>Sent At</th>
                          </tr>
                        </thead>
                        <tbody>
                          {automationOverview.reminderHistory.map((r: any) => (
                            <tr key={r.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '8px', fontWeight: '700', color: '#6E56CF' }}>{r.reminder_type}</td>
                              <td style={{ padding: '8px', fontWeight: '600', color: '#111625' }}>{r.post_title}</td>
                              <td style={{ padding: '8px', color: '#475569' }}>{r.message}</td>
                              <td style={{ padding: '8px' }}><span className="badge badge-neutral" style={{ fontSize: '10px' }}>{r.status}</span></td>
                              <td style={{ padding: '8px', whiteSpace: 'nowrap', color: '#64748B' }}>{r.sent_at ? new Date(r.sent_at).toLocaleString() : '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === 'settings' && (
        <div className="glass-panel">
          <div className="panel-header">
            <div className="panel-title">
              <SettingsIcon size={18} color="#6E56CF" />
              <span>Social Scheduler Automation &amp; Timezone Settings</span>
            </div>
          </div>
          <p style={{ color: '#5F6B85', fontSize: '13px', marginBottom: '16px' }}>
            Configure your IANA timezone (stored as UTC in MySQL) and automated reminder preferences for manual publishing.
          </p>
          <form onSubmit={handleSaveAutomationSettings} style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '560px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                Configured Timezone
              </label>
              <select
                className="input-field"
                value={automationSettings.timezone}
                onChange={(e) => setAutomationSettings((prev) => ({ ...prev, timezone: e.target.value }))}
              >
                <option value="UTC">UTC</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#111625' }}>
                <input type="checkbox" checked={automationSettings.reminder24hEnabled} onChange={(e) => setAutomationSettings((p) => ({ ...p, reminder24hEnabled: e.target.checked }))} />
                <span>Send 24-hour reminder before scheduled time</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#111625' }}>
                <input type="checkbox" checked={automationSettings.reminder1hEnabled} onChange={(e) => setAutomationSettings((p) => ({ ...p, reminder1hEnabled: e.target.checked }))} />
                <span>Send 1-hour reminder before scheduled time</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#111625' }}>
                <input type="checkbox" checked={automationSettings.reminderDueEnabled} onChange={(e) => setAutomationSettings((p) => ({ ...p, reminderDueEnabled: e.target.checked }))} />
                <span>Send due-time manual publishing notification</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#111625' }}>
                <input type="checkbox" checked={automationSettings.reminderOverdueEnabled} onChange={(e) => setAutomationSettings((p) => ({ ...p, reminderOverdueEnabled: e.target.checked }))} />
                <span>Send overdue post notification if still awaiting manual publishing</span>
              </label>
            </div>
            <div>
              <button type="submit" className="btn btn-sm btn-primary" disabled={isSavingAutoSettings}>
                {isSavingAutoSettings ? 'Saving...' : 'Save Timezone & Reminder Settings'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab: Help & Support */}
      {activeTab === 'support' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <div className="glass-panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  <LifeBuoy size={20} color="#6E56CF" />
                  <span>Social Integrations Help &amp; Support</span>
                </div>
                <div className="panel-subtitle">
                  OAuth token refreshment guides, multi-platform media aspect ratio specifications, and live developer support.
                </div>
              </div>
              <span className="badge badge-primary">
                Multi-Channel Support
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginTop: '12px' }}>
              <div style={{ padding: '16px', background: '#FAFBFD', borderRadius: '12px', border: '1px solid #E8ECF5' }}>
                <strong style={{ fontSize: '14px', color: '#111625', display: 'block', marginBottom: '6px' }}>OAuth Re-Authorization</strong>
                <p style={{ fontSize: '12px', color: '#5F6B85', margin: 0 }}>How to refresh expired tokens for X (Twitter), LinkedIn Company pages, and Instagram Creators.</p>
              </div>
              <div style={{ padding: '16px', background: '#FAFBFD', borderRadius: '12px', border: '1px solid #E8ECF5' }}>
                <strong style={{ fontSize: '14px', color: '#111625', display: 'block', marginBottom: '6px' }}>Media Dimensions</strong>
                <p style={{ fontSize: '12px', color: '#5F6B85', margin: 0 }}>Optimal image/video ratios across platforms (1200x675 for X, 1:1 for Instagram, 16:9 for YouTube).</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPOSER MODAL (Full Multi-Channel Studio) */}
      {isComposerOpen && (
        <div
          className="dashboard-modal-backdrop"
          onClick={() => {
            setEditingPostId(null);
            setIsComposerOpen(false);
          }}
        >
          <div
            className="dashboard-modal-container"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '820px' }}
          >
            {/* Modal Header */}
            <div className="panel-header" style={{ padding: '18px 24px', borderBottom: '1px solid #E8ECF5', margin: 0, background: '#FAFAFC', borderTopLeftRadius: '20px', borderTopRightRadius: '20px' }}>
              <div className="panel-title" style={{ fontSize: '17px', color: '#111625', fontWeight: '800' }}>
                <Edit3 size={20} color="#6E56CF" />
                <span>{editingPostId ? 'Edit Scheduled Broadcast' : 'Multi-Channel Post Composer'}</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setEditingPostId(null);
                  setIsComposerOpen(false);
                }}
                style={{ padding: '6px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePost} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Target Platforms Checkboxes */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>
                    Select Channels for Synchronized Broadcast:
                  </label>
                  <button
                    type="button"
                    className={`btn btn-sm ${isAiGeneratorOpen ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setIsAiGeneratorOpen((prev) => !prev)}
                    style={{ fontSize: '11.5px', padding: '4px 10px', gap: '5px' }}
                  >
                    <Sparkles size={13} />
                    <span>{isAiGeneratorOpen ? 'Hide AI Generator' : 'AI Generate Post / Captions / Hashtags'}</span>
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {(['instagram', 'facebook', 'linkedin', 'twitter', 'youtube', 'tiktok'] as SocialPlatform[]).map((plt) => {
                    const isSelected = selectedPlatforms.includes(plt);
                    return (
                      <button
                        type="button"
                        key={plt}
                        onClick={() => {
                          togglePlatform(plt);
                          if (!isSelected) setPreviewPlatform(plt);
                        }}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          background: isSelected ? '#EFEBFC' : '#FAFBFD',
                          border: isSelected ? '2px solid #6E56CF' : '1px solid #E8ECF5',
                          color: isSelected ? '#6E56CF' : '#5F6B85',
                          fontWeight: '700',
                          fontSize: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        {getPlatformIcon(plt, 14)}
                        <span>{getPlatformLabel(plt)}</span>
                        {isSelected && <Check size={14} color="#6E56CF" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AI Social Media Content Generator Panel */}
              {isAiGeneratorOpen && (
                <div style={{ padding: '16px', background: '#F8F7FF', border: '1px solid rgba(110, 86, 207, 0.25)', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={15} color="#6E56CF" />
                      <span>AI Caption, Hashtag &amp; Post Generator</span>
                    </span>
                    {aiProviderUsed && (
                      <span className="badge badge-primary" style={{ fontSize: '10px' }}>
                        Provider: {aiProviderUsed}
                      </span>
                    )}
                  </div>

                  <div className="form-grid-2">
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>
                        Topic *
                      </label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="e.g. Launching Zunme AI 2.0"
                        value={aiTopic}
                        onChange={(e) => setAiTopic(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>
                        Target Audience
                      </label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="e.g. Startup founders & creators"
                        value={aiTargetAudience}
                        onChange={(e) => setAiTargetAudience(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>
                      Post Description / Key Points
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Key product benefits, offer, or angle..."
                      value={aiDescription}
                      onChange={(e) => setAiDescription(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Platform</label>
                      <select className="input-field" value={aiPlatform} onChange={(e) => setAiPlatform(e.target.value as SocialPlatform)}>
                        <option value="instagram">Instagram</option>
                        <option value="facebook">Facebook</option>
                        <option value="linkedin">LinkedIn</option>
                        <option value="twitter">X (Twitter)</option>
                        <option value="youtube">YouTube</option>
                        <option value="tiktok">TikTok</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Tone</label>
                      <select className="input-field" value={aiTone} onChange={(e) => setAiTone(e.target.value as typeof aiTone)}>
                        <option value="professional">Professional</option>
                        <option value="friendly">Friendly</option>
                        <option value="creative">Creative</option>
                        <option value="promotional">Promotional</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Length</label>
                      <select className="input-field" value={aiLength} onChange={(e) => setAiLength(e.target.value as typeof aiLength)}>
                        <option value="short">Short</option>
                        <option value="medium">Medium</option>
                        <option value="long">Long</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Objective</label>
                      <select className="input-field" value={aiObjective} onChange={(e) => setAiObjective(e.target.value)}>
                        <option value="Engagement">Engagement</option>
                        <option value="Brand Awareness">Brand Awareness</option>
                        <option value="Lead Generation">Lead Generation</option>
                        <option value="Traffic / Clicks">Traffic / Clicks</option>
                        <option value="Product Launch">Product Launch</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-sm btn-primary" disabled={isGeneratingAi} onClick={() => handleRunAiGenerator('full_post')}>
                      <Sparkles size={12} />
                      <span>{isGeneratingAi ? 'Generating...' : 'Generate Full Post'}</span>
                    </button>
                    <button type="button" className="btn btn-sm btn-outline" disabled={isGeneratingAi} onClick={() => handleRunAiGenerator('captions')}>
                      <RefreshCw size={12} />
                      <span>Generate Captions</span>
                    </button>
                    <button type="button" className="btn btn-sm btn-outline" disabled={isGeneratingAi} onClick={() => handleRunAiGenerator('hashtags')}>
                      <span>Generate Hashtags</span>
                    </button>
                  </div>

                  {aiError && (
                    <div style={{ fontSize: '12px', color: '#E11D48', background: '#FEF2F2', border: '1px solid #FECACA', padding: '8px 10px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AlertCircle size={14} />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {/* Generated Captions Section */}
                  {aiGeneratedCaptions.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFFFFF', padding: '12px', borderRadius: '10px', border: '1px solid #E2E6F2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#111625' }}>Generated Caption Variations</span>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {aiGeneratedCaptions.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setAiSelectedCaptionIdx(idx);
                                setAiEditableCaption(aiGeneratedCaptions[idx]);
                              }}
                              style={{
                                padding: '2px 8px',
                                fontSize: '11px',
                                fontWeight: '700',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                border: aiSelectedCaptionIdx === idx ? '1px solid #6E56CF' : '1px solid #E2E6F2',
                                background: aiSelectedCaptionIdx === idx ? '#EFEBFC' : '#FAFBFD',
                                color: aiSelectedCaptionIdx === idx ? '#6E56CF' : '#5F6B85'
                              }}
                            >
                              Option {idx + 1}
                            </button>
                          ))}
                          <button type="button" className="btn btn-sm btn-outline" style={{ fontSize: '10.5px', padding: '2px 8px' }} disabled={isGeneratingAi} onClick={() => handleRunAiGenerator('captions')}>
                            <RefreshCw size={11} /> Regenerate
                          </button>
                        </div>
                      </div>
                      <textarea
                        className="input-field"
                        rows={3}
                        value={aiEditableCaption}
                        onChange={(e) => setAiEditableCaption(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        {aiGeneratedCta && (
                          <span style={{ fontSize: '11px', color: '#5F6B85' }}>CTA: {aiGeneratedCta}</span>
                        )}
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => handleApplyAiToComposer('caption')}>
                          Apply Caption to Composer
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Generated Hashtags Section */}
                  {aiGeneratedHashtags.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFFFFF', padding: '12px', borderRadius: '10px', border: '1px solid #E2E6F2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#111625' }}>Generated Hashtags (Click to select/deselect)</span>
                        <button type="button" className="btn btn-sm btn-outline" style={{ fontSize: '10.5px', padding: '2px 8px' }} disabled={isGeneratingAi} onClick={() => handleRunAiGenerator('hashtags')}>
                          <RefreshCw size={11} /> Regenerate
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {aiGeneratedHashtags.map((tag) => {
                          const isSelected = aiSelectedHashtags.includes(tag);
                          return (
                            <span
                              key={tag}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '3px 8px',
                                borderRadius: '999px',
                                fontSize: '11px',
                                fontWeight: '700',
                                background: isSelected ? '#EFEBFC' : '#F1F5F9',
                                color: isSelected ? '#6E56CF' : '#64748B',
                                border: isSelected ? '1px solid #6E56CF' : '1px solid #CBD5E1'
                              }}
                            >
                              <button type="button" onClick={() => toggleAiHashtag(tag)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', fontWeight: 'inherit', fontSize: 'inherit' }}>
                                {tag}
                              </button>
                              <button type="button" onClick={() => removeAiHashtag(tag)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#94A3B8', display: 'flex' }} aria-label={`Remove ${tag}`}>
                                <X size={11} />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => handleApplyAiToComposer('hashtags')}>
                          Apply Hashtags
                        </button>
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => handleApplyAiToComposer('all')}>
                          Apply All to Composer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Title / Campaign Tag */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Internal Campaign Title (Optional)
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Zunme AI Product Launch Sequence #1"
                  value={composeTitle}
                  onChange={(e) => setComposeTitle(e.target.value)}
                />
              </div>

              {/* Main Text Content */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>
                    Post Caption
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={handleAiRepurpose}
                    disabled={isAiOptimizing}
                    style={{ fontSize: '11px', padding: '3px 8px', gap: '4px' }}
                  >
                    <Sparkles size={12} color="#6E56CF" />
                    <span>{isAiOptimizing ? 'Synthesizing...' : 'AI Enhance Copy'}</span>
                  </button>
                </div>
                <textarea
                  className="input-field"
                  rows={4}
                  placeholder="Write your cross-platform announcement, insights, or hook..."
                  value={composeContent}
                  onChange={(e) => setComposeContent(e.target.value)}
                  required
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#8C97B0', marginTop: '4px', flexWrap: 'wrap', gap: '4px' }}>
                  <span>Characters: {composeContent.length + (composeHashtags ? composeHashtags.length + 2 : 0)}</span>
                  <span>IG: 2,200 • FB: 63,206 • LinkedIn: 3,000 • X: 280</span>
                </div>
              </div>

              {/* Hashtags Editor */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Hashtags (Optional)
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. #ZunmeAI #ContentMarketing #SocialMedia"
                  value={composeHashtags}
                  onChange={(e) => setComposeHashtags(e.target.value)}
                />
              </div>

              {/* Real Image / Video Upload & Asset Picker */}
              <div style={{ padding: '14px 16px', background: '#FAFBFD', borderRadius: '12px', border: '1px solid #E8ECF5', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Upload size={15} color="#6E56CF" />
                    <span>Media Attachment (Image or Video)</span>
                  </span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <label
                      htmlFor="socialMediaFileInput"
                      className="btn btn-sm btn-outline"
                      style={{ cursor: isUploadingMedia ? 'not-allowed' : 'pointer', fontSize: '11px', padding: '4px 10px' }}
                    >
                      <Upload size={12} />
                      <span>{isUploadingMedia ? 'Uploading...' : 'Upload Image / Video'}</span>
                    </label>
                    <input
                      id="socialMediaFileInput"
                      type="file"
                      accept=".jpg,.jpeg,.png,.gif,.webp,.svg,.mp4,.mov,.mkv,.webm,image/*,video/*"
                      onChange={handleMediaFileUpload}
                      disabled={isUploadingMedia}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={handleOpenAssetPicker}
                      style={{ fontSize: '11px', padding: '4px 10px' }}
                    >
                      <Layers size={12} />
                      <span>Pick from Library</span>
                    </button>
                    {hasMediaAttachment && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={handleClearMedia}
                        style={{ fontSize: '11px', padding: '4px 10px', color: '#E11D48', borderColor: '#FEECEB' }}
                      >
                        <X size={12} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                {isUploadingMedia && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#6E56CF', fontWeight: '700' }}>
                      <span>Uploading to server...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: '#E8ECF5', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${uploadProgress}%`, height: '100%', background: '#6E56CF', transition: 'width 0.15s ease' }} />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div style={{ fontSize: '12px', color: '#E11D48', background: '#FEF2F2', border: '1px solid #FECACA', padding: '8px 10px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertCircle size={14} />
                    <span>{uploadError}</span>
                  </div>
                )}

                {hasMediaAttachment && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 10px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                    {mediaPreviewUrl ? (
                      mediaType === 'video' ? (
                        <video src={mediaPreviewUrl} controls style={{ width: '96px', height: '64px', objectFit: 'cover', borderRadius: '6px', background: '#000' }} />
                      ) : (
                        <img src={mediaPreviewUrl} alt={mediaFileName || 'Attachment'} style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '6px' }} />
                      )
                    ) : (
                      <div style={{ width: '64px', height: '64px', borderRadius: '6px', background: '#EFEBFC', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6E56CF' }}>
                        <ImageIcon size={20} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {mediaFileName || 'Attached Media'}
                      </div>
                      <div style={{ fontSize: '11px', color: '#059669' }}>
                        {mediaType === 'video' ? 'Video' : 'Image'} linked {mediaAttachmentId ? `(${mediaAttachmentId.slice(0, 8)}...)` : ''}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Visual Post Preview for Each Selected Platform */}
              <div style={{ padding: '14px 16px', background: '#FAFBFD', borderRadius: '12px', border: '1px solid #E8ECF5', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Eye size={14} color="#6E56CF" />
                    <span>Platform Post Preview</span>
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedPlatforms.map((plt) => (
                      <button
                        key={plt}
                        type="button"
                        onClick={() => setPreviewPlatform(plt)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          border: previewPlatform === plt ? `1px solid ${getPlatformBadgeColor(plt)}` : '1px solid #E2E6F2',
                          background: previewPlatform === plt ? '#FFFFFF' : 'transparent',
                          color: previewPlatform === plt ? getPlatformBadgeColor(plt) : '#5F6B85'
                        }}
                      >
                        {getPlatformLabel(plt)}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const activePreview = selectedPlatforms.includes(previewPlatform) ? previewPlatform : (selectedPlatforms[0] || 'instagram');
                  const previewText = composeHashtags.trim()
                    ? `${composeContent || 'Your post caption preview will appear here...'}\n\n${composeHashtags.trim()}`
                    : (composeContent || 'Your post caption preview will appear here...');
                  return (
                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E6F2', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: getPlatformAvatarBg(activePreview), color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {getPlatformIcon(activePreview, 14)}
                          </div>
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '800', color: '#111625' }}>Zunme AI Official</div>
                            <div style={{ fontSize: '10.5px', color: '#8C97B0' }}>{getPlatformLabel(activePreview)} • {scheduledDate} {scheduledTime}</div>
                          </div>
                        </div>
                        <span style={{ fontSize: '10px', fontWeight: '700', color: getPlatformBadgeColor(activePreview), background: '#F8FAFC', border: '1px solid #E2E6F2', padding: '2px 8px', borderRadius: '999px' }}>
                          {getPlatformLabel(activePreview)} Preview
                        </span>
                      </div>

                      {hasMediaAttachment && mediaPreviewUrl && (
                        mediaType === 'video' ? (
                          <video src={mediaPreviewUrl} controls style={{ width: '100%', maxHeight: '200px', borderRadius: '8px', background: '#000' }} />
                        ) : (
                          <img src={mediaPreviewUrl} alt="Post preview" style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', borderRadius: '8px' }} />
                        )
                      )}

                      <p style={{ fontSize: '12.5px', color: '#1E293B', margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                        {previewText}
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* Schedule Timing & Optimal Recommendation */}
              <div className="form-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                    Publish Date
                  </label>
                  <input
                    type="date"
                    className="input-field"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                    Publish Time (Local Timezone)
                  </label>
                  <input
                    type="time"
                    className="input-field"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', borderTop: '1px solid #E8ECF5', paddingTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '12px', color: '#5F6B85', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <CheckCircle2 size={14} color="#059669" />
                  <span>Saved directly to MySQL</span>
                </span>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      resetComposerForm();
                      setIsComposerOpen(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isSubmittingPost || isUploadingMedia}
                    onClick={() => submitPostWithStatus('DRAFT')}
                  >
                    <Edit3 size={14} />
                    <span>Save as Draft</span>
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmittingPost || isUploadingMedia}>
                    <CalendarIcon size={14} />
                    <span>{editingPostId ? 'Save & Update Broadcast' : 'Confirm & Schedule Broadcast'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL CHANNEL LINKING MODAL (ADD / EDIT) */}
      {isAddChannelOpen && (
        <div
          className="dashboard-modal-backdrop"
          onClick={() => setIsAddChannelOpen(false)}
        >
          <div
            className="dashboard-modal-container"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '540px' }}
          >
            {/* Modal Header */}
            <div className="panel-header" style={{ padding: '18px 24px', borderBottom: '1px solid #E8ECF5', margin: 0, background: '#FAFAFC', borderTopLeftRadius: '20px', borderTopRightRadius: '20px' }}>
              <div className="panel-title" style={{ fontSize: '17px', color: '#111625', fontWeight: '800' }}>
                <Globe size={20} color="#6E56CF" />
                <span>{editingChannelId ? 'Edit Linked Social Channel' : 'Link Social Channel Manually'}</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setIsAddChannelOpen(false)}
                style={{ padding: '6px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddChannel} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Platform */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '8px' }}>
                  Platform
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))', gap: '8px' }}>
                  {(['instagram', 'facebook', 'linkedin', 'twitter', 'youtube', 'tiktok'] as SocialPlatform[]).map((plt) => {
                    const isSelected = newChannelPlatform === plt;
                    return (
                      <button
                        type="button"
                        key={plt}
                        onClick={() => setNewChannelPlatform(plt)}
                        style={{
                          padding: '10px 6px',
                          borderRadius: '10px',
                          background: isSelected ? '#EFEBFC' : '#FAFBFD',
                          border: isSelected ? '2px solid #6E56CF' : '1px solid #E8ECF5',
                          color: isSelected ? '#6E56CF' : '#5F6B85',
                          fontWeight: '700',
                          fontSize: '11px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '8px',
                            background: getPlatformAvatarBg(plt),
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {getPlatformIcon(plt, 14)}
                        </div>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                          {getPlatformLabel(plt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account Name */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Account Name
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Zunme AI Official"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  required
                />
              </div>

              {/* Profile URL */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Profile URL
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://instagram.com/your_profile"
                  value={newChannelProfileUrl}
                  onChange={(e) => setNewChannelProfileUrl(e.target.value)}
                  required
                />
              </div>

              {/* Optional Description */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Optional Description
                </label>
                <textarea
                  className="input-field"
                  rows={2}
                  placeholder="Notes about this channel (e.g. Brand flagship page)"
                  value={newChannelDescription}
                  onChange={(e) => setNewChannelDescription(e.target.value)}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', borderTop: '1px solid #E8ECF5', paddingTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setIsAddChannelOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={isSavingChannel}
                >
                  <Check size={14} />
                  <span>{isSavingChannel ? 'Saving...' : editingChannelId ? 'Save Changes' : 'Save Channel'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Channel Confirmation Modal */}
      {deleteConfirmChannel && (
        <div className="dashboard-modal-backdrop" onClick={() => setDeleteConfirmChannel(null)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '15px', fontWeight: '800', color: '#E11D48' }}>
                <Trash2 size={18} color="#E11D48" />
                <span>Delete Saved Channel</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setDeleteConfirmChannel(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0, lineHeight: 1.5 }}>
                Remove <strong>{deleteConfirmChannel.name}</strong> from your saved channels in MySQL?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setDeleteConfirmChannel(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ background: '#E11D48', borderColor: '#E11D48' }}
                  onClick={async () => {
                    const targetId = deleteConfirmChannel.id;
                    setDeleteConfirmChannel(null);
                    await handleDeleteChannel(targetId);
                  }}
                >
                  Delete Channel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* P2: Reusable Social Platform Connection Modal */}
      {connectionModal && (
        <PlatformConnectionModal
          isOpen={connectionModal.isOpen}
          onClose={() => setConnectionModal(null)}
          platformId={connectionModal.platformId}
          platformName={connectionModal.platformName}
          category={connectionModal.category}
          currentStatus={connectionModal.currentStatus}
          purposeDescription={connectionModal.purposeDescription}
          knownPermissions={connectionModal.knownPermissions}
          onConnect={handleModalConnect}
          onDisconnect={handleModalDisconnect}
        />
      )}

      {/* Asset Picker Modal (Saved AI Library Items) */}
      {isAssetPickerOpen && (
        <div className="dashboard-modal-backdrop" onClick={() => setIsAssetPickerOpen(false)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '15px', fontWeight: '800', color: '#111625' }}>
                <Layers size={18} color="#6E56CF" />
                <span>Select Asset from AI Library</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setIsAssetPickerOpen(false)} aria-label="Close asset picker">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', maxHeight: '380px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {isLoadingAssets ? (
                <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>Loading saved library assets...</p>
              ) : libraryAssets.length === 0 ? (
                <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>No saved assets found in your library yet.</p>
              ) : (
                libraryAssets.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: '1px solid #E8ECF5',
                      background: '#FAFBFD',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: '700', color: '#111625', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: '11px', color: '#5F6B85', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.previewText || item.contentType || 'Saved Asset'}
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => handleSelectLibraryAsset(item)}>
                      Attach
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Calendar Post Detail & Quick Reschedule Modal */}
      {detailPost && (
        <div className="dashboard-modal-backdrop" onClick={() => setDetailPost(null)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '16px', fontWeight: '800', color: '#111625' }}>
                <CalendarIcon size={18} color="#6E56CF" />
                <span>{detailPost.title}</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setDetailPost(null)} aria-label="Close post detail">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className={`badge ${detailPost.status === 'PUBLISHED' ? 'badge-success' : detailPost.status === 'FAILED' ? 'badge-danger' : 'badge-neutral'}`}>
                  {detailPost.status}
                </span>
                {detailPost.platforms.map((plt) => (
                  <span key={plt} style={{ fontSize: '11px', fontWeight: '700', color: getPlatformBadgeColor(plt), background: '#FAFBFD', border: `1px solid ${getPlatformBadgeColor(plt)}30`, padding: '2px 8px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {getPlatformIcon(plt, 12)}
                    <span>{getPlatformLabel(plt)}</span>
                  </span>
                ))}
              </div>

              {detailMediaUrl && (
                detailPost.mediaType === 'video' ? (
                  <video src={detailMediaUrl} controls style={{ width: '100%', maxHeight: '220px', borderRadius: '10px', background: '#000' }} />
                ) : (
                  <img src={detailMediaUrl} alt={detailPost.title} style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '10px' }} />
                )
              )}

              <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
                <p style={{ fontSize: '13px', color: '#1E293B', margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                  {detailPost.content}
                </p>
              </div>

              <form onSubmit={handleQuickReschedule} style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap', padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E8ECF5' }}>
                <div style={{ flex: 1, minWidth: '140px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Scheduled Date</label>
                  <input type="date" className="input-field" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} disabled={detailPost.status === 'PUBLISHED'} required />
                </div>
                <div style={{ flex: 1, minWidth: '110px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Scheduled Time</label>
                  <input type="time" className="input-field" value={rescheduleTime} onChange={(e) => setRescheduleTime(e.target.value)} disabled={detailPost.status === 'PUBLISHED'} required />
                </div>
                {detailPost.status !== 'PUBLISHED' && (
                  <button type="submit" className="btn btn-sm btn-outline" disabled={isRescheduling}>
                    <Clock size={12} />
                    <span>{isRescheduling ? 'Saving...' : 'Reschedule'}</span>
                  </button>
                )}
              </form>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E8ECF5', paddingTop: '14px', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  style={{ color: '#E11D48', borderColor: '#FEECEB' }}
                  onClick={() => {
                    const target = { id: detailPost.id, title: detailPost.title };
                    setDetailPost(null);
                    setDeleteConfirmPost(target);
                  }}
                >
                  <Trash2 size={13} /> Delete Post
                </button>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => setDetailPost(null)}>
                    Close
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const target = detailPost;
                      setDetailPost(null);
                      handleOpenEditPost(target);
                    }}
                  >
                    <Edit3 size={13} /> Open in Composer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Social Campaign Modal */}
      {isCampaignModalOpen && (
        <div className="dashboard-modal-backdrop" onClick={() => setIsCampaignModalOpen(false)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '16px', fontWeight: '800', color: '#111625' }}>
                <Sparkles size={18} color="#6E56CF" />
                <span>{editingCampaignId ? 'Edit Social Campaign' : 'Create Social Campaign'}</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setIsCampaignModalOpen(false)} aria-label="Close campaign modal">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveCampaign} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Campaign Name *</label>
                <input type="text" className="input-field" value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="e.g. Q4 Product Launch" required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Description</label>
                <textarea className="input-field" rows={2} value={campDesc} onChange={(e) => setCampDesc(e.target.value)} placeholder="Campaign goals and messaging..." />
              </div>
              <div className="form-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Campaign Objective</label>
                  <select className="input-field" value={campObjective} onChange={(e) => setCampObjective(e.target.value)}>
                    <option value="Brand Awareness">Brand Awareness</option>
                    <option value="Engagement">Engagement</option>
                    <option value="Lead Generation">Lead Generation</option>
                    <option value="Product Launch">Product Launch</option>
                    <option value="Traffic / Clicks">Traffic / Clicks</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Status</label>
                  <select className="input-field" value={campStatus} onChange={(e) => setCampStatus(e.target.value as typeof campStatus)}>
                    <option value="DRAFT">DRAFT</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="PAUSED">PAUSED</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Target Audience</label>
                <input type="text" className="input-field" value={campAudience} onChange={(e) => setCampAudience(e.target.value)} placeholder="e.g. SaaS founders, creators, marketers" />
              </div>
              <div className="form-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>Start Date</label>
                  <input type="date" className="input-field" value={campStartDate} onChange={(e) => setCampStartDate(e.target.value)} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '4px' }}>End Date</label>
                  <input type="date" className="input-field" value={campEndDate} onChange={(e) => setCampEndDate(e.target.value)} required />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>Selected Social Platforms</label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {(['instagram', 'facebook', 'linkedin', 'twitter', 'youtube', 'tiktok'] as SocialPlatform[]).map((plt) => {
                    const active = campPlatforms.includes(plt);
                    return (
                      <button
                        key={plt}
                        type="button"
                        onClick={() => {
                          setCampPlatforms((prev) =>
                            prev.includes(plt) ? (prev.length > 1 ? prev.filter((x) => x !== plt) : prev) : [...prev, plt]
                          );
                        }}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          border: active ? '2px solid #6E56CF' : '1px solid #E2E8F0',
                          background: active ? '#EFEBFC' : '#FAFBFD',
                          color: active ? '#6E56CF' : '#475569'
                        }}
                      >
                        {getPlatformLabel(plt)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #E8ECF5', paddingTop: '14px' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setIsCampaignModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={isSavingCampaign}>
                  {isSavingCampaign ? 'Saving...' : editingCampaignId ? 'Save Campaign' : 'Create Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Campaign Confirmation Modal */}
      {deleteConfirmCampaign && (
        <div className="dashboard-modal-backdrop" onClick={() => setDeleteConfirmCampaign(null)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '15px', fontWeight: '800', color: '#E11D48' }}>
                <Trash2 size={18} color="#E11D48" />
                <span>Delete Campaign</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setDeleteConfirmCampaign(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0 }}>
                Delete <strong>{deleteConfirmCampaign.name}</strong> from MySQL? Assigned posts will remain in your post library.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setDeleteConfirmCampaign(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ background: '#E11D48', borderColor: '#E11D48' }}
                  onClick={async () => {
                    const id = deleteConfirmCampaign.id;
                    setDeleteConfirmCampaign(null);
                    await handleDeleteCampaign(id);
                  }}
                >
                  Delete Campaign
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Post Confirmation Modal */}
      {deleteConfirmPost && (
        <div className="dashboard-modal-backdrop" onClick={() => setDeleteConfirmPost(null)}>
          <div className="dashboard-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title" style={{ fontSize: '15px', fontWeight: '800', color: '#E11D48' }}>
                <Trash2 size={18} color="#E11D48" />
                <span>Confirm Post Deletion</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setDeleteConfirmPost(null)} aria-label="Close delete confirmation">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ fontSize: '13px', color: '#5F6B85', margin: 0, lineHeight: 1.5 }}>
                Are you sure you want to permanently delete <strong>{deleteConfirmPost.title}</strong> from MySQL?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setDeleteConfirmPost(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  style={{ background: '#E11D48', borderColor: '#E11D48' }}
                  onClick={async () => {
                    const targetId = deleteConfirmPost.id;
                    setDeleteConfirmPost(null);
                    await handleDeletePost(targetId);
                  }}
                >
                  Delete Post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Post Approval, Comments & History Modal (Task 10) */}
      {(approvalModal || isLoadingApprovalModal) && (
        <div className="modal-backdrop" onClick={() => !isSubmittingApprovalAction && setApprovalModal(null)}>
          <div
            className="modal-content"
            style={{ maxWidth: '760px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="panel-title">
                <ShieldCheck size={18} color="#6E56CF" />
                <span>Content Approval &amp; Collaboration</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setApprovalModal(null)}>
                <X size={16} />
              </button>
            </div>

            {isLoadingApprovalModal || !approvalModal ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
                Loading approval thread &amp; history...
              </div>
            ) : (
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Post Summary */}
                <div style={{ padding: '14px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '15px', color: '#111625' }}>{approvalModal.post.title}</strong>
                    {(() => {
                      const b = getApprovalBadgeStyle(approvalModal.post.approvalStatus);
                      return (
                        <span style={{ fontSize: '11px', fontWeight: '700', padding: '4px 10px', borderRadius: '999px', background: b.bg, color: b.color }}>
                          {b.label}
                        </span>
                      );
                    })()}
                  </div>
                  <p style={{ fontSize: '13px', color: '#334155', margin: '8px 0', whiteSpace: 'pre-wrap' }}>{approvalModal.post.content}</p>
                  <div style={{ fontSize: '11.5px', color: '#64748B', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                    <span>Platforms: {approvalModal.post.platforms.map(getPlatformLabel).join(', ')}</span>
                    <span>Schedule: {approvalModal.post.scheduledDate} {approvalModal.post.scheduledTime} ({approvalModal.post.status})</span>
                    <span>Creator: {approvalModal.post.creatorName || approvalModal.post.assignedCreatorId || 'Owner'}</span>
                    <span>Reviewer: {approvalModal.post.reviewerName || 'Unassigned'}</span>
                  </div>
                </div>

                {/* Team Assignment Controls */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', padding: '12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', alignItems: 'end' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Assigned Creator</label>
                    <select
                      className="input-field"
                      value={modalAssignCreatorId}
                      onChange={(e) => setModalAssignCreatorId(e.target.value)}
                      style={{ padding: '6px 10px', fontSize: '12px' }}
                    >
                      <option value="">Select Creator...</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.teamRole})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Assigned Reviewer</label>
                    <select
                      className="input-field"
                      value={modalAssignReviewerId}
                      onChange={(e) => setModalAssignReviewerId(e.target.value)}
                      style={{ padding: '6px 10px', fontSize: '12px' }}
                    >
                      <option value="">Select Reviewer...</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.teamRole})</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    disabled={isSubmittingApprovalAction}
                    onClick={handleAssignPostTeam}
                  >
                    Save Team Assignment
                  </button>
                </div>

                {/* Review / Submit Action Box */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>
                    Reviewer Feedback / Collaboration Comment
                  </label>
                  <textarea
                    className="input-field"
                    rows={3}
                    placeholder="Add feedback, approval notes, or requested changes..."
                    value={reviewCommentText}
                    onChange={(e) => setReviewCommentText(e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <button type="button" className="btn btn-sm btn-outline" disabled={!reviewCommentText.trim() || isSubmittingApprovalAction} onClick={handleAddApprovalComment}>
                      <MessageCircle size={13} /> Add Comment Only
                    </button>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {['DRAFT', 'CHANGES_REQUESTED', 'REJECTED'].includes(approvalModal.post.approvalStatus || 'DRAFT') && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={isSubmittingApprovalAction}
                          onClick={() => handleSubmitForApproval(approvalModal.post.id, modalAssignReviewerId || null, reviewCommentText)}
                        >
                          <Send size={13} /> {approvalModal.post.approvalStatus === 'DRAFT' ? 'Submit for Approval' : 'Resubmit for Approval'}
                        </button>
                      )}
                      {approvalModal.post.approvalStatus === 'PENDING_APPROVAL' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            style={{ background: '#16A34A', borderColor: '#16A34A' }}
                            disabled={isSubmittingApprovalAction}
                            onClick={() => handleReviewDecision('APPROVED')}
                          >
                            <Check size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            style={{ color: '#C2410C', borderColor: '#FDBA74' }}
                            disabled={isSubmittingApprovalAction}
                            onClick={() => handleReviewDecision('CHANGES_REQUESTED')}
                          >
                            Request Changes
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            style={{ color: '#BE123C', borderColor: '#FDA4AF' }}
                            disabled={isSubmittingApprovalAction}
                            onClick={() => handleReviewDecision('REJECTED')}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Comments & Approval History Split */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#111625', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <MessageCircle size={14} color="#6E56CF" /> Comments ({approvalModal.comments.length})
                    </div>
                    {approvalModal.comments.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#64748B' }}>No comments yet.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                        {approvalModal.comments.map((c) => (
                          <div key={c.id} style={{ padding: '8px 10px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748B', marginBottom: '3px' }}>
                              <strong>{c.user_name || c.user_id} ({c.user_role})</strong>
                              <span>{new Date(c.created_at).toLocaleString()}</span>
                            </div>
                            <div style={{ fontSize: '12.5px', color: '#1E293B' }}>{c.comment}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#111625', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <History size={14} color="#6E56CF" /> Approval History ({approvalModal.history.length})
                    </div>
                    {approvalModal.history.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#64748B' }}>No approval actions recorded yet.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                        {approvalModal.history.map((h) => (
                          <div key={h.id} style={{ padding: '8px 10px', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '11.5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                              <strong style={{ color: '#111625' }}>{h.action}</strong>
                              <span>{new Date(h.created_at).toLocaleString()}</span>
                            </div>
                            <div style={{ color: '#475569', marginTop: '2px' }}>
                              By {h.actor_name || h.actor_id} ({h.actor_role})
                              {h.from_status && h.to_status && h.from_status !== h.to_status ? ` • ${h.from_status} → ${h.to_status}` : ''}
                            </div>
                            {h.comment && <div style={{ color: '#334155', marginTop: '3px', fontStyle: 'italic' }}>"{h.comment}"</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Reschedule Post Modal (Task 11) */}
      {rescheduleModal && (
        <div className="modal-backdrop" onClick={() => !isSavingReschedule && setRescheduleModal(null)}>
          <div className="modal-content" style={{ maxWidth: '440px', width: '92%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="panel-title">
                <Clock size={18} color="#6E56CF" />
                <span>Reschedule Post</span>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setRescheduleModal(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13px', fontWeight: '700', color: '#111625' }}>{rescheduleModal.title}</div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>New Date</label>
                <input
                  type="date"
                  className="input-field"
                  required
                  value={rescheduleModal.scheduledDate}
                  onChange={(e) => setRescheduleModal((p) => p ? { ...p, scheduledDate: e.target.value } : null)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>New Time</label>
                <input
                  type="time"
                  className="input-field"
                  required
                  value={rescheduleModal.scheduledTime}
                  onChange={(e) => setRescheduleModal((p) => p ? { ...p, scheduledTime: e.target.value } : null)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Timezone</label>
                <select
                  className="input-field"
                  value={rescheduleModal.timezone}
                  onChange={(e) => setRescheduleModal((p) => p ? { ...p, timezone: e.target.value } : null)}
                >
                  <option value="UTC">UTC</option>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="America/New_York">America/New_York (EST/EDT)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setRescheduleModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={isSavingReschedule}>
                  {isSavingReschedule ? 'Rescheduling...' : 'Save New Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialSchedulerPage;
