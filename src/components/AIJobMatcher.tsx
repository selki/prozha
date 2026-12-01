import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Compass,
  RefreshCw,
  SlidersHorizontal,
  Star,
  Wallet,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatToman, parseListInput } from '../lib/format';
import {
  getCachedAiMatch,
  requestAiJobMatches,
  type AiMatcherHistoryEntry,
  type AiMatcherResponse,
} from '../services/aiMatcher';
import {
  CATEGORY_MAP,
  type AppView,
  type ProjectItem,
  type ShopPackageItem,
} from '../types';
import { MediaFrame } from './MediaFrame';

interface AIJobMatcherProps {
  onOpenProject: (project: ProjectItem) => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onNavigate: (view: AppView) => void;
}

type MatcherDisplayTab = 'both' | 'projects' | 'services';

const QUICK_SKILL_PRESETS: { label: string; skills: string[] }[] = [
  { label: 'توسعه وب و React', skills: ['React', 'Next.js', 'TypeScript', 'Node.js'] },
  { label: 'طراحی رابط کاربری و گرافیک', skills: ['طراحی UI/UX', 'Figma', 'طراحی لوگو', 'هویت بصری'] },
  { label: 'سئو و بازاریابی محتوا', skills: ['سئو تکنیکال', 'تولید محتوا', 'کمپین تبلیغاتی', 'کپی‌رایتینگ'] },
  { label: 'موبایل و API', skills: ['Flutter', 'React Native', 'Python', 'API'] },
];

