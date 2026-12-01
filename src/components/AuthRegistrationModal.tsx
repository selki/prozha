import { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Layers,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { parseListInput } from '../lib/format';
import { updateUserProfile } from '../services/marketplace';
import {
  ACCOUNT_ROLE_LABELS,
  AVAILABILITY_LABELS,
  CATEGORIES,
  ENTITY_TYPE_LABELS,
  TEAM_SIZE_LABELS,
  type AccountRole,
  type AvailabilityStatus,
  type CategoryId,
  type EmployerEntityType,
  type TeamSize,
} from '../types';

interface AuthRegistrationModalProps {
  open: boolean;
  initialRole?: AccountRole;
  onClose: () => void;
  onComplete: (openIdentityTab?: boolean) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const ROLE_OPTIONS: {
  id: AccountRole;
  title: string;
  subtitle: string;
  Icon: typeof Briefcase;
}[] = [
  {
    id: 'freelancer',
    title: 'فریلنسر و متخصص',
    subtitle: 'ارسال پیشنهاد پروژه، فروش بسته در شاپ و دریافت وجه از پرداخت امن',
    Icon: Briefcase,
  },
  {
    id: 'employer',
    title: 'کارفرما و کسب‌وکار',
    subtitle: 'ثبت پروژه، انتخاب متخصص، مدیریت مایلستون و پرداخت مرحله‌ای',
    Icon: Building2,
  },
  {
    id: 'both',
    title: 'هر دو نقش (فریلنسر و کارفرما)',
    subtitle: 'دسترسی کامل هم‌زمان برای برون‌سپاری پروژه و انجام کار تخصصی',
    Icon: Layers,
  },
];

export function AuthRegistrationModal({
  open,
  initialRole = 'freelancer',
  onClose,
  onComplete,
  onNotify,
}: AuthRegistrationModalProps) {
  const { user, profile, signingIn, signInWithGoogle } = useMarketplace();

  const [role, setRole] = useState<AccountRole>(initialRole);
  const [displayName, setDisplayName] = useState('');
  const [headline, setHeadline] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState<CategoryId>('web-dev');
  const [city, setCity] = useState('تهران');
  const [bio, setBio] = useState('');

  // Freelancer fields
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [hourlyRate, setHourlyRate] = useState('450000');
  const [availability, setAvailability] = useState<AvailabilityStatus>('project_based');
  const [education, setEducation] = useState('');
  const [languagesText, setLanguagesText] = useState('فارسی، انگلیسی');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  // Employer fields
  const [entityType, setEntityType] = useState<EmployerEntityType>('company');
  const [companyName, setCompanyName] = useState('');
  const [companyIndustry, setCompanyIndustry] = useState('');
  const [teamSize, setTeamSize] = useState<TeamSize>('2_10');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [hiringFocus, setHiringFocus] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (profile) {
      setRole(profile.accountRole || initialRole);
      setDisplayName(profile.displayName || '');
      setHeadline(profile.headline || '');
      setPrimaryCategory(profile.primaryCategory || 'web-dev');
      setCity(profile.city || 'تهران');
      setBio(profile.bio || '');
      setSkillsText((profile.skills || []).join('، '));
      setExperienceYears(String(profile.experienceYears ?? 3));
      setHourlyRate(String(profile.hourlyRate ?? 450000));
      setAvailability(profile.availability || 'project_based');
      setEducation(profile.education || '');
      setLanguagesText((profile.languages && profile.languages.length > 0 ? profile.languages : ['فارسی']).join('، '));
      setPortfolioUrl(profile.portfolioUrl || '');
      setEntityType(profile.entityType || 'company');
      setCompanyName(profile.companyName || '');
      setCompanyIndustry(profile.companyIndustry || '');
      setTeamSize(profile.teamSize || '2_10');
      setCompanyWebsite(profile.companyWebsite || '');
      setHiringFocus(profile.hiringFocus || '');
    } else {
      setRole(initialRole);
    }
  }, [open, profile, initialRole]);

  if (!open) return null;

  const showFreelancerFields = role === 'freelancer' || role === 'both';
  const showEmployerFields = role === 'employer' || role === 'both';

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ورود با گوگل تکمیل نشد.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    }
  };

  const handleSaveRegistration = async (e: React.FormEvent, goToIdentity = false) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    if (displayName.trim().length < 2) {
      setErrorMsg('لطفاً نام و نام خانوادگی معتبر وارد کنید.');
      return;
    }
    if (showFreelancerFields && parseListInput(skillsText, 10).length === 0) {
      setErrorMsg('برای حساب فریلنسری، حداقل یک مهارت تخصصی وارد کنید.');
      return;
    }
    if (showEmployerFields && entityType === 'company' && companyName.trim().length < 2) {
      setErrorMsg('برای کارفرمای حقوقی، وارد کردن نام شرکت یا برند الزامی است.');
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(user, {
        displayName,
        headline:
          headline.trim() ||
          (role === 'employer'
            ? companyName.trim()
              ? `کارفرما در ${companyName.trim()}`
              : 'کارفرمای پروژه‌لینکس'
            : 'متخصص پروژه‌لینکس'),
        bio,
        skills: showFreelancerFields ? parseListInput(skillsText, 10) : [],
        accountRole: role,
        onboardingCompleted: true,
        primaryCategory,
        city,
        ...(showFreelancerFields
          ? {
              experienceYears: Number(experienceYears) || 0,
              hourlyRate: Number(hourlyRate) || 0,
              availability,
              education,
              portfolioUrl,
              languages: parseListInput(languagesText, 6),
            }
          : {}),
        ...(showEmployerFields
          ? {
              entityType,
              companyName,
              companyIndustry,
              teamSize,
              companyWebsite,
              hiringFocus,
            }
          : {}),
      });
      onNotify(`ثبت‌نام کامل شما با نقش «${ACCOUNT_ROLE_LABELS[role]}» ذخیره شد.`);
      onComplete(goToIdentity);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات ثبت‌نام.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ورود و ثبت‌نام تفکیک‌شده پروژه‌لینکس"
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full my-6 overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-blue-700">
              {user ? 'گام ۲ از ۲ · تکمیل پرونده تخصصی' : 'گام ۱ از ۲ · انتخاب نقش و ورود امن'}
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {user
                ? 'تکمیل ثبت‌نام فریلنسر / کارفرما در پروژه‌لینکس'
                : 'ورود و ثبت‌نام در بازارکار پروژه‌لینکس'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن پنجره ثبت‌نام"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Role Selection Cards (Always selectable so user can switch before/after login) */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              نقش خود را در پروژه‌لینکس انتخاب کنید
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROLE_OPTIONS.map((opt) => {
                const selected = role === opt.id;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRole(opt.id)}
                    aria-pressed={selected}
                    className={`text-right p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                      selected
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={`w-5 h-5 ${selected ? 'text-blue-700' : 'text-slate-500'}`}
                      />
                      {selected && <CheckCircle2 className="w-4 h-4 text-blue-700" />}
                    </div>
                    <div className="text-sm font-bold text-slate-900">{opt.title}</div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {!user ? (
            /* Step 1: Google Sign-In Gate */
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                  <span>ادامه ثبت‌نام با نقش «{ACCOUNT_ROLE_LABELS[role]}»</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  پس از احراز حساب با گوگل، فرم تکمیل اطلاعات تخصصی متناسب با نقش انتخابی شما باز می‌شود و می‌توانید بلافاصله احراز هویت شاهکار را نیز انجام دهید.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleGoogleLogin()}
                  className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {signingIn ? 'در حال اتصال به گوگل...' : 'ورود با حساب گوگل و ادامه ثبت‌نام'}
                </button>
                <span className="text-[11px] text-slate-500">
                  حساب‌های قبلی نیز پس از ورود می‌توانند نقش و اطلاعات خود را تکمیل کنند.
                </span>
              </div>
            </div>
          ) : (
            /* Step 2: Comprehensive Role-Tailored Registration Form */
            <form onSubmit={(e) => void handleSaveRegistration(e, false)} className="space-y-6 border-t border-slate-200 pt-6">
              {/* Section A: Basic Information */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">اطلاعات پایه حساب</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نام و نام خانوادگی *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      عنوان تخصصی / سمت شغلی *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder={
                        role === 'employer'
                          ? 'مثلاً: مدیر محصول · بنیان‌گذار استارتاپ'
                          : 'مثلاً: توسعه‌دهنده ارشد React و Node.js'
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      حوزه اصلی فعالیت
                    </label>
                    <select
                      value={primaryCategory}
                      onChange={(e) => setPrimaryCategory(e.target.value as CategoryId)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      شهر / استان
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="تهران، اصفهان، مشهد..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    معرفی حرفه‌ای و خلاصه سوابق
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="توضیح کوتاهی درباره تخصص، پروژه‌های شاخص یا نیازهای کسب‌وکار خود بنویسید..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {/* Section B: Freelancer Specialized Registration Fields */}
              {showFreelancerFields && (
                <div className="space-y-4 pt-5 border-t border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">مشخصات تخصصی فریلنسر</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        مهارت‌های کلیدی (با ویرگول جدا کنید — حداکثر ۱۰ مهارت) *
                      </label>
                      <input
                        type="text"
                        required={showFreelancerFields}
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="React، TypeScript، طراحی رابط کاربری، وردپرس، سئو"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        سابقه کار تخصصی (سال)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        نرخ ساعتی پیشنهادی (تومان)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50000000}
                        step={50000}
                        value={hourlyRate}
                        onChange={(e) => setHourlyRate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        وضعیت دسترس‌پذیری
                      </label>
                      <select
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      >
                        {(Object.keys(AVAILABILITY_LABELS) as AvailabilityStatus[]).map((k) => (
                          <option key={k} value={k}>
                            {AVAILABILITY_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        زبان‌ها (با ویرگول جدا کنید)
                      </label>
                      <input
                        type="text"
                        value={languagesText}
                        onChange={(e) => setLanguagesText(e.target.value)}
                        placeholder="فارسی، انگلیسی"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        تحصیلات / گواهینامه تخصصی
                      </label>
                      <input
                        type="text"
                        maxLength={140}
                        value={education}
                        onChange={(e) => setEducation(e.target.value)}
                        placeholder="مثلاً: کارشناسی مهندسی نرم‌افزار"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        لینک نمونه‌کار / گیت‌هاب / بیهنس (اختیاری)
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        maxLength={200}
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                        placeholder="https://portfolio.example.ir"
                        className="w-full px-3.5 py-2.5 text-sm text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Section C: Employer / Company Registration Fields */}
              {showEmployerFields && (
                <div className="space-y-4 pt-5 border-t border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">مشخصات کارفرما و کسب‌وکار</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        نوع شخصیت کارفرما
                      </label>
                      <select
                        value={entityType}
                        onChange={(e) => setEntityType(e.target.value as EmployerEntityType)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      >
                        {(Object.keys(ENTITY_TYPE_LABELS) as EmployerEntityType[]).map((k) => (
                          <option key={k} value={k}>
                            {ENTITY_TYPE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        نام شرکت یا برند {entityType === 'company' ? '*' : '(اختیاری)'}
                      </label>
                      <input
                        type="text"
                        required={showEmployerFields && entityType === 'company'}
                        maxLength={100}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="مثلاً: گروه فناوری پارس"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        صنعت و حوزه کسب‌وکار
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={companyIndustry}
                        onChange={(e) => setCompanyIndustry(e.target.value)}
                        placeholder="فروشگاه اینترنتی، فین‌تک، آموزش، خدمات..."
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        اندازه تیم
                      </label>
                      <select
                        value={teamSize}
                        onChange={(e) => setTeamSize(e.target.value as TeamSize)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      >
                        {(Object.keys(TEAM_SIZE_LABELS) as TeamSize[]).map((k) => (
                          <option key={k} value={k}>
                            {TEAM_SIZE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        وب‌سایت شرکت یا کسب‌وکار (اختیاری)
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        maxLength={200}
                        value={companyWebsite}
                        onChange={(e) => setCompanyWebsite(e.target.value)}
                        placeholder="https://company.ir"
                        className="w-full px-3.5 py-2.5 text-sm text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        نیازهای اصلی برون‌سپاری
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={hiringFocus}
                        onChange={(e) => setHiringFocus(e.target.value)}
                        placeholder="مثلاً: طراحی سایت، تولید محتوای سئو و کمپین تبلیغاتی"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {errorMsg}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {saving ? 'در حال ذخیره...' : 'تکمیل ثبت‌نام و ورود به میز کار'}
                  </button>
                  {profile?.identityStatus !== 'verified' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={(e) => void handleSaveRegistration(e, true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>ذخیره و ادامه به احراز هویت شاهکار</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  تکمیل در زمان دیگر
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
