import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Lock,
  Megaphone,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCog,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate, formatToman } from '../lib/format';
import {
  adminFetchAllEscrows,
  adminFetchAllShopOrders,
  adminFetchAllWalletTransactions,
  adminFetchUserIdentityLogs,
  adminResolveDispute,
  adminUpdateUserRole,
  type DisputeResolutionAction,
} from '../services/admin';
import { adminFetchAllUsers, adminUpdateUserKycStatus } from '../services/phase2';
import {
  adminDeleteAnnouncement,
  adminPublishAnnouncement,
  adminToggleAnnouncementActive,
} from '../services/notifications';
import {
  ACCOUNT_ROLE_LABELS,
  ADMIN_EMAIL,
  ANNOUNCEMENT_AUDIENCE_LABELS,
  ANNOUNCEMENT_PRIORITY_LABELS,
  ESCROW_STATUS_LABELS,
  IDENTITY_STATUS_LABELS,
  TX_TYPE_LABELS,
  USER_SYSTEM_ROLE_LABELS,
  type AnnouncementAudience,
  type AnnouncementPriority,
  type AppView,
  type EscrowContractItem,
  type EscrowStatus,
  type IdentityVerificationItem,
  type IdentityVerificationStatus,
  type ShopOrderItem,
  type UserProfile,
  type UserSystemRole,
  type WalletTransactionItem,
  type WalletTxType,
} from '../types';
import { SuperAdminConsole } from './SuperAdminConsole';

type DashboardTab = 'disputes' | 'verifications' | 'financials' | 'announcements' | 'operations';
type EscrowFilter = 'disputed' | 'active' | 'all';
type KycFilter = 'all' | IdentityVerificationStatus;

interface AdminDashboardProps {
  onNavigate: (view: AppView) => void;
  onOpenArticleManager?: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  embedded?: boolean;
}

const ESCROW_BAR_COLORS: Record<EscrowStatus, string> = {
  funded: '#1d4ed8',
  delivered: '#0284c7',
  released: '#059669',
  disputed: '#dc2626',
  refunded: '#64748b',
};

function toMillis(ts?: { toMillis?: () => number } | null): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

function toShortPersianDate(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'نامشخص';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      month: '2-digit',
      day: '2-digit',
    }).format(ts.toDate());
  } catch {
    return 'نامشخص';
  }
}

