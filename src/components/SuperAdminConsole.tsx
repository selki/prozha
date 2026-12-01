import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  ExternalLink,
  Megaphone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate, formatToman } from '../lib/format';
import {
  ADMIN_MANAGED_COLLECTIONS,
  adminDeleteDocument,
  adminFetchAllAdCampaigns,
  adminFetchAllConsultations,
  adminFetchAllMondayDeals,
  adminFetchAllUsers,
  adminInspectDatabase,
  adminUpdateAdStatus,
  adminUpdateConsultationStatus,
  adminUpdateUserKycStatus,
  toggleMondayDealPublished,
  type AdminCollectionSnapshot,
} from '../services/phase2';
import {
  ACCOUNT_ROLE_LABELS,
  AD_PLACEMENT_LABELS,
  AD_STATUS_LABELS,
  CATEGORY_MAP,
  CONSULTATION_STATUS_LABELS,
  IDENTITY_STATUS_LABELS,
  type AdCampaignItem,
  type AdCampaignStatus,
  type ConsultationRequestItem,
  type IdentityVerificationStatus,
  type MondayDealItem,
  type UserProfile,
} from '../types';

type AdminSubTab = 'overview' | 'users' | 'ads' | 'market' | 'database';

interface SuperAdminConsoleProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onOpenArticleManager?: () => void;
}

function serializeForExport(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (Array.isArray(value)) return value.map(serializeForExport);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeForExport(v);
    }
    return out;
  }
  return value;
}

