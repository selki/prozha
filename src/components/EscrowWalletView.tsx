import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatRelativeDate, formatToman } from '../lib/format';
import {
  deliverEscrowWork,
  depositWalletFunds,
  disputeEscrow,
  releaseEscrowFunds,
} from '../services/marketplace';
import { buildReviewId } from '../services/reviews';
import {
  ESCROW_STATUS_LABELS,
  TX_TYPE_LABELS,
  type EscrowContractItem,
} from '../types';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';

interface EscrowWalletViewProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
}

const DEPOSIT_PRESETS = [2000000, 5000000, 10000000, 20000000];

export function EscrowWalletView({
  onNotify,
  onOpenFreelancerProfile,
}: EscrowWalletViewProps) {
  const {
    user,
    profile,
    isAdmin,
    escrowsAsPayer,
    escrowsAsPayee,
    walletTransactions,
    myAuthoredReviews,
    signInWithGoogle,
  } = useMarketplace();

  const [depositAmount, setDepositAmount] = useState('5000000');
  const [depositing, setDepositing] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'all' | 'payer' | 'payee'>('all');
  const [deliveringId, setDeliveringId] = useState<string | null>(null);
  const [deliveryNotes, setDeliveryNotes] = useState<Record<string, string>>({});
  const [busyEscrowId, setBusyEscrowId] = useState<string | null>(null);

  const allEscrows = useMemo(() => {
    const map = new Map<string, EscrowContractItem>();
    for (const item of escrowsAsPayer) map.set(item.id, item);
    for (const item of escrowsAsPayee) map.set(item.id, item);
    const list = Array.from(map.values());
    if (roleFilter === 'payer') return escrowsAsPayer;
    if (roleFilter === 'payee') return escrowsAsPayee;
    return list;
  }, [escrowsAsPayer, escrowsAsPayee, roleFilter]);

  const releasedEarnings = useMemo(() => {
    return escrowsAsPayee
      .filter((e) => e.status === 'released')
      .reduce((sum, e) => sum + Math.max(0, e.amount - e.platformFee), 0);
  }, [escrowsAsPayee]);

  const activeLockedAsPayer = useMemo(() => {
    return escrowsAsPayer
      .filter((e) => e.status === 'funded' || e.status === 'delivered' || e.status === 'disputed')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [escrowsAsPayer]);

  if (!user || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-blue-700">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">کیف پول و سیستم پرداخت امن</h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
          برای شارژ کیف پول، مدیریت قراردادهای پرداخت امن (Escrow)، ثبت تحویل کار و مشاهده دفتر کل تراکنش‌ها، ابتدا با حساب گوگل وارد شوید.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
        >
          ورود با گوگل
        </button>
      </div>
    );
  }

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepositing(true);
    try {
      await depositWalletFunds(user, profile, Number(depositAmount));
      onNotify('اعتبار کیف پول شما با موفقیت افزایش یافت.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در شارژ کیف پول.', 'error');
    } finally {
      setDepositing(false);
    }
  };

  const handleDeliver = async (escrow: EscrowContractItem) => {
    const note = deliveryNotes[escrow.id] || '';
    setBusyEscrowId(escrow.id);
    try {
      await deliverEscrowWork(escrow, note);
      setDeliveringId(null);
      onNotify('تحویل کار ثبت شد و برای تایید کارفرما ارسال گردید.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت تحویل کار.', 'error');
    } finally {
      setBusyEscrowId(null);
    }
  };

  const handleRelease = async (escrow: EscrowContractItem) => {
    setBusyEscrowId(escrow.id);
    try {
      await releaseEscrowFunds(user, profile, escrow);
      onNotify('وجه پرداخت امن با موفقیت آزاد و قرارداد تکمیل شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در آزادسازی وجه.', 'error');
    } finally {
      setBusyEscrowId(null);
    }
  };

  const handleDispute = async (escrow: EscrowContractItem) => {
    setBusyEscrowId(escrow.id);
    try {
      await disputeEscrow(escrow);
      onNotify('درخواست بررسی و داوری برای این پرداخت امن ثبت شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت درخواست داوری.', 'error');
    } finally {
      setBusyEscrowId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          کیف پول و سیستم پرداخت امن (Escrow)
        </h1>
        <p className="text-sm text-slate-600">
          مدیریت موجودی، گروگذاری مرحله‌ای پروژه‌ها و سفارش‌های شاپ، تحویل و آزادسازی شفاف وجوه
        </p>
      </div>

      {/* 3-Column Tabular KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200 bg-white">
        <div className="p-6 space-y-1.5">
          <div className="text-xs text-slate-500">موجودی قابل پرداخت کیف پول</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatToman(profile.walletBalance)}
          </div>
          <div className="text-xs text-slate-500">قابل استفاده برای سفارش بسته شاپ یا گروگذاری پروژه</div>
        </div>
        <div className="p-6 space-y-1.5">
          <div className="text-xs text-slate-500">مبلغ بلوکه‌شده در پرداخت امن</div>
          <div className="text-2xl font-extrabold text-amber-700 tabular-nums">
            {formatToman(activeLockedAsPayer)}
          </div>
          <div className="text-xs text-slate-500">محفوظ تا تایید نهایی کیفیت و تحویل</div>
        </div>
        <div className="p-6 space-y-1.5">
          <div className="text-xs text-slate-500">درآمد خالص آزادشده (فریلنسر)</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatToman(releasedEarnings)}
          </div>
          <div className="text-xs text-slate-500">پس از کسر ۵٪ کارمزد شفاف پلتفرم</div>
        </div>
      </div>

      {/* Wallet Top-Up Panel */}
      <section className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">افزایش اعتبار کیف پول</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              برای آزمایش چرخه کامل خرید بسته شاپ و گروگذاری پروژه، مبلغ دلخواه را به کیف پول خود اضافه کنید
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {DEPOSIT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDepositAmount(String(preset))}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums cursor-pointer ${
                  Number(depositAmount) === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {formatToman(preset)}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleDeposit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="number"
            min={50000}
            max={500000000}
            step={50000}
            required
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
          />
          <button
            type="submit"
            disabled={depositing}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {depositing ? 'در حال ثبت واریز...' : 'شارژ آنی کیف پول'}
          </button>
        </form>
      </section>

      {/* Escrow Contracts Management */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">قراردادهای پرداخت امن</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {[
              { id: 'all', label: 'همه قراردادها' },
              { id: 'payer', label: 'به‌عنوان کارفرما' },
              { id: 'payee', label: 'به‌عنوان فریلنسر' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id as 'all' | 'payer' | 'payee')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  roleFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {allEscrows.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            هنوز قرارداد پرداخت امن فعالی ثبت نشده است. با سفارش یک بسته از پروژه‌لینکس شاپ یا تایید پیشنهاد پروژه، قرارداد پرداخت امن به‌صورت خودکار اینجا نمایش داده می‌شود.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
            {allEscrows.map((esc) => {
              const isPayer = esc.payerId === user.uid;
              const isPayee = esc.payeeId === user.uid;
              const canDeliver =
                esc.status === 'funded' && (isPayee || (isAdmin && esc.payeeId.startsWith('showcase_')));
              const canRelease =
                isPayer && (esc.status === 'funded' || esc.status === 'delivered');

              return (
                <div key={esc.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{esc.refType === 'shop_order' ? 'سفارش شاپ' : 'قرارداد پروژه'}</span>
                        <span aria-hidden="true">·</span>
                        <span>کارفرما: {esc.payerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>مجری: {esc.payeeName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(esc.createdAt)}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{esc.title}</h3>
                      <div className="text-xs font-semibold">
                        <span
                          className={
                            esc.status === 'released'
                              ? 'text-emerald-700'
                              : esc.status === 'disputed'
                                ? 'text-red-700'
                                : esc.status === 'delivered'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                          }
                        >
                          وضعیت: {ESCROW_STATUS_LABELS[esc.status]}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 lg:justify-end">
                      <div className="text-right lg:text-left">
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {formatToman(esc.amount)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          کارمزد پلتفرم: {formatToman(esc.platformFee)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canDeliver && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeliveringId(deliveringId === esc.id ? null : esc.id)
                            }
                            className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {isPayee ? 'ثبت تحویل کار' : 'شبیه‌سازی تحویل مجری'}
                          </button>
                        )}
                        {canRelease && (
                          <>
                            <button
                              type="button"
                              disabled={busyEscrowId === esc.id}
                              onClick={() => void handleRelease(esc)}
                              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              تایید و آزادسازی وجه
                            </button>
                            <button
                              type="button"
                              disabled={busyEscrowId === esc.id}
                              onClick={() => void handleDispute(esc)}
                              className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              درخواست داوری
                            </button>
                          </>
                        )}
                        {isPayer && esc.status === 'released' && esc.payeeId !== user.uid && (
                          myAuthoredReviews.some(
                            (r) => r.id === buildReviewId(esc.refType, esc.refId),
                          ) ? (
                            <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                              امتیاز ثبت شد
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFreelancerProfile({
                                  uid: esc.payeeId,
                                  displayName: esc.payeeName,
                                  preselectedRef: { refType: esc.refType, refId: esc.refId },
                                })
                              }
                              className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              ثبت امتیاز و دیدگاه
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {esc.deliveryNote && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                      <span className="font-semibold text-slate-900 ml-1.5">یادداشت تحویل:</span>
                      {esc.deliveryNote}
                    </div>
                  )}

                  {deliveringId === esc.id && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                      <label className="block text-xs font-semibold text-slate-700">
                        توضیحات تحویل نهایی و لینک فایل‌ها
                      </label>
                      <textarea
                        rows={2}
                        value={deliveryNotes[esc.id] || ''}
                        onChange={(e) =>
                          setDeliveryNotes((prev) => ({ ...prev, [esc.id]: e.target.value }))
                        }
                        placeholder="گزارش کار انجام‌شده، لینک پیش‌نمایش یا فایل نهایی را وارد کنید..."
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
                          disabled={busyEscrowId === esc.id}
                          onClick={() => void handleDeliver(esc)}
                          className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                        >
                          ثبت نهایی تحویل
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Immutable Financial Ledger Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">دفتر کل تراکنش‌های کیف پول</h2>
        {walletTransactions.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            هنوز تراکنش مالی ثبت نشده است.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">نوع تراکنش</th>
                  <th className="py-3 px-4 font-semibold">شرح</th>
                  <th className="py-3 px-4 font-semibold">زمان</th>
                  <th className="py-3 px-4 font-semibold text-left">مبلغ</th>
                  <th className="py-3 px-4 font-semibold text-left">مانده پس از تراکنش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {walletTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {TX_TYPE_LABELS[tx.type]}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{tx.description}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeDate(tx.createdAt)}
                    </td>
                    <td
                      className={`py-3 px-4 font-semibold text-left whitespace-nowrap tabular-nums ${
                        tx.type === 'deposit' || tx.type === 'refund'
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'deposit' || tx.type === 'refund' ? '+' : '-'}
                      {formatToman(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-left whitespace-nowrap tabular-nums">
                      {formatToman(tx.balanceAfter)}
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
