import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Bell, LogOut, ShieldCheck, Star, UserCheck } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate, formatToman, parseListInput } from '../lib/format';
import { updateUserProfile } from '../services/marketplace';
import { buildReviewId } from '../services/reviews';
import {
  ACCOUNT_ROLE_LABELS,
  AVAILABILITY_LABELS,
  CATEGORIES,
  CATEGORY_MAP,
  ENTITY_TYPE_LABELS,
  IDENTITY_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  TEAM_SIZE_LABELS,
  TIER_LABELS,
  type AccountRole,
  type AppView,
  type ArticleItem,
  type AvailabilityStatus,
  type CategoryId,
  type EmployerEntityType,
  type ProjectItem,
  type ReviewTargetRole,
  type ShopPackageItem,
  type TeamSize,
} from '../types';
import { AdminArticleManager } from './AdminArticleManager';
import { Chat } from './Chat';
import { CustomerAdsPanel } from './CustomerAdsPanel';
import { FreelancerPersonalityHub } from './FreelancerPersonalityHub';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';
import { IdentityVerificationPanel } from './IdentityVerificationPanel';
import { InterviewRoomPanel } from './InterviewRoomPanel';
import { NotificationCenter } from './NotificationCenter';
import { ProjectMilestones } from './ProjectMilestones';
import { RatingReviewSection } from './RatingReviewSection';
import { ResumeBuilder } from './ResumeBuilder';
import { SavedItemsPanel } from './SavedItemsPanel';
import { AdminDashboard } from './AdminDashboard';
import { WorkspaceAnalyticsWidget } from './WorkspaceAnalyticsWidget';

export type WorkspaceTab =
  | 'notifications'
  | 'orders'
  | 'projects'
  | 'messages'
  | 'interviews'
  | 'packages'
  | 'saved'
  | 'resume'
  | 'personality'
  | 'ads'
  | 'identity'
  | 'profile'
  | 'articles'
  | 'admin';

