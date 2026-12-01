import { Brain, CheckCircle2, Compass, Handshake, Sparkles, Target } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { BIG_FIVE_TRAIT_META } from '../data/personalityTests';
import { formatNumber } from '../lib/format';
import {
  DISC_STYLE_LABELS,
  WORK_STYLE_LABELS,
  type DiscStyleCode,
  type PersonalityResultItem,
} from '../types';

interface PersonalityProfileViewProps {
  result: PersonalityResultItem;
  audience?: 'owner' | 'public';
}

const DISC_BARS: { code: DiscStyleCode; label: string; color: string }[] = [
  { code: 'D', label: 'سلطه‌گری و نتیجه‌گرایی (D)', color: 'bg-rose-600' },
  { code: 'I', label: 'تأثیرگذاری و ارتباط‌محوری (I)', color: 'bg-amber-500' },
  { code: 'S', label: 'ثبات، صبوری و پشتیبانی (S)', color: 'bg-emerald-600' },
  { code: 'C', label: 'دقت، تحلیل و استانداردگرایی (C)', color: 'bg-blue-700' },
];

export function PersonalityProfileView({
  result,
  audience = 'public',
}: PersonalityProfileViewProps) {
  const completedList = result.completedTests || ['mbti'];
  const hasMbti = completedList.includes('mbti') || (!result.bigFive && !result.disc);
  const hasBigFive = Boolean(result.bigFive);
  const hasDisc = Boolean(result.disc);

  const mbtiAxes = [
    {
      left: 'درون‌گرا (I)',
      right: 'برون‌گرا (E)',
      pct: result.extraversion,
    },
    {
      left: 'واقع‌گرا (S)',
      right: 'شهودی و ایده‌پرداز (N)',
      pct: result.intuition,
    },
    {
      left: 'همدل و ارزش‌محور (F)',
      right: 'منطقی و تحلیل‌گر (T)',
      pct: result.thinking,
    },
    {
      left: 'منعطف و چابک (P)',
      right: 'ساختارمند و منظم (J)',
      pct: result.judging,
    },
  ];

  const bigFiveRadarData = result.bigFive
    ? [
        {
          trait: BIG_FIVE_TRAIT_META.openness.shortLabel,
          score: result.bigFive.openness,
        },
        {
          trait: BIG_FIVE_TRAIT_META.conscientiousness.shortLabel,
          score: result.bigFive.conscientiousness,
        },
        {
          trait: BIG_FIVE_TRAIT_META.extraversion.shortLabel,
          score: result.bigFive.extraversion,
        },
        {
          trait: BIG_FIVE_TRAIT_META.agreeableness.shortLabel,
          score: result.bigFive.agreeableness,
        },
        {
          trait: BIG_FIVE_TRAIT_META.emotionalStability.shortLabel,
          score: result.bigFive.emotionalStability,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Executive Psychometric Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {audience === 'public'
                  ? 'پروفایل تاییدشده شخصیت‌شناسی و سبک همکاری فریلنسر'
                  : 'گزارش جامع تحلیل شخصیت‌شناسی شغلی شما'}
              </span>
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">
              {hasMbti
                ? `تیپ ${result.mbtiType} — ${result.mbtiTitle}`
                : result.disc
                  ? result.disc.title
                  : result.bigFive?.dominantTrait || 'تحلیل شخصیت شغلی'}
            </h3>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>
                سبک کاری غالب:{' '}
                <strong className="text-slate-900">{WORK_STYLE_LABELS[result.workStyle]}</strong>
              </span>
              {hasDisc && result.disc && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span>
                    سبک رفتاری DISC:{' '}
                    <strong className="text-slate-900">
                      {DISC_STYLE_LABELS[result.disc.primaryStyle]}
                    </strong>
                  </span>
                </>
              )}
              {hasBigFive && result.bigFive && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span>
                    شاخص برتر OCEAN:{' '}
                    <strong className="text-slate-900">{result.bigFive.dominantTrait}</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="text-left text-xs text-slate-500 shrink-0 tabular-nums">
            <div className="font-bold text-slate-900">
              {formatNumber(
                [hasMbti, hasBigFive, hasDisc].filter(Boolean).length,
              )}{' '}
              از ۳ آزمون استاندارد
            </div>
            <div>
              {[
                hasMbti ? 'MBTI' : null,
                hasBigFive ? 'Big Five' : null,
                hasDisc ? 'DISC' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-7">{result.summary}</p>
      </div>

      {/* MBTI 4-Axis Spectrum */}
      {hasMbti && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <Compass className="w-4 h-4 text-blue-700" />
              <span>تحلیل چهار محور استاندارد MBTI ({result.mbtiType})</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mbtiAxes.map((axis) => (
              <div
                key={axis.right}
                className="p-4 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{axis.right}</span>
                  <span className="tabular-nums text-blue-700">{formatNumber(axis.pct)}٪</span>
                  <span>{axis.left}</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full transition-all duration-300"
                    style={{ width: `${axis.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-100">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>نقاط قوت کلیدی در اجرای پروژه‌ها</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {result.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Target className="w-3.5 h-3.5 text-blue-700" />
                <span>نقش‌ها و پروژه‌های ایده‌آل</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {result.idealRoles.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Big Five (OCEAN) Radar Chart & Trait Breakdown */}
      {hasBigFive && result.bigFive && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <Brain className="w-4 h-4 text-blue-700" />
              <span>ارزیابی استاندارد پنج عامل بزرگ شخصیت (Big Five / OCEAN)</span>
            </div>
            <span className="text-xs font-semibold text-blue-700">
              ویژگی شاخص: {result.bigFive.dominantTrait}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={bigFiveRadarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis
                    dataKey="trait"
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={{ fontSize: 9, fill: '#94a3b8' }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`${formatNumber(Number(value) || 0)}٪`, 'امتیاز']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      direction: 'rtl',
                    }}
                  />
                  <Radar
                    name="پنج عامل بزرگ"
                    dataKey="score"
                    stroke="#1d4ed8"
                    fill="#1d4ed8"
                    fillOpacity={0.22}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {(
                [
                  'openness',
                  'conscientiousness',
                  'extraversion',
                  'agreeableness',
                  'emotionalStability',
                ] as const
              ).map((key) => {
                const score = result.bigFive![key];
                const meta = BIG_FIVE_TRAIT_META[key];
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{meta.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatNumber(score)}٪
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">{meta.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-700 leading-6 pt-3 border-t border-slate-100">
            {result.bigFive.summary}
          </p>
        </div>
      )}

      {/* DISC Behavioral Profile & Employer Collaboration Guide */}
      {hasDisc && result.disc && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <Handshake className="w-4 h-4 text-emerald-700" />
              <span>سبک رفتاری و تعامل حرفه‌ای DISC</span>
            </div>
            <span className="text-xs font-bold text-slate-800">{result.disc.title}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {DISC_BARS.map((bar) => {
              const score = result.disc![bar.code.toLowerCase() as 'd' | 'i' | 's' | 'c'];
              return (
                <div
                  key={bar.code}
                  className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{bar.label}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatNumber(score)}٪
                    </span>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-1">
            <div className="text-xs font-bold text-emerald-900">
              {audience === 'public'
                ? 'راهنمای همکاری موثر کارفرما با این فریلنسر'
                : 'راهنمای همکاری که کارفرمایان در پروفایل عمومی شما می‌بینند'}
            </div>
            <p className="text-xs text-emerald-950/90 leading-6">
              {result.disc.communicationGuide}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