function triggerJsonDownload(filename: string, data: unknown): void {
  const json = JSON.stringify(serializeForExport(data), null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SuperAdminConsole({
  onNotify,
  onOpenArticleManager,
}: SuperAdminConsoleProps) {
  const { isAdmin, projects, shopPackages, adminArticles } = useMarketplace();

  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [loading, setLoading] = useState(false);

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allAds, setAllAds] = useState<AdCampaignItem[]>([]);
  const [allDeals, setAllDeals] = useState<MondayDealItem[]>([]);
  const [allConsultations, setAllConsultations] = useState<ConsultationRequestItem[]>([]);
  const [dbSnapshots, setDbSnapshots] = useState<AdminCollectionSnapshot[]>([]);

  // Search & Explorer state
  const [userSearch, setUserSearch] = useState('');
  const [selectedCollectionKey, setSelectedCollectionKey] = useState<string>('projects');
  const [dbSearch, setDbSearch] = useState('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [usersRes, adsRes, dealsRes, consultRes, dbRes] = await Promise.all([
        adminFetchAllUsers(),
        adminFetchAllAdCampaigns(),
        adminFetchAllMondayDeals(),
        adminFetchAllConsultations(),
        adminInspectDatabase(),
      ]);
      setAllUsers(usersRes);
      setAllAds(adsRes);
      setAllDeals(dealsRes);
      setAllConsultations(consultRes);
      setDbSnapshots(dbRes);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در بارگذاری داده‌های پنل مدیریت.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onNotify]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return allUsers;
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) =>
      `${u.displayName} ${u.email} ${u.city || ''} ${u.companyName || ''}`.toLowerCase().includes(q),
    );
  }, [allUsers, userSearch]);

  const activeCollection = useMemo(
    () => dbSnapshots.find((c) => c.key === selectedCollectionKey) || dbSnapshots[0] || null,
    [dbSnapshots, selectedCollectionKey],
  );

  const filteredDocs = useMemo(() => {
    if (!activeCollection) return [];
    if (!dbSearch.trim()) return activeCollection.docs;
    const q = dbSearch.trim().toLowerCase();
    return activeCollection.docs.filter((d) => JSON.stringify(d).toLowerCase().includes(q));
  }, [activeCollection, dbSearch]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">دسترسی محدود به مدیر ارشد سیستم</h2>
        <p className="text-xs text-slate-600">
          این پنل فقط برای حساب مدیریت تاییدشده پروژه‌لینکس فعال است.
        </p>
      </div>
    );
  }

  const totalDbRecords = dbSnapshots.reduce((sum, s) => sum + s.count, 0);
  const verifiedUsersCount = allUsers.filter((u) => u.identityStatus === 'verified').length;
  const pendingAdsCount = allAds.filter((a) => a.status === 'pending_review').length;
  const pendingConsultsCount = allConsultations.filter((c) => c.status === 'pending').length;

  const handleKycChange = async (userId: string, status: IdentityVerificationStatus) => {
    setBusyActionId(`kyc_${userId}`);
    try {
      await adminUpdateUserKycStatus(userId, status);
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === userId ? { ...u, identityStatus: status } : u)),
      );
      onNotify(`وضعیت احراز هویت کاربر به «${IDENTITY_STATUS_LABELS[status]}» تغییر یافت.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت احراز هویت.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdStatusChange = async (adId: string, status: AdCampaignStatus) => {
    setBusyActionId(`ad_${adId}`);
    try {
      await adminUpdateAdStatus(adId, status);
      setAllAds((prev) => prev.map((a) => (a.id === adId ? { ...a, status } : a)));
      onNotify(`وضعیت کمپین تبلیغاتی به «${AD_STATUS_LABELS[status]}» تغییر یافت.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی تبلیغ.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleToggleDeal = async (deal: MondayDealItem) => {
    setBusyActionId(`deal_${deal.id}`);
    try {
      const next = !deal.isPublished;
      await toggleMondayDealPublished(deal.id, next);
      setAllDeals((prev) =>
        prev.map((d) => (d.id === deal.id ? { ...d, isPublished: next } : d)),
      );
      onNotify(next ? 'پیشنهاد دوشنبه‌بازار فعال شد.' : 'پیشنهاد دوشنبه‌بازار مخفی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت پیشنهاد.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleConsultStatusChange = async (
    reqId: string,
    status: 'pending' | 'contacted' | 'scheduled',
  ) => {
    setBusyActionId(`consult_${reqId}`);
    try {
      await adminUpdateConsultationStatus(reqId, status);
      setAllConsultations((prev) =>
        prev.map((c) => (c.id === reqId ? { ...c, status } : c)),
      );
      onNotify(`وضعیت درخواست مشاوره به «${CONSULTATION_STATUS_LABELS[status]}» ثبت شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی مشاوره.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteDbDoc = async (colKey: string, docId: string) => {
    setBusyActionId(`del_${colKey}_${docId}`);
    try {
      await adminDeleteDocument(colKey, docId);
      setDbSnapshots((prev) =>
        prev.map((col) =>
          col.key === colKey
            ? {
                ...col,
                count: Math.max(0, col.count - 1),
                docs: col.docs.filter((d) => String(d.id) !== docId),
              }
            : col,
        ),
      );
      setPendingDeleteKey(null);
      onNotify(`رکورد ${docId} از کالکشن ${colKey} حذف شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف رکورد دیتابیس.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Top Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>کنسول مدیریت ارشد و راهبری پایگاه داده پروژه‌لینکس</span>
          </div>
          <h2 className="text-xl font-bold">مدیریت یکپارچه کاربران، تبلیغات، دوشنبه‌بازار و Firestore</h2>
          <p className="text-xs text-slate-300">
            نظارت لحظه‌ای بر ۱۴ کالکشن پایگاه داده، تایید کمپین‌های تبلیغاتی مشتریان، مدیریت شاهکار و پشتیبان‌گیری JSON
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenArticleManager && (
            <button
              type="button"
              onClick={onOpenArticleManager}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg transition-colors cursor-pointer"
            >
              مدیریت مقالات ({formatNumber(adminArticles.length)})
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAllAdminData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>به‌روزرسانی داده‌ها</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
        {[
          { id: 'overview', label: 'داشبورد کلان' },
          { id: 'users', label: `کاربران و شاهکار (${formatNumber(allUsers.length)})` },
          {
            id: 'ads',
            label: `تبلیغات مشتریان (${formatNumber(allAds.length)})${pendingAdsCount > 0 ? ` · ${formatNumber(pendingAdsCount)} جدید` : ''}`,
          },
          {
            id: 'market',
            label: `دوشنبه‌بازار و مشاوره (${formatNumber(allDeals.length + allConsultations.length)})`,
          },
          { id: 'database', label: `مدیریت دیتابیس (${formatNumber(totalDbRecords)} رکورد)` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id as AdminSubTab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Sub-Tab 1: Executive Overview */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-700" />
                <span>کل کاربران ثبت‌شده</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatNumber(allUsers.length)}
              </div>
              <div className="text-xs text-emerald-700 font-medium tabular-nums">
                {formatNumber(verifiedUsersCount)} کاربر تاییدشده با شاهکار
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                <span>کمپین‌های تبلیغاتی</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatNumber(allAds.length)}
              </div>
              <div className="text-xs text-amber-700 font-medium tabular-nums">
                {formatNumber(pendingAdsCount)} کمپین در صف تایید
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-700" />
                <span>پروژه‌ها و شاپ</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatNumber(projects.length + shopPackages.length)}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                {formatNumber(projects.length)} پروژه · {formatNumber(shopPackages.length)} بسته شاپ
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-slate-700" />
                <span>کل رکوردهای Firestore</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatNumber(totalDbRecords)}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                در {formatNumber(ADMIN_MANAGED_COLLECTIONS.length)} کالکشن فعال
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">اقدامات فوری مدیریت</h3>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
                  <span className="text-slate-700">
                    کمپین‌های تبلیغاتی در انتظار بررسی: <strong className="tabular-nums">{formatNumber(pendingAdsCount)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('ads')}
                    className="font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    بررسی و تایید
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-700">
                    درخواست‌های مشاوره بی‌پاسخ: <strong className="tabular-nums">{formatNumber(pendingConsultsCount)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('market')}
                    className="font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    مشاهده صف مشاوره
                  </button>
                </div>
                <div className="py-3 last:pb-0 flex items-center justify-between gap-3">
                  <span className="text-slate-700">
                    پشتیبان‌گیری کامل از تمام کالکشن‌های پایگاه داده (JSON)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerJsonDownload(
                        `prozhalinx-full-backup-${new Date().toISOString().slice(0, 10)}.json`,
                        dbSnapshots,
                      );
                      onNotify('فایل پشتیبان کامل پایگاه داده دانلود شد.');
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>دانلود بکاپ کامل</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">وضعیت کالکشن‌های اصلی پایگاه داده</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {dbSnapshots.slice(0, 8).map((snap) => (
                  <button
                    key={snap.key}
                    type="button"
                    onClick={() => {
                      setSelectedCollectionKey(snap.key);
                      setSubTab('database');
                    }}
                    className="p-3 border border-slate-200 hover:border-blue-300 rounded-lg flex items-center justify-between gap-2 text-right transition-colors cursor-pointer"
                  >
                    <span className="text-slate-700 truncate">{snap.key}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatNumber(snap.count)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Users & Shahkar KYC Management */}
      {subTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              فهرست کاربران و مدیریت وضعیت احراز هویت شاهکار
            </h3>
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="جستجوی نام، ایمیل یا شهر..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">کاربری یافت نشد.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredUsers.map((u) => (
                <div
                  key={u.uid}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{u.displayName}</span>
                      <span className="text-xs text-slate-500 font-mono" dir="ltr">
                        {u.email}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span>{u.accountRole ? ACCOUNT_ROLE_LABELS[u.accountRole] : 'نقش عمومی'}</span>
                      <span aria-hidden="true">·</span>
                      <span>کیف پول: {formatToman(u.walletBalance || 0)}</span>
                      {u.maskedMobile && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr">موبایل: {u.maskedMobile}</span>
                        </>
                      )}
                      {u.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{u.city}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold ml-2 ${
                        u.identityStatus === 'verified'
                          ? 'text-emerald-700'
                          : u.identityStatus === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {IDENTITY_STATUS_LABELS[u.identityStatus || 'unverified']}
                    </span>
                    <select
                      aria-label={`تغییر وضعیت احراز هویت ${u.displayName}`}
                      disabled={busyActionId === `kyc_${u.uid}`}
                      value={u.identityStatus || 'unverified'}
                      onChange={(e) =>
                        void handleKycChange(u.uid, e.target.value as IdentityVerificationStatus)
                      }
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      <option value="unverified">احراز نشده</option>
                      <option value="pending">در حال بررسی</option>
                      <option value="verified">تایید شاهکار</option>
                      <option value="rejected">رد شده</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 3: Customer Ad Campaigns Moderation */}
      {subTab === 'ads' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              مدیریت و تایید کمپین‌های تبلیغاتی مشتریان ({formatNumber(allAds.length)})
            </h3>
            <span className="text-xs text-slate-500">
              کمپین‌های «فعال» بلافاصله در صفحه اصلی نمایش داده می‌شوند
            </span>
          </div>

          {allAds.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              هنوز کمپین تبلیغاتی در پایگاه داده ثبت نشده است.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {allAds.map((ad) => (
                <div
                  key={ad.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-900">{ad.brandName}</span>
                      <span aria-hidden="true">·</span>
                      <span>ثبت‌کننده: {ad.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{AD_PLACEMENT_LABELS[ad.placement]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">بودجه: {formatToman(ad.budgetToman)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatNumber(ad.clicksCount || 0)} کلیک</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{ad.title}</div>
                    <p className="text-xs text-slate-600">{ad.description}</p>
                    {/^https:\/\//i.test(ad.targetUrl) && (
                      <a
                        href={ad.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline font-mono"
                        dir="ltr"
                      >
                        <span>{ad.targetUrl}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold ml-2 ${
                        ad.status === 'active'
                          ? 'text-emerald-700'
                          : ad.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {AD_STATUS_LABELS[ad.status]}
                    </span>
                    <button
                      type="button"
                      disabled={busyActionId === `ad_${ad.id}` || ad.status === 'active'}
                      onClick={() => void handleAdStatusChange(ad.id, 'active')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-lg cursor-pointer"
                    >
                      تایید و انتشار
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `ad_${ad.id}` || ad.status === 'paused'}
                      onClick={() => void handleAdStatusChange(ad.id, 'paused')}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
                    >
                      توقف
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `ad_${ad.id}` || ad.status === 'rejected'}
                      onClick={() => void handleAdStatusChange(ad.id, 'rejected')}
                      className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 disabled:opacity-40 rounded-lg cursor-pointer"
                    >
                      رد
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 4: Monday Market Deals & Consultation Requests */}
      {subTab === 'market' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Monday Deals Moderation */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                مدیریت پیشنهادهای دوشنبه‌بازار ({formatNumber(allDeals.length)})
              </h3>
            </div>
            {allDeals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                پیشنهادی در پایگاه داده ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {allDeals.map((deal) => (
                  <div key={deal.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-slate-500">
                        {CATEGORY_MAP[deal.category]?.shortLabel} · {deal.sellerName} ·{' '}
                        <span className="tabular-nums">{formatNumber(deal.discountPercent)}٪ تخفیف</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 truncate">{deal.title}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatToman(deal.dealPrice)} · رزرو {formatNumber(deal.claimedCount)} از{' '}
                        {formatNumber(deal.quotaLimit)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyActionId === `deal_${deal.id}`}
                      onClick={() => void handleToggleDeal(deal)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                        deal.isPublished
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {deal.isPublished ? 'منتشرشده' : 'مخفی'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Consultation Requests Moderation */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                صف درخواست‌های مشاوره کارفرمایان ({formatNumber(allConsultations.length)})
              </h3>
            </div>
            {allConsultations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                درخواست مشاوره‌ای ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {allConsultations.map((req) => (
                  <div key={req.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900">{req.fullName}</div>
                        <div className="text-[11px] text-slate-500">
                          <span dir="ltr">{req.contactPhone}</span> ·{' '}
                          {CATEGORY_MAP[req.category]?.shortLabel} · {formatRelativeDate(req.createdAt)}
                        </div>
                      </div>
                      <select
                        aria-label={`وضعیت مشاوره ${req.fullName}`}
                        disabled={busyActionId === `consult_${req.id}`}
                        value={req.status}
                        onChange={(e) =>
                          void handleConsultStatusChange(
                            req.id,
                            e.target.value as 'pending' | 'contacted' | 'scheduled',
                          )
                        }
                        className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="pending">در انتظار تماس</option>
                        <option value="contacted">تماس گرفته شد</option>
                        <option value="scheduled">جلسه تنظیم شد</option>
                      </select>
                    </div>
                    {req.notes && <p className="text-xs text-slate-600">{req.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 5: 14-Collection Live Firestore Database Explorer */}
      {subTab === 'database' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Collections Sidebar */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>کالکشن‌های Firestore ({formatNumber(ADMIN_MANAGED_COLLECTIONS.length)})</span>
              <span className="tabular-nums">{formatNumber(totalDbRecords)} رکورد</span>
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
              {dbSnapshots.map((col) => {
                const isSelected = col.key === activeCollection?.key;
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => {
                      setSelectedCollectionKey(col.key);
                      setExpandedDocId(null);
                      setPendingDeleteKey(null);
                    }}
                    className={`w-full px-4 py-3 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/80 text-blue-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{col.label}</div>
                      <div className="text-[10px] text-slate-400">
                        {col.deletable ? 'قابل پاک‌سازی مدیریتی' : 'محافظت‌شده (مالی/حساب)'}
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums shrink-0">
                      {formatNumber(col.count)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Documents Inspector Table */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {activeCollection && (
              <>
                <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{activeCollection.label}</h3>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      نمایش {formatNumber(filteredDocs.length)} از {formatNumber(activeCollection.count)} سند
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={dbSearch}
                        onChange={(e) => setDbSearch(e.target.value)}
                        placeholder="فیلتر در اسناد..."
                        className="pr-8 pl-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerJsonDownload(
                          `prozhalinx-${activeCollection.key}-${new Date().toISOString().slice(0, 10)}.json`,
                          activeCollection.docs,
                        );
                        onNotify(`فایل JSON کالکشن ${activeCollection.key} دانلود شد.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>خروجی JSON</span>
                    </button>
                  </div>
                </div>

                {filteredDocs.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    سندی در این کالکشن با فیلتر فعلی یافت نشد.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
                    {filteredDocs.map((docItem) => {
                      const docId = String(docItem.id || '');
                      const summaryTitle = String(
                        docItem.title ||
                          docItem.displayName ||
                          docItem.fullName ||
                          docItem.brandName ||
                          docItem.projectTitle ||
                          docItem.packageTitle ||
                          docId,
                      );
                      const statusText = docItem.status ? String(docItem.status) : '';
                      const isExpanded = expandedDocId === docId;
                      const delKey = `${activeCollection.key}__${docId}`;

                      return (
                        <div key={docId} className="p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {summaryTitle}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                                <span dir="ltr">{docId}</span>
                                {statusText && (
                                  <>
                                    <span>·</span>
                                    <span>{statusText}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setExpandedDocId(isExpanded ? null : docId)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                              >
                                {isExpanded ? 'بستن JSON' : 'مشاهده JSON'}
                              </button>

                              {activeCollection.deletable && (
                                pendingDeleteKey === delKey ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyActionId === `del_${activeCollection.key}_${docId}`}
                                      onClick={() =>
                                        void handleDeleteDbDoc(activeCollection.key, docId)
                                      }
                                      className="px-2.5 py-1 text-[11px] font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                                    >
                                      تایید حذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteKey(null)}
                                      className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      لغو
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`حذف سند ${docId}`}
                                    onClick={() => setPendingDeleteKey(delKey)}
                                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <pre
                              dir="ltr"
                              className="p-3 bg-slate-950 text-slate-100 rounded-lg text-[11px] overflow-x-auto leading-5"
                            >
                              {JSON.stringify(serializeForExport(docItem), null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
