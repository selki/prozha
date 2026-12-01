import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  Loader2,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate } from '../lib/format';
import {
  MOCK_SHAHKAR_TEST_CASES,
  validateIranianMobile,
  validateIranianNationalId,
} from '../lib/iranIdentity';
import {
  fetchShahkarProviderInfo,
  verifyIdentityWithShahkar,
  type ShahkarApiResponse,
  type ShahkarProviderInfo,
} from '../services/identity';
import { IDENTITY_STATUS_LABELS, type IdentityVerificationStatus } from '../types';

interface IdentityVerificationPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function IdentityVerificationPanel({ onNotify }: IdentityVerificationPanelProps) {
  const { user, profile, myIdentityVerifications } = useMarketplace();

  const [nationalId, setNationalId] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ShahkarApiResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [providerInfo, setProviderInfo] = useState<ShahkarProviderInfo | null>(null);

  useEffect(() => {
    let active = true;
    fetchShahkarProviderInfo().then((info) => {
      if (active) setProviderInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentStatus: IdentityVerificationStatus = profile?.identityStatus || 'unverified';

  const nidPreview = useMemo(
    () => (nationalId.trim() ? validateIranianNationalId(nationalId) : null),
    [nationalId],
  );

  const mobilePreview = useMemo(
    () => (mobileNumber.trim() ? validateIranianMobile(mobileNumber) : null),
    [mobileNumber],
  );

  if (!user || !profile) return null;

  const handleApplyTestFixture = (kind: 'matched' | 'mismatched') => {
    const sample = MOCK_SHAHKAR_TEST_CASES[kind];
    setNationalId(sample.nationalId);
    setMobileNumber(sample.mobileNumber);
    setFormError(null);
    setLastResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastResult(null);

    const nidCheck = validateIranianNationalId(nationalId);
    if (!nidCheck.valid) {
      setFormError(nidCheck.error || 'کد ملی واردشده نامعتبر است.');
      return;
    }

    const mobileCheck = validateIranianMobile(mobileNumber);
    if (!mobileCheck.valid) {
      setFormError(mobileCheck.error || 'شماره موبایل واردشده نامعتبر است.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyIdentityWithShahkar(user, {
        nationalId: nidCheck.normalized,
        mobileNumber: mobileCheck.normalized,
      });
      setLastResult(result);
      if (result.status === 'verified') {
        onNotify('احراز هویت شما از طریق سامانه شاهکار با موفقیت تایید و در پروفایل ثبت شد.');
        setNationalId('');
        setMobileNumber('');
      } else {
        onNotify(result.responseMessage, 'error');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سرویس احراز هویت شاهکار.';
      setFormError(message);
      onNotify(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = (() => {
    if (currentStatus === 'verified') {
      return {
        label: IDENTITY_STATUS_LABELS.verified,
        textClass: 'text-emerald-700',
        surfaceClass: 'bg-emerald-50 border-emerald-200',
        Icon: BadgeCheck,
        summary:
          'تطابق مالکیت شماره موبایل با کد ملی شما تایید شده است و نشان اعتماد در پروفایل عمومی شما نمایش داده می‌شود.',
      };
    }
    if (currentStatus === 'rejected') {
      return {
        label: IDENTITY_STATUS_LABELS.rejected,
        textClass: 'text-red-700',
        surfaceClass: 'bg-red-50 border-red-200',
        Icon: XCircle,
        summary:
          'آخرین استعلام شاهکار عدم تطابق مالکیت سیم‌کارت با کد ملی را گزارش کرده است. لطفاً با سیم‌کارت ثبت‌شده به نام خودتان مجدداً تلاش کنید.',
      };
    }
    return {
      label: IDENTITY_STATUS_LABELS.unverified,
      textClass: 'text-amber-700',
      surfaceClass: 'bg-amber-50 border-amber-200',
      Icon: AlertTriangle,
      summary:
        'برای دریافت نشان تایید هویت در پروژه‌لینکس و افزایش اعتماد کارفرمایان و فریلنسرها، تطابق موبایل و کد ملی خود را از طریق شاهکار استعلام بگیرید.',
    };
  })();

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="space-y-6">
      {/* Status Summary Banner (Single-elevation card, color + icon + explicit text) */}
      <section className={`border rounded-xl p-6 ${statusMeta.surfaceClass}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <StatusIcon className={`w-5 h-5 shrink-0 ${statusMeta.textClass}`} />
              <h2 className="text-base font-bold text-slate-900">
                وضعیت احراز هویت شاهکار:{' '}
                <span className={statusMeta.textClass}>{statusMeta.label}</span>
              </h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
              {statusMeta.summary}
            </p>
          </div>

          {/* Key Verification Metadata (Unboxed tabular figures) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 shrink-0 border-t lg:border-t-0 lg:border-r border-slate-200/80 pt-4 lg:pt-0 lg:pr-6">
            <div>
              <div className="text-[11px] text-slate-500">شماره موبایل</div>
              <div dir="ltr" className="text-sm font-bold text-slate-900 tabular-nums text-right">
                {profile.maskedMobile || 'ثبت نشده'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">کد ملی</div>
              <div dir="ltr" className="text-sm font-bold text-slate-900 tabular-nums text-right">
                {profile.maskedNationalId || 'ثبت نشده'}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500">کد پیگیری شاهکار</div>
              <div dir="ltr" className="text-xs font-mono font-semibold text-slate-800 tabular-nums text-right">
                {profile.identityTrackingCode || '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid: Verification Form + Security & Test Scenarios */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                استعلام تطابق شماره موبایل و کد ملی (شاهکار)
              </h3>
              <span className="text-xs text-slate-500">
                {providerInfo?.providerMode === 'live_shahkar'
                  ? 'حالت عملیاتی (Live)'
                  : 'سرویس شبیه‌ساز شاهکار (Mock API)'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              اطلاعات هویتی شما به‌صورت مستقیم در سرور بررسی می‌شود؛ کد ملی خام در پایگاه‌داده عمومی ذخیره نمی‌شود و تنها وضعیت تایید و نسخه ماسک‌شده ثبت می‌گردد.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* National ID Field */}
            <div>
              <label
                htmlFor="shahkar-national-id"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <Fingerprint className="w-3.5 h-3.5 text-slate-500" />
                <span>کد ملی (۱۰ رقم)</span>
              </label>
              <input
                id="shahkar-national-id"
                type="text"
                inputMode="numeric"
                dir="ltr"
                maxLength={14}
                required
                value={nationalId}
                onChange={(e) => {
                  setNationalId(e.target.value);
                  setFormError(null);
                }}
                placeholder="0012345679"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
              {nidPreview && (
                <p
                  className={`text-[11px] mt-1.5 ${
                    nidPreview.valid ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {nidPreview.valid
                    ? 'الگوریتم صحت‌سنجی کد ملی معتبر است.'
                    : nidPreview.error}
                </p>
              )}
            </div>

            {/* Mobile Number Field */}
            <div>
              <label
                htmlFor="shahkar-mobile-number"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                <span>شماره موبایل به نام متقاضی</span>
              </label>
              <input
                id="shahkar-mobile-number"
                type="tel"
                inputMode="tel"
                dir="ltr"
                maxLength={16}
                required
                value={mobileNumber}
                onChange={(e) => {
                  setMobileNumber(e.target.value);
                  setFormError(null);
                }}
                placeholder="09123456789"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
              {mobilePreview && (
                <p
                  className={`text-[11px] mt-1.5 ${
                    mobilePreview.valid ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {mobilePreview.valid
                    ? `شماره معتبر · اپراتور: ${mobilePreview.operatorName}`
                    : mobilePreview.error}
                </p>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {lastResult && (
            <div
              role="status"
              className={`p-4 rounded-lg border space-y-1.5 ${
                lastResult.status === 'verified'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  {lastResult.status === 'verified' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-700" />
                  )}
                  <span>
                    {lastResult.status === 'verified'
                      ? 'تطابق مالکیت تایید شد'
                      : 'عدم تطابق مالکیت موبایل و کد ملی'}
                  </span>
                </span>
                <span dir="ltr" className="font-mono text-[11px] opacity-80">
                  {lastResult.trackingCode}
                </span>
              </div>
              <p className="text-xs leading-relaxed opacity-90">{lastResult.responseMessage}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال استعلام از سامانه شاهکار...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {currentStatus === 'verified'
                      ? 'استعلام مجدد / بروزرسانی شماره'
                      : 'استعلام و تایید هویت با شاهکار'}
                  </span>
                </>
              )}
            </button>

            <span className="text-[11px] text-slate-500">
              نتیجه استعلام به‌صورت آنی در پروفایل شما اعمال می‌شود.
            </span>
          </div>
        </form>

        {/* Side Column: Mock Test Helpers + Privacy Explanation */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                سناریوهای آزمایش سرویس شبیه‌ساز شاهکار
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                برای تست هر دو حالت تایید و رد شدن در سرویس شبیه‌ساز شاهکار، می‌توانید یکی از نمونه‌های استاندارد زیر را در فرم قرار دهید یا هر کد ملی معتبر ۱۰ رقمی وارد کنید:
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleApplyTestFixture('matched')}
                className="w-full text-right p-3.5 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800">
                  <span>{MOCK_SHAHKAR_TEST_CASES.matched.label}</span>
                  <span>پر کردن فرم</span>
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-slate-600 tabular-nums text-right">
                  کد ملی: {MOCK_SHAHKAR_TEST_CASES.matched.nationalId} · موبایل:{' '}
                  {MOCK_SHAHKAR_TEST_CASES.matched.mobileNumber}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleApplyTestFixture('mismatched')}
                className="w-full text-right p-3.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-red-700">
                  <span>{MOCK_SHAHKAR_TEST_CASES.mismatched.label}</span>
                  <span>پر کردن فرم</span>
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-slate-600 tabular-nums text-right">
                  کد ملی: {MOCK_SHAHKAR_TEST_CASES.mismatched.nationalId} · موبایل:{' '}
                  {MOCK_SHAHKAR_TEST_CASES.mismatched.mobileNumber}
                </div>
              </button>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">مزایا و حفظ حریم خصوصی</h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>
                · نمایش نشان «هویت تاییدشده شاهکار» در پروفایل عمومی و پیشنهادهای پروژه.
              </li>
              <li>
                · کد ملی شما هرگز به‌صورت متن خام در پایگاه‌داده ذخیره نمی‌شود و تنها نسخه ماسک‌شده و هش امن ثبت می‌گردد.
              </li>
              <li>
                · امکان ثبت نامحدود تاریخچه استعلام‌ها با کد پیگیری یکتا برای شفافیت و ممیزی امنیتی.
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* Verification Audit Log Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">تاریخچه استعلام‌های شاهکار شما</h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {formatNumber(myIdentityVerifications.length)} استعلام ثبت‌شده
          </span>
        </div>

        {myIdentityVerifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            هنوز هیچ استعلام احراز هویتی ثبت نشده است. برای شروع، کد ملی و شماره موبایل خود را در فرم بالا وارد کنید.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">کد پیگیری</th>
                  <th className="py-3 px-4 font-semibold">شماره موبایل</th>
                  <th className="py-3 px-4 font-semibold">کد ملی</th>
                  <th className="py-3 px-4 font-semibold">اپراتور</th>
                  <th className="py-3 px-4 font-semibold">نتیجه استعلام</th>
                  <th className="py-3 px-4 font-semibold">زمان</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {myIdentityVerifications.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td dir="ltr" className="py-3 px-4 font-mono text-slate-800 tabular-nums text-right">
                      {item.trackingCode}
                    </td>
                    <td dir="ltr" className="py-3 px-4 font-mono text-slate-700 tabular-nums text-right">
                      {item.maskedMobile}
                    </td>
                    <td dir="ltr" className="py-3 px-4 font-mono text-slate-700 tabular-nums text-right">
                      {item.maskedNationalId}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.operatorName}</td>
                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            item.status === 'verified' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.status === 'verified' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {item.status === 'verified' ? 'تطابق تایید شد' : 'عدم تطابق'}
                          </span>
                        </span>
                        <div className="text-[11px] text-slate-500 max-w-xs truncate">
                          {item.responseMessage}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                      {formatRelativeDate(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