interface WorkspaceViewProps {
  onNavigate: (view: AppView) => void;
  onOpenProject: (project: ProjectItem) => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onOpenArticle: (article: ArticleItem) => void;
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
  onOpenRegistrationModal?: () => void;
  requestedTab?: { tab: WorkspaceTab; seq: number } | null;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function WorkspaceView({
  onNavigate,
  onOpenProject,
  onOpenPackage,
  onOpenArticle,
  onOpenFreelancerProfile,
  onOpenRegistrationModal,
  requestedTab,
  onNotify,
}: WorkspaceViewProps) {
  const {
    user,
    profile,
    isAdmin,
    projects,
    shopPackages,
    adminArticles,
    myBuyerOrders,
    mySellerOrders,
    projectThreads,
    myAuthoredReviews,
    savedItems,
    myAdCampaigns,
    myInterviewRooms,
    unreadNotificationsCount,
    signInWithGoogle,
    logout,
  } = useMarketplace();

  const [tab, setTab] = useState<WorkspaceTab>('orders');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [profileReviewsTab, setProfileReviewsTab] = useState<ReviewTargetRole>('freelancer');

  // Full Freelancer / Employer Profile form state
  const [accountRole, setAccountRole] = useState<AccountRole>('both');
  const [displayName, setDisplayName] = useState('');
  const [headline, setHeadline] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState<CategoryId>('web-dev');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState('0');
  const [hourlyRate, setHourlyRate] = useState('0');
  const [availability, setAvailability] = useState<AvailabilityStatus>('project_based');
  const [education, setEducation] = useState('');
  const [languagesText, setLanguagesText] = useState('فارسی');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [entityType, setEntityType] = useState<EmployerEntityType>('individual');
  const [companyName, setCompanyName] = useState('');
  const [companyIndustry, setCompanyIndustry] = useState('');
  const [teamSize, setTeamSize] = useState<TeamSize>('1');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [hiringFocus, setHiringFocus] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab.tab);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (profile) {
      setAccountRole(profile.accountRole || 'both');
      setDisplayName(profile.displayName || '');
      setHeadline(profile.headline || '');
      setPrimaryCategory(profile.primaryCategory || 'web-dev');
      setCity(profile.city || '');
      setBio(profile.bio || '');
      setSkillsText((profile.skills || []).join('، '));
      setExperienceYears(String(profile.experienceYears ?? 0));
      setHourlyRate(String(profile.hourlyRate ?? 0));
      setAvailability(profile.availability || 'project_based');
      setEducation(profile.education || '');
      setLanguagesText(
        (profile.languages && profile.languages.length > 0 ? profile.languages : ['فارسی']).join('، '),
      );
      setPortfolioUrl(profile.portfolioUrl || '');
      setEntityType(profile.entityType || 'individual');
      setCompanyName(profile.companyName || '');
      setCompanyIndustry(profile.companyIndustry || '');
      setTeamSize(profile.teamSize || '1');
      setCompanyWebsite(profile.companyWebsite || '');
      setHiringFocus(profile.hiringFocus || '');
      if (profile.accountRole === 'employer') {
        setProfileReviewsTab('employer');
      }
    }
  }, [profile]);

  const myProjects = useMemo(
    () => (user ? projects.filter((p) => p.clientId === user.uid || p.selectedFreelancerId === user.uid) : []),
    [projects, user],
  );

  useEffect(() => {
    if (myProjects.length > 0 && !myProjects.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(myProjects[0].id);
    }
  }, [myProjects, selectedProjectId]);

  const activeManagedProject = useMemo(
    () => myProjects.find((p) => p.id === selectedProjectId) || null,
    [myProjects, selectedProjectId],
  );

  const myPackages = useMemo(
    () => (user ? shopPackages.filter((p) => p.sellerId === user.uid) : []),
    [shopPackages, user],
  );

  if (!user || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-5">
        <h1 className="text-2xl font-bold text-slate-900">میز کار شخصی پروژه‌لینکس</h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
          برای مدیریت پروژه‌های ثبت‌شده، سفارش‌های پروژه‌لینکس شاپ، بسته‌های خدماتی، احراز هویت شاهکار و پروفایل تخصصی فریلنسر یا کارفرما وارد حساب کاربری شوید.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => (onOpenRegistrationModal ? onOpenRegistrationModal() : void signInWithGoogle())}
            className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            ورود و ثبت‌نام (فریلنسر / کارفرما)
          </button>
        </div>
      </div>
    );
  }

  const showFreelancerFields = accountRole === 'freelancer' || accountRole === 'both';
  const showEmployerFields = accountRole === 'employer' || accountRole === 'both';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile(user, {
        displayName,
        headline,
        bio,
        skills: showFreelancerFields ? parseListInput(skillsText, 10) : [],
        accountRole,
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
      onNotify('پروفایل حرفه‌ای شما ذخیره و همگام‌سازی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره پروفایل.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8 print:max-w-none print:px-0 print:py-0 print:space-y-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{profile.displayName}</h1>
            {profile.accountRole && (
              <span className="text-xs font-semibold text-blue-700">
                · {ACCOUNT_ROLE_LABELS[profile.accountRole]}
              </span>
            )}
            {profile.identityStatus === 'verified' ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <BadgeCheck className="w-4 h-4 text-emerald-600" />
                <span>{IDENTITY_STATUS_LABELS.verified}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setTab('identity')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-4 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {profile.identityStatus === 'rejected'
                    ? 'عدم تطابق شاهکار · تلاش مجدد'
                    : 'تکمیل احراز هویت شاهکار'}
                </span>
              </button>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {profile.headline}
            {profile.city ? ` · ${profile.city}` : ''} · موجودی کیف پول:{' '}
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatToman(profile.walletBalance)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!profile.onboardingCompleted && onOpenRegistrationModal && (
            <button
              type="button"
              onClick={onOpenRegistrationModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>تکمیل فرم ثبت‌نام</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>داشبورد مدیریت کل</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              unreadNotificationsCount > 0
                ? 'text-blue-800 bg-blue-50 border-blue-200 hover:bg-blue-100'
                : 'text-slate-700 bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              اعلان‌ها
              {unreadNotificationsCount > 0
                ? ` (${formatNumber(unreadNotificationsCount)})`
                : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('escrow')}
            className="px-4 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
          >
            مدیریت پرداخت امن و کیف پول
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {/* Recharts Performance Dashboard: Earnings, Completed Projects & Ratings Over Time */}
      <div className="print:hidden">
        <WorkspaceAnalyticsWidget onNavigate={onNavigate} />
      </div>

      {/* Workspace Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit print:hidden">
        {[
          {
            id: 'notifications',
            label:
              unreadNotificationsCount > 0
                ? `اطلاع‌رسانی‌ها (${formatNumber(unreadNotificationsCount)} جدید)`
                : 'اطلاع‌رسانی‌ها',
          },
          { id: 'orders', label: `سفارش‌های شاپ (${formatNumber(myBuyerOrders.length + mySellerOrders.length)})` },
          { id: 'projects', label: `پروژه‌های من (${formatNumber(myProjects.length)})` },
          { id: 'messages', label: `گفتگوها (${formatNumber(projectThreads.length)})` },
          { id: 'interviews', label: `اتاق مصاحبه (${formatNumber(myInterviewRooms.length)})` },
          { id: 'packages', label: `بسته‌های شاپ من (${formatNumber(myPackages.length)})` },
          { id: 'saved', label: `نشان‌شده‌ها (${formatNumber(savedItems.length)})` },
          { id: 'resume', label: 'رزومه‌ساز' },
          { id: 'personality', label: 'تست‌های شخصیت‌شناسی' },
          { id: 'ads', label: `تبلیغات من (${formatNumber(myAdCampaigns.length)})` },
          {
            id: 'identity',
            label:
              profile.identityStatus === 'verified'
                ? 'احراز هویت شاهکار (تاییدشده)'
                : 'احراز هویت شاهکار',
          },
          { id: 'profile', label: 'پروفایل حرفه‌ای' },
          ...(isAdmin
            ? [
                { id: 'articles', label: `مدیریت مقالات (${formatNumber(adminArticles.length)})` },
                { id: 'admin', label: 'پنل مدیریت و دیتابیس' },
              ]
            : []),
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 0: Real-Time Notification Center */}
      {tab === 'notifications' && (
        <NotificationCenter
          onNavigate={onNavigate}
          onSelectWorkspaceTab={setTab}
          onOpenProjectById={(projectId) => {
            const found = projects.find((p) => p.id === projectId);
            if (found) {
              onOpenProject(found);
            } else {
              onNavigate('projects');
            }
          }}
          onNotify={onNotify}
        />
      )}

      {/* Tab 1: Shop Orders */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">سفارش‌های خریداری‌شده از شاپ</h2>
            {myBuyerOrders.length === 0 ? (
              <div className="border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  هنوز بسته‌ای از پروژه‌لینکس شاپ سفارش نداده‌اید.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  مرور پروژه‌لینکس شاپ
                </button>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
                {myBuyerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500">
                        {TIER_LABELS[ord.tier]} · مجری: {ord.sellerName} ·{' '}
                        {formatRelativeDate(ord.createdAt)}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{ord.packageTitle}</h3>
                      <p className="text-xs text-slate-600 line-clamp-1">{ord.requirements}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-left">
                        <div className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatToman(ord.amount)}
                        </div>
                        <div className="text-xs font-medium text-blue-700">
                          {ORDER_STATUS_LABELS[ord.status]}
                        </div>
                      </div>
                      {ord.status === 'completed' ? (
                        myAuthoredReviews.some(
                          (r) => r.id === buildReviewId('shop_order', ord.id),
                        ) ? (
                          <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            امتیاز ثبت شد
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const matchedPkg = shopPackages.find((p) => p.id === ord.packageId);
                              if (matchedPkg) {
                                onOpenPackage(matchedPkg);
                              } else {
                                onOpenFreelancerProfile({
                                  uid: ord.sellerId,
                                  displayName: ord.sellerName,
                                  preselectedRef: { refType: 'shop_order', refId: ord.id },
                                });
                              }
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            ثبت امتیاز و دیدگاه
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('escrow')}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          مدیریت پرداخت امن
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {mySellerOrders.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">سفارش‌های دریافتی بسته‌های من (فروشنده)</h2>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
                {mySellerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500">
                        {TIER_LABELS[ord.tier]} · خریدار: {ord.buyerName} · تحویل{' '}
                        {formatNumber(ord.deliveryDays)} روزه
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{ord.packageTitle}</h3>
                      <p className="text-xs text-slate-600">{ord.requirements}</p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-left">
                        <div className="text-sm font-bold text-emerald-700 tabular-nums">
                          {formatToman(ord.amount)}
                        </div>
                        <div className="text-xs text-slate-600">
                          {ORDER_STATUS_LABELS[ord.status]}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('escrow')}
                        className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        تحویل کار
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: My Projects + Task Milestones & Escrow Release */}
      {tab === 'projects' && (
        <div>
          {myProjects.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center space-y-3 bg-white">
              <p className="text-sm text-slate-500">
                هنوز پروژه‌ای ثبت نکرده‌اید یا مجری پروژه‌ای نشده‌اید.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                ورود به بازار پروژه‌ها
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Project Selector Column */}
              <div className="lg:col-span-4 border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">
                  پروژه‌های شما ({formatNumber(myProjects.length)})
                </div>
                {myProjects.map((project) => {
                  const isSelected = project.id === activeManagedProject?.id;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className={`w-full text-right p-4 transition-colors cursor-pointer space-y-1.5 ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-[11px] text-slate-500">
                        {CATEGORY_MAP[project.category]?.shortLabel} ·{' '}
                        {project.clientId === user.uid ? 'کارفرما' : 'مجری'}
                      </div>
                      <div className="text-sm font-bold text-slate-900 line-clamp-2">
                        {project.title}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                        <span className="font-semibold text-blue-700">
                          {PROJECT_STATUS_LABELS[project.status]}
                        </span>
                        <span className="font-bold text-slate-800 tabular-nums">
                          {formatToman(project.agreedAmount || project.budgetMax)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Project Milestones, Escrow & Two-Way Rating Panel */}
              <div className="lg:col-span-8 space-y-5">
                {activeManagedProject && (
                  <>
                    <ProjectMilestones
                      project={activeManagedProject}
                      onOpenProject={onOpenProject}
                      onNavigate={onNavigate}
                      onNotify={onNotify}
                    />

                    {activeManagedProject.status === 'completed' && (
                      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        {activeManagedProject.selectedFreelancerId === user.uid ? (
                          <>
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                                <span>ارزیابی تجربه همکاری با کارفرما ({activeManagedProject.clientName})</span>
                              </div>
                              <p className="text-xs text-slate-600">
                                امتیاز شما به شفافیت نیازمندی‌ها، پاسخ‌گویی و خوش‌حسابی کارفرما به اعتمادسازی بازار کمک می‌کند.
                              </p>
                            </div>
                            {myAuthoredReviews.some(
                              (r) =>
                                r.id === buildReviewId('project', activeManagedProject.id, 'employer'),
                            ) ? (
                              <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                                امتیاز شما به کارفرما ثبت شد
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenFreelancerProfile({
                                    uid: activeManagedProject.clientId,
                                    displayName: activeManagedProject.clientName,
                                    initialTab: 'employer',
                                    preselectedRef: {
                                      refType: 'project',
                                      refId: activeManagedProject.id,
                                    },
                                  })
                                }
                                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                امتیازدهی به کارفرما
                              </button>
                            )}
                          </>
                        ) : activeManagedProject.clientId === user.uid &&
                          activeManagedProject.selectedFreelancerId ? (
                          <>
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                                <span>
                                  ارزیابی عملکرد فریلنسر ({activeManagedProject.selectedFreelancerName})
                                </span>
                              </div>
                              <p className="text-xs text-slate-600">
                                کیفیت اجرا، ارتباط و حرفه‌ای‌گری مجری این پروژه را پس از تکمیل ثبت کنید.
                              </p>
                            </div>
                            {myAuthoredReviews.some(
                              (r) =>
                                r.id ===
                                buildReviewId('project', activeManagedProject.id, 'freelancer'),
                            ) ? (
                              <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                                امتیاز شما به فریلنسر ثبت شد
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenFreelancerProfile({
                                    uid: activeManagedProject.selectedFreelancerId,
                                    displayName: activeManagedProject.selectedFreelancerName,
                                    initialTab: 'freelancer',
                                    preselectedRef: {
                                      refType: 'project',
                                      refId: activeManagedProject.id,
                                    },
                                  })
                                }
                                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                امتیازدهی به فریلنسر
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Real-Time Project Chat */}
      {tab === 'messages' && (
        <Chat onOpenProject={onOpenProject} onNotify={onNotify} />
      )}

      {/* Tab 4: My Shop Packages */}
      {tab === 'packages' && (
        <div>
          {myPackages.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-500">
                هنوز بسته خدماتی در پروژه‌لینکس شاپ منتشر نکرده‌اید. خدمات خود را بسته‌بندی کرده و درآمد مستقیم کسب کنید.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                انتشار اولین بسته در شاپ
              </button>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
              {myPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  onClick={() => onOpenPackage(pkg)}
                  className="p-5 hover:bg-slate-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      {CATEGORY_MAP[pkg.category]?.shortLabel} ·{' '}
                      {formatNumber(pkg.ordersCount)} سفارش ثبت‌شده
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{pkg.title}</h3>
                  </div>
                  <div className="text-left shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                    شروع از {formatToman(pkg.basicPrice)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Professional Profile & Two-Way Received Ratings/Reviews */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">تنظیمات پرونده فریلنسر و کارفرما</h2>
              {onOpenRegistrationModal && (
                <button
                  type="button"
                  onClick={onOpenRegistrationModal}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  نمای فرم کامل
                </button>
              )}
            </div>

            {/* Role Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                نقش حساب کاربری
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(['freelancer', 'employer', 'both'] as AccountRole[]).map((roleOption) => (
                  <button
                    key={roleOption}
                    type="button"
                    onClick={() => setAccountRole(roleOption)}
                    className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      accountRole === roleOption
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {roleOption === 'freelancer'
                      ? 'فریلنسر'
                      : roleOption === 'employer'
                        ? 'کارفرما'
                        : 'هر دو'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                نام نمایشی (کارفرما / فریلنسر)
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
                عنوان تخصصی / سمت شغلی
              </label>
              <input
                type="text"
                maxLength={120}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="مثلاً: طراح رابط کاربری و محصول · مدیر فنی"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  حوزه اصلی فعالیت
                </label>
                <select
                  value={primaryCategory}
                  onChange={(e) => setPrimaryCategory(e.target.value as CategoryId)}
                  className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortLabel}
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
                  placeholder="تهران، اصفهان..."
                  className="w-full px-3 py-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>

            {showFreelancerFields && (
              <div className="space-y-3.5 pt-4 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-800">مشخصات تخصصی فریلنسر</div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مهارت‌های کلیدی (با ویرگول جدا کنید — حداکثر ۱۰ مورد)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="React, Next.js, طراحی لوگو, سئو تکنیکال"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      سابقه کار (سال)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نرخ ساعتی (تومان)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000000}
                      step={50000}
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(e.target.value)}
                      className="w-full px-3 py-2 text-xs tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      دسترس‌پذیری
                    </label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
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
                      زبان‌ها
                    </label>
                    <input
                      type="text"
                      value={languagesText}
                      onChange={(e) => setLanguagesText(e.target.value)}
                      placeholder="فارسی، انگلیسی"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    تحصیلات / گواهینامه
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="کارشناسی مهندسی نرم‌افزار..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    لینک نمونه‌کار / گیت‌هاب
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={200}
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://portfolio.example.ir"
                    className="w-full px-3 py-2 text-xs text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            )}

            {showEmployerFields && (
              <div className="space-y-3.5 pt-4 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-800">مشخصات کارفرما و کسب‌وکار</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نوع شخصیت
                    </label>
                    <select
                      value={entityType}
                      onChange={(e) => setEntityType(e.target.value as EmployerEntityType)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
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
                      اندازه تیم
                    </label>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(e.target.value as TeamSize)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      {(Object.keys(TEAM_SIZE_LABELS) as TeamSize[]).map((k) => (
                        <option key={k} value={k}>
                          {TEAM_SIZE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نام شرکت / برند
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="نام کسب‌وکار"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      صنعت فعالیت
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={companyIndustry}
                      onChange={(e) => setCompanyIndustry(e.target.value)}
                      placeholder="فین‌تک، فروشگاهی..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    وب‌سایت شرکت
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={200}
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                    placeholder="https://company.ir"
                    className="w-full px-3 py-2 text-xs text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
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
                    placeholder="طراحی سایت، بازاریابی محتوایی..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                معرفی کوتاه و سوابق
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="شرح کوتاهی از تخصص‌ها، تجربه کاری و نوع پروژه‌هایی که انجام می‌دهید..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {savingProfile ? 'در حال ذخیره...' : 'ذخیره تغییرات پروفایل'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setProfileReviewsTab('freelancer')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  profileReviewsTab === 'freelancer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                امتیازهای دریافتی به‌عنوان فریلنسر
              </button>
              <button
                type="button"
                onClick={() => setProfileReviewsTab('employer')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  profileReviewsTab === 'employer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                امتیازهای دریافتی به‌عنوان کارفرما
              </button>
            </div>

            {profileReviewsTab === 'freelancer' ? (
              <RatingReviewSection
                mode="freelancer"
                freelancerId={user.uid}
                freelancerName={profile.displayName}
                onNotify={onNotify}
                title="امتیازها و دیدگاه‌های دریافتی به‌عنوان فریلنسر"
              />
            ) : (
              <RatingReviewSection
                mode="employer"
                freelancerId={user.uid}
                freelancerName={profile.displayName}
                onNotify={onNotify}
                title="امتیازها و دیدگاه‌های دریافتی به‌عنوان کارفرما"
              />
            )}
          </div>
        </div>
      )}

      {/* Tab: Private Interview Conference Rooms */}
      {tab === 'interviews' && (
        <InterviewRoomPanel onNotify={onNotify} onOpenProject={onOpenProject} />
      )}

      {/* Tab: Structured Freelancer Resume Builder with PDF Export */}
      {tab === 'resume' && <ResumeBuilder onNotify={onNotify} />}

      {/* Tab: Standardized Freelancer Personality Tests (MBTI, Big Five, DISC) */}
      {tab === 'personality' && (
        <FreelancerPersonalityHub
          onNotify={onNotify}
          onPreviewPublicProfile={() =>
            onOpenFreelancerProfile({
              uid: user.uid,
              displayName: profile.displayName,
              headline: profile.headline,
              initialSection: 'personality',
            })
          }
        />
      )}

      {/* Tab: Customer Advertising Campaigns */}
      {tab === 'ads' && <CustomerAdsPanel onNotify={onNotify} />}

      {/* Tab: Saved Projects & Saved Shop Packages */}
      {tab === 'saved' && (
        <SavedItemsPanel
          onNavigate={onNavigate}
          onOpenProject={onOpenProject}
          onOpenPackage={onOpenPackage}
          onNotify={onNotify}
        />
      )}

      {/* Tab: Shahkar Identity Verification (Mobile & National ID Match) */}
      {tab === 'identity' && <IdentityVerificationPanel onNotify={onNotify} />}

      {/* Tab (Admin Only): Editorial CMS Article Management */}
      {tab === 'articles' && isAdmin && (
        <AdminArticleManager
          onNotify={onNotify}
          onPreviewArticle={onOpenArticle}
        />
      )}

      {/* Tab (Admin Only): Full Oversight AdminDashboard */}
      {tab === 'admin' && isAdmin && (
        <AdminDashboard
          embedded
          onNavigate={onNavigate}
          onOpenArticleManager={() => setTab('articles')}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
