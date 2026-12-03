import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  ShieldAlert,
  TrendingUp,
  Users,
  Megaphone,
  Briefcase,
  Share2,
  SearchCheck,
  Sparkles,
  Package,
  Clock,
  CreditCard,
  CheckCircle2,
  Info,
  Award,
  Zap,
  Bookmark,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient, NotificationApiItem } from '../../services/apiClient';
import './NotificationBell.css';

export type NotificationItem = NotificationApiItem;

const getRoleBadgeMeta = (role?: string, pathname: string = '') => {
  if (role === 'SUPER_ADMIN' || pathname.startsWith('/super-admin')) {
    return { label: 'Super Admin Alerts', badgeColor: '#8B5CF6', badgeBg: '#F3F0FF' };
  }
  if (role === 'ADMIN' || pathname.startsWith('/admin')) {
    return { label: 'Operations Hub Alerts', badgeColor: '#635BFF', badgeBg: '#EEF2FF' };
  }
  if (pathname.startsWith('/business')) {
    return { label: 'Business & CRM Alerts', badgeColor: '#10B981', badgeBg: '#ECFDF5' };
  }
  return { label: 'Workspace Alerts', badgeColor: '#0EA5E9', badgeBg: '#F0F9FF' };
};

const renderNotificationIcon = (iconType?: string, category?: string) => {
  switch (iconType) {
    case 'security':
      return <ShieldAlert size={16} color="#EF4444" />;
    case 'revenue':
    case 'earnings':
      return <TrendingUp size={16} color="#10B981" />;
    case 'telemetry':
      return <Zap size={16} color="#8B5CF6" />;
    case 'audit':
      return <Clock size={16} color="#6366F1" />;
    case 'user':
    case 'team':
      return <Users size={16} color="#3B82F6" />;
    case 'review':
    case 'creator':
      return <Award size={16} color="#EC4899" />;
    case 'support':
      return <Info size={16} color="#F59E0B" />;
    case 'warehouse':
    case 'storage':
    case 'collections':
      return <Package size={16} color="#D97706" />;
    case 'ads':
      return <Megaphone size={16} color="#A855F7" />;
    case 'crm':
      return <Briefcase size={16} color="#059669" />;
    case 'social':
    case 'queue':
      return <Share2 size={16} color="#6E56CF" />;
    case 'seo':
      return <SearchCheck size={16} color="#7C3AED" />;
    case 'chat':
      return <Sparkles size={16} color="#0EA5E9" />;
    case 'library':
      return <Bookmark size={16} color="#6366F1" />;
    case 'billing':
    case 'usage':
      return <CreditCard size={16} color="#0284C7" />;
    default:
      return <Bell size={16} color="#6E56CF" />;
  }
};

