import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Info,
  MailOpen,
  Trash2,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { formatRelativeTime } from '../utils/dateUtils';
import { canUseBrowserNotifications, requestBrowserNotificationPermission } from '../utils/browserNotifications';

function getNotificationIcon(type?: string) {
  switch (type) {
    case 'low_stock':
    case 'critical_stock':
    case 'critical_refill':
      return { Icon: AlertTriangle, cls: 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400' };
    case 'caregiver_invite':
    case 'caregiver_accepted':
      return { Icon: UserPlus, cls: 'bg-sky-500/10 border-sky-500/20 text-sky-600 dark:text-sky-400' };
    case 'dose_reminder':
    case 'due_dose':
    case 'missed_dose':
      return { Icon: Clock, cls: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400' };
    default:
      return { Icon: Bell, cls: 'bg-teal-500/10 border-teal-500/20 text-teal-600 dark:text-teal-400' };
  }
}

export function Notifications() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'dose' | 'stock' | 'caregiver_invite' | 'account'>('all');
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    canUseBrowserNotifications() ? Notification.permission : 'unsupported'
  );

  const loadNotifications = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (typeFilter !== 'all') qs.set('type', typeFilter);
      const url = qs.toString() ? `/api/notifications?${qs.toString()}` : '/api/notifications';
      const res = await apiRequest<{ data: { notifications: any[]; unreadCount?: number } }>(url);
      setNotifications(res.data.notifications || []);
      setUnreadCount(
        res.data.unreadCount ?? (res.data.notifications || []).filter((n: any) => !n.isRead).length
      );
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      toast.error('Failed to mark notification as read.');
    }
  };

  const handleMarkUnread = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/unread`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: false } : n)));
      setUnreadCount((c) => c + 1);
    } catch {
      toast.error('Failed to mark notification as unread.');
    }
  };

  const handleDeleteOne = async (id: string) => {
    try {
      const target = notifications.find((n) => n.id === id);
      await apiRequest(`/api/notifications/${id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
      toast.success('Notification deleted');
    } catch {
      toast.error('Failed to delete notification.');
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await apiRequest('/api/notifications', { method: 'DELETE' });
      setNotifications([]);
      setUnreadCount(0);
      setClearOpen(false);
      toast.success('Notification history cleared');
    } catch {
      toast.error('Failed to clear notification history.');
    } finally {
      setClearing(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark all as read.');
    }
  };

  const handleEnableBrowserAlerts = async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserPerm(result);
    if (result === 'granted') {
      toast.success('Browser dose notifications enabled');
    } else if (result === 'denied') {
      toast.error('Browser notification permission denied in browser settings.');
    }
  };

  const visible = notifications.filter((n) => (filter === 'unread' ? !n.isRead : true));
  const localUnreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Alerts & Activity"
        title="Notifications & Reminders"
        description="Stay informed on due doses, critical stock levels, and caregiver updates."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {browserPerm !== 'granted' && browserPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className="mm-btn-secondary border-teal-500/35 text-teal-700 dark:text-teal-300 text-xs"
              >
                Enable Browser Alerts
              </button>
            )}
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllRead} className="mm-btn-primary text-xs">
                <CheckCheck className="w-4 h-4" />
                <span>Mark All Read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => setClearOpen(true)}
                className="px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        }
      />

      {/* Transparent Infrastructure Note */}
      <div className="mm-surface p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          In-app and browser notifications trigger while MediMate is open in your browser. Reliable background reminders when your device or browser tab is closed require a dedicated server-side cron scheduler and Web Push / SMS gateway.
        </p>
      </div>

      {/* Filter Tabs + Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] w-fit">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filter === 'all'
                ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filter === 'unread'
                ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Unread ({localUnreadCount})
          </button>
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          aria-label="Filter notifications by category"
          className="mm-input w-auto px-3 py-2 text-xs bg-white dark:bg-[#0D1829]"
        >
          <option value="all">All Categories</option>
          <option value="dose">Doses &amp; Missed Alerts</option>
          <option value="stock">Stock &amp; Refill Alerts</option>
          <option value="caregiver_invite">Caregiver Invitations</option>
          <option value="account">Account &amp; Restocks</option>
        </select>
      </div>

      {loading ? (
        <CardSkeleton rows={5} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'All caught up' : 'No notifications found'}
          description="Alerts for low medicine stock, upcoming or missed doses, and caregiver invitations will appear here."
        />
      ) : (
        <div className="mm-surface divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
          {visible.map((n) => {
            const { Icon, cls } = getNotificationIcon(n.type);
            return (
              <div
                key={n.id}
                className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors ${
                  !n.isRead ? 'bg-teal-50/40 dark:bg-teal-500/[0.04]' : ''
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${cls}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {n.title}
                      </h3>
                      <span className="text-xs text-slate-400">· {formatRelativeTime(n.createdAt)}</span>
                      {!n.isRead && (
                        <span className="text-[11px] font-medium text-teal-600 dark:text-teal-400">Unread</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{n.message}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead ? (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="mm-btn-secondary px-2.5 py-1 text-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark read</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMarkUnread(n.id)}
                      className="mm-btn-secondary px-2.5 py-1 text-xs"
                    >
                      <MailOpen className="w-3.5 h-3.5" />
                      <span>Mark unread</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteOne(n.id)}
                    aria-label="Delete notification"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={clearOpen}
        title="Clear Notification History"
        message="Remove all notifications from your inbox? This action cannot be undone."
        confirmLabel="Clear All"
        destructive
        loading={clearing}
        onConfirm={handleClearAll}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
}
