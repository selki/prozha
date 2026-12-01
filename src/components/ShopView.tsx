import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Check, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { COVER_PRESETS } from '../data/seedCatalog';
import {
  calculatePlatformFee,
  formatNumber,
  formatToman,
  parseListInput,
} from '../lib/format';
import {
  createShopPackage,
  orderShopPackageWithEscrow,
} from '../services/marketplace';
import {
  CATEGORIES,
  CATEGORY_MAP,
  TIER_LABELS,
  type CategoryId,
  type ShopPackageItem,
  type ShopTier,
} from '../types';
import type { ReviewAggregate } from '../services/reviews';
import { SponsoredAdsStrip } from './CustomerAdsPanel';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';
import { MediaFrame } from './MediaFrame';
import { MondayMarketPanel } from './MondayMarketPanel';
import { RatingReviewSection } from './RatingReviewSection';

interface ShopViewProps {
  initialSearch?: string;
  initialCategory?: CategoryId | 'all';
  selectedPackageId: string | null;
  onSelectPackage: (pkg: ShopPackageItem | null) => void;
  requestedTab?: { tab: 'packages' | 'monday'; seq: number } | null;
  onOpenAuthModal?: () => void;
  onOpenAdvertise?: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onGoToWallet: () => void;
  onOrderSuccess: () => void;
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
}

