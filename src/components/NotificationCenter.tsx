import { useMemo, useState } from 'react';
import type { Timestamp } from 'firebase/firestore';
import {
  Bell,
  Briefcase,
  Check,
  CheckCheck,
  ExternalLink,
  Megaphone,
  Trash2,
  Video,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate } from '../lib/format';
import {
  deleteUserNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications';
import {
  ANNOUNCEMENT_AUDIENCE_LABELS,
  ANNOUNCEMENT_PRIORITY_LABELS,
  NOTIFICATION_CATEGORY_LABELS,
  type AdminAnnouncementItem,
  type AppView,
  type NotificationCategory,
  type UserNotificationItem,
} from '../types';
import type { WorkspaceTab } from './WorkspaceView';

interface NotificationCenterProps {
  onNavigate: (view: AppView) => void;
  onSelectWorkspaceTab: (tab: WorkspaceTab) => void;
  onOpenProjectById?: (projectId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type FilterKey = 'all' | 'unread' | NotificationCategory;

function getMillis(ts?: { toMillis?: () => number } | null): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

interface UnifiedNotificationRow {
  kind: 'personal' | 'announcement';
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  senderName: string;
  isUnread: boolean;
  createdAt?: Timestamp | null;
  personal?: UserNotificationItem;
  announcement?: AdminAnnouncementItem;
}

export function NotificationCenter({
  onNavigate,
  onSelectWorkspaceTab,
  onOpenProjectById,
  onNotify,
}: NotificationCenterProps) {
  const {
    user,
    notifications,
    announcements,
    seenAnnouncementIds,
    markAnnouncementSeen,
    markAllAnnouncementsSeen,
    unreadNotificationsCount,
  } = useMarketplace();

  const [filter, setFilter] = useState<FilterKey>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const unifiedItems = useMemo<UnifiedNotificationRow[]>(() => {
    const personalRows: UnifiedNotificationRow[] = notifications.map((n) => ({
      kind: 'personal',
      id: `p_${n.id}`,
      category: n.category,
      title: n.title,
      body: n.body,
      senderName: n.senderName || 'سامانه پروژه‌لینکس',
      isUnread: !n.isRead,
      createdAt: n.createdAt,
      personal: n,
    }));

    const announcementRows: UnifiedNotificationRow[] = announcements.map((a) => ({
      kind: 'announcement',
      id: `a_${a.id}`,
      category: 'admin_announcement',
      title: a.title,
      body: a.body,
      senderName: a.authorName || 'مدیریت پروژه‌لینکس',
      isUnread: !seenAnnouncementIds.has(a.id),
      createdAt: a.createdAt,
      announcement: a,
    }));

    return [...personalRows, ...announcementRows].sort(
      (x, y) => getMillis(y.createdAt) - getMillis(x.createdAt),
    );
  }, [notifications, announcements, seenAnnouncementIds]);

  const counts = useMemo(() => {
    let projectStatus = 0;
    let conferenceMessage = 0;
    let adminAnnouncement = 0;
    let unread = 0;
    for (const item of unifiedItems) {
      if (item.isUnread) unread += 1;
      if (item.category === 'project_status') projectStatus += 1;
      else if (item.category === 'conference_message') conferenceMessage += 1;
      else adminAnnouncement += 1;
    }
    return {
      total: unifiedItems.length,
      unread,
      projectStatus,
      conferenceMessage,
      adminAnnouncement,
    };
  }, [unifiedItems]);

  const filteredItems = useMemo(() => {
    return unifiedItems.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'unread') return item.isUnread;
      return item.category === filter;
    });
  }, [unifiedItems, filter]);

  if (!user) return null;

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const unreadPersonalIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
      if (unreadPersonalIds.length > 0) {
        await markAllNotificationsRead(user.uid, unreadPersonalIds);
      }
      markAllAnnouncementsSeen();
      onNotify('تمام اطلاع‌رسانی‌ها و اطلاعیه‌های مدیریت به‌عنوان خوانده‌شده ثبت شدند.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در به‌روزرسانی وضعیت خواندن اعلان‌ها.',
        'error',
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleTogglePersonalRead = async (item: UserNotificationItem) => {
    setBusyId(item.id);
    try {
      await markNotificationRead(user.uid, item.id, !item.isRead);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در تغییر وضعیت اعلان.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePersonal = async (item: UserNotificationItem) => {
    setBusyId(`del_${item.id}`);
    try {
      await deleteUserNotification(user.uid, item.id);
      onNotify('اعلان از لیست حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف اعلان.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenRelated = async (row: UnifiedNotificationRow) => {
    if (row.kind === 'announcement' && row.announcement) {
      markAnnouncementSeen(row.announcement.id);
      return;
    }

    const n = row.personal;
    if (!n) return;

    if (!n.isRead) {
      void markNotificationRead(user.uid, n.id, true);
    }

    if (n.targetView === 'projects' && n.refId && onOpenProjectById) {
      onOpenProjectById(n.refId);
      return;
    }

    if (n.targetView === 'workspace') {
      const validTabs: WorkspaceTab[] = [
        'notifications',
        'orders',
        'projects',
        'messages',
        'interviews',
        'packages',
        'saved',
        'resume',
        'personality',
        'ads',
        'identity',
        'profile',
        'articles',
        'admin',
      ];
      if (n.targetTab && validTabs.includes(n.targetTab as WorkspaceTab)) {
        onSelectWorkspaceTab(n.targetTab as WorkspaceTab);
        return;
      }
    }

    if (n.targetView) {
      onNavigate(n.targetView);
    }
  };

  const renderCategoryIcon = (category: NotificationCategory) => {
    if (category === 'project_status') {
      return (
        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
          <Briefcase className="w-4 h-4" />
        </div>
      );
    }
    if (category === 'conference_message') {
      return (
        <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <Video className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
        <Megaphone className="w-4 h-4" />
      </div>
    );
  };

  const getActionLabel = (n: UserNotificationItem): string => {
    if (n.category === 'conference_message' || n.targetTab === 'interviews') {
      return 'ورود به اتاق کنفرانس';
    }
    if (n.targetView === 'escrow') {
      return 'مشاهده پرداخت امن';
    }
    if (n.targetView === 'projects' || n.targetTab === 'projects') {
      return 'مشاهده پروژه';
    }
    if (n.targetTab === 'identity') {
      return 'مشاهده احراز هویت';
    }
    return 'مشاهده بخش مرتبط';
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Bell className="w-4 h-4" />
              <span>مرکز اطلاع‌رسانی آنی پنل کاربری</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              اعلان‌های زنده پروژه‌ها، اتاق کنفرانس و اطلاعیه‌های مدیریت
            </h2>
            <p className="text-xs text-slate-600">
              تمام تغییرات وضعیت قراردادها و پروژه‌ها، پیام‌های جدید اتاق کنفرانس مصاحبه و اطلاعیه‌های رسمی مدیریت به‌صورت لحظه‌ای در این بخش نمایش داده می‌شوند.
            </p>
          </div>

          <button
            type="button"
            disabled={markingAll || unreadNotificationsCount === 0}
            onClick={() => void handleMarkAllRead()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>
              {markingAll ? 'در حال ثبت...' : 'علامت‌گذاری همه به‌عنوان خوانده‌شده'}
            </span>
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
            <div className="text-[11px] font-semibold text-slate-500">اعلان‌های خوانده‌نشده</div>
            <div className="text-xl font-extrabold text-blue-700 mt-1 tabular-nums">
              {formatNumber(counts.unread)}
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">تغییر وضعیت پروژه‌ها</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {formatNumber(counts.projectStatus)}
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">پیام‌های اتاق کنفرانس</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {formatNumber(counts.conferenceMessage)}
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">اطلاعیه‌های مدیریت</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {formatNumber(counts.adminAnnouncement)}
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'all', label: `همه (${formatNumber(counts.total)})` },
            { id: 'unread', label: `خوانده‌نشده (${formatNumber(counts.unread)})` },
            {
              id: 'project_status',
              label: `وضعیت پروژه‌ها (${formatNumber(counts.projectStatus)})`,
            },
            {
              id: 'conference_message',
              label: `اتاق کنفرانس (${formatNumber(counts.conferenceMessage)})`,
            },
            {
              id: 'admin_announcement',
              label: `اطلاعیه‌های مدیریت (${formatNumber(counts.adminAnnouncement)})`,
            },
          ] as { id: FilterKey; label: string }[]
        ).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setFilter(tabItem.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === tabItem.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* Unified Real-Time Feed */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <Bell className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">
            {filter === 'unread'
              ? 'هیچ اعلان خوانده‌نشده‌ای ندارید'
              : 'هنوز اطلاع‌رسانی‌ای در این دسته‌بندی ثبت نشده است'}
          </h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            به محض ثبت پیشنهاد جدید، تغییر وضعیت پروژه یا پرداخت امن، ارسال پیام در اتاق کنفرانس مصاحبه، یا انتشار اطلاعیه جدید از سوی مدیریت، اعلان آن به‌صورت آنی در این فهرست ظاهر می‌شود.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {filteredItems.map((row) => {
            const isAnn = row.kind === 'announcement' && row.announcement;
            const priority = isAnn ? row.announcement!.priority : null;
            const personalItem = row.personal;

            return (
              <div
                key={row.id}
                className={`p-5 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-r-4 ${
                  row.isUnread
                    ? priority === 'warning'
                      ? 'bg-red-50/40 border-r-red-600'
                      : priority === 'important'
                        ? 'bg-amber-50/50 border-r-amber-600'
                        : 'bg-blue-50/35 border-r-blue-700'
                    : 'bg-white border-r-transparent hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {renderCategoryIcon(row.category)}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span
                        className={`font-bold ${
                          row.category === 'project_status'
                            ? 'text-blue-700'
                            : row.category === 'conference_message'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {NOTIFICATION_CATEGORY_LABELS[row.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>از: {row.senderName}</span>
                      {isAnn && priority && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              priority === 'warning'
                                ? 'text-red-700'
                                : priority === 'important'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            اولویت: {ANNOUNCEMENT_PRIORITY_LABELS[priority]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            مخاطب: {ANNOUNCEMENT_AUDIENCE_LABELS[row.announcement!.targetAudience]}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(row.createdAt)}</span>
                      {row.isUnread && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-blue-700">جدید</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">{row.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                      {row.body}
                    </p>
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  {personalItem ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenRelated(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 bg-white hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>{getActionLabel(personalItem)}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === personalItem.id}
                          onClick={() => void handleTogglePersonalRead(personalItem)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {personalItem.isRead ? 'علامت خوانده‌نشده' : 'خوانده شد'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `del_${personalItem.id}`}
                          onClick={() => void handleDeletePersonal(personalItem)}
                          aria-label="حذف اعلان"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    row.announcement && (
                      <button
                        type="button"
                        disabled={!row.isUnread}
                        onClick={() => markAnnouncementSeen(row.announcement!.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          row.isUnread
                            ? 'text-emerald-700 border-emerald-200 bg-white hover:bg-emerald-50 cursor-pointer'
                            : 'text-slate-400 border-slate-200 bg-slate-50 cursor-default'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{row.isUnread ? 'تایید مطالعه اطلاعیه' : 'مطالعه شده'}</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
