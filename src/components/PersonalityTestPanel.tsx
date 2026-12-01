import { useState } from 'react';
import { CheckCircle2, Compass, RotateCcw, Save } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import {
  evaluatePersonalityProfile,
  PERSONALITY_QUESTIONS,
} from '../data/phase2Catalog';
import { formatNumber } from '../lib/format';
import { savePersonalityResult } from '../services/phase2';
import { WORK_STYLE_LABELS } from '../types';

interface PersonalityTestPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function PersonalityTestPanel({ onNotify }: PersonalityTestPanelProps) {
  const { user, myPersonality } = useMarketplace();

  const [takingTest, setTakingTest] = useState(!myPersonality);
  const [answers, setAnswers] = useState<
    Record<number, 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P'>
  >({});
  const [isPublic, setIsPublic] = useState(myPersonality?.isPublic ?? true);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = PERSONALITY_QUESTIONS.length;
  const allAnswered = answeredCount === totalQuestions;
  const progressPct = Math.round((answeredCount / totalQuestions) * 100);

  const handleCompleteTest = async () => {
    if (!allAnswered) {
      onNotify('لطفاً به هر ۱۲ پرسش آزمون پاسخ دهید.', 'error');
      return;
    }
    const evaluated = evaluatePersonalityProfile(answers);
    setSaving(true);
    try {
      await savePersonalityResult(user, {
        ...evaluated,
        isPublic,
      });
      setTakingTest(false);
      onNotify(`نتیجه آزمون شخصیت شغلی شما (${evaluated.mbtiType} — ${evaluated.mbtiTitle}) ذخیره شد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره نتیجه آزمون.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublic = async (nextPublic: boolean) => {
    if (!myPersonality) return;
    setIsPublic(nextPublic);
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
        isPublic: nextPublic,
      });
      onNotify(
        nextPublic
          ? 'نتیجه تیپ شخصیتی شما در پروفایل عمومی نمایش داده می‌شود.'
          : 'نتیجه تیپ شخصیتی شما به حالت خصوصی تغییر یافت.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی حریم خصوصی.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!takingTest && myPersonality) {
    const axes = [
      {
        labelLeft: 'درون‌گرا (I)',
        labelRight: 'برون‌گرا (E)',
        pct: myPersonality.extraversion,
      },
      {
        labelLeft: 'واقع‌گرا (S)',
        labelRight: 'شهودی و ایده‌پرداز (N)',
        pct: myPersonality.intuition,
      },
      {
        labelLeft: 'همدل و ارزش‌محور (F)',
        labelRight: 'منطقی و تحلیل‌گر (T)',
        pct: myPersonality.thinking,
      },
      {
        labelLeft: 'منعطف و چابک (P)',
        labelRight: 'ساختارمند و منظم (J)',
        pct: myPersonality.judging,
      },
    ];

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>تحلیل شخصیت شغلی و سبک همکاری (MBTI)</span>
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                تیپ {myPersonality.mbtiType} — {myPersonality.mbtiTitle}
              </h2>
              <p className="text-xs text-slate-600">
                سبک کاری غالب: <span className="font-semibold text-slate-900">{WORK_STYLE_LABELS[myPersonality.workStyle]}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={myPersonality.isPublic}
                  disabled={saving}
                  onChange={(e) => void handleTogglePublic(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>نمایش در پروفایل عمومی</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setTakingTest(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>شرکت مجدد در آزمون</span>
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-7">{myPersonality.summary}</p>

          {/* 4-Axis Visual Profile */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {axes.map((axis) => (
              <div key={axis.labelRight} className="space-y-2 p-4 bg-slate-50/70 border border-slate-200 rounded-lg">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{axis.labelRight}</span>
                  <span className="tabular-nums text-blue-700">{formatNumber(axis.pct)}٪</span>
                  <span>{axis.labelLeft}</span>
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

          {/* Strengths & Ideal Roles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">نقاط قوت کلیدی در پروژه‌ها</h3>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {myPersonality.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">نقش‌ها و پروژه‌های ایده‌آل</h3>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {myPersonality.idealRoles.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Compass className="w-4 h-4" />
            <span>آزمون استاندارد شخصیت شغلی و سبک همکاری فریلنسری</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            سنجش تیپ کاری MBTI برای تطبیق بهتر با کارفرمایان و تیم‌ها
          </h2>
          <p className="text-xs text-slate-600">
            به ۱۲ موقعیت واقعی کاری زیر پاسخ دهید تا تحلیل دقیق نقاط قوت، سبک تعامل و نقش‌های پیشنهادی شما در پروفایل ثبت شود.
          </p>
        </div>
        {myPersonality && (
          <button
            type="button"
            onClick={() => setTakingTest(false)}
            className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer self-start"
          >
            مشاهده نتیجه قبلی ({myPersonality.mbtiType})
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            پیشرفت پاسخ‌گویی: {formatNumber(answeredCount)} از {formatNumber(totalQuestions)} پرسش
          </span>
          <span className="font-bold text-blue-700">{formatNumber(progressPct)}٪</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 rounded-full transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {PERSONALITY_QUESTIONS.map((q) => {
          const picked = answers[q.id];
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
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.pole }))}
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
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-700"
          />
          <span>نمایش تیپ شخصیتی در پروفایل عمومی من</span>
        </label>

        <button
          type="button"
          disabled={!allAnswered || saving}
          onClick={() => void handleCompleteTest()}
          className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'در حال تحلیل و ذخیره...' : 'محاسبه و ثبت نتیجه آزمون'}</span>
        </button>
      </div>
    </div>
  );
}