export function ShopView({
  initialSearch = '',
  initialCategory = 'all',
  selectedPackageId,
  onSelectPackage,
  requestedTab,
  onOpenAuthModal,
  onOpenAdvertise,
  onNotify,
  onGoToWallet,
  onOrderSuccess,
  onOpenFreelancerProfile,
}: ShopViewProps) {
  const {
    user,
    profile,
    shopPackages,
    savedPackageIds,
    togglePackageBookmark,
    catalogSyncedToDb,
    signInWithGoogle,
  } = useMarketplace();

  const [shopTab, setShopTab] = useState<'packages' | 'monday'>('packages');
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<CategoryId | 'all'>(initialCategory);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'fast'>('popular');
  const [onlySaved, setOnlySaved] = useState(false);
  const [togglingSaveId, setTogglingSaveId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // PDP Purchase Module state
  const [selectedTier, setSelectedTier] = useState<ShopTier>('standard');
  const [requirements, setRequirements] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [packageReviewAgg, setPackageReviewAgg] = useState<ReviewAggregate | null>(null);

  // Create Package form state
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgCategory, setPkgCategory] = useState<CategoryId>('web-dev');
  const [pkgSummary, setPkgSummary] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgCover, setPkgCover] = useState(COVER_PRESETS[0].url);
  const [pkgDeliverables, setPkgDeliverables] = useState(
    'تحویل فایل سورس نهایی، پشتیبانی ۱۴ روزه، مستندات راه‌اندازی',
  );
  const [basicPrice, setBasicPrice] = useState('2500000');
  const [basicDays, setBasicDays] = useState('4');
  const [basicRev, setBasicRev] = useState('2');
  const [standardPrice, setStandardPrice] = useState('5000000');
  const [standardDays, setStandardDays] = useState('8');
  const [standardRev, setStandardRev] = useState('4');
  const [premiumPrice, setPremiumPrice] = useState('9000000');
  const [premiumDays, setPremiumDays] = useState('14');
  const [premiumRev, setPremiumRev] = useState('6');
  const [creatingPkg, setCreatingPkg] = useState(false);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (requestedTab) {
      setShopTab(requestedTab.tab);
      if (requestedTab.tab === 'monday') {
        onSelectPackage(null);
      }
    }
  }, [requestedTab, onSelectPackage]);

  const selectedPackage = useMemo(
    () => shopPackages.find((p) => p.id === selectedPackageId) || null,
    [shopPackages, selectedPackageId],
  );

  useEffect(() => {
    setPackageReviewAgg(null);
  }, [selectedPackageId]);

  const filteredPackages = useMemo(() => {
    const list = shopPackages.filter((pkg) => {
      if (category !== 'all' && pkg.category !== category) return false;
      if (onlySaved && !savedPackageIds.has(pkg.id)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${pkg.title} ${pkg.summary} ${pkg.sellerName} ${pkg.deliverables.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basicPrice - b.basicPrice);
    }
    if (sortBy === 'fast') {
      return [...list].sort((a, b) => a.basicDays - b.basicDays);
    }
    return [...list].sort((a, b) => b.ordersCount - a.ordersCount);
  }, [shopPackages, category, onlySaved, savedPackageIds, search, sortBy]);

  const handleToggleSavePackage = async (e: React.MouseEvent, pkg: ShopPackageItem) => {
    e.stopPropagation();
    if (!user) {
      onNotify('برای ذخیره بسته در فهرست نشان‌شده‌ها، ابتدا با حساب گوگل وارد شوید.', 'error');
      return;
    }
    setTogglingSaveId(pkg.id);
    try {
      const result = await togglePackageBookmark(pkg);
      onNotify(
        result === 'saved'
          ? 'بسته خدماتی در فهرست «بسته‌های ذخیره‌شده» شما ثبت شد.'
          : 'بسته خدماتی از فهرست نشان‌شده‌ها حذف شد.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی نشان.', 'error');
    } finally {
      setTogglingSaveId(null);
    }
  };

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPackage) return;
    if (!user || !profile) {
      onNotify('برای سفارش بسته با پرداخت امن ابتدا وارد حساب کاربری شوید.', 'error');
      return;
    }
    if (selectedPackage.isLocalPreview) {
      onNotify('لطفاً ابتدا با حساب مدیر همگام‌سازی کنید یا بسته‌های ثبت‌شده در پایگاه داده را سفارش دهید.', 'error');
      return;
    }
    const price =
      selectedTier === 'basic'
        ? selectedPackage.basicPrice
        : selectedTier === 'standard'
          ? selectedPackage.standardPrice
          : selectedPackage.premiumPrice;

    if (profile.walletBalance < price) {
      onNotify('موجودی کیف پول برای ثبت این سفارش کافی نیست. ابتدا کیف پول را شارژ کنید.', 'error');
      onGoToWallet();
      return;
    }

    setOrdering(true);
    try {
      await orderShopPackageWithEscrow(user, profile, selectedPackage, selectedTier, requirements);
      setRequirements('');
      onNotify('سفارش بسته خدماتی ثبت و مبلغ در حساب پرداخت امن بلوکه شد.');
      onOrderSuccess();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت سفارش.', 'error');
    } finally {
      setOrdering(false);
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onNotify('برای انتشار بسته خدماتی ابتدا با گوگل وارد شوید.', 'error');
      return;
    }
    setCreatingPkg(true);
    try {
      const deliverables = parseListInput(pkgDeliverables, 10);
      await createShopPackage(user, profile, {
        title: pkgTitle,
        category: pkgCategory,
        summary: pkgSummary,
        description: pkgDescription,
        coverImage: pkgCover,
        deliverables,
        basicPrice: Number(basicPrice),
        basicDays: Number(basicDays),
        basicRevisions: Number(basicRev),
        standardPrice: Number(standardPrice),
        standardDays: Number(standardDays),
        standardRevisions: Number(standardRev),
        premiumPrice: Number(premiumPrice),
        premiumDays: Number(premiumDays),
        premiumRevisions: Number(premiumRev),
      });
      setPkgTitle('');
      setPkgSummary('');
      setPkgDescription('');
      setShowCreateModal(false);
      onNotify('بسته خدماتی شما در پروژه‌لینکس شاپ منتشر شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در انتشار بسته خدماتی.', 'error');
    } finally {
      setCreatingPkg(false);
    }
  };

  // PDP: Contiguous Purchase Module
  if (selectedPackage) {
    const tierInfo = {
      basic: {
        price: selectedPackage.basicPrice,
        days: selectedPackage.basicDays,
        revisions: selectedPackage.basicRevisions,
        note: 'مناسب شروع سریع و تحویل هسته اصلی خدمت',
      },
      standard: {
        price: selectedPackage.standardPrice,
        days: selectedPackage.standardDays,
        revisions: selectedPackage.standardRevisions,
        note: 'پیشنهاد پرفروش با امکانات کامل و ویرایش بیشتر',
      },
      premium: {
        price: selectedPackage.premiumPrice,
        days: selectedPackage.premiumDays,
        revisions: selectedPackage.premiumRevisions,
        note: 'نسخه جامع سازمانی با پشتیبانی کامل و حداکثر انعطاف',
      },
    }[selectedTier];

    const feeEstimate = calculatePlatformFee(tierInfo.price);
    const hasEnoughBalance = profile ? profile.walletBalance >= tierInfo.price : false;

    const isSelectedSaved = savedPackageIds.has(selectedPackage.id);

    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectPackage(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به پروژه‌لینکس شاپ</span>
          </button>

          <button
            type="button"
            disabled={togglingSaveId === selectedPackage.id}
            onClick={(e) => void handleToggleSavePackage(e, selectedPackage)}
            aria-pressed={isSelectedSaved}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              isSelectedSaved
                ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isSelectedSaved ? 'fill-blue-700 text-blue-700' : ''}`}
            />
            <span>
              {togglingSaveId === selectedPackage.id
                ? 'در حال ذخیره...'
                : isSelectedSaved
                  ? 'ذخیره‌شده در نشان‌شده‌ها'
                  : 'ذخیره بسته'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left/Main Showcase Column */}
          <div className="lg:col-span-7 space-y-6">
            <MediaFrame
              src={selectedPackage.coverImage}
              alt={selectedPackage.title}
              aspectClass="aspect-[4/3]"
              className="rounded-xl border border-slate-200"
              fallbackTitle={selectedPackage.title}
            />

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{CATEGORY_MAP[selectedPackage.category]?.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatNumber(selectedPackage.ordersCount)} سفارش ثبت‌شده
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    امتیاز{' '}
                    {(packageReviewAgg && packageReviewAgg.count > 0
                      ? packageReviewAgg.overallAvg
                      : selectedPackage.rating
                    ).toFixed(1)}
                    {packageReviewAgg && packageReviewAgg.count > 0
                      ? ` (${formatNumber(packageReviewAgg.count)} دیدگاه)`
                      : ''}
                  </span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900 leading-snug">
                  {selectedPackage.title}
                </h1>
                <p className="text-sm text-slate-600">{selectedPackage.summary}</p>
              </div>

              <div className="py-4 border-y border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFreelancerProfile({
                        uid: selectedPackage.sellerId,
                        displayName: selectedPackage.sellerName,
                        headline: selectedPackage.sellerHeadline,
                      })
                    }
                    className="text-sm font-bold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    {selectedPackage.sellerName}
                  </button>
                  <div className="text-xs text-slate-500">{selectedPackage.sellerHeadline}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-emerald-700">متخصص تاییدشده</span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFreelancerProfile({
                        uid: selectedPackage.sellerId,
                        displayName: selectedPackage.sellerName,
                        headline: selectedPackage.sellerHeadline,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    مشاهده پروفایل و نظرات
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">توضیحات کامل بسته خدماتی</h2>
                <p className="text-sm text-slate-700 leading-7 whitespace-pre-line">
                  {selectedPackage.description}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <h2 className="text-base font-bold text-slate-900">اقلام تحویلی این بسته</h2>
                <ul className="space-y-2.5">
                  {selectedPackage.deliverables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Verified Shop Package Ratings & Reviews */}
            <RatingReviewSection
              mode="package"
              packageId={selectedPackage.id}
              freelancerId={selectedPackage.sellerId}
              freelancerName={selectedPackage.sellerName}
              allowSeedFallback={Boolean(
                selectedPackage.isLocalPreview ||
                  !catalogSyncedToDb ||
                  selectedPackage.sellerId.startsWith('showcase_'),
              )}
              onNotify={onNotify}
              onAggregateChange={setPackageReviewAgg}
            />
          </div>

          {/* Sticky Contiguous Purchase Module */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              {/* 3-Tier Segmented Selector */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['basic', 'standard', 'premium'] as ShopTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setSelectedTier(tier)}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      selectedTier === tier
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {TIER_LABELS[tier]}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-700">
                    {TIER_LABELS[selectedTier]}
                  </span>
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {formatToman(tierInfo.price)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{tierInfo.note}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 py-3.5 border-y border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500 block">زمان تحویل قطعی</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatNumber(tierInfo.days)} روز کاری
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">تعداد ویرایش رایگان</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatNumber(tierInfo.revisions)} نوبت
                  </span>
                </div>
              </div>

              {!user ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    برای خرید این بسته خدماتی با ضمانت پرداخت امن، وارد حساب کاربری خود شوید.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                  >
                    ورود با گوگل و ادامه سفارش
                  </button>
                </div>
              ) : (
                <form onSubmit={handleOrder} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نیازمندی‌ها و توضیحات سفارش برای مجری
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={5}
                      maxLength={2000}
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      placeholder="نام برند، هدف پروژه، لینک سایت فعلی یا جزئیات مورد نظر خود را وارد کنید..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">مبلغ قابل گروگذاری در پرداخت امن</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatToman(tierInfo.price)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">موجودی فعلی کیف پول شما</span>
                      <span
                        className={`font-semibold tabular-nums ${
                          hasEnoughBalance ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {formatToman(profile?.walletBalance || 0)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>کارمزد شفاف پلتفرم (کسر از سهم فروشنده هنگام تسویه)</span>
                      <span className="tabular-nums">{formatToman(feeEstimate)}</span>
                    </div>
                  </div>

                  {!hasEnoughBalance && (
                    <div className="flex items-center justify-between gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                      <span className="text-amber-900">
                        برای ثبت سفارش نیاز به شارژ کیف پول دارید.
                      </span>
                      <button
                        type="button"
                        onClick={onGoToWallet}
                        className="font-bold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        شارژ کیف پول
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={ordering}
                    className="w-full py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {ordering
                      ? 'در حال ثبت سفارش و پرداخت امن...'
                      : `سفارش ${TIER_LABELS[selectedTier]} با پرداخت امن`}
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  وجه سفارش تا زمان تایید تحویل نهایی توسط شما نزد پرداخت امن پروژه‌لینکس محفوظ می‌ماند.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // Shop Storefront Grid View
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {shopTab === 'monday'
              ? 'دوشنبه‌بازار کارها — تخفیف‌های هفتگی پروژه‌لینکس'
              : 'پروژه‌لینکس شاپ — فروشگاه بسته‌های خدماتی'}
          </h1>
          <p className="text-sm text-slate-600">
            {shopTab === 'monday'
              ? 'تخفیف‌های محدود یک روز در هفته (دوشنبه‌ها) برای خدمات تخصصی با ظرفیت مشخص'
              : 'خدمات تخصصی فریلنسرها در قالب بسته‌های شفاف سه‌سطحی با قیمت قطعی و خرید فوری'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setShopTab('packages')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                shopTab === 'packages'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              بسته‌های شاپ
            </button>
            <button
              type="button"
              onClick={() => setShopTab('monday')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                shopTab === 'monday'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              دوشنبه‌بازار (تخفیف دوشنبه‌ها)
            </button>
          </div>

          {shopTab === 'packages' && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>انتشار بسته خدماتی جدید</span>
            </button>
          )}
        </div>
      </div>

      {shopTab === 'monday' ? (
        <MondayMarketPanel onNotify={onNotify} onOpenAuthModal={onOpenAuthModal} />
      ) : (
        <>
          {/* Filters & Sorting Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              category === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            همه خدمات
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                category === cat.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی بسته خدماتی..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlySaved((prev) => !prev)}
            aria-pressed={onlySaved}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              onlySaved
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${onlySaved ? 'fill-blue-700 text-blue-700' : ''}`} />
            <span>نشان‌شده‌ها ({formatNumber(savedPackageIds.size)})</span>
          </button>
          <select
            aria-label="مرتب‌سازی بسته‌ها"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'popular' | 'price-asc' | 'fast')}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
          >
            <option value="popular">پرفروش‌ترین</option>
            <option value="price-asc">ارزان‌ترین</option>
            <option value="fast">سریع‌ترین تحویل</option>
          </select>
        </div>
      </div>

      {/* 3-Column Uniform Product Grid */}
      {filteredPackages.length === 0 ? (
        <div className="border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            بسته‌ای با این مشخصات یافت نشد
          </p>
          <p className="text-sm text-slate-500">
            جستجو را تغییر دهید یا بسته خدماتی خود را برای فروش منتشر کنید.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
              setOnlySaved(false);
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            نمایش همه بسته‌های شاپ
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPackages.map((pkg) => (
            <article
              key={pkg.id}
              onClick={() => onSelectPackage(pkg)}
              className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:-translate-y-0.5 hover:border-slate-300 transition-all duration-200 cursor-pointer flex flex-col"
            >
              <MediaFrame
                src={pkg.coverImage}
                alt={pkg.title}
                aspectClass="aspect-[4/3]"
                fallbackTitle={pkg.title}
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
                      <span className="truncate">{CATEGORY_MAP[pkg.category]?.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">تحویل {formatNumber(pkg.basicDays)} روزه</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums whitespace-nowrap">
                        {formatNumber(pkg.ordersCount)} سفارش
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={togglingSaveId === pkg.id}
                      onClick={(e) => void handleToggleSavePackage(e, pkg)}
                      aria-label={
                        savedPackageIds.has(pkg.id)
                          ? 'حذف بسته از نشان‌شده‌ها'
                          : 'ذخیره بسته در نشان‌شده‌ها'
                      }
                      aria-pressed={savedPackageIds.has(pkg.id)}
                      className={`p-1.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                        savedPackageIds.has(pkg.id)
                          ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          savedPackageIds.has(pkg.id) ? 'fill-blue-700 text-blue-700' : ''
                        }`}
                      />
                    </button>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors line-clamp-2">
                    {pkg.title}
                  </h2>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {pkg.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-600 truncate">{pkg.sellerName}</span>
                  <div className="text-left shrink-0">
                    <span className="text-[11px] text-slate-400 ml-1">از</span>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatToman(pkg.basicPrice)}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
        </>
      )}

      {onOpenAdvertise && (
        <div className="pt-4">
          <SponsoredAdsStrip placement="shop_banner" onOpenAdvertise={onOpenAdvertise} />
        </div>
      )}

      {/* Create Service Package Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  انتشار بسته خدماتی در پروژه‌لینکس شاپ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  خدمت تخصصی خود را با تعرفه شفاف سه‌سطحی برای فروش مستقیم کارفرمایان قرار دهید
                </p>
              </div>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setShowCreateModal(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!user ? (
              <div className="py-6 text-center space-y-4">
                <p className="text-sm text-slate-600">
                  برای فروش بسته‌های خدماتی در پروژه‌لینکس شاپ، ابتدا با حساب گوگل وارد شوید.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  ورود با گوگل
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreatePackage} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      عنوان بسته خدماتی
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={140}
                      value={pkgTitle}
                      onChange={(e) => setPkgTitle(e.target.value)}
                      placeholder="مثلاً: طراحی لندینگ پیج حرفه‌ای با نرخ تبدیل بالا"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      دسته‌بندی
                    </label>
                    <select
                      value={pkgCategory}
                      onChange={(e) => setPkgCategory(e.target.value as CategoryId)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    انتخاب تصویر کاور بسته
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setPkgCover(preset.url)}
                        className={`rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                          pkgCover === preset.url
                            ? 'border-blue-700'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                        title={preset.label}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    خلاصه کوتاه (نمایش روی کارت شاپ)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={10}
                    maxLength={300}
                    value={pkgSummary}
                    onChange={(e) => setPkgSummary(e.target.value)}
                    placeholder="ارزش اصلی بسته و خروجی آن را در یک جمله بنویسید..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    توضیحات کامل و فرآیند انجام کار
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={20}
                    maxLength={3000}
                    value={pkgDescription}
                    onChange={(e) => setPkgDescription(e.target.value)}
                    placeholder="شرح دقیق خدمات، ابزارهای مورد استفاده و نکاتی که خریدار باید بداند..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    اقلام تحویلی (با ویرگول جدا کنید)
                  </label>
                  <input
                    type="text"
                    required
                    value={pkgDeliverables}
                    onChange={(e) => setPkgDeliverables(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                {/* 3 Tiers Pricing Matrix */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="p-4 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="text-xs font-bold text-slate-900">بسته پایه</div>
                    <input
                      type="number"
                      min={100000}
                      step={100000}
                      required
                      value={basicPrice}
                      onChange={(e) => setBasicPrice(e.target.value)}
                      placeholder="قیمت (تومان)"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        required
                        value={basicDays}
                        onChange={(e) => setBasicDays(e.target.value)}
                        placeholder="روز تحویل"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        max={20}
                        required
                        value={basicRev}
                        onChange={(e) => setBasicRev(e.target.value)}
                        placeholder="ویرایش"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="p-4 border border-blue-200 bg-blue-50/30 rounded-lg space-y-2.5">
                    <div className="text-xs font-bold text-blue-900">بسته استاندارد</div>
                    <input
                      type="number"
                      min={100000}
                      step={100000}
                      required
                      value={standardPrice}
                      onChange={(e) => setStandardPrice(e.target.value)}
                      placeholder="قیمت (تومان)"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        required
                        value={standardDays}
                        onChange={(e) => setStandardDays(e.target.value)}
                        placeholder="روز تحویل"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        max={30}
                        required
                        value={standardRev}
                        onChange={(e) => setStandardRev(e.target.value)}
                        placeholder="ویرایش"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="p-4 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="text-xs font-bold text-slate-900">بسته ویژه</div>
                    <input
                      type="number"
                      min={100000}
                      step={100000}
                      required
                      value={premiumPrice}
                      onChange={(e) => setPremiumPrice(e.target.value)}
                      placeholder="قیمت (تومان)"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        required
                        value={premiumDays}
                        onChange={(e) => setPremiumDays(e.target.value)}
                        placeholder="روز تحویل"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        max={50}
                        required
                        value={premiumRev}
                        onChange={(e) => setPremiumRev(e.target.value)}
                        placeholder="ویرایش"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={creatingPkg}
                    className="px-6 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {creatingPkg ? 'در حال انتشار بسته...' : 'انتشار در پروژه‌لینکس شاپ'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
