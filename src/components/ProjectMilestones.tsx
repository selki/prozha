import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatToman } from '../lib/format';
import {
  createProjectMilestone,
  deletePlannedMilestone,
  deliverMilestoneWork,
  fundMilestoneIntoEscrow,
  releaseMilestoneEscrow,
  subscribeProjectMilestones,
  updateMilestoneProgress,
} from '../services/milestones';
import {
  MILESTONE_STATUS_LABELS,
  type AppView,
  type ProjectItem,
  type ProjectMilestoneItem,
} from '../types';

interface ProjectMilestonesProps {
  project: ProjectItem;
  onOpenProject: (project: ProjectItem) => void;
  onNavigate: (view: AppView) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const PROGRESS_STEPS = [0, 25, 50, 75, 100];

export function ProjectMilestones({
  project,
  onOpenProject,
  onNavigate,
  onNotify,
}: ProjectMilestonesProps) {
  const { user, profile, isAdmin } = useMarketplace();
  const [milestones, setMilestones] = useState<ProjectMilestoneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('2000000');
  const [dueDays, setDueDays] = useState('5');
  const [creating, setCreating] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [deliveringId, setDeliveringId] = useState<string | null>(null);
  const [deliveryNotes, setDeliveryNotes] = useState<Record<string, string>>({});

  const isClient = Boolean(user && project.clientId === user.uid);
  const isFreelancer = Boolean(user && project.selectedFreelancerId === user.uid);
  const canCreate = Boolean(user && (isClient || isAdmin) && !project.isLocalPreview);

  useEffect(() => {
    if (!user || project.isLocalPreview) {
      setMilestones([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeProjectMilestones(project, user, (rows) => {
      setMilestones(rows);
      setLoading(false);
    });
    return () => unsub();
  }, [project, user]);

  const summary = useMemo(() => {
    const totalAmount = milestones.reduce((s, m) => s + m.amount, 0);
    const fundedAmount = milestones
      .filter((m) => m.status === 'funded' || m.status === 'in_progress' || m.status === 'delivered')
      .reduce((s, m) => s + m.amount, 0);
    const releasedAmount = milestones
      .filter((m) => m.status === 'released')
      .reduce((s, m) => s + m.amount, 0);
    const overallProgress =
      milestones.length === 0
        ? 0
        : Math.round(
            milestones.reduce((s, m) => s + (m.status === 'released' ? 100 : m.progress), 0) /
              milestones.length,
          );
    const completedCount = milestones.filter((m) => m.status === 'released').length;
    return { totalAmount, fundedAmount, releasedAmount, overallProgress, completedCount };
  }, [milestones]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreating(true);
    try {
      await createProjectMilestone(user, project, {
        title,
        description,
        amount: Number(amount),
        dueDays: Number(dueDays),
      });
      setTitle('');
      setDescription('');
      setAmount('2000000');
      setDueDays('5');
      setShowAddForm(false);
      onNotify('مرحله جدید پروژه با موفقیت تعریف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تعریف مرحله.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleFundEscrow = async (ms: ProjectMilestoneItem) => {
    if (!user || !profile) return;
    if (!project.selectedFreelancerId) {
      onNotify('ابتدا در صفحه پروژه یک فریلنسر را انتخاب کنید تا امکان گروگذاری فعال شود.', 'error');
      return;
    }
    if (profile.walletBalance < ms.amount) {
      onNotify('موجودی کیف پول برای گروگذاری این مرحله کافی نیست. ابتدا کیف پول را شارژ کنید.', 'error');
      onNavigate('escrow');
      return;
    }
    setBusyId(ms.id);
    try {
      await fundMilestoneIntoEscrow(user, profile, project, ms);
      onNotify(`مبلغ مرحله «${ms.title}» در پرداخت امن گروگذاری شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در گروگذاری پرداخت امن.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleProgressChange = async (ms: ProjectMilestoneItem, pct: number) => {
    setBusyId(ms.id);
    try {
      await updateMilestoneProgress(project.id, ms, pct);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در بروزرسانی پیشرفت.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeliver = async (ms: ProjectMilestoneItem) => {
    const note = deliveryNotes[ms.id] || '';
    setBusyId(ms.id);
    try {
      await deliverMilestoneWork(project.id, ms, note);
      setDeliveringId(null);
      onNotify('تحویل این مرحله ثبت شد و آماده تایید و آزادسازی وجه توسط کارفرما است.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت تحویل مرحله.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (ms: ProjectMilestoneItem) => {
    if (!user || !profile) return;
    setBusyId(ms.id);
    try {
      await releaseMilestoneEscrow(user, profile, project, ms);
      onNotify(`وجه پرداخت امن مرحله «${ms.title}» با موفقیت آزاد و تسویه شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در آزادسازی پرداخت امن.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (ms: ProjectMilestoneItem) => {
    setBusyId(ms.id);
    try {
      await deletePlannedMilestone(project.id, ms.id);
      onNotify('مرحله برنامه‌ریزی‌شده حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف مرحله.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header + Overall Visual Progress Bar */}
      <div className="p-6 border-b border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-500">
              مدیریت مراحل اجرایی و پرداخت امن ·{' '}
              {project.selectedFreelancerName
                ? `مجری: ${project.selectedFreelancerName}`
                : 'در انتظار انتخاب فریلنسر'}
            </div>
            <h3 className="text-lg font-bold text-slate-900">{project.title}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenProject(project)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              جزئیات پروژه
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>تعریف مرحله جدید</span>
              </button>
            )}
          </div>
        </div>

        {/* Overall Progress Summary & Bar */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700">
              پیشرفت کل مراحل پروژه ({formatNumber(summary.completedCount)} از{' '}
              {formatNumber(milestones.length)} مرحله تسویه‌شده)
            </span>
            <span className="font-bold text-slate-900 tabular-nums">
              {formatNumber(summary.overallProgress)}٪
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={summary.overallProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="پیشرفت کل مراحل پروژه"
            className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                summary.overallProgress === 100 ? 'bg-emerald-600' : 'bg-blue-700'
              }`}
              style={{ width: `${summary.overallProgress}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">جمع بودجه مراحل تعریف‌شده</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatToman(summary.totalAmount)}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">در گرو (پرداخت امن فعال)</span>
              <span className="font-bold text-amber-700 tabular-nums">
                {formatToman(summary.fundedAmount)}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-500 block">آزادشده به مجری</span>
              <span className="font-bold text-emerald-700 tabular-nums">
                {formatToman(summary.releasedAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Milestone Form */}
      {showAddForm && canCreate && (
        <form
          onSubmit={handleCreate}
          className="p-6 bg-slate-50/80 border-b border-slate-200 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">تعریف مرحله (مایلستون) جدید</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                عنوان مرحله
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: طراحی وایرفریم و ساختار پایگاه داده"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                مبلغ مرحله (تومان)
              </label>
              <input
                type="number"
                required
                min={50000}
                step={50000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                مهلت (روز)
              </label>
              <input
                type="number"
                required
                min={1}
                max={365}
                value={dueDays}
                onChange={(e) => setDueDays(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              شرح خروجی و معیار تحویل این مرحله
            </label>
            <input
              type="text"
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="خروجی دقیق مورد انتظار برای آزادسازی پرداخت امن این مرحله..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {creating ? 'در حال ثبت...' : 'افزودن مرحله'}
            </button>
          </div>
        </form>
      )}

      {/* Milestones List */}
      <div className="divide-y divide-slate-200">
        {loading ? (
          <div className="p-6 space-y-3">
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : milestones.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              هنوز مرحله‌ای برای این پروژه تعریف نشده است
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              پروژه را به مراحل قابل تحویل تقسیم کنید تا پیشرفت هر بخش با نوار وضعیت مشخص شود و پرداخت امن هر مرحله جداگانه گروگذاری و آزاد گردد.
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                تعریف اولین مرحله پروژه
              </button>
            )}
          </div>
        ) : (
          milestones.map((ms, index) => {
            const pct = ms.status === 'released' ? 100 : ms.progress;
            const isBusy = busyId === ms.id;
            const canEditProgress =
              ms.status !== 'released' &&
              ms.status !== 'delivered' &&
              (isClient || isFreelancer || isAdmin);
            const canFund = isClient && ms.status === 'planned';
            const canDeliver =
              (ms.status === 'funded' || ms.status === 'in_progress') &&
              (isFreelancer || (isAdmin && project.selectedFreelancerId.startsWith('showcase_')));
            const canRelease =
              isClient &&
              Boolean(ms.escrowId) &&
              (ms.status === 'funded' || ms.status === 'in_progress' || ms.status === 'delivered');

            return (
              <div key={ms.id} className="p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-700 tabular-nums">
                        {formatNumber(index + 1)}.
                      </span>
                      <span>مهلت {formatNumber(ms.dueDays)} روز</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          ms.status === 'released'
                            ? 'font-semibold text-emerald-700'
                            : ms.status === 'delivered'
                              ? 'font-semibold text-blue-700'
                              : ms.status === 'planned'
                                ? 'text-slate-500'
                                : 'font-semibold text-amber-700'
                        }
                      >
                        {MILESTONE_STATUS_LABELS[ms.status]}
                      </span>
                      {ms.escrowId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-slate-400" dir="ltr">
                            {ms.escrowId}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{ms.title}</h4>
                    {ms.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">{ms.description}</p>
                    )}
                  </div>

                  <div className="text-right lg:text-left shrink-0">
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {formatToman(ms.amount)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ms.escrowId ? 'متصل به پرداخت امن' : 'منتظر گروگذاری'}
                    </div>
                  </div>
                </div>

                {/* Per-Milestone Visual Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">میزان پیشرفت این مرحله</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatNumber(pct)}٪ تکمیل شده
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`پیشرفت مرحله ${ms.title}`}
                    className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        ms.status === 'released'
                          ? 'bg-emerald-600'
                          : ms.status === 'planned'
                            ? 'bg-slate-400'
                            : 'bg-blue-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {ms.deliveryNote && (
                  <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg text-xs text-slate-800">
                    <span className="font-semibold text-emerald-900 ml-1.5">گزارش تحویل:</span>
                    {ms.deliveryNote}
                  </div>
                )}

                {/* Progress Step Controls + Direct Escrow Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {canEditProgress ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 ml-1">تنظیم پیشرفت:</span>
                      {PROGRESS_STEPS.map((step) => (
                        <button
                          key={step}
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleProgressChange(ms, step)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors tabular-nums cursor-pointer ${
                            pct === step
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {formatNumber(step)}٪
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                      {ms.status === 'released' && (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>پرداخت امن این مرحله آزاد و تسویه شد</span>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {canFund && (
                      <>
                        {project.selectedFreelancerId ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleFundEscrow(ms)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>گروگذاری در پرداخت امن</span>
                          </button>
                        ) : (
                          <span className="text-xs text-amber-700">
                            پس از انتخاب فریلنسر قابل گروگذاری است
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(ms)}
                          aria-label="حذف مرحله"
                          className="p-2 text-slate-500 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {canDeliver && (
                      <button
                        type="button"
                        onClick={() =>
                          setDeliveringId(deliveringId === ms.id ? null : ms.id)
                        }
                        className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      >
                        {isFreelancer ? 'ثبت تحویل مرحله' : 'شبیه‌سازی تحویل مجری'}
                      </button>
                    )}

                    {canRelease && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRelease(ms)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                      >
                        تایید و آزادسازی وجه پرداخت امن
                      </button>
                    )}

                    {ms.escrowId && (
                      <button
                        type="button"
                        onClick={() => onNavigate('escrow')}
                        className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer"
                      >
                        مشاهده در پرداخت امن
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Delivery Form */}
                {deliveringId === ms.id && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      توضیحات تحویل و لینک فایل‌های این مرحله
                    </label>
                    <textarea
                      rows={2}
                      value={deliveryNotes[ms.id] || ''}
                      onChange={(e) =>
                        setDeliveryNotes((prev) => ({ ...prev, [ms.id]: e.target.value }))
                      }
                      placeholder="خروجی تکمیل‌شده این مرحله را برای بررسی کارفرما توضیح دهید..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveringId(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeliver(ms)}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                      >
                        ثبت تحویل (۱۰۰٪)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