export function AIJobMatcher({
  onOpenProject,
  onOpenPackage,
  onNavigate,
}: AIJobMatcherProps) {
  const {
    user,
    profile,
    authReady,
    loadingCatalog,
    projects,
    shopPackages,
    myResume,
    myPersonality,
    myBuyerOrders,
    mySellerOrders,
    escrowsAsPayer,
    escrowsAsPayee,
    savedItems,
  } = useMarketplace();

  const [displayTab, setDisplayTab] = useState<MatcherDisplayTab>('both');
  const [customSkillsInput, setCustomSkillsInput] = useState('');
  const [appliedCustomSkills, setAppliedCustomSkills] = useState<string[]>([]);
  const [showSkillEditor, setShowSkillEditor] = useState(false);

  const [result, setResult] = useState<AiMatcherResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastRequestedKeyRef = useRef<string>('');

  // Candidate open projects (exclude projects already owned/executed by current user)
  const candidateProjects = useMemo(() => {
    const openOnes = projects.filter((p) => {
      if (p.status !== 'open') return false;
      if (user && (p.clientId === user.uid || p.selectedFreelancerId === user.uid)) {
        return false;
      }
      return true;
    });
    return openOnes.length > 0 ? openOnes : projects.filter((p) => p.status === 'open');
  }, [projects, user]);

  // Candidate shop services (exclude packages authored by current user)
  const candidateServices = useMemo(() => {
    const available = shopPackages.filter((pkg) => !user || pkg.sellerId !== user.uid);
    return available.length > 0 ? available : shopPackages;
  }, [shopPackages, user]);

  // Gather user skills from profile, resume, and optional custom focus override
  const aggregatedSkills = useMemo(() => {
    const set = new Set<string>();
    for (const s of appliedCustomSkills) {
      if (s.trim()) set.add(s.trim());
    }
    if (profile?.skills) {
      for (const s of profile.skills) {
        if (s.trim()) set.add(s.trim());
      }
    }
    if (myResume?.skills) {
      for (const s of myResume.skills) {
        if (s.trim()) set.add(s.trim());
      }
    }
    if (set.size === 0 && profile?.primaryCategory && CATEGORY_MAP[profile.primaryCategory]) {
      set.add(CATEGORY_MAP[profile.primaryCategory].shortLabel);
    }
    return Array.from(set).slice(0, 18);
  }, [appliedCustomSkills, profile?.skills, profile?.primaryCategory, myResume?.skills]);

  // Gather previous project & order history from Firestore streams
  const previousHistory = useMemo<AiMatcherHistoryEntry[]>(() => {
    if (!user) return [];
    const entries: AiMatcherHistoryEntry[] = [];
    const seen = new Set<string>();

    const pushEntry = (key: string, entry: AiMatcherHistoryEntry) => {
      if (seen.has(key) || entries.length >= 12) return;
      seen.add(key);
      entries.push(entry);
    };

    for (const p of projects) {
      if (p.selectedFreelancerId === user.uid) {
        pushEntry(`proj_${p.id}`, {
          title: p.title,
          category: p.category,
          role: 'freelancer',
          status: p.status,
          skills: p.skills,
        });
      } else if (p.clientId === user.uid) {
        pushEntry(`proj_${p.id}`, {
          title: p.title,
          category: p.category,
          role: 'employer',
          status: p.status,
          skills: p.skills,
        });
      }
    }

    for (const ord of mySellerOrders) {
      pushEntry(`sord_${ord.id}`, {
        title: ord.packageTitle,
        category: 'shop',
        role: 'seller',
        status: ord.status,
      });
    }

    for (const ord of myBuyerOrders) {
      pushEntry(`bord_${ord.id}`, {
        title: ord.packageTitle,
        category: 'shop',
        role: 'buyer',
        status: ord.status,
      });
    }

    for (const esc of escrowsAsPayee) {
      pushEntry(`esc_payee_${esc.id}`, {
        title: esc.title,
        category: esc.refType,
        role: 'freelancer',
        status: esc.status,
      });
    }

    for (const esc of escrowsAsPayer) {
      pushEntry(`esc_payer_${esc.id}`, {
        title: esc.title,
        category: esc.refType,
        role: 'employer',
        status: esc.status,
      });
    }

    for (const saved of savedItems) {
      pushEntry(`saved_${saved.id}`, {
        title: saved.title,
        category: saved.category,
        role: 'bookmarked',
        status: 'saved',
      });
    }

    if (myResume?.experiences) {
      for (const exp of myResume.experiences.slice(0, 3)) {
        pushEntry(`exp_${exp.role}_${exp.company}`, {
          title: `${exp.role} در ${exp.company}`,
          category: profile?.primaryCategory || 'general',
          role: 'freelancer',
          status: 'experience',
        });
      }
    }

    return entries;
  }, [
    user,
    projects,
    mySellerOrders,
    myBuyerOrders,
    escrowsAsPayee,
    escrowsAsPayer,
    savedItems,
    myResume?.experiences,
    profile?.primaryCategory,
  ]);

  const personalitySummary = useMemo(() => {
    if (!myPersonality) return '';
    const parts = [`تیپ ${myPersonality.mbtiType} (${myPersonality.mbtiTitle})`];
    if (myPersonality.bigFive?.dominantTrait) {
      parts.push(`ویژگی غالب: ${myPersonality.bigFive.dominantTrait}`);
    }
    if (myPersonality.disc?.title) {
      parts.push(`سبک رفتاری: ${myPersonality.disc.title}`);
    }
    return parts.join(' · ');
  }, [myPersonality]);

  const effectiveSkills = useMemo(() => {
    if (aggregatedSkills.length > 0) return aggregatedSkills;
    return QUICK_SKILL_PRESETS[0].skills;
  }, [aggregatedSkills]);

  const fingerprint = useMemo(() => {
    const uidPart = user?.uid || 'guest';
    const skillsPart = effectiveSkills.join('|');
    const histPart = previousHistory.map((h) => `${h.title}:${h.role}`).join('|');
    const candProjPart = candidateProjects
      .slice(0, 20)
      .map((p) => p.id)
      .join(',');
    const candSvcPart = candidateServices
      .slice(0, 20)
      .map((s) => s.id)
      .join(',');
    return `${uidPart}::${profile?.accountRole || 'both'}::${skillsPart}::${histPart}::${candProjPart}::${candSvcPart}`;
  }, [
    user?.uid,
    profile?.accountRole,
    effectiveSkills,
    previousHistory,
    candidateProjects,
    candidateServices,
  ]);

  const runAnalysis = useCallback(
    async (forceRefresh = false) => {
      if (candidateProjects.length === 0 && candidateServices.length === 0) return;

      if (!forceRefresh) {
        const cached = getCachedAiMatch(fingerprint);
        if (cached) {
          setResult(cached);
          setErrorMsg(null);
          return;
        }
      }

      setLoading(true);
      setErrorMsg(null);

      try {
        const data = await requestAiJobMatches(
          {
            userContext: {
              isAuthenticated: Boolean(user),
              displayName: profile?.displayName,
              accountRole: profile?.accountRole || 'both',
              headline: profile?.headline || myResume?.jobTitle || '',
              primaryCategory: profile?.primaryCategory,
              skills: effectiveSkills,
              bio: profile?.bio || myResume?.summary || '',
              experienceYears: profile?.experienceYears || 0,
              personalitySummary,
              previousProjects: previousHistory,
            },
            candidateProjects: candidateProjects.slice(0, 20).map((p) => ({
              id: p.id,
              title: p.title,
              category: CATEGORY_MAP[p.category]?.shortLabel || p.category,
              description: p.description.slice(0, 280),
              skills: p.skills,
              budgetMin: p.budgetMin,
              budgetMax: p.budgetMax,
              deadlineDays: p.deadlineDays,
            })),
            candidateServices: candidateServices.slice(0, 20).map((s) => ({
              id: s.id,
              title: s.title,
              category: CATEGORY_MAP[s.category]?.shortLabel || s.category,
              summary: s.summary.slice(0, 220),
              deliverables: s.deliverables,
              basicPrice: s.basicPrice,
              basicDays: s.basicDays,
              rating: s.rating,
            })),
          },
          fingerprint,
          user,
          forceRefresh,
        );
        setResult(data);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'در تحلیل هوشمند پروژه‌ها و خدمات خطایی رخ داد.',
        );
      } finally {
        setLoading(false);
      }
    },
    [
      candidateProjects,
      candidateServices,
      fingerprint,
      user,
      profile,
      myResume,
      effectiveSkills,
      personalitySummary,
      previousHistory,
    ],
  );

  // Automatically trigger AI analysis once auth & catalog are hydrated or when user profile/skills change
  useEffect(() => {
    if (!authReady || loadingCatalog) return;
    if (candidateProjects.length === 0 && candidateServices.length === 0) return;
    if (lastRequestedKeyRef.current === fingerprint) return;
    lastRequestedKeyRef.current = fingerprint;
    void runAnalysis(false);
  }, [authReady, loadingCatalog, candidateProjects.length, candidateServices.length, fingerprint, runAnalysis]);

  const resolvedProjectMatches = useMemo(() => {
    if (!result) return [];
    const byId = new Map(candidateProjects.map((p) => [p.id, p]));
    return result.projectMatches
      .map((m) => {
        const project = byId.get(m.id);
        return project ? { match: m, project } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [result, candidateProjects]);

  const resolvedServiceMatches = useMemo(() => {
    if (!result) return [];
    const byId = new Map(candidateServices.map((s) => [s.id, s]));
    return result.serviceMatches
      .map((m) => {
        const pkg = byId.get(m.id);
        return pkg ? { match: m, pkg } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [result, candidateServices]);

  const handleApplyCustomSkills = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseListInput(customSkillsInput, 10);
    setAppliedCustomSkills(parsed);
    setShowSkillEditor(false);
  };

  const handleSelectPreset = (skills: string[]) => {
    setAppliedCustomSkills(skills);
    setCustomSkillsInput(skills.join('، '));
  };

  if (candidateProjects.length === 0 && candidateServices.length === 0) {
    return null;
  }

  const showProjectsCol = displayTab === 'both' || displayTab === 'projects';
  const showServicesCol = displayTab === 'both' || displayTab === 'services';

  return (
    <section
      aria-label="پیشنهاد هوشمند پروژه و خدمات"
      className="border-t border-slate-200 bg-white py-14"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-7">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Compass className="w-4 h-4" />
              <span>تطبیق هوشمند پروژه و خدمات با هوش مصنوعی</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 leading-snug">
              {user && profile
                ? `پیشنهادهای اختصاصی برای ${profile.displayName}`
                : 'پیشنهاد هوشمند پروژه‌ها و بسته‌های خدماتی متناسب با مهارت شما'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {user
                ? `تحلیل خودکار بر اساس ${formatNumber(effectiveSkills.length)} مهارت ثبت‌شده${
                    previousHistory.length > 0
                      ? ` و ${formatNumber(previousHistory.length)} سابقه پروژه و سفارش قبلی`
                      : ''
                  }${myPersonality ? ` · همسو با تیپ کاری ${myPersonality.mbtiType}` : ''}`
                : 'مهارت‌های تخصصی خود را انتخاب یا وارد کنید تا هوش مصنوعی مرتبط‌ترین پروژه‌های باز و بسته‌های خدماتی را پیشنهاد دهد.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* View Mode Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'both', label: 'همه پیشنهادها' },
                  { id: 'projects', label: 'پروژه‌ها' },
                  { id: 'services', label: 'خدمات شاپ' },
                ] as { id: MatcherDisplayTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDisplayTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    displayTab === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomSkillsInput(
                  (appliedCustomSkills.length > 0 ? appliedCustomSkills : effectiveSkills).join('، '),
                );
                setShowSkillEditor((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>تنظیم مهارت‌ها</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void runAnalysis(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-700 disabled:opacity-55 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'در حال تحلیل...' : 'تحلیل مجدد'}</span>
            </button>
          </div>
        </div>

        {/* Guest Quick Domain Selector OR Inline Skill Customizer */}
        {(!user || showSkillEditor) && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                انتخاب سریع حوزه تخصصی یا وارد کردن مهارت‌های دلخواه
              </span>
              {user && (
                <button
                  type="button"
                  onClick={() => onNavigate('workspace')}
                  className="text-xs font-semibold text-blue-700 hover:underline self-start sm:self-auto cursor-pointer"
                >
                  ویرایش مهارت‌های دائمی در میز کار
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_SKILL_PRESETS.map((preset) => {
                const isSelected =
                  appliedCustomSkills.length > 0 &&
                  preset.skills[0] === appliedCustomSkills[0];
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectPreset(preset.skills)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleApplyCustomSkills}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={customSkillsInput}
                onChange={(e) => setCustomSkillsInput(e.target.value)}
                placeholder="مهارت‌ها را با ویرگول جدا کنید، مثلاً: React، طراحی لوگو، سئو، پایتون..."
                className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  اعمال و تحلیل هوشمند
                </button>
                {appliedCustomSkills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCustomSkills([]);
                      setCustomSkillsInput('');
                    }}
                    className="px-3 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    بازنشانی
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Analytical Summary Line */}
        {result && !loading && !errorMsg && (
          <div className="border-y border-slate-200 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-3xl">
              {result.profileSummary}
            </p>
            {result.matchedSkillsFocus.length > 0 && (
              <div className="text-xs text-slate-500 shrink-0">
                <span className="font-semibold text-slate-700">محورهای تحلیل: </span>
                <span>{result.matchedSkillsFocus.join(' · ')}</span>
              </div>
            )}
          </div>
        )}

        {/* Error State (explicit error display, never fake fallback matches) */}
        {errorMsg && !loading && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-red-900">
                  عدم امکان دریافت پیشنهادهای هوش مصنوعی
                </div>
                <p className="text-xs text-red-800 leading-relaxed">{errorMsg}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runAnalysis(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="bg-slate-50/70 border border-slate-200 rounded-2xl p-5 space-y-4 animate-pulse"
              >
                <div className="h-3 w-36 bg-slate-200 rounded" />
                <div className="h-4 w-4/5 bg-slate-200 rounded" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-slate-200 rounded" />
                  <div className="h-3 w-5/6 bg-slate-200 rounded" />
                </div>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                  <div className="h-3 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-16 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Matched Projects & Services Columns */}
        {!loading && !errorMsg && result && (
          <div className="space-y-10">
            {/* Recommended Open Projects */}
            {showProjectsCol && resolvedProjectMatches.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900">
                    ۰۱. پروژه‌های جدید پیشنهادی متناسب با مهارت و سابقه شما
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
                  >
                    <span>همه پروژه‌ها</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {resolvedProjectMatches.map(({ match, project }) => (
                    <article
                      key={project.id}
                      onClick={() => onOpenProject(project)}
                      className="group bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                          <span>
                            {CATEGORY_MAP[project.category]?.shortLabel || project.category} ·{' '}
                            {formatNumber(project.deadlineDays)} روز
                          </span>
                          <span className="font-bold text-emerald-700">
                            {formatNumber(match.matchScore)}٪ تطابق
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-6 line-clamp-2">
                          {project.title}
                        </h4>

                        <p className="text-xs text-slate-600 leading-6">{match.reason}</p>

                        {match.alignedSkills.length > 0 && (
                          <div className="text-[11px] text-slate-500 pt-1">
                            <span className="font-semibold text-slate-700">هم‌راستا با: </span>
                            <span>{match.alignedSkills.join(' · ')}</span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 truncate">
                          <Wallet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {formatToman(project.budgetMin)} تا {formatToman(project.budgetMax)}
                          </span>
                        </span>
                        <span className="font-semibold text-blue-700 group-hover:underline whitespace-nowrap shrink-0">
                          بررسی پروژه
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Recommended Shop Services */}
            {showServicesCol && resolvedServiceMatches.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900">
                    ۰۲. بسته‌های خدماتی پیشنهادی پروژه‌لینکس شاپ
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
                  >
                    <span>همه خدمات شاپ</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {resolvedServiceMatches.map(({ match, pkg }) => (
                    <article
                      key={pkg.id}
                      onClick={() => onOpenPackage(pkg)}
                      className="group bg-white border border-slate-200 hover:border-slate-300 rounded-2xl overflow-hidden flex flex-col hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                    >
                      <MediaFrame
                        src={pkg.coverImage}
                        alt={pkg.title}
                        aspectClass="aspect-[16/9]"
                        fallbackTitle={pkg.title}
                      />

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {formatNumber(pkg.basicDays)} روز ·
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500 mr-0.5" />
                              {pkg.rating.toFixed(1)}
                            </span>
                            <span className="font-bold text-emerald-700">
                              {formatNumber(match.matchScore)}٪ تطابق
                            </span>
                          </div>

                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-6 line-clamp-2">
                            {pkg.title}
                          </h4>

                          <p className="text-xs text-slate-600 leading-6">{match.reason}</p>

                          {match.alignedSkills.length > 0 && (
                            <div className="text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">محورها: </span>
                              <span>{match.alignedSkills.join(' · ')}</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className="font-bold text-slate-900">
                            از {formatToman(pkg.basicPrice)}
                          </span>
                          <span className="font-semibold text-emerald-700 group-hover:underline whitespace-nowrap shrink-0">
                            مشاهده بسته
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