function toIsoDateKey(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '0000-00-00';
  return ts.toDate().toISOString().slice(0, 10);
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminDashboard({
  onNavigate,
  onOpenArticleManager,
  onNotify,
  embedded = false,
}: AdminDashboardProps) {
  const { user, profile, authReady, isAdmin, adminAnnouncements, signInWithGoogle } = useMarketplace();

  const [activeTab, setActiveTab] = useState<DashboardTab>('disputes');
  const [loading, setLoading] = useState(false);

  // Admin Announcements composer state
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('info');
  const [annAudience, setAnnAudience] = useState<AnnouncementAudience>('all');
  const [publishingAnn, setPublishingAnn] = useState(false);

  const [escrows, setEscrows] = useState<EscrowContractItem[]>([]);
  const [shopOrders, setShopOrders] = useState<ShopOrderItem[]>([]);
  const [transactions, setTransactions] = useState<WalletTransactionItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Disputes state
  const [escrowFilter, setEscrowFilter] = useState<EscrowFilter>('disputed');
  const [disputeSearch, setDisputeSearch] = useState('');
  const [expandedEscrowId, setExpandedEscrowId] = useState<string | null>(null);
  const [verdictNotes, setVerdictNotes] = useState<Record<string, string>>({});
  const [pendingResolution, setPendingResolution] = useState<{
    escrowId: string;
    action: DisputeResolutionAction;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Verifications & Roles state
  const [kycFilter, setKycFilter] = useState<KycFilter>('all');
  const [userSearch, setUserSearch] = useState('');
  const [expandedUserLogsId, setExpandedUserLogsId] = useState<string | null>(null);
  const [userIdentityLogs, setUserIdentityLogs] = useState<
    Record<string, IdentityVerificationItem[]>
  >({});
  const [loadingLogsFor, setLoadingLogsFor] = useState<string | null>(null);

  // Financials state
  const [txTypeFilter, setTxTypeFilter] = useState<WalletTxType | 'all'>('all');
  const [txSearch, setTxSearch] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [escrowsRes, ordersRes, txRes, usersRes] = await Promise.all([
        adminFetchAllEscrows(),
        adminFetchAllShopOrders(),
        adminFetchAllWalletTransactions(),
        adminFetchAllUsers(),
      ]);
      setEscrows(escrowsRes);
      setShopOrders(ordersRes);
      setTransactions(txRes);
      setUsers(usersRes);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در بارگذاری گزارش‌های داشبورد مدیریت.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onNotify]);

  useEffect(() => {
    if (isAdmin) {
      void loadDashboardData();
    }
  }, [isAdmin, loadDashboardData]);

  const userNameMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    return map;
  }, [users]);

  // Core KPI Calculations
  const metrics = useMemo(() => {
    const disputedEscrows = escrows.filter((e) => e.status === 'disputed');
    const disputedVolume = disputedEscrows.reduce((sum, e) => sum + (e.amount || 0), 0);

    const activeLockedEscrows = escrows.filter(
      (e) => e.status === 'funded' || e.status === 'delivered' || e.status === 'disputed',
    );
    const activeLockedVolume = activeLockedEscrows.reduce((sum, e) => sum + (e.amount || 0), 0);

    const releasedEscrows = escrows.filter((e) => e.status === 'released');
    const totalGmv = escrows
      .filter((e) => e.status !== 'refunded')
      .reduce((sum, e) => sum + (e.amount || 0), 0);
    const realizedFee = releasedEscrows.reduce((sum, e) => sum + (e.platformFee || 0), 0);
    const projectedFee = activeLockedEscrows.reduce((sum, e) => sum + (e.platformFee || 0), 0);

    const totalUserWallet = users.reduce((sum, u) => sum + (u.walletBalance || 0), 0);
    const totalDeposits = transactions
      .filter((t) => t.type === 'deposit')
      .reduce((sum, t) => sum + (t.amount || 0), 0);
    const totalRefunds = transactions
      .filter((t) => t.type === 'refund')
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    const kycCounts: Record<IdentityVerificationStatus, number> = {
      verified: 0,
      pending: 0,
      rejected: 0,
      unverified: 0,
    };
    let adminCount = 0;
    for (const u of users) {
      const status: IdentityVerificationStatus = u.identityStatus || 'unverified';
      kycCounts[status] += 1;
      if (u.role === 'admin' || u.email === ADMIN_EMAIL) {
        adminCount += 1;
      }
    }

    const projectChannelVolume = escrows
      .filter((e) => e.refType === 'project' && e.status !== 'refunded')
      .reduce((sum, e) => sum + (e.amount || 0), 0);
    const shopChannelVolume = escrows
      .filter((e) => e.refType === 'shop_order' && e.status !== 'refunded')
      .reduce((sum, e) => sum + (e.amount || 0), 0);

    return {
      disputedCount: disputedEscrows.length,
      disputedVolume,
      activeLockedCount: activeLockedEscrows.length,
      activeLockedVolume,
      releasedCount: releasedEscrows.length,
      totalGmv,
      realizedFee,
      projectedFee,
      totalUserWallet,
      totalDeposits,
      totalRefunds,
      kycCounts,
      adminCount,
      projectChannelVolume,
      shopChannelVolume,
    };
  }, [escrows, transactions, users]);

  // Filtered Disputes / Escrows
  const filteredEscrows = useMemo(() => {
    const q = disputeSearch.trim().toLowerCase();
    return escrows.filter((item) => {
      if (escrowFilter === 'disputed' && item.status !== 'disputed') return false;
      if (
        escrowFilter === 'active' &&
        item.status !== 'funded' &&
        item.status !== 'delivered' &&
        item.status !== 'disputed'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.payerName.toLowerCase().includes(q) ||
        item.payeeName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.refId.toLowerCase().includes(q)
      );
    });
  }, [escrows, escrowFilter, disputeSearch]);

  // Filtered Users for Verification & Roles
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const st: IdentityVerificationStatus = u.identityStatus || 'unverified';
      if (kycFilter !== 'all' && st !== kycFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.identityTrackingCode || '').toLowerCase().includes(q)
      );
    });
  }, [users, kycFilter, userSearch]);

  // Financial Charts Data
  const dailyCashflowSeries = useMemo(() => {
    const bucket = new Map<
      string,
      {
        isoKey: string;
        label: string;
        deposit: number;
        escrow_lock: number;
        escrow_release: number;
        refund: number;
      }
    >();

    for (const tx of transactions) {
      const isoKey = toIsoDateKey(tx.createdAt);
      const existing = bucket.get(isoKey) || {
        isoKey,
        label: toShortPersianDate(tx.createdAt),
        deposit: 0,
        escrow_lock: 0,
        escrow_release: 0,
        refund: 0,
      };
      existing[tx.type] += tx.amount || 0;
      bucket.set(isoKey, existing);
    }

    return Array.from(bucket.values())
      .sort((a, b) => a.isoKey.localeCompare(b.isoKey))
      .slice(-10);
  }, [transactions]);

  const escrowStatusBreakdown = useMemo(() => {
    const statuses: EscrowStatus[] = ['funded', 'delivered', 'released', 'disputed', 'refunded'];
    return statuses.map((status) => {
      const items = escrows.filter((e) => e.status === status);
      const volume = items.reduce((sum, e) => sum + (e.amount || 0), 0);
      return {
        status,
        label: ESCROW_STATUS_LABELS[status],
        count: items.length,
        volume,
      };
    });
  }, [escrows]);

  // Filtered Wallet Transactions Ledger
  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (!q) return true;
      const u = userNameMap.get(tx.userId);
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.refId.toLowerCase().includes(q) ||
        tx.userId.toLowerCase().includes(q) ||
        (u?.displayName || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, txTypeFilter, txSearch, userNameMap]);

  // Action Handlers
  const handleResolveDispute = async (
    escrow: EscrowContractItem,
    action: DisputeResolutionAction,
  ) => {
    setBusyId(`dispute:${escrow.id}`);
    try {
      await adminResolveDispute(escrow, action, verdictNotes[escrow.id] || '');
      setPendingResolution(null);
      onNotify(
        action === 'release_to_payee'
          ? 'رای داوری ثبت شد و وجه قرارداد پس از کسر کارمزد به کیف پول مجری آزاد گردید.'
          : 'رای داوری ثبت شد و کل مبلغ قرارداد به کیف پول کارفرما/خریدار بازگشت داده شد.',
      );
      await loadDashboardData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در اجرای رای داوری.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleUserLogs = async (targetUid: string) => {
    if (expandedUserLogsId === targetUid) {
      setExpandedUserLogsId(null);
      return;
    }
    setExpandedUserLogsId(targetUid);
    if (userIdentityLogs[targetUid]) return;
    setLoadingLogsFor(targetUid);
    try {
      const logs = await adminFetchUserIdentityLogs(targetUid);
      setUserIdentityLogs((prev) => ({ ...prev, [targetUid]: logs }));
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در دریافت سوابق استعلام شاهکار کاربر.',
        'error',
      );
    } finally {
      setLoadingLogsFor(null);
    }
  };

  const handleKycStatusChange = async (
    targetUid: string,
    nextStatus: IdentityVerificationStatus,
  ) => {
    setBusyId(`kyc:${targetUid}`);
    try {
      await adminUpdateUserKycStatus(targetUid, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, identityStatus: nextStatus } : u)),
      );
      onNotify(`وضعیت احراز هویت کاربر به «${IDENTITY_STATUS_LABELS[nextStatus]}» تغییر یافت.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت احراز هویت.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleFlagChange = async (targetUser: UserProfile, nextRole: UserSystemRole) => {
    if (targetUser.uid === user?.uid && nextRole !== 'admin') {
      onNotify('برای جلوگیری از قفل شدن دسترسی، امکان لغو نقش مدیر برای حساب فعلی خودتان وجود ندارد.', 'error');
      return;
    }
    if (targetUser.email === ADMIN_EMAIL && nextRole !== 'admin') {
      onNotify('حساب مدیر اصلی پیش‌فرض سامانه قابل تنزل به کاربر عادی نیست.', 'error');
      return;
    }

    setBusyId(`role:${targetUser.uid}`);
    try {
      await adminUpdateUserRole(targetUser.uid, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u)),
      );
      onNotify(
        `پرچم نقش Firestore کاربر «${targetUser.displayName}» به «${USER_SYSTEM_ROLE_LABELS[nextRole]}» به‌روزرسانی شد.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر نقش کاربری.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setPublishingAnn(true);
    try {
      await adminPublishAnnouncement(user, profile, {
        title: annTitle,
        body: annBody,
        priority: annPriority,
        targetAudience: annAudience,
      });
      setAnnTitle('');
      setAnnBody('');
      setAnnPriority('info');
      setAnnAudience('all');
      onNotify('اطلاعیه مدیریت منتشر شد و به‌صورت آنی در پنل کاربری مخاطبان نمایش داده می‌شود.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در انتشار اطلاعیه مدیریت.', 'error');
    } finally {
      setPublishingAnn(false);
    }
  };

  const handleToggleAnnouncement = async (annId: string, nextActive: boolean) => {
    setBusyId(`ann_${annId}`);
    try {
      await adminToggleAnnouncementActive(annId, nextActive);
      onNotify(nextActive ? 'اطلاعیه فعال و منتشر شد.' : 'اطلاعیه متوقف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت اطلاعیه.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    setBusyId(`anndel_${annId}`);
    try {
      await adminDeleteAnnouncement(annId);
      onNotify('اطلاعیه به‌طور کامل حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف اطلاعیه.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportFinancialCsv = () => {
    const header = [
      'شناسه تراکنش',
      'تاریخ',
      'شناسه کاربر',
      'نام کاربر',
      'نوع تراکنش',
      'مبلغ (تومان)',
      'موجودی پس از تراکنش (تومان)',
      'شناسه مرجع',
      'شرح تراکنش',
    ];
    const rows = filteredTransactions.map((tx) => {
      const owner = userNameMap.get(tx.userId);
      const isoDate =
        tx.createdAt && typeof tx.createdAt.toDate === 'function'
          ? tx.createdAt.toDate().toISOString()
          : '';
      return [
        tx.id,
        isoDate,
        tx.userId,
        owner?.displayName || tx.userId,
        TX_TYPE_LABELS[tx.type] || tx.type,
        tx.amount,
        tx.balanceAfter,
        tx.refId,
        tx.description,
      ]
        .map(csvEscape)
        .join(',');
    });
    const csv = `\uFEFF${header.map(csvEscape).join(',')}\n${rows.join('\n')}`;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(`prozhalinx-financial-ledger-${stamp}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotify(`گزارش مالی شامل ${formatNumber(filteredTransactions.length)} تراکنش در قالب CSV دانلود شد.`);
  };

  const handleExportFinancialJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      summary: {
        totalGmvToman: metrics.totalGmv,
        realizedCommissionToman: metrics.realizedFee,
        projectedCommissionToman: metrics.projectedFee,
        activeLockedEscrowToman: metrics.activeLockedVolume,
        disputedVolumeAtRiskToman: metrics.disputedVolume,
        totalUserWalletLiquidityToman: metrics.totalUserWallet,
        totalDepositsToman: metrics.totalDeposits,
        totalRefundsToman: metrics.totalRefunds,
        escrowsCount: escrows.length,
        shopOrdersCount: shopOrders.length,
        transactionsCount: transactions.length,
        usersCount: users.length,
        kycBreakdown: metrics.kycCounts,
      },
      escrowStatusBreakdown,
      transactions: transactions.map((t) => ({
        ...t,
        createdAt: toMillis(t.createdAt) ? new Date(toMillis(t.createdAt)).toISOString() : null,
      })),
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `prozhalinx-financial-report-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    onNotify('گزارش جامع مالی و آماری سامانه در قالب JSON ذخیره شد.');
  };

  // Access Control Gate
  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center text-sm text-slate-500">
        در حال بررسی سطح دسترسی و پرچم نقش کاربری در Firestore...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">ورود الزامی برای داشبورد مدیریت</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              دسترسی به داشبورد نظارت بر اختلافات، احراز هویت شاهکار و گزارش‌های مالی کل پلتفرم تنها برای حساب‌های دارای پرچم نقش <span className="font-mono text-xs text-slate-900" dir="ltr">role: &quot;admin&quot;</span> در Firestore مجاز است.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              ورود با حساب مدیر سامانه
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-2.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              بازگشت به صفحه اصلی
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-red-200 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">دسترسی غیرمجاز به پنل مدیریت کل</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              حساب کاربری فعلی شما (<span className="font-mono text-xs" dir="ltr">{user.email}</span>) دارای پرچم دسترسی <span className="font-mono text-xs text-slate-900" dir="ltr">role: &quot;admin&quot;</span> در پایگاه‌داده Firestore نیست. تمامی درخواست‌های خواندن و داوری در سمت قواعد امنیتی نیز مسدود شده‌اند.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              بازگشت به میز کار شخصی
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8'
      }
    >
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              داشبورد نظارت و مدیریت کل سامانه
            </h1>
            <span className="text-xs font-mono text-emerald-700" dir="ltr">
              role: {profile?.role || 'admin'}
            </span>
          </div>
          <p className="text-sm text-slate-500">
            مرکز داوری اختلافات پرداخت امن، بررسی صف احراز هویت شاهکار، کنترل پرچم‌های نقش در Firestore و گزارش جامع گردش مالی پلتفرم
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDashboardData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی زنده</span>
          </button>
          <button
            type="button"
            onClick={handleExportFinancialCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>خروجی CSV مالی</span>
          </button>
          <button
            type="button"
            onClick={handleExportFinancialJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>گزارش کل JSON</span>
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>میز کار</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('disputes');
            setEscrowFilter('disputed');
          }}
          className={`text-right bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
            metrics.disputedCount > 0
              ? 'border-red-300 hover:border-red-400'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>اختلافات در انتظار داوری</span>
            <Scale
              className={`w-4 h-4 ${
                metrics.disputedCount > 0 ? 'text-red-600' : 'text-slate-400'
              }`}
            />
          </div>
          <div
            className={`text-2xl font-extrabold mt-2 tabular-nums ${
              metrics.disputedCount > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatNumber(metrics.disputedCount)} پرونده
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            مبلغ درگیر اختلاف: {formatToman(metrics.disputedVolume)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('verifications')}
          className="text-right bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>وضعیت احراز هویت شاهکار</span>
            <BadgeCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatNumber(metrics.kycCounts.verified)} / {formatNumber(users.length)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {formatNumber(metrics.kycCounts.pending)} در انتظار ·{' '}
            {formatNumber(metrics.kycCounts.rejected)} ردشده ·{' '}
            {formatNumber(metrics.adminCount)} مدیر
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('financials')}
          className="text-right bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>حجم کل معاملات (GMV) و کارمزد</span>
            <TrendingUp className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(metrics.totalGmv)}
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1.5 tabular-nums">
            کارمزد محقق‌شده: {formatToman(metrics.realizedFee)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('financials')}
          className="text-right bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>نقدینگی بلوکه‌شده و کیف پول‌ها</span>
            <Wallet className="w-4 h-4 text-slate-700" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(metrics.activeLockedVolume)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            مجموع کیف پول کاربران: {formatToman(metrics.totalUserWallet)}
          </div>
        </button>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
        {[
          {
            id: 'disputes' as const,
            label: `داوری اختلافات و پرداخت امن (${formatNumber(metrics.disputedCount)} باز)`,
          },
          {
            id: 'verifications' as const,
            label: `احراز هویت شاهکار و نقش‌ها (${formatNumber(users.length)})`,
          },
          {
            id: 'financials' as const,
            label: `گزارش مالی کل پلتفرم (${formatNumber(transactions.length)})`,
          },
          {
            id: 'announcements' as const,
            label: `اطلاعیه‌های مدیریت (${formatNumber(adminAnnouncements.length)})`,
          },
          {
            id: 'operations' as const,
            label: 'عملیات، تبلیغات و دیتابیس',
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PENDING DISPUTES & ESCROW ARBITRATION */}
      {activeTab === 'disputes' && (
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: 'disputed',
                    label: `اختلافات در انتظار داوری (${formatNumber(metrics.disputedCount)})`,
                  },
                  {
                    id: 'active',
                    label: `قراردادهای باز (${formatNumber(metrics.activeLockedCount)})`,
                  },
                  {
                    id: 'all',
                    label: `کل قراردادها (${formatNumber(escrows.length)})`,
                  },
                ] as { id: EscrowFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEscrowFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    escrowFilter === f.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={disputeSearch}
                onChange={(e) => setDisputeSearch(e.target.value)}
                placeholder="جستجو در عنوان، طرفین یا شناسه قرارداد..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {filteredEscrows.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                {escrowFilter === 'disputed'
                  ? 'در حال حاضر هیچ پرونده اختلاف بازی در صف داوری وجود ندارد.'
                  : 'قراردادی مطابق با فیلتر انتخابی یافت نشد.'}
              </div>
              <p className="text-xs text-slate-500">
                به محض ثبت درخواست داوری توسط کارفرما یا خریدار در بخش پرداخت امن، پرونده با جزئیات کامل مالی در این بخش نمایش داده می‌شود.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEscrows.map((escrow) => {
                const isTerminal = escrow.status === 'released' || escrow.status === 'refunded';
                const isExpanded = expandedEscrowId === escrow.id || escrow.status === 'disputed';
                const netPayout = Math.max(0, escrow.amount - escrow.platformFee);
                const isBusy = busyId === `dispute:${escrow.id}`;
                const confirmState =
                  pendingResolution?.escrowId === escrow.id ? pendingResolution.action : null;

                return (
                  <div
                    key={escrow.id}
                    className={`bg-white border rounded-xl p-5 space-y-4 ${
                      escrow.status === 'disputed' ? 'border-red-300' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-bold ${
                              escrow.status === 'disputed'
                                ? 'text-red-700'
                                : escrow.status === 'released'
                                  ? 'text-emerald-700'
                                  : escrow.status === 'refunded'
                                    ? 'text-slate-600'
                                    : 'text-blue-700'
                            }`}
                          >
                            {ESCROW_STATUS_LABELS[escrow.status]}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600 font-medium">
                            {escrow.refType === 'project' ? 'پروژه فریلنسری' : 'سفارش پروژه‌لینکس شاپ'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-slate-400" dir="ltr">
                            {escrow.id}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            {formatRelativeDate(escrow.createdAt)}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900">{escrow.title}</h3>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                          <span>
                            پرداخت‌کننده (کارفرما/خریدار):{' '}
                            <strong className="text-slate-900">{escrow.payerName}</strong>
                          </span>
                          <span>
                            ذینفع (فریلنسر/مجری):{' '}
                            <strong className="text-slate-900">{escrow.payeeName}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap lg:flex-col items-end justify-between gap-2 shrink-0">
                        <div className="text-left space-y-0.5 tabular-nums">
                          <div className="text-base font-extrabold text-slate-900">
                            {formatToman(escrow.amount)}
                          </div>
                          <div className="text-xs text-slate-500">
                            کارمزد پلتفرم: {formatToman(escrow.platformFee)} · خالص مجری:{' '}
                            {formatToman(netPayout)}
                          </div>
                        </div>

                        {escrow.status !== 'disputed' && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedEscrowId((cur) => (cur === escrow.id ? null : escrow.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            {isExpanded ? (
                              <>
                                <span>بستن جزئیات</span>
                                <ChevronUp className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <>
                                <span>جزئیات و مداخله مدیریتی</span>
                                <ChevronDown className="w-3.5 h-3.5" />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {escrow.deliveryNote && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        <div className="font-bold text-slate-800 mb-1">
                          گزارش تحویل / سوابق داوری:
                        </div>
                        {escrow.deliveryNote}
                      </div>
                    )}

                    {isExpanded && !isTerminal && (
                      <div className="pt-3 border-t border-slate-100 space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            شرح مستند حکم داوری (در سوابق قرارداد ثبت می‌شود)
                          </label>
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={verdictNotes[escrow.id] || ''}
                            onChange={(e) =>
                              setVerdictNotes((prev) => ({
                                ...prev,
                                [escrow.id]: e.target.value,
                              }))
                            }
                            placeholder="مثلاً: با بررسی فایل‌های تحویلی و مکاتبات پروژه، تعهدات مجری کامل تشخیص داده شد..."
                            className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        {confirmState ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg p-3.5">
                            <div className="flex items-center gap-2 text-xs text-amber-900 font-semibold">
                              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                              <span>
                                {confirmState === 'release_to_payee'
                                  ? `آیا از آزادسازی ${formatToman(netPayout)} به کیف پول «${escrow.payeeName}» و بستن قطعی پرونده مطمئن هستید؟`
                                  : `آیا از بازگشت ${formatToman(escrow.amount)} به کیف پول «${escrow.payerName}» و لغو قرارداد مطمئن هستید؟`}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleResolveDispute(escrow, confirmState)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg cursor-pointer"
                              >
                                {isBusy ? 'در حال ثبت رای...' : 'تایید و اجرای اتمیک رای'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setPendingResolution(null)}
                                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setPendingResolution({
                                  escrowId: escrow.id,
                                  action: 'release_to_payee',
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>آزادسازی وجه به نفع مجری ({formatToman(netPayout)})</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setPendingResolution({
                                  escrowId: escrow.id,
                                  action: 'refund_to_payer',
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>بازگشت کل وجه به کارفرما/خریدار ({formatToman(escrow.amount)})</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VERIFICATION REQUEST STATUS & FIRESTORE ROLE FLAGS */}
      {activeTab === 'verifications' && (
        <div className="space-y-5">
          {/* Status Summary Filter Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {(
              [
                { id: 'all', label: 'همه کاربران', count: users.length, tone: 'text-slate-900' },
                {
                  id: 'verified',
                  label: 'تاییدشده شاهکار',
                  count: metrics.kycCounts.verified,
                  tone: 'text-emerald-700',
                },
                {
                  id: 'pending',
                  label: 'در انتظار بررسی',
                  count: metrics.kycCounts.pending,
                  tone: 'text-amber-700',
                },
                {
                  id: 'rejected',
                  label: 'ردشده (عدم تطابق)',
                  count: metrics.kycCounts.rejected,
                  tone: 'text-red-700',
                },
                {
                  id: 'unverified',
                  label: 'احراز نشده',
                  count: metrics.kycCounts.unverified,
                  tone: 'text-slate-600',
                },
              ] as { id: KycFilter; label: string; count: number; tone: string }[]
            ).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setKycFilter(card.id)}
                className={`text-right p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  kycFilter === card.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div
                  className={`text-xs font-medium ${
                    kycFilter === card.id ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {card.label}
                </div>
                <div
                  className={`text-xl font-extrabold mt-1 tabular-nums ${
                    kycFilter === card.id ? 'text-white' : card.tone
                  }`}
                >
                  {formatNumber(card.count)}
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-600">
              نمایش <strong className="text-slate-900 tabular-nums">{formatNumber(filteredUsers.length)}</strong> کاربر ·
              تغییر وضعیت احراز هویت به صورت هم‌زمان روی پروفایل خصوصی و عمومی اعمال می‌شود و پرچم <span className="font-mono" dir="ltr">role</span> دسترسی پنل مدیریت را در Firestore کنترل می‌کند.
            </div>
            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="جستجو نام، ایمیل یا کد رهگیری شاهکار..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const status: IdentityVerificationStatus = u.identityStatus || 'unverified';
              const effectiveRole: UserSystemRole =
                u.role === 'admin' || u.email === ADMIN_EMAIL ? 'admin' : 'user';
              const isLogsExpanded = expandedUserLogsId === u.uid;
              const logs = userIdentityLogs[u.uid] || [];
              const kycBusy = busyId === `kyc:${u.uid}`;
              const roleBusy = busyId === `role:${u.uid}`;

              return (
                <div
                  key={u.uid}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{u.displayName}</span>
                        <span className="text-xs font-mono text-slate-500" dir="ltr">
                          {u.email}
                        </span>
                        {u.accountRole && (
                          <span className="text-xs text-slate-500">
                            · {ACCOUNT_ROLE_LABELS[u.accountRole]}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span
                          className={`font-semibold ${
                            status === 'verified'
                              ? 'text-emerald-700'
                              : status === 'rejected'
                                ? 'text-red-700'
                                : status === 'pending'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                          }`}
                        >
                          وضعیت شاهکار: {IDENTITY_STATUS_LABELS[status]}
                        </span>
                        {u.maskedMobile && (
                          <span dir="ltr" className="font-mono text-slate-500">
                            موبایل: {u.maskedMobile}
                          </span>
                        )}
                        {u.maskedNationalId && (
                          <span dir="ltr" className="font-mono text-slate-500">
                            کد ملی: {u.maskedNationalId}
                          </span>
                        )}
                        {u.identityTrackingCode && (
                          <span dir="ltr" className="font-mono text-slate-500">
                            کد رهگیری: {u.identityTrackingCode}
                          </span>
                        )}
                        <span>کیف پول: {formatToman(u.walletBalance)}</span>
                        <span>بلوکه: {formatToman(u.escrowBalance)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {/* Verification Status Selector */}
                      <select
                        aria-label={`وضعیت احراز هویت ${u.displayName}`}
                        disabled={kycBusy}
                        value={status}
                        onChange={(e) =>
                          void handleKycStatusChange(
                            u.uid,
                            e.target.value as IdentityVerificationStatus,
                          )
                        }
                        className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700 cursor-pointer"
                      >
                        <option value="unverified">احراز نشده</option>
                        <option value="pending">در انتظار بررسی</option>
                        <option value="verified">تاییدشده شاهکار</option>
                        <option value="rejected">ردشده</option>
                      </select>

                      {/* Firestore Role Flag Selector */}
                      <div className="inline-flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 bg-slate-50">
                        <UserCog className="w-3.5 h-3.5 text-slate-500" />
                        <select
                          aria-label={`نقش سیستمی ${u.displayName}`}
                          disabled={roleBusy || u.email === ADMIN_EMAIL || u.uid === user.uid}
                          value={effectiveRole}
                          onChange={(e) =>
                            void handleRoleFlagChange(u, e.target.value as UserSystemRole)
                          }
                          className="text-xs font-semibold bg-transparent text-slate-800 focus:outline-none disabled:opacity-60 cursor-pointer"
                        >
                          <option value="user">role: user</option>
                          <option value="admin">role: admin</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleToggleUserLogs(u.uid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <span>سوابق شاهکار</span>
                        {isLogsExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isLogsExpanded && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="text-xs font-bold text-slate-700">
                        گزارش ممیزی استعلام‌های شاهکار (users/{u.uid}/identityVerifications)
                      </div>
                      {loadingLogsFor === u.uid ? (
                        <div className="text-xs text-slate-500 py-2">
                          در حال خواندن سوابق استعلام از Firestore...
                        </div>
                      ) : logs.length === 0 ? (
                        <div className="text-xs text-slate-500 py-2">
                          هیچ سابقه استعلام شاهکاری برای این کاربر ثبت نشده است.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                          {logs.map((log) => (
                            <div
                              key={log.id}
                              className="p-3 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`font-bold ${
                                      log.status === 'verified'
                                        ? 'text-emerald-700'
                                        : 'text-red-700'
                                    }`}
                                  >
                                    {log.status === 'verified' ? 'تطابق تاییدشد' : 'عدم تطابق'}
                                  </span>
                                  <span className="font-mono text-slate-500" dir="ltr">
                                    {log.trackingCode}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-600">{log.operatorName}</span>
                                  <span className="font-mono text-slate-400" dir="ltr">
                                    ({log.providerMode})
                                  </span>
                                </div>
                                <div className="text-slate-600">{log.responseMessage}</div>
                              </div>
                              <div className="text-left text-slate-500 shrink-0 tabular-nums">
                                <div className="font-mono" dir="ltr">
                                  {log.maskedMobile} / {log.maskedNationalId}
                                </div>
                                <div>{formatRelativeDate(log.createdAt)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TOTAL PLATFORM FINANCIAL ACTIVITY REPORTS */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          {/* Financial Breakdown Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs text-slate-500 font-medium">مجموع شارژ کیف پول‌ها</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatToman(metrics.totalDeposits)}
              </div>
              <div className="text-xs text-slate-400">ورودی نقدینگی ثبت‌شده</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs text-slate-500 font-medium">کارمزد محقق‌شده + در انتظار</div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatToman(metrics.realizedFee + metrics.projectedFee)}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                قطعی: {formatToman(metrics.realizedFee)} · جاری: {formatToman(metrics.projectedFee)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs text-slate-500 font-medium">سهم کانال‌ها (پروژه / شاپ)</div>
              <div className="text-sm font-bold text-slate-900 tabular-nums pt-0.5">
                پروژه‌ها: {formatToman(metrics.projectChannelVolume)}
              </div>
              <div className="text-xs text-blue-700 font-semibold tabular-nums">
                شاپ ({formatNumber(shopOrders.length)} سفارش): {formatToman(metrics.shopChannelVolume)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="text-xs text-slate-500 font-medium">کل مبالغ بازگشت‌داده‌شده</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatToman(metrics.totalRefunds)}
              </div>
              <div className="text-xs text-slate-400">تسویه‌های برگشتی و داوری</div>
            </div>
          </div>

          {/* Interactive Recharts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    جریان مالی روزانه پلتفرم (تومان)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    مقایسه شارژ کیف پول، گروگذاری پرداخت امن، آزادسازی و بازگشت وجه در ۱۰ روز فعال اخیر
                  </p>
                </div>
              </div>

              {dailyCashflowSeries.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  هنوز تراکنش مالی ثبت‌شده‌ای برای رسم نمودار جریان نقدینگی وجود ندارد.
                </div>
              ) : (
                <div className="h-72 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dailyCashflowSeries}
                      margin={{ top: 8, right: 12, left: 12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v: number) =>
                          v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${Math.round(v / 1000)}K`
                        }
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          formatToman(Number(value) || 0),
                          TX_TYPE_LABELS[name as WalletTxType] || String(name),
                        ]}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                          direction: 'rtl',
                        }}
                      />
                      <Legend
                        formatter={(value) => TX_TYPE_LABELS[value as WalletTxType] || value}
                        wrapperStyle={{ fontSize: '11px' }}
                      />
                      <Bar dataKey="deposit" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="escrow_lock" fill="#0284c7" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="escrow_release" fill="#059669" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="refund" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  توزیع حجم قراردادهای پرداخت امن بر اساس وضعیت
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  تفکیک مالی و تعدادی قراردادهای کل سامانه
                </p>
              </div>

              {escrows.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  قرارداد پرداخت امنی هنوز ثبت نشده است.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-48 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={escrowStatusBreakdown}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 10, fill: '#475569' }}
                          tickFormatter={(v: number) =>
                            v >= 1_000_000
                              ? `${(v / 1_000_000).toFixed(1)}M`
                              : `${Math.round(v / 1000)}K`
                          }
                        />
                        <YAxis
                          type="category"
                          dataKey="status"
                          width={74}
                          tick={{ fontSize: 11, fill: '#334155' }}
                        />
                        <Tooltip
                          formatter={(value: unknown) => [
                            formatToman(Number(value) || 0),
                            'حجم قراردادها',
                          ]}
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #e2e8f0',
                            fontSize: '12px',
                            direction: 'rtl',
                          }}
                        />
                        <Bar dataKey="volume" radius={[0, 4, 4, 0]}>
                          {escrowStatusBreakdown.map((entry) => (
                            <Cell key={entry.status} fill={ESCROW_BAR_COLORS[entry.status]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                    {escrowStatusBreakdown.map((row) => (
                      <div
                        key={row.status}
                        className="py-1.5 flex items-center justify-between text-xs tabular-nums"
                      >
                        <span className="text-slate-700 font-medium">
                          {row.label} ({formatNumber(row.count)})
                        </span>
                        <span className="font-bold text-slate-900">{formatToman(row.volume)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Full Platform Financial Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  دفتر کل تراکنش‌های مالی سامانه (Immutable Ledger)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {formatNumber(filteredTransactions.length)} تراکنش مطابق فیلتر فعلی
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="فیلتر نوع تراکنش"
                  value={txTypeFilter}
                  onChange={(e) => setTxTypeFilter(e.target.value as WalletTxType | 'all')}
                  className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="all">همه انواع تراکنش</option>
                  <option value="deposit">{TX_TYPE_LABELS.deposit}</option>
                  <option value="escrow_lock">{TX_TYPE_LABELS.escrow_lock}</option>
                  <option value="escrow_release">{TX_TYPE_LABELS.escrow_release}</option>
                  <option value="refund">{TX_TYPE_LABELS.refund}</option>
                </select>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="جستجو کاربر، شرح یا مرجع..."
                    className="w-full pr-8 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                تراکنشی با این مشخصات ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">تاریخ</th>
                      <th className="py-3 px-4 font-semibold">کاربر</th>
                      <th className="py-3 px-4 font-semibold">نوع عملیات</th>
                      <th className="py-3 px-4 font-semibold">شرح و مرجع</th>
                      <th className="py-3 px-4 font-semibold text-left">مبلغ</th>
                      <th className="py-3 px-4 font-semibold text-left">موجودی بعد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTransactions.slice(0, 80).map((tx) => {
                      const owner = userNameMap.get(tx.userId);
                      const isInflow = tx.type === 'deposit' || tx.type === 'escrow_release' || tx.type === 'refund';
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                            {formatRelativeDate(tx.createdAt)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {owner?.displayName || 'کاربر ثبت‌شده'}
                            </div>
                            <div className="font-mono text-[11px] text-slate-400" dir="ltr">
                              {tx.userId.slice(0, 14)}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">
                            {TX_TYPE_LABELS[tx.type]}
                          </td>
                          <td className="py-3 px-4 max-w-xs">
                            <div className="text-slate-800 truncate">{tx.description}</div>
                            {tx.refId && (
                              <div className="font-mono text-[11px] text-slate-400" dir="ltr">
                                ref: {tx.refId}
                              </div>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-left whitespace-nowrap font-bold tabular-nums ${
                              isInflow ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {isInflow ? '+' : '−'} {formatToman(tx.amount)}
                          </td>
                          <td className="py-3 px-4 text-left whitespace-nowrap text-slate-600 tabular-nums">
                            {formatToman(tx.balanceAfter)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REAL-TIME ADMIN ANNOUNCEMENTS BROADCAST */}
      {activeTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAnnouncement}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                <Megaphone className="w-4 h-4" />
                <span>ارسال اطلاعیه آنی به کاربران</span>
              </div>
              <h2 className="text-base font-bold text-slate-900">
                انتشار اطلاعیه رسمی مدیریت سامانه
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                به‌محض انتشار، این اطلاعیه بدون نیاز به بارگذاری مجدد در مرکز اطلاع‌رسانی و اعلان آنی پنل کاربران هدف ظاهر می‌شود.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                عنوان اطلاعیه
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="مثلاً: به‌روزرسانی سیستم پرداخت امن و زمان‌بندی تسویه"
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  سطح اولویت
                </label>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {(Object.keys(ANNOUNCEMENT_PRIORITY_LABELS) as AnnouncementPriority[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {ANNOUNCEMENT_PRIORITY_LABELS[key]}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  گروه مخاطبان
                </label>
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as AnnouncementAudience)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {(Object.keys(ANNOUNCEMENT_AUDIENCE_LABELS) as AnnouncementAudience[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {ANNOUNCEMENT_AUDIENCE_LABELS[key]}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                متن کامل اطلاعیه
              </label>
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={1200}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="جزئیات اطلاعیه مدیریت، نکات اجرایی یا راهنمای کاربران را بنویسید..."
                className="w-full px-3.5 py-2.5 text-xs leading-6 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <button
              type="submit"
              disabled={publishingAnn}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{publishingAnn ? 'در حال انتشار آنی...' : 'انتشار آنی اطلاعیه'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  اطلاعیه‌های منتشرشده مدیریت
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {formatNumber(adminAnnouncements.filter((a) => a.isActive).length)} فعال از{' '}
                  {formatNumber(adminAnnouncements.length)} اطلاعیه
                </p>
              </div>
            </div>

            {adminAnnouncements.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                هنوز اطلاعیه‌ای از سمت مدیریت منتشر نشده است. از فرم سمت راست اولین اطلاعیه آنی را ارسال کنید.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {adminAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span
                          className={`font-bold ${
                            ann.isActive ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {ann.isActive ? 'فعال و در حال نمایش' : 'متوقف‌شده'}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-semibold ${
                            ann.priority === 'warning'
                              ? 'text-red-700'
                              : ann.priority === 'important'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                          }`}
                        >
                          {ANNOUNCEMENT_PRIORITY_LABELS[ann.priority]}
                        </span>
                        <span>·</span>
                        <span>{ANNOUNCEMENT_AUDIENCE_LABELS[ann.targetAudience]}</span>
                        <span>·</span>
                        <span>{formatRelativeDate(ann.createdAt)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{ann.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {ann.body}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === `ann_${ann.id}`}
                        onClick={() => void handleToggleAnnouncement(ann.id, !ann.isActive)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {ann.isActive ? 'توقف نمایش' : 'فعال‌سازی'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `anndel_${ann.id}`}
                        onClick={() => void handleDeleteAnnouncement(ann.id)}
                        aria-label="حذف اطلاعیه"
                        className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: UNIFIED PLATFORM OPERATIONS & DATABASE EXPLORER */}
      {activeTab === 'operations' && (
        <SuperAdminConsole
          onNotify={onNotify}
          onOpenArticleManager={onOpenArticleManager}
        />
      )}
    </div>
  );
}
