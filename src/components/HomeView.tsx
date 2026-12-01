import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CalendarClock,
  Clock,
  Code2,
  Compass,
  FileText,
  Headphones,
  PenTool,
  Percent,
  Search,
  ShieldCheck,
  Star,
  Target,
  Wallet,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { TRUSTED_BUSINESSES } from '../data/homeShowcase';
import { getMondayMarketClock } from '../data/phase2Catalog';
import { HERO_IMAGE_URL } from '../data/seedCatalog';
import { formatNumber, formatRelativeDate, formatToman } from '../lib/format';
import {
  CATEGORY_MAP,
  type AppView,
  type CategoryId,
  type ProjectItem,
  type ShopPackageItem,
} from '../types';
import { AIJobMatcher } from './AIJobMatcher';
import { SponsoredAdsStrip } from './CustomerAdsPanel';
import { FaqSection } from './FaqSection';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';
import { MediaFrame } from './MediaFrame';
import { PortfolioShowcaseSection } from './PortfolioShowcaseSection';
import { ServicesDirectorySection } from './ServicesDirectorySection';
import { TopFreelancersSection } from './TopFreelancersSection';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onOpenProject: (project: ProjectItem) => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onQuickSearch: (term: string, target: 'projects' | 'shop') => void;
  onOpenPostProject: () => void;
  onFilterCategory: (cat: CategoryId, target: 'projects' | 'shop') => void;
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
  onOpenConsultation: () => void;
  onOpenMondayMarket: () => void;
  onOpenAdvertise: () => void;
}

const CATEGORY_STRIP: {
  id: CategoryId;
  label: string;
  Icon: typeof Code2;
}[] = [
  { id: 'web-dev', label: 'توسعه نرم‌افزار و آی‌تی', Icon: Code2 },
  { id: 'content', label: 'محتوا و ترجمه', Icon: FileText },
  { id: 'design', label: 'طراحی و خلاقیت', Icon: PenTool },
  { id: 'marketing', label: 'بازاریابی و فروش', Icon: Target },
  { id: 'admin', label: 'مالی و کسب‌وکار', Icon: Briefcase },
  { id: 'engineering', label: 'مهندسی و معماری', Icon: Compass },
];

