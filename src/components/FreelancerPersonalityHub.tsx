import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Compass,
  Eye,
  Handshake,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import {
  BIG_FIVE_QUESTIONS,
  buildDefaultMbtiShell,
  DISC_QUESTIONS,
  evaluateBigFive,
  evaluateDisc,
  evaluatePersonalityProfile,
  LIKERT_OPTIONS,
  PERSONALITY_QUESTIONS,
} from '../data/personalityTests';
import { formatNumber } from '../lib/format';
import { savePersonalityResult } from '../services/phase2';
import type { DiscStyleCode, PersonalityTestId, WorkStyleType } from '../types';
import { PersonalityProfileView } from './PersonalityProfileView';

interface FreelancerPersonalityHubProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onPreviewPublicProfile?: () => void;
}

export function FreelancerPersonalityHub({
  onNotify,
  onPreviewPublicProfile,
}: FreelancerPersonalityHubProps) {
  const { user, myPersonality } = useMarketplace();

  const [activeTest, setActiveTest] = useState<PersonalityTestId | null>(null);
  const [isPublic, setIsPublic] = useState(myPersonality?.isPublic ?? true);
  const [saving, setSaving] = useState(false);

  // Answers per standardized test
  const [mbtiAnswers, setMbtiAnswers] = useState<
    Record<number, 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P'>
  >({});
  const [bigFiveAnswers, setBigFiveAnswers] = useState<Record<number, 1 | 2 | 3 | 4 | 5>>({});
  const [discAnswers, setDiscAnswers] = useState<Record<number, DiscStyleCode>>({});

  const completedSet = useMemo(() => {
    const set = new Set<PersonalityTestId>();
    if (!myPersonality) return set;
    if (myPersonality.completedTests && myPersonality.completedTests.length > 0) {
      for (const t of myPersonality.completedTests) set.add(t);
    } else {
      set.add('mbti');
    }
    if (myPersonality.bigFive) set.add('big_five');
    if (myPersonality.disc) set.add('disc');
    return set;
  }, [myPersonality]);

  if (!user) return null;

  const currentPublicFlag = myPersonality ? myPersonality.isPublic : isPublic;

  const startTest = (testId: PersonalityTestId) => {
    setActiveTest(testId);
    if (testId === 'mbti') setMbtiAnswers({});
    if (testId === 'big_five') setBigFiveAnswers({});
    if (testId === 'disc') setDiscAnswers({});
  };

  const handleTogglePublic = async (nextPublic: boolean) => {
    setIsPublic(nextPublic);
    if (!myPersonality) return;
    setSaving(true);
    try {
      await savePersonalityResult(user, {
        mbtiType: myPersonality.mbtiType,
        mbtiTitle: myPersonality.mbtiTitle,
        workStyle: myPersonality.workStyle,
        extraversion: myPersonality.extraversion,
        intuition: myPersonality.intuition,
        thinking: myPersonality.thinking,
        judging: myPersonality.judging,
        strengths: myPersonality.strengths,
        idealRoles: myPersonality.idealRoles,
        summary: myPersonality.summary,
        bigFive: myPersonality.bigFive,
        disc: myPersonality.disc,
        completedTests: Array.from(completedSet),
        isPublic: nextPublic,
      });
      onNotify(
        nextPublic
          ? 'تحلیل شخصیت‌شناسی شما اکنون در پروفایل عمومی برای کارفرمایان نمایش داده می‌شود.'
          : 'نمایش تحلیل شخصیت‌شناسی در پروفایل عمومی غیرفعال شد.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت انتشار عمومی.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitMbti = async () => {
    if (Object.keys(mbtiAnswers).length < PERSONALITY_QUESTIONS.length) {
      onNotify('لطفاً به هر ۱۲ موقعیت کاری آزمون MBTI پاسخ دهید.', 'error');
      return;
    }
    const evaluated = evaluatePersonalityProfile(mbtiAnswers);
    const nextCompleted = Array.from(new Set<PersonalityTestId>([...completedSet, 'mbti']));
    setSaving(true);
    try {
      await savePersonalityResult(user, {
        ...evaluated,
        bigFive: myPersonality?.bigFive,
        disc: myPersonality?.disc,
        completedTests: nextCompleted,
        isPublic: currentPublicFlag,
      });
      setActiveTest(null);
      onNotify(
        `آزمون MBTI با موفقیت تحلیل شد: تیپ ${evaluated.mbtiType} (${evaluated.mbtiTitle}).`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت نتیجه MBTI.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitBigFive = async () => {
    if (Object.keys(bigFiveAnswers).length < BIG_FIVE_QUESTIONS.length) {
      onNotify('لطفاً به هر ۱۵ گویه آزمون پنج عامل بزرگ (OCEAN) پاسخ دهید.', 'error');
      return;
    }
    const bigFive = evaluateBigFive(bigFiveAnswers);
    const nextCompleted = Array.from(new Set<PersonalityTestId>([...completedSet, 'big_five']));
    const inferredWorkStyle: WorkStyleType =
      bigFive.conscientiousness >= 70
        ? 'executor'
        : bigFive.openness >= 70
          ? 'creative'
          : bigFive.agreeableness >= 70
            ? 'collaborative'
            : 'analytical';
    const base = myPersonality || buildDefaultMbtiShell(inferredWorkStyle);

    setSaving(true);
    try {
      await savePersonalityResult(user, {
        mbtiType: base.mbtiType,
        mbtiTitle: base.mbtiTitle,
        workStyle: base.workStyle,
        extraversion: base.extraversion,
        intuition: base.intuition,
        thinking: base.thinking,
        judging: base.judging,
        strengths: base.strengths,
        idealRoles: base.idealRoles,
        summary: completedSet.has('mbti') ? base.summary : bigFive.summary,
        bigFive,
        disc: myPersonality?.disc,
        completedTests: nextCompleted,
        isPublic: currentPublicFlag,
      });
      setActiveTest(null);
      onNotify(`آزمون پنج عامل بزرگ (Big Five) تحلیل و در پروفایل شما ثبت شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت نتیجه Big Five.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitDisc = async () => {
    if (Object.keys(discAnswers).length < DISC_QUESTIONS.length) {
      onNotify('لطفاً به هر ۸ سناریوی آزمون سبک رفتاری DISC پاسخ دهید.', 'error');
      return;
    }
    const disc = evaluateDisc(discAnswers);
    const nextCompleted = Array.from(new Set<PersonalityTestId>([...completedSet, 'disc']));
    const discWorkStyleMap: Record<DiscStyleCode, WorkStyleType> = {
      D: 'executor',
      I: 'creative',
      S: 'collaborative',
      C: 'analytical',
    };
    const base = myPersonality || buildDefaultMbtiShell(discWorkStyleMap[disc.primaryStyle]);

    setSaving(true);
    try {
      await savePersonalityResult(user, {
        mbtiType: base.mbtiType,
        mbtiTitle: base.mbtiTitle,
        workStyle: base.workStyle,
        extraversion: base.extraversion,
        intuition: base.intuition,
        thinking: base.thinking,
        judging: base.judging,
        strengths: base.strengths,
        idealRoles: base.idealRoles,
        summary: completedSet.has('mbti') ? base.summary : disc.communicationGuide,
        bigFive: myPersonality?.bigFive,
        disc,
        completedTests: nextCompleted,
        isPublic: currentPublicFlag,
      });
      setActiveTest(null);
      onNotify(`آزمون رفتار حرفه‌ای DISC تحلیل شد: ${disc.title}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت نتیجه DISC.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ============================================================================
  // ACTIVE TEST RUNNER MODE
  // ============================================================================
  if (activeTest === 'mbti') {
    const answered = Object.keys(mbtiAnswers).length;
    const total = PERSONALITY_QUESTIONS.length;
    const pct = Math.round((answered / total) * 100);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Compass className="w-4 h-4" />
              <span>آزمون استاندارد تیپ شخصیتی شغلی MBTI</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              سنجش ۴ محور شخصیت کاری برای تطبیق بهتر با پروژه‌ها
            </h2>
            <p className="text-xs text-slate-600">
              در هر موقعیت واقعی کاری، گزینه‌ای را انتخاب کنید که به رفتار طبیعی شما نزدیک‌تر است.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTest(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer self-start"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به مرکز آزمون‌ها</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              پیشرفت: {formatNumber(answered)} از {formatNumber(total)} پرسش
            </span>
            <span className="font-bold text-blue-700">{formatNumber(pct)}٪</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 rounded-full transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-4">
          {PERSONALITY_QUESTIONS.map((q) => {
            const picked = mbtiAnswers[q.id];
            return (
              <div
                key={q.id}
                className="p-4 sm:p-5 border border-slate-200 rounded-xl space-y-3 bg-slate-50/40"
              >
                <div className="text-sm font-bold text-slate-900">
                  {formatNumber(q.id)}. {q.prompt}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[q.optionA, q.optionB].map((opt) => {
                    const active = picked === opt.pole;
                    return (
                      <button
                        key={opt.pole}
                        type="button"
                        onClick={() => setMbtiAnswers((prev) => ({ ...prev, [q.id]: opt.pole }))}
                        aria-pressed={active}
                        className={`text-right p-3.5 rounded-lg border text-xs leading-6 transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-50 border-blue-700 text-blue-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <span className="text-xs text-slate-500">
            نتیجه به‌صورت خودکار تحلیل و در پروفایل شما ذخیره می‌شود.
          </span>
          <button
            type="button"
            disabled={answered < total || saving}
            onClick={() => void handleSubmitMbti()}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'در حال تحلیل و ذخیره...' : 'تحلیل و ثبت نتیجه MBTI'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (activeTest === 'big_five') {
    const answered = Object.keys(bigFiveAnswers).length;
    const total = BIG_FIVE_QUESTIONS.length;
    const pct = Math.round((answered / total) * 100);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Brain className="w-4 h-4" />
              <span>آزمون استاندارد پنج عامل بزرگ شخصیت (Big Five / OCEAN)</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              سنجش علمی ۵ بُعد کلیدی موفقیت در دورکاری و فریلنسری
            </h2>
            <p className="text-xs text-slate-600">
              میزان موافقت خود را با هر یک از ۱۵ عبارت زیر روی مقیاس استاندارد ۵ درجه‌ای لیکرت مشخص کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTest(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer self-start"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به مرکز آزمون‌ها</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              پیشرفت: {formatNumber(answered)} از {formatNumber(total)} گویه
            </span>
            <span className="font-bold text-emerald-700">{formatNumber(pct)}٪</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-4">
          {BIG_FIVE_QUESTIONS.map((q) => {
            const picked = bigFiveAnswers[q.id];
            return (
              <div
                key={q.id}
                className="p-4 sm:p-5 border border-slate-200 rounded-xl space-y-3 bg-slate-50/40"
              >
                <div className="text-sm font-bold text-slate-900 leading-6">
                  {formatNumber(q.id)}. {q.statement}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {LIKERT_OPTIONS.map((opt) => {
                    const active = picked === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setBigFiveAnswers((prev) => ({ ...prev, [q.id]: opt.value }))
                        }
                        aria-pressed={active}
                        className={`py-2.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-emerald-700 text-emerald-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <span className="text-xs text-slate-500">
            شامل نمره‌گذاری معکوس استاندارد و ترسیم نمودار راداری ۵ بعدی OCEAN
          </span>
          <button
            type="button"
            disabled={answered < total || saving}
            onClick={() => void handleSubmitBigFive()}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'در حال محاسبه نمودار OCEAN...' : 'تحلیل و ثبت نتیجه Big Five'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (activeTest === 'disc') {
    const answered = Object.keys(discAnswers).length;
    const total = DISC_QUESTIONS.length;
    const pct = Math.round((answered / total) * 100);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Handshake className="w-4 h-4 text-blue-700" />
              <span>آزمون استاندارد سبک رفتاری و همکاری DISC</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              شناخت الگوی ارتباطی شما با کارفرمایان و تیم‌های پروژه‌ای
            </h2>
            <p className="text-xs text-slate-600">
              در هر یک از ۸ سناریوی کاری زیر، واکنشی را برگزینید که بیشترین شباهت را به عملکرد واقعی شما دارد.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTest(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer self-start"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به مرکز آزمون‌ها</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              پیشرفت: {formatNumber(answered)} از {formatNumber(total)} سناریو
            </span>
            <span className="font-bold text-slate-900">{formatNumber(pct)}٪</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 rounded-full transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-4">
          {DISC_QUESTIONS.map((q) => {
            const picked = discAnswers[q.id];
            return (
              <div
                key={q.id}
                className="p-4 sm:p-5 border border-slate-200 rounded-xl space-y-3 bg-slate-50/40"
              >
                <div className="text-sm font-bold text-slate-900">
                  {formatNumber(q.id)}. {q.scenario}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const active = picked === opt.style;
                    return (
                      <button
                        key={opt.style}
                        type="button"
                        onClick={() =>
                          setDiscAnswers((prev) => ({ ...prev, [q.id]: opt.style }))
                        }
                        aria-pressed={active}
                        className={`text-right p-3.5 rounded-lg border text-xs leading-6 transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <span className="text-xs text-slate-500">
            خروجی شامل راهنمای همکاری اختصاصی برای کارفرمایان در پروفایل عمومی شماست.
          </span>
          <button
            type="button"
            disabled={answered < total || saving}
            onClick={() => void handleSubmitDisc()}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'در حال تحلیل سبک DISC...' : 'تحلیل و ثبت نتیجه DISC'}</span>
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // HUB OVERVIEW & ANALYSIS DASHBOARD
  // ============================================================================
  const testCards: {
    id: PersonalityTestId;
    title: string;
    subtitle: string;
    meta: string;
    completed: boolean;
    badgeText: string;
    icon: typeof Compass;
  }[] = [
    {
      id: 'mbti',
      title: 'آزمون استاندارد MBTI شغلی',
      subtitle: 'تحلیل ۱۶ تیپ شخصیتی، نقاط قوت اجرایی و پروژه‌های متناسب با شخصیت شما',
      meta: '۱۲ موقعیت کاری · حدود ۳ دقیقه',
      completed: completedSet.has('mbti'),
      badgeText:
        completedSet.has('mbti') && myPersonality
          ? `ثبت‌شده: ${myPersonality.mbtiType}`
          : 'تکمیل نشده',
      icon: Compass,
    },
    {
      id: 'big_five',
      title: 'آزمون پنج عامل بزرگ (Big Five / OCEAN)',
      subtitle: 'سنجش علمی نوآوری، نظم در دورکاری، تعامل، همدلی و مدیریت فشار با نمودار راداری',
      meta: '۱۵ گویه لیکرت ۵ درجه‌ای · حدود ۴ دقیقه',
      completed: completedSet.has('big_five'),
      badgeText:
        myPersonality?.bigFive
          ? `ثبت‌شده: ${myPersonality.bigFive.dominantTrait}`
          : 'تکمیل نشده',
      icon: Brain,
    },
    {
      id: 'disc',
      title: 'آزمون رفتار کاری و همکاری DISC',
      subtitle: 'شناسایی الگوی ارتباطی شما و تولید «راهنمای همکاری موثر» برای کارفرمایان',
      meta: '۸ سناریوی واقعی · حدود ۲ دقیقه',
      completed: completedSet.has('disc'),
      badgeText:
        myPersonality?.disc
          ? `ثبت‌شده: تیپ ${myPersonality.disc.primaryStyle}/${myPersonality.disc.secondaryStyle}`
          : 'تکمیل نشده',
      icon: Handshake,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hub Header & Public Visibility Control */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Brain className="w-4 h-4" />
              <span>مرکز آزمون‌های استاندارد شخصیت‌شناسی فریلنسرها</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              ارزیابی شخصیت حرفه‌ای (MBTI، Big Five و DISC)
            </h2>
            <p className="text-xs text-slate-600 leading-6 max-w-2xl">
              با تکمیل آزمون‌های استاندارد زیر، تحلیل دقیق سبک کاری، نمودار پنج عامل بزرگ و راهنمای همکاری با کارفرما در پروفایل عمومی شما نمایش داده می‌شود تا کارفرمایان با اطمینان بیشتری شما را برای پروژه‌ها انتخاب کنند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={currentPublicFlag}
                disabled={saving}
                onChange={(e) => void handleTogglePublic(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700"
              />
              <span>نمایش در پروفایل عمومی</span>
            </label>

            {myPersonality && onPreviewPublicProfile && (
              <button
                type="button"
                onClick={onPreviewPublicProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>مشاهده در پروفایل عمومی</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Standardized Assessment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {testCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className={`p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors ${
                  card.completed
                    ? 'bg-slate-50/60 border-emerald-200'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        card.completed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                        card.completed ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {card.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{card.badgeText}</span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                    <p className="text-xs text-slate-600 leading-5">{card.subtitle}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">{card.meta}</span>
                  <button
                    type="button"
                    onClick={() => startTest(card.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      card.completed
                        ? 'text-slate-700 bg-white border border-slate-200 hover:bg-slate-50'
                        : 'text-white bg-blue-700 hover:bg-blue-800'
                    }`}
                  >
                    {card.completed ? (
                      <>
                        <RotateCcw className="w-3 h-3" />
                        <span>آزمون مجدد</span>
                      </>
                    ) : (
                      <span>شروع آزمون</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Analytical Profile Display */}
      {myPersonality ? (
        <PersonalityProfileView result={myPersonality} audience="owner" />
      ) : (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="text-sm font-bold text-slate-900">
            هنوز هیچ آزمون شخصیت‌شناسی ثبت نکرده‌اید
          </div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-6">
            برای شروع، یکی از سه آزمون استاندارد بالا (MBTI، پنج عامل بزرگ OCEAN یا سبک رفتاری DISC) را انتخاب کنید. پس از پایان، تحلیل کامل به‌صورت خودکار تولید شده و در پروفایل عمومی شما قابل نمایش خواهد بود.
          </p>
        </div>
      )}
    </div>
  );
}
