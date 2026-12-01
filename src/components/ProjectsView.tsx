import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Plus, Search, ShieldCheck, Video, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import {
  calculatePlatformFee,
  formatNumber,
  formatRelativeDate,
  formatToman,
  parseListInput,
} from '../lib/format';
import {
  acceptProposalAndFundEscrow,
  createProject,
  fetchProjectProposals,
  submitProposal,
} from '../services/marketplace';
import { createInterviewRoom } from '../services/phase2';
import {
  CATEGORIES,
  CATEGORY_MAP,
  PROJECT_STATUS_LABELS,
  type CategoryId,
  type ProjectItem,
  type ProposalItem,
  type ReviewTargetRole,
} from '../types';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';
import { ProjectMessagingPanel } from './ProjectMessaging';
import { RatingReviewSection } from './RatingReviewSection';

interface ProjectsViewProps {
  initialSearch?: string;
  initialCategory?: CategoryId | 'all';
  selectedProjectId: string | null;
  onSelectProject: (project: ProjectItem | null) => void;
  openCreateModalSignal: number;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onGoToWallet: () => void;
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
  onOpenInterviewsTab?: () => void;
}

export function ProjectsView({
  initialSearch = '',
  initialCategory = 'all',
  selectedProjectId,
  onSelectProject,
  openCreateModalSignal,
  onNotify,
  onGoToWallet,
  onOpenFreelancerProfile,
  onOpenInterviewsTab,
}: ProjectsViewProps) {
  const {
    user,
    profile,
    isAdmin,
    projects,
    savedProjectIds,
    toggleProjectBookmark,
    signInWithGoogle,
  } = useMarketplace();

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState<CategoryId | 'all'>(initialCategory);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'active' | 'saved'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [togglingSaveId, setTogglingSaveId] = useState<string | null>(null);

  // Create Project form state
  const [title, setTitle] = useState('');
  const [projCategory, setProjCategory] = useState<CategoryId>('web-dev');
  const [description, setDescription] = useState('');
  const [budgetMin, setBudgetMin] = useState('4000000');
  const [budgetMax, setBudgetMax] = useState('8000000');
  const [deadlineDays, setDeadlineDays] = useState('14');
  const [skillsText, setSkillsText] = useState('React, TypeScript, طراحی رابط کاربری');
  const [submittingProject, setSubmittingProject] = useState(false);

  // Proposal form & list state
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [bidAmount, setBidAmount] = useState('');
  const [bidDays, setBidDays] = useState('10');
  const [bidLetter, setBidLetter] = useState('');
  const [submittingBid, setSubmittingBid] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [schedulingInterviewId, setSchedulingInterviewId] = useState<string | null>(null);
  const [focusedChatFreelancerId, setFocusedChatFreelancerId] = useState<string | null>(null);
  const [completedReviewTab, setCompletedReviewTab] = useState<ReviewTargetRole>('freelancer');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (openCreateModalSignal > 0) {
      setShowCreateModal(true);
    }
  }, [openCreateModalSignal]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId],
  );

  // Load proposals when a project is open & user is authenticated
  useEffect(() => {
    if (!selectedProject || !user || selectedProject.isLocalPreview) {
      setProposals([]);
      return;
    }
    let active = true;
    setLoadingProposals(true);
    fetchProjectProposals(selectedProject, user)
      .then((rows) => {
        if (active) setProposals(rows);
      })
      .catch(() => {
        if (active) setProposals([]);
      })
      .finally(() => {
        if (active) setLoadingProposals(false);
      });
    return () => {
      active = false;
    };
  }, [selectedProject, user]);

  useEffect(() => {
    if (selectedProject) {
      setBidAmount(String(selectedProject.budgetMin));
      setBidDays(String(selectedProject.deadlineDays));
      setFocusedChatFreelancerId(null);
      if (user && selectedProject.selectedFreelancerId === user.uid) {
        setCompletedReviewTab('employer');
      } else {
        setCompletedReviewTab('freelancer');
      }
    }
  }, [selectedProject, user]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (statusFilter === 'open' && p.status !== 'open') return false;
      if (statusFilter === 'active' && !['in_progress', 'delivered'].includes(p.status)) {
        return false;
      }
      if (statusFilter === 'saved' && !savedProjectIds.has(p.id)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${p.title} ${p.description} ${p.clientName} ${p.skills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, category, statusFilter, savedProjectIds, search]);

  const handleToggleSaveProject = async (
    e: React.MouseEvent,
    project: ProjectItem,
  ) => {
    e.stopPropagation();
    if (!user) {
      onNotify('برای ذخیره پروژه در فهرست نشان‌شده‌ها، ابتدا با حساب گوگل وارد شوید.', 'error');
      return;
    }
    setTogglingSaveId(project.id);
    try {
      const result = await toggleProjectBookmark(project);
      onNotify(
        result === 'saved'
          ? 'پروژه در فهرست «پروژه‌های ذخیره‌شده» شما ثبت شد.'
          : 'پروژه از فهرست نشان‌شده‌ها حذف شد.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی نشان.', 'error');
    } finally {
      setTogglingSaveId(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onNotify('برای ثبت پروژه ابتدا با حساب گوگل وارد شوید.', 'error');
      return;
    }
    setSubmittingProject(true);
    try {
      const skills = parseListInput(skillsText, 10);
      await createProject(user, profile, {
        title,
        category: projCategory,
        description,
        budgetMin: Number(budgetMin),
        budgetMax: Number(budgetMax),
        deadlineDays: Number(deadlineDays),
        skills,
      });
      setTitle('');
      setDescription('');
      setShowCreateModal(false);
      onNotify('پروژه جدید با موفقیت در بازارکار ثبت شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت پروژه.', 'error');
    } finally {
      setSubmittingProject(false);
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    if (!user || !profile) {
      onNotify('برای ارسال پیشنهاد ابتدا وارد حساب کاربری شوید.', 'error');
      return;
    }
    if (selectedProject.isLocalPreview) {
      onNotify('این پروژه در حالت پیش‌نمایش است. پس از همگام‌سازی پایگاه داده یا روی پروژه‌های ثبت‌شده پیشنهاد ارسال کنید.', 'error');
      return;
    }
    setSubmittingBid(true);
    try {
      await submitProposal(user, profile, selectedProject, {
        amount: Number(bidAmount),
        deliveryDays: Number(bidDays),
        coverLetter: bidLetter,
      });
      setBidLetter('');
      const updated = await fetchProjectProposals(selectedProject, user);
      setProposals(updated);
      onNotify('پیشنهاد شما با موفقیت برای کارفرما ارسال شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ارسال پیشنهاد.', 'error');
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleAcceptProposal = async (proposal: ProposalItem) => {
    if (!selectedProject || !user || !profile) return;
    if (profile.walletBalance < proposal.amount) {
      onNotify('موجودی کیف پول کافی نیست. لطفاً ابتدا کیف پول را شارژ کنید.', 'error');
      onGoToWallet();
      return;
    }
    setAcceptingId(proposal.id);
    try {
      await acceptProposalAndFundEscrow(user, profile, selectedProject, proposal);
      const updated = await fetchProjectProposals(selectedProject, user);
      setProposals(updated);
      onNotify('فریلنسر انتخاب شد و مبلغ پروژه در پرداخت امن بلوکه گردید.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تایید پیشنهاد.', 'error');
    } finally {
      setAcceptingId(null);
    }
  };

  const handleScheduleInterview = async (proposal: ProposalItem) => {
    if (!selectedProject || !user || !profile) return;
    setSchedulingInterviewId(proposal.id);
    try {
      await createInterviewRoom({
        projectId: selectedProject.id,
        projectTitle: selectedProject.title,
        clientId: selectedProject.clientId,
        clientName: selectedProject.clientName,
        freelancerId: proposal.freelancerId,
        freelancerName: proposal.freelancerName,
        scheduledAtText: 'هماهنگی فوری — امروز یا فردا',
        durationMinutes: 30,
        agenda: `مصاحبه تخصصی پیش از قرارداد با ${proposal.freelancerName} درباره پروژه «${selectedProject.title}»`,
      });
      onNotify(`اتاق کنفرانس خصوصی مصاحبه با ${proposal.freelancerName} ایجاد شد.`);
      if (onOpenInterviewsTab) {
        onOpenInterviewsTab();
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ایجاد اتاق مصاحبه.', 'error');
    } finally {
      setSchedulingInterviewId(null);
    }
  };

  // Detail View
  if (selectedProject) {
    const isClient = Boolean(user && selectedProject.clientId === user.uid);
    const canBid =
      selectedProject.status === 'open' &&
      (!user || selectedProject.clientId !== user.uid || isAdmin);

    const isSelectedSaved = savedProjectIds.has(selectedProject.id);

    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectProject(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به فهرست پروژه‌ها</span>
          </button>

          <button
            type="button"
            disabled={togglingSaveId === selectedProject.id}
            onClick={(e) => void handleToggleSaveProject(e, selectedProject)}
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
              {togglingSaveId === selectedProject.id
                ? 'در حال ذخیره...'
                : isSelectedSaved
                  ? 'ذخیره‌شده در نشان‌شده‌ها'
                  : 'ذخیره پروژه'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Project Brief */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{CATEGORY_MAP[selectedProject.category]?.label}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenFreelancerProfile({
                      uid: selectedProject.clientId,
                      displayName: selectedProject.clientName,
                      initialTab: 'employer',
                      preselectedRef:
                        selectedProject.status === 'completed'
                          ? { refType: 'project', refId: selectedProject.id }
                          : null,
                    })
                  }
                  className="hover:text-blue-700 hover:underline cursor-pointer"
                >
                  کارفرما: {selectedProject.clientName}
                </button>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeDate(selectedProject.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-blue-700">
                  {PROJECT_STATUS_LABELS[selectedProject.status]}
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-900 leading-snug">
                {selectedProject.title}
              </h1>

              <p className="text-sm text-slate-700 leading-7 whitespace-pre-line">
                {selectedProject.description}
              </p>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="text-xs font-semibold text-slate-500">مهارت‌های مورد نیاز</div>
                <div className="text-sm text-slate-800">{selectedProject.skills.join(' · ')}</div>
              </div>

              {selectedProject.selectedFreelancerName && (
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">مجری برگزیده:</span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenFreelancerProfile({
                          uid: selectedProject.selectedFreelancerId,
                          displayName: selectedProject.selectedFreelancerName,
                          preselectedRef:
                            selectedProject.status === 'completed'
                              ? { refType: 'project', refId: selectedProject.id }
                              : null,
                        })
                      }
                      className="font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      {selectedProject.selectedFreelancerName}
                    </button>
                  </div>
                  <div className="font-bold text-emerald-700 tabular-nums">
                    مبلغ توافق در پرداخت امن: {formatToman(selectedProject.agreedAmount)}
                  </div>
                </div>
              )}

              {selectedProject.deliveryNote && (
                <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-1">
                  <div className="text-xs font-semibold text-emerald-800">
                    گزارش تحویل فریلنسر
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-line">
                    {selectedProject.deliveryNote}
                  </p>
                </div>
              )}
            </div>

            {/* Proposals List (Visible to Project Client, Admin, or Freelancer's own bids) */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {isClient || isAdmin ? 'پیشنهادهای دریافتی فریلنسرها' : 'پیشنهادهای ارسالی شما'}
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  کل پیشنهادها: {formatNumber(selectedProject.proposalsCount)}
                </span>
              </div>

              {!user ? (
                <div className="py-6 text-center space-y-3 border border-dashed border-slate-200 rounded-lg">
                  <p className="text-sm text-slate-600">
                    برای مشاهده یا ثبت پیشنهاد روی این پروژه، ابتدا وارد حساب کاربری شوید.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    ورود با گوگل
                  </button>
                </div>
              ) : loadingProposals ? (
                <div className="space-y-3">
                  <div className="h-20 bg-slate-100 rounded-lg animate-pulse" />
                  <div className="h-20 bg-slate-100 rounded-lg animate-pulse" />
                </div>
              ) : proposals.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  هنوز پیشنهادی برای نمایش در این بخش ثبت نشده است.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {proposals.map((prop) => (
                    <div key={prop.id} className="py-5 first:pt-0 last:pb-0 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenFreelancerProfile({
                                uid: prop.freelancerId,
                                displayName: prop.freelancerName,
                                headline: prop.freelancerHeadline,
                              })
                            }
                            className="text-sm font-bold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            {prop.freelancerName}
                          </button>
                          <div className="text-xs text-slate-500">
                            {prop.freelancerHeadline} · تحویل {formatNumber(prop.deliveryDays)} روزه
                          </div>
                        </div>
                        <div className="text-left">
                          <div className="text-base font-bold text-slate-900 tabular-nums">
                            {formatToman(prop.amount)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {prop.status === 'accepted'
                              ? 'پذیرفته‌شده'
                              : prop.status === 'rejected'
                                ? 'ردشده'
                                : 'در انتظار بررسی'}
                          </div>
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {prop.coverLetter}
                      </p>
                      {(isClient || isAdmin) &&
                        selectedProject.status === 'open' &&
                        prop.status === 'pending' && (
                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-slate-500 tabular-nums">
                              کارمزد پرداخت امن (۵٪ سهم پلتفرم از مجری):{' '}
                              {formatToman(calculatePlatformFee(prop.amount))}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setFocusedChatFreelancerId(prop.freelancerId);
                                  document
                                    .getElementById('project-messaging-panel')
                                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }}
                                className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              >
                                گفتگو با فریلنسر
                              </button>
                              <button
                                type="button"
                                disabled={schedulingInterviewId === prop.id}
                                onClick={() => void handleScheduleInterview(prop)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                              >
                                <Video className="w-3.5 h-3.5 text-blue-700" />
                                <span>
                                  {schedulingInterviewId === prop.id
                                    ? 'در حال ایجاد اتاق...'
                                    : 'رزرو اتاق مصاحبه'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={acceptingId === prop.id}
                                onClick={() => void handleAcceptProposal(prop)}
                                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                              >
                                {acceptingId === prop.id
                                  ? 'در حال ثبت قرارداد...'
                                  : 'انتخاب فریلنسر و گروگذاری در پرداخت امن'}
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Post-Completion Two-Way Rating & Review Section (Client <-> Freelancer) */}
            {selectedProject.status === 'completed' && selectedProject.selectedFreelancerId && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setCompletedReviewTab('freelancer')}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      completedReviewTab === 'freelancer'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    امتیاز کارفرما به فریلنسر
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedReviewTab('employer')}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      completedReviewTab === 'employer'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    امتیاز فریلنسر به کارفرما
                  </button>
                </div>

                {completedReviewTab === 'freelancer' ? (
                  <RatingReviewSection
                    mode="freelancer"
                    freelancerId={selectedProject.selectedFreelancerId}
                    freelancerName={selectedProject.selectedFreelancerName}
                    preselectedRef={{ refType: 'project', refId: selectedProject.id }}
                    onNotify={onNotify}
                    title="ارزیابی کارفرما از عملکرد فریلنسر پس از تکمیل پروژه"
                  />
                ) : (
                  <RatingReviewSection
                    mode="employer"
                    freelancerId={selectedProject.clientId}
                    freelancerName={selectedProject.clientName}
                    preselectedRef={{ refType: 'project', refId: selectedProject.id }}
                    onNotify={onNotify}
                    title="ارزیابی فریلنسر از تجربه همکاری با کارفرما"
                  />
                )}
              </div>
            )}

            {/* Real-Time Project Messaging Panel (Pre-award & Active Work) */}
            <ProjectMessagingPanel
              project={selectedProject}
              proposals={proposals}
              focusedFreelancerId={focusedChatFreelancerId}
              onNotify={onNotify}
            />
          </div>

          {/* Side Column: Budget Summary + Bid Submission Form */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">بازه بودجه کارفرما</div>
                <div className="text-xl font-bold text-slate-900 tabular-nums">
                  {formatToman(selectedProject.budgetMin)} تا {formatToman(selectedProject.budgetMax)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500 block">مهلت پیشنهادی</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatNumber(selectedProject.deadlineDays)} روز
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">پیشنهادها</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatNumber(selectedProject.proposalsCount)} پیشنهاد
                  </span>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  پس از توافق، مبلغ قرارداد در پرداخت امن پروژه‌لینکس بلوکه شده و پس از تایید تحویل آزاد می‌شود.
                </span>
              </div>
            </div>

            {canBid && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">ارسال پیشنهاد انجام پروژه</h3>
                {!user ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    برای ارسال پیشنهاد وارد شوید
                  </button>
                ) : (
                  <form onSubmit={handleSubmitProposal} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        مبلغ پیشنهادی شما (تومان)
                      </label>
                      <input
                        type="number"
                        min={50000}
                        step={50000}
                        required
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        مدت زمان تحویل (روز)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        required
                        value={bidDays}
                        onChange={(e) => setBidDays(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        شرح رویکرد و زمان‌بندی اجرا
                      </label>
                      <textarea
                        rows={4}
                        required
                        minLength={10}
                        value={bidLetter}
                        onChange={(e) => setBidLetter(e.target.value)}
                        placeholder="تجربه مرتبط، مراحل تحویل و نکات فنی خود را بنویسید..."
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingBid}
                      className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {submittingBid ? 'در حال ثبت پیشنهاد...' : 'ارسال پیشنهاد'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  // Marketplace List View
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            بازار پروژه‌های برون‌سپاری
          </h1>
          <p className="text-sm text-slate-600">
            ثبت رایگان پروژه، بررسی پیشنهادهای متخصصان و شروع همکاری امن با پرداخت مرحله‌ای
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت پروژه جدید</span>
        </button>
      </div>

      {/* Filters Toolbar */}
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
            همه حوزه‌ها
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
              placeholder="جستجوی عنوان یا مهارت..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'همه' },
              { id: 'open', label: 'باز' },
              { id: 'active', label: 'در حال اجرا' },
              {
                id: 'saved',
                label: `نشان‌شده‌ها (${formatNumber(savedProjectIds.size)})`,
              },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id as 'all' | 'open' | 'active' | 'saved')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Projects List */}
      {filteredProjects.length === 0 ? (
        <div className="border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            پروژه‌ای با این فیلتر یافت نشد
          </p>
          <p className="text-sm text-slate-500">
            فیلتر جستجو را تغییر دهید یا اولین پروژه این دسته‌بندی را ثبت کنید.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
              setStatusFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            نمایش همه پروژه‌ها
          </button>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
          {filteredProjects.map((project) => (
            <article
              key={project.id}
              onClick={() => onSelectProject(project)}
              className="p-6 hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{CATEGORY_MAP[project.category]?.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.clientName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    مهلت {formatNumber(project.deadlineDays)} روز
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatNumber(project.proposalsCount)} پیشنهاد
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      project.status === 'open'
                        ? 'text-blue-700 font-medium'
                        : project.status === 'completed'
                          ? 'text-emerald-700 font-medium'
                          : 'text-amber-700 font-medium'
                    }
                  >
                    {PROJECT_STATUS_LABELS[project.status]}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{project.title}</h2>
                <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {project.description}
                </p>
                <div className="text-xs text-slate-500 pt-1">
                  مهارت‌ها: {project.skills.join(' · ')}
                </div>
              </div>

              <div className="flex items-center justify-between lg:flex-col lg:items-end gap-3 shrink-0">
                <div className="text-right lg:text-left">
                  <div className="text-xs text-slate-400">بودجه پیش‌بینی‌شده</div>
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {formatToman(project.budgetMin)} تا {formatToman(project.budgetMax)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={togglingSaveId === project.id}
                    onClick={(e) => void handleToggleSaveProject(e, project)}
                    aria-label={
                      savedProjectIds.has(project.id) ? 'حذف پروژه از نشان‌شده‌ها' : 'ذخیره پروژه'
                    }
                    aria-pressed={savedProjectIds.has(project.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      savedProjectIds.has(project.id)
                        ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        savedProjectIds.has(project.id) ? 'fill-blue-700 text-blue-700' : ''
                      }`}
                    />
                    <span>{savedProjectIds.has(project.id) ? 'ذخیره‌شده' : 'ذخیره'}</span>
                  </button>
                  <span className="px-4 py-2 text-xs font-semibold text-blue-700 border border-blue-200 rounded-lg whitespace-nowrap">
                    مشاهده جزئیات
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">ثبت پروژه جدید در پروژه‌لینکس</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  پروژه شما بلافاصله برای دریافت پیشنهاد فریلنسرها منتشر می‌شود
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
                  برای ثبت پروژه و مدیریت پیشنهادهای فریلنسرها، ابتدا با حساب گوگل وارد شوید.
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
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    عنوان پروژه
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: طراحی فروشگاه آنلاین لوازم ورزشی با وردپرس یا ری‌اکت"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      دسته‌بندی تخصصی
                    </label>
                    <select
                      value={projCategory}
                      onChange={(e) => setProjCategory(e.target.value as CategoryId)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      مهلت مورد انتظار (روز)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={365}
                      value={deadlineDays}
                      onChange={(e) => setDeadlineDays(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      حداقل بودجه (تومان)
                    </label>
                    <input
                      type="number"
                      required
                      min={100000}
                      step={100000}
                      value={budgetMin}
                      onChange={(e) => setBudgetMin(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      حداکثر بودجه (تومان)
                    </label>
                    <input
                      type="number"
                      required
                      min={100000}
                      step={100000}
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مهارت‌های مورد نیاز (با ویرگول جدا کنید)
                  </label>
                  <input
                    type="text"
                    required
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="React, TypeScript, Figma, SEO"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    شرح کامل نیازها و خروجی مورد انتظار
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={15}
                    maxLength={3000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="جزئیات پروژه، استانداردهای کیفی، نمونه مشابه و فایل‌های خروجی مورد نظر را بنویسید..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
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
                    disabled={submittingProject}
                    className="px-6 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {submittingProject ? 'در حال انتشار...' : 'انتشار رایگان پروژه'}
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
