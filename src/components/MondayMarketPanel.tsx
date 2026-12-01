import { useMemo, useState } from 'react';
import { CalendarClock, Percent, Plus, Tag, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { getMondayMarketClock } from '../data/phase2Catalog';
import { formatNumber, formatToman } from '../lib/format';
import { claimMondayDeal, createMondayDeal } from '../services/phase2';
import {
  CATEGORIES,
  CATEGORY_MAP,
  type CategoryId,
  type MondayDealItem,
} from '../types';

interface MondayMarketPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onOpenAuthModal?: () => void;
}

export function MondayMarketPanel({ onNotify, onOpenAuthModal }: MondayMarketPanelProps) {
  const { user, profile, mondayDeals } = useMarketplace();
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Publish Monday Deal form state
  const [title, setTitle] = useState('');
  const [dealCategory, setDealCategory] = useState<CategoryId>('web-dev');
  const [description, setDescription] = useState('');
  const [originalPrice, setOriginalPrice] = useState('5000000');
  const [discountPercent, setDiscountPercent] = useState('30');
  const [deliveryDays, setDeliveryDays] = useState('5');
  const [quotaLimit, setQuotaLimit] = useState('10');
  const [submitting, setSubmitting] = useState(false);

  const clock = getMondayMarketClock();

  const filteredDeals = useMemo(() => {
    if (category === 'all') return mondayDeals;
    return mondayDeals.filter((d) => d.category === category);
  }, [mondayDeals, category]);

  const computedDealPrice = Math.max(
    50000,
    Math.round(Number(originalPrice || 0) * (1 - Number(discountPercent || 0) / 100)),
  );

  const handleClaim = async (deal: MondayDealItem) => {
    if (!user) {
      if (onOpenAuthModal) {
        onOpenAuthModal();
      } else {
        onNotify('برای رزرو تخفیف دوشنبه‌بازار ابتدا وارد حساب کاربری شوید.', 'error');
      }
      return;
    }
    setClaimingId(deal.id);
    try {
      await claimMondayDeal(user, deal);
      onNotify(`ظرفیت تخفیف ${formatNumber(deal.discountPercent)}٪ برای «${deal.title}» رزرو شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در رزرو پیشنهاد.', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onNotify('برای ثبت پیشنهاد دوشنبه‌بازار ابتدا وارد حساب کاربری شوید.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createMondayDeal(user, profile, {
        title,
        category: dealCategory,
        description,
        originalPrice: Number(originalPrice),
        discountPercent: Number(discountPercent),
        deliveryDays: Number(deliveryDays),
        quotaLimit: Number(quotaLimit),
      });
      setTitle('');
      setDescription('');
      setShowCreateModal(false);
      onNotify('پیشنهاد ویژه دوشنبه‌بازار شما با موفقیت منتشر شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت پیشنهاد دوشنبه‌بازار.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Monday Market Banner Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <CalendarClock className="w-4 h-4" />
            <span>
              {clock.isMondayToday
                ? `دوشنبه‌بازار امروز فعال است · ${formatNumber(clock.hoursRemaining)} ساعت و ${formatNumber(clock.minutesRemaining)} دقیقه تا پایان`
                : `امروز ${clock.tehranDayLabel} · ${formatNumber(clock.daysUntilMonday)} روز و ${formatNumber(clock.hoursRemaining)} ساعت تا دوشنبه‌بازار بعدی`}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold">
            دوشنبه‌بازار کارها — تخفیف‌های ویژه یک روز در هفته (۱۰ تا ۷۰ درصد)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            هر دوشنبه متخصصان برگزیده پروژه‌لینکس بسته‌های پرتقاضای طراحی، برنامه‌نویسی، سئو و محتوا را با ظرفیت محدود و قیمت تخفیف‌خورده ارائه می‌کنند.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user && onOpenAuthModal) {
              onOpenAuthModal();
              return;
            }
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap self-start lg:self-auto cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت پیشنهاد دوشنبه‌بازار</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            category === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          همه تخفیف‌ها ({formatNumber(mondayDeals.length)})
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              category === c.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {c.shortLabel}
          </button>
        ))}
      </div>

      {/* Deals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredDeals.map((deal) => {
          const remaining = Math.max(0, deal.quotaLimit - deal.claimedCount);
          const fillPct = Math.min(100, Math.round((deal.claimedCount / Math.max(1, deal.quotaLimit)) * 100));
          const isSoldOut = remaining === 0;
          const isOwner = Boolean(user && deal.sellerId === user.uid);

          return (
            <article
              key={deal.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    {CATEGORY_MAP[deal.category]?.shortLabel} · مجری: {deal.sellerName} · تحویل{' '}
                    {formatNumber(deal.deliveryDays)} روزه
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 tabular-nums">
                    <Percent className="w-3.5 h-3.5" />
                    <span>{formatNumber(deal.discountPercent)}٪ تخفیف دوشنبه</span>
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 leading-snug">{deal.title}</h3>
                <p className="text-xs text-slate-600 leading-6">{deal.description}</p>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      ظرفیت رزروشده: {formatNumber(deal.claimedCount)} از {formatNumber(deal.quotaLimit)}
                    </span>
                    <span className={remaining <= 2 ? 'text-amber-700 font-semibold' : ''}>
                      {isSoldOut ? 'تکمیل ظرفیت' : `${formatNumber(remaining)} ظرفیت باقی‌مانده`}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 tabular-nums">
                    <div className="text-xs text-slate-400 line-through">
                      {formatToman(deal.originalPrice)}
                    </div>
                    <div className="text-base font-extrabold text-slate-900">
                      {formatToman(deal.dealPrice)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSoldOut || isOwner || claimingId === deal.id}
                    onClick={() => void handleClaim(deal)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>
                      {isOwner
                        ? 'پیشنهاد شما'
                        : isSoldOut
                          ? 'ظرفیت تکمیل شد'
                          : claimingId === deal.id
                            ? 'در حال رزرو...'
                            : 'رزرو با تخفیف دوشنبه'}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Monday Deal Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  انتشار پیشنهاد تخفیف‌دار در دوشنبه‌بازار
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تخفیف بین ۱۰ تا ۷۰ درصد با ظرفیت محدود برای جذب سریع مشتریان جدید
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  عنوان خدمت دوشنبه‌بازار *
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: طراحی لندینگ‌پیج فروشگاهی با ۴۰٪ تخفیف دوشنبه"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    دسته‌بندی
                  </label>
                  <select
                    value={dealCategory}
                    onChange={(e) => setDealCategory(e.target.value as CategoryId)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    قیمت اصلی (تومان)
                  </label>
                  <input
                    type="number"
                    required
                    min={100000}
                    step={100000}
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    درصد تخفیف (۱۰ تا ۷۰٪)
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    max={70}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      تحویل (روز)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={90}
                      value={deliveryDays}
                      onChange={(e) => setDeliveryDays(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ظرفیت (نفر)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={200}
                      value={quotaLimit}
                      onChange={(e) => setQuotaLimit(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between tabular-nums">
                <span>قیمت نهایی دوشنبه‌بازار برای خریدار:</span>
                <span className="font-extrabold">{formatToman(computedDealPrice)}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  شرح دقیق اقلام تحویلی *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={15}
                  maxLength={1200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مشخص کنید خریدار دقیقاً چه خروجی‌هایی با این تخفیف دریافت می‌کند..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting ? 'در حال انتشار...' : 'انتشار در دوشنبه‌بازار'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