export const NotificationBell: React.FC = () => {
  const { user, showToast } = useApp();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const contextMeta = useMemo(() => {
    return getRoleBadgeMeta(user?.role, location.pathname);
  }, [user?.role, location.pathname]);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setError(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.getNotifications();
      setNotifications(res.notifications);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load notifications.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, location.pathname]);

  useEffect(() => {
    if (isOpen && user) {
      fetchNotifications();
    }
  }, [isOpen, user, fetchNotifications]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, filter]);

  const handleMarkRead = async (id: string, isCurrentlyRead: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || isCurrentlyRead) return;
    try {
      await apiClient.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to mark notification read', 'error');
    }
  };

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await apiClient.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to mark all notifications read', 'error');
    }
  };

  const handleDeleteItem = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await apiClient.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to dismiss notification', 'error');
    }
  };

  const handleClearAll = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await apiClient.clearAllNotifications();
      await fetchNotifications();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to clear notifications', 'error');
    }
  };

  return (
    <div className="notification-bell-container" ref={containerRef} style={{ position: 'relative' }}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        className={`notification-bell-btn ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="View notifications"
        title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
      >
        <Bell size={18} className="bell-icon" />
        {unreadCount > 0 && (
          <span className="notification-badge-counter" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="notification-dropdown-backdrop"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div className="notification-dropdown-panel" role="dialog" aria-label="Notifications panel">
            {/* Header */}
            <div className="notification-panel-header">
              <div className="notification-header-title-row">
                <div className="notification-title-group">
                  <span className="notification-main-title">Notifications</span>
                  <span
                    className="notification-context-pill"
                    style={{
                      color: contextMeta.badgeColor,
                      backgroundColor: contextMeta.badgeBg,
                      borderColor: `${contextMeta.badgeColor}33`
                    }}
                  >
                    {contextMeta.label}
                  </span>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="notification-action-btn"
                    onClick={handleMarkAllRead}
                    title="Mark all as read"
                  >
                    <CheckCheck size={14} />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {/* Filter Tabs */}
              <div className="notification-filter-tabs">
                <button
                  type="button"
                  className={`notif-filter-tab ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  All ({notifications.length})
                </button>
                <button
                  type="button"
                  className={`notif-filter-tab ${filter === 'unread' ? 'active' : ''}`}
                  onClick={() => setFilter('unread')}
                >
                  Unread ({unreadCount})
                </button>
              </div>
            </div>

            {/* Notification List */}
            <div className="notification-list-body">
              {!user ? (
                <div className="notification-empty-state">
                  <div className="empty-icon-wrap">
                    <Bell size={24} color="#64748B" />
                  </div>
                  <div className="empty-title">Sign in required</div>
                  <div className="empty-desc">
                    Sign in to view your persisted workspace notifications.
                  </div>
                </div>
              ) : isLoading && notifications.length === 0 ? (
                <div className="notification-empty-state">
                  <div className="empty-title">Loading notifications...</div>
                </div>
              ) : error ? (
                <div className="notification-empty-state">
                  <div className="empty-icon-wrap">
                    <AlertTriangle size={24} color="#EF4444" />
                  </div>
                  <div className="empty-title">Unable to load notifications</div>
                  <div className="empty-desc">{error}</div>
                  <button
                    type="button"
                    className="notification-action-btn"
                    style={{ marginTop: '10px' }}
                    onClick={fetchNotifications}
                  >
                    Retry
                  </button>
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="notification-empty-state">
                  <div className="empty-icon-wrap">
                    <CheckCircle2 size={24} color="#10B981" />
                  </div>
                  <div className="empty-title">All caught up!</div>
                  <div className="empty-desc">
                    {filter === 'unread'
                      ? 'No unread notifications right now.'
                      : 'No notifications at this time.'}
                  </div>
                </div>
              ) : (
                filteredNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`notification-item ${notif.isRead ? 'read' : 'unread'}`}
                    onClick={(e) => handleMarkRead(notif.id, notif.isRead, e)}
                  >
                    <div className="notification-item-icon-box">
                      {renderNotificationIcon(notif.iconType, notif.category)}
                    </div>

                    <div className="notification-item-content">
                      <div className="notification-item-top">
                        <span className="notif-category-tag">{notif.category}</span>
                        <span className="notif-timestamp">{notif.time}</span>
                      </div>

                      <div className="notif-title">{notif.title}</div>
                      <div className="notif-message">{notif.message}</div>
                    </div>

                    <div className="notification-item-actions">
                      {!notif.isRead && (
                        <div className="unread-dot" title="Unread" />
                      )}
                      <button
                        type="button"
                        className="notif-item-delete-btn"
                        onClick={(e) => handleDeleteItem(notif.id, e)}
                        title="Dismiss notification"
                        aria-label="Dismiss"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="notification-panel-footer">
                <span className="notif-footer-stats">
                  {unreadCount} unread • {notifications.length} total
                </span>
                <button
                  type="button"
                  className="notif-clear-all-btn"
                  onClick={handleClearAll}
                >
                  <Trash2 size={13} />
                  <span>Clear All</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
