import { useState } from 'react';
import { ExternalLink, Megaphone, Plus, Sparkles } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate, formatToman } from '../lib/format';
import { createAdCampaign, recordAdClick } from '../services/phase2';
import {
  AD_PLACEMENT_LABELS,
  AD_STATUS_LABELS,
  type AdPlacement,
} from '../types';

interface SponsoredAdsStripProps {
  placement?: AdPlacement;
  onOpenAdvertise: () => void;
}

export function SponsoredAdsStrip({
  placement,
  onOpenAdvertise,
}: SponsoredAdsStripProps) {
  const { user, activeAds } = useMarketplace();

  const matchingAds = placement
    ? activeAds.filter((ad) => ad.placement === placement)
    : activeAds;
  const displayedAds = (matchingAds.length > 0 ? matchingAds : activeAds).slice(0, 2);

  if (displayedAds.length === 0) return null;

  return (
    <section className="border-t border-slate-200 bg-white py-12">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Megaphone className="w-3.5 h-3.5 text-blue-700" />
              <span>تبلیغات و معرفی کسب‌وکارهای همکار</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              پیشنهادهای ویژه اسپانسرها و شرکای تجاری
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenAdvertise}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت تبلیغ کسب‌وکار شما</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {displayedAds.map((ad) => {
            const safeHref = /^https:\/\//i.test(ad.targetUrl) ? ad.targetUrl : '#';
            return (
              <article
                key={ad.id}
                className="bg-slate-50/70 border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span className="font-bold text-slate-800">{ad.brandName}</span>
                    <span>تبلیغ · {AD_PLACEMENT_LABELS[ad.placement]}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {ad.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-6 line-clamp-2">
                    {ad.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-4">
                  <span className="text-[11px] text-slate-400 font-mono truncate" dir="ltr">
                    {safeHref.replace(/^https:\/\//i, '').replace(/\/$/, '')}
                  </span>
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void recordAdClick(user, ad)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{ad.ctaLabel || 'مشاهده'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface CustomerAdsPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function CustomerAdsPanel({ onNotify }: CustomerAdsPanelProps) {
  const { user, profile, isAdmin, myAdCampaigns } = useMarketplace();

  const [brandName, setBrandName] = useState(profile?.companyName || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [ctaLabel, setCtaLabel] = useState('مشاهده پیشنهاد');
  const [placement, setPlacement] = useState<AdPlacement>('home_banner');
  const [budgetToman, setBudgetToman] = useState('3500000');
  const [durationDays, setDurationDays] = useState('14');
  const [submitting, setSubmitting] = useState(false);

  if (!user || !profile) return null;

  const totalClicks = myAdCampaigns.reduce((sum, ad) => sum + (ad.clicksCount || 0), 0);
  const activeCount = myAdCampaigns.filter((ad) => ad.status === 'active').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createAdCampaign(
        user,
        profile,
        {
          brandName,
          title,
          description,
          targetUrl,
          ctaLabel,
          placement,
          budgetToman: Number(budgetToman),
          durationDays: Number(durationDays),
        },
        isAdmin,
      );
      setTitle('');
      setDescription('');
      setTargetUrl('https://');
      onNotify(
        isAdmin
          ? 'کمپین تبلیغاتی شما بلافاصله فعال و در سایت منتشر شد.'
          : 'درخواست کمپین تبلیغاتی شما ثبت شد و پس از تایید مدیر در سایت نمایش داده می‌شود.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت کمپین تبلیغاتی.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Megaphone className="w-4 h-4" />
            <span>پنل تبلیغات مشتریان پروژه‌لینکس</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            معرفی برند و خدمات شما به هزاران کارفرما و فریلنسر
          </h2>
          <p className="text-xs text-slate-600">
            کمپین‌های ثبت‌شده پس از بررسی کوتاه در پنل مدیریت، در جایگاه انتخابی فعال شده و آمار کلیک آن‌ها به‌صورت زنده ثبت می‌شود.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
          <div>
            <div className="text-[11px] text-slate-500">کمپین فعال</div>
            <div className="text-xl font-bold text-slate-900 tabular-nums">
              {formatNumber(activeCount)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">کل کلیک‌های ثبت‌شده</div>
            <div className="text-xl font-bold text-emerald-700 tabular-nums">
              {formatNumber(totalClicks)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submit New Ad Campaign Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">ثبت کمپین تبلیغاتی جدید</h3>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <Sparkles className="w-3.5 h-3.5" />
                انتشار فوری مدیر
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              نام برند / شرکت تبلیغ‌کننده
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="مثلاً: کلودسرور پارس، آکادمی کدنویسی..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              تیتر تبلیغ
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: ۴۰٪ تخفیف سرور ابری اختصاصی برای توسعه‌دهندگان پروژه‌لینکس"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              توضیحات کوتاه تبلیغ
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              maxLength={360}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مزیت رقابتی، کد تخفیف یا توضیح مختصر خدمت خود را بنویسید..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                لینک مقصد (https)
              </label>
              <input
                type="url"
                dir="ltr"
                required
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.ir/offer"
                className="w-full px-3 py-2 text-xs text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                متن دکمه فراخوان (CTA)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="مشاهده پیشنهاد"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              جایگاه نمایش در پلتفرم
            </label>
            <select
              value={placement}
              onChange={(e) => setPlacement(e.target.value as AdPlacement)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            >
              {(Object.keys(AD_PLACEMENT_LABELS) as AdPlacement[]).map((key) => (
                <option key={key} value={key}>
                  {AD_PLACEMENT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                بودجه پیشنهادی (تومان)
              </label>
              <input
                type="number"
                required
                min={500000}
                max={500000000}
                step={250000}
                value={budgetToman}
                onChange={(e) => setBudgetToman(e.target.value)}
                className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                مدت نمایش (روز)
              </label>
              <input
                type="number"
                required
                min={1}
                max={90}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting
              ? 'در حال ثبت کمپین...'
              : isAdmin
                ? 'انتشار مستقیم کمپین تبلیغاتی'
                : 'ارسال کمپین جهت تایید مدیریت'}
          </button>
        </form>

        {/* User's Own Ad Campaigns List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              کمپین‌های ثبت‌شده شما ({formatNumber(myAdCampaigns.length)})
            </h3>
            <span className="text-xs text-slate-500">به‌روزرسانی زنده</span>
          </div>

          {myAdCampaigns.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                هنوز کمپین تبلیغاتی ثبت نکرده‌اید
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                از فرم سمت راست اولین آگهی برند، ابزار، رویداد یا محصول خود را ثبت کنید تا پس از تایید در صفحه اصلی و شاپ نمایش داده شود.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {myAdCampaigns.map((ad) => (
                <div key={ad.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-bold text-slate-800">{ad.brandName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{AD_PLACEMENT_LABELS[ad.placement]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(ad.createdAt)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{ad.title}</h4>
                    </div>

                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        ad.status === 'active'
                          ? 'text-emerald-700'
                          : ad.status === 'rejected'
                            ? 'text-red-700'
                            : ad.status === 'paused'
                              ? 'text-slate-600'
                              : 'text-amber-700'
                      }`}
                    >
                      {AD_STATUS_LABELS[ad.status]}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{ad.description}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>بودجه: {formatToman(ad.budgetToman)}</span>
                      <span aria-hidden="true">·</span>
                      <span>مدت: {formatNumber(ad.durationDays)} روز</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">
                        {formatNumber(ad.clicksCount || 0)} کلیک
                      </span>
                    </div>

                    {/^https:\/\//i.test(ad.targetUrl) && (
                      <a
                        href={ad.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                      >
                        <span>بررسی لینک مقصد</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