export function HomeView({
  onNavigate,
  onOpenProject,
  onOpenPackage,
  onQuickSearch,
  onOpenPostProject,
  onFilterCategory,
  onOpenFreelancerProfile,
  onOpenConsultation,
  onOpenMondayMarket,
  onOpenAdvertise,
}: HomeViewProps) {
  const { projects, shopPackages, mondayDeals } = useMarketplace();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchTarget, setSearchTarget] = useState<'shop' | 'projects'>('projects');

  const openProjects = projects.filter((p) => p.status === 'open');
  const latestProjects = openProjects.slice(0, 3);
  const latestPackages = shopPackages.slice(0, 4);
  const featuredMondayDeals = mondayDeals.slice(0, 2);
  const mondayClock = getMondayMarketClock();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch(searchTerm.trim(), searchTarget);
  };

  return (
    <div className="bg-white">
      {/* Hero Banner with Editorial Backdrop & Unified Search */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 pt-6 pb-8">
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
          <img
            src={HERO_IMAGE_URL}
            alt="فضای کاری متخصصان و فریلنسرهای پروژه‌لینکس"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
          />
          <div
            className="absolute inset-0 bg-gradient-to-l from-slate-950/90 via-slate-950/75 to-slate-950/60"
            aria-hidden="true"
          />

          <div className="relative z-10 px-6 py-12 sm:px-10 sm:py-16 lg:py-20 max-w-3xl mx-auto text-center space-y-6">
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-white leading-[1.3]">
              انجام با کیفیت و سریع کار شما
              <br />
              با <span className="text-emerald-400">برترین متخصصان</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-200 max-w-xl mx-auto leading-relaxed">
              ثبت پروژه اختصاصی، خرید بسته‌های آماده از پروژه‌لینکس شاپ و تضمین پرداخت امن مرحله‌ای در{' '}
              <span className="font-mono" dir="ltr">
                prozhalinx.ir
              </span>
            </p>

            {/* Centered Search Box */}
            <form
              onSubmit={handleSearchSubmit}
              className="bg-white rounded-xl p-1.5 shadow-lg max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5"
            >
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchTarget('projects')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    searchTarget === 'projects'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  پروژه‌ها
                </button>
                <button
                  type="button"
                  onClick={() => setSearchTarget('shop')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    searchTarget === 'shop'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  پروژه‌لینکس شاپ
                </button>
              </div>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="جستجو مهارت، پروژه و متخصص..."
                  className="w-full pr-9 pl-3 py-2 text-sm text-slate-900 bg-transparent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                جستجو
              </button>
            </form>

            {/* Quick Action Strip */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenPostProject}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                ثبت سریع پروژه
              </button>
              <button
                type="button"
                onClick={onOpenConsultation}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>درخواست مشاوره رایگان</span>
              </button>
            </div>

            {/* Subtle Trusted Businesses Strip */}
            <div className="pt-4 space-y-2">
              <div className="text-[11px] text-slate-300">مورد اعتماد کسب‌وکارها و تیم‌های حرفه‌ای</div>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-white/85">
                {TRUSTED_BUSINESSES.map((brand) => (
                  <span key={brand}>{brand}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Specialty Icon Strip */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CATEGORY_STRIP.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onFilterCategory(id, 'projects')}
              className="group flex flex-col items-center justify-center gap-2.5 p-4 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 transition-colors text-center cursor-pointer"
            >
              <Icon className="w-6 h-6 text-slate-700 group-hover:text-emerald-700 transition-colors" />
              <span className="text-xs font-semibold text-slate-800 group-hover:text-slate-950 leading-snug">
                {label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* AI Job & Service Matcher: Automatic Personalized Recommendations */}
      <AIJobMatcher
        onOpenProject={onOpenProject}
        onOpenPackage={onOpenPackage}
        onNavigate={onNavigate}
      />

      {/* Section 1: Latest Posted Projects (3 Project Cards + 4th Quick Post CTA Card) */}
      <section className="border-t border-slate-200 bg-slate-50/50 py-14">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-slate-900">جدیدترین پروژه‌های ثبت‌شده</h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              <span>مشاهده همه پروژه‌ها</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {latestProjects.map((project) => (
              <article
                key={project.id}
                onClick={() => onOpenProject(project)}
                className="group bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-5 hover:-translate-y-0.5 hover:border-slate-300 transition-all duration-200 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    {formatRelativeDate(project.createdAt)} · {formatNumber(project.proposalsCount)} پیشنهاد
                  </div>
                  <h3 className="text-sm font-bold text-emerald-800 group-hover:text-emerald-700 leading-6 line-clamp-2">
                    {project.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-6 line-clamp-3">
                    {project.description}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-700 font-semibold tabular-nums">
                  <Wallet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    از {formatToman(project.budgetMin)} تا {formatToman(project.budgetMax)}
                  </span>
                </div>
              </article>
            ))}

            {/* 4th Card: Post Your Project CTA Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-4">
              <div className="space-y-2">
                <h3 className="text-base font-bold text-slate-900">پروژه خود را ثبت کنید</h3>
                <p className="text-xs text-slate-600 leading-6">
                  با ایجاد پروژه امکان همکاری با هزاران متخصص تاییدشده را با تضمین پرداخت امن خواهید داشت.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPostProject}
                className="px-6 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                ثبت سریع پروژه
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Top Freelancers with Category Underline Tabs */}
      <TopFreelancersSection onOpenFreelancerProfile={onOpenFreelancerProfile} />

      {/* Section 3: Latest Prozhalinx Shop Packages (4-Column Grid) */}
      <section className="border-t border-slate-200 bg-slate-50/60 py-14">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-slate-900">
              جدیدترین محصولات پروژه‌لینکس شاپ
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              <span>مشاهده همه محصولات</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {latestPackages.map((pkg) => (
              <article
                key={pkg.id}
                onClick={() => onOpenPackage(pkg)}
                className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:-translate-y-0.5 hover:border-slate-300 transition-all duration-200 cursor-pointer flex flex-col"
              >
                <MediaFrame
                  src={pkg.coverImage}
                  alt={pkg.title}
                  aspectClass="aspect-[4/3]"
                  fallbackTitle={pkg.title}
                />

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-6 line-clamp-2">
                      {pkg.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatNumber(pkg.basicDays)} روز
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        از {formatToman(pkg.basicPrice)}
                      </span>
                    </div>
                  </div>

                  {/* Seller + Rating + View CTA */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 max-w-full">
                        <span className="truncate">{pkg.sellerName}</span>
                        <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span className="font-semibold text-slate-800">
                          {pkg.rating.toFixed(1)}
                        </span>
                        <span>({formatNumber(pkg.ordersCount)})</span>
                      </div>
                    </div>

                    <span className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 group-hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0">
                      مشاهده
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3.5: Monday Market Weekly Discount Highlight */}
      {featuredMondayDeals.length > 0 && (
        <section className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-6">
            <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <CalendarClock className="w-4 h-4" />
                  <span>
                    {mondayClock.isMondayToday
                      ? `دوشنبه‌بازار امروز باز است · ${formatNumber(mondayClock.hoursRemaining)} ساعت باقی‌مانده`
                      : `امروز ${mondayClock.tehranDayLabel} · ${formatNumber(mondayClock.daysUntilMonday)} روز و ${formatNumber(mondayClock.hoursRemaining)} ساعت تا دوشنبه‌بازار`}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold">
                  دوشنبه‌بازار کارها — تخفیف‌های ویژه یک روز در هفته
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  خدمات پرتقاضای متخصصان با ۱۰ تا ۷۰ درصد تخفیف محدود هر دوشنبه
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMondayMarket}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap self-start lg:self-auto cursor-pointer shrink-0"
              >
                <span>مشاهده همه تخفیف‌های دوشنبه‌بازار</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {featuredMondayDeals.map((deal) => (
                <article
                  key={deal.id}
                  onClick={onOpenMondayMarket}
                  className="bg-slate-50/70 border border-slate-200 hover:border-slate-300 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {CATEGORY_MAP[deal.category]?.shortLabel} · {deal.sellerName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 tabular-nums">
                        <Percent className="w-3.5 h-3.5" />
                        <span>{formatNumber(deal.discountPercent)}٪ تخفیف</span>
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{deal.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-6">
                      {deal.description}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-3 tabular-nums">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs text-slate-400 line-through">
                        {formatToman(deal.originalPrice)}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatToman(deal.dealPrice)}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700">
                      رزرو در دوشنبه‌بازار
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section 4: Freelancer Portfolio Showcase Gallery */}
      <PortfolioShowcaseSection
        onOpenFreelancerProfile={onOpenFreelancerProfile}
        onOpenPackage={onOpenPackage}
        onOpenPostProject={onOpenPostProject}
      />

      {/* Section 5: Safe Payment (Escrow) Trust Architecture */}
      <section className="border-t border-slate-200 bg-slate-50/70 py-14">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>سیستم پرداخت امن مرحله‌ای (Escrow)</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                امنیت مالی کامل برای کارفرما و فریلنسر در تمام قراردادها
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('escrow')}
              className="px-5 py-2.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors whitespace-nowrap self-start lg:self-auto cursor-pointer"
            >
              مدیریت کیف پول و پرداخت امن
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <div className="text-xs font-semibold text-emerald-700">۰۱. گروگذاری وجه</div>
              <h3 className="text-base font-bold text-slate-900">
                تامین بودجه پیش از شروع کار
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                هنگام انتخاب فریلنسر یا خرید بسته از شاپ، مبلغ قرارداد در حساب پرداخت امن بلوکه می‌شود تا فریلنسر با اطمینان کامل کار را آغاز کند.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <div className="text-xs font-semibold text-emerald-700">۰۲. تحویل و بازبینی</div>
              <h3 className="text-base font-bold text-slate-900">
                بررسی کیفیت پیش از پرداخت نهایی
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                فریلنسر خروجی نهایی را در میز کار ثبت می‌کند و کارفرما پیش از آزادسازی وجه، تمام اقلام تحویلی و کیفیت اجرا را بررسی می‌نماید.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <div className="text-xs font-semibold text-emerald-700">۰۳. آزادسازی و ثبت دفتر کل</div>
              <h3 className="text-base font-bold text-slate-900">
                تسویه شفاف با کارمزد مشخص
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                پس از تایید کارفرما، وجه به صورت آنی آزاد شده و تمام مراحل شارژ، گروگذاری و تسویه در دفتر کل تراکنش‌های کیف پول ثبت می‌شود.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5.5: Customer Sponsored Business Ads */}
      <SponsoredAdsStrip placement="home_banner" onOpenAdvertise={onOpenAdvertise} />

      {/* Section 6: Trust-Building FAQ */}
      <FaqSection onNavigate={onNavigate} onOpenPostProject={onOpenPostProject} />

      {/* Section 7: Pre-Footer Order CTA & Interactive Services Directory */}
      <ServicesDirectorySection
        onOpenPostProject={onOpenPostProject}
        onOpenConsultation={onOpenConsultation}
        onQuickSearch={onQuickSearch}
      />
    </div>
  );
}
