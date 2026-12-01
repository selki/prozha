import { useEffect, useState } from 'react';
import { CheckCircle2, Headphones, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatRelativeDate } from '../lib/format';
import {
  CONSULTATION_STATUS_LABELS,
  createConsultationRequest,
  subscribeUserConsultations,
  type ConsultationRequestItem,
} from '../services/consultations';
import { CATEGORIES, CATEGORY_MAP, type CategoryId } from '../types';

interface ConsultationModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const BUDGET_OPTIONS = [
  'زیر ۵ میلیون تومان',
  '۵ تا ۱۵ میلیون تومان',
  '۱۵ تا ۵۰ میلیون تومان',
  'بیش از ۵۰ میلیون تومان (سازمانی)',
];

export function ConsultationModal({ open, onClose, onNotify }: ConsultationModalProps) {
  const { user, profile, authReady, signInWithGoogle } = useMarketplace();
  const [fullName, setFullName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [category, setCategory] = useState<CategoryId>('web-dev');
  const [budgetRange, setBudgetRange] = useState(BUDGET_OPTIONS[1]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [myRequests, setMyRequests] = useState<ConsultationRequestItem[]>([]);

  useEffect(() => {
    if (profile?.displayName && !fullName) {
      setFullName(profile.displayName);
    }
  }, [profile, fullName]);

  useEffect(() => {
    if (!open || !authReady || !user) return;
    const unsub = subscribeUserConsultations(user.uid, setMyRequests);
    return () => unsub();
  }, [open, authReady, user]);

  useEffect(() => {
    if (!open) {
      setSubmitted(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNotify('برای ثبت درخواست مشاوره ابتدا با حساب گوگل وارد شوید.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createConsultationRequest(user, {
        fullName,
        contactPhone,
        category,
        budgetRange,
        notes,
      });
      setSubmitted(true);
      setNotes('');
      onNotify('درخواست مشاوره شما ثبت شد. کارشناسان پروژه‌لینکس به زودی با شما تماس می‌گیرند.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت درخواست مشاوره.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="درخواست مشاوره رایگان پروژه"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                درخواست مشاوره رایگان تعریف پروژه و انتخاب متخصص
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                کارشناسان پروژه‌لینکس برای برآورد بودجه، فازبندی و معرفی برترین فریلنسرها همراه شما هستند
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!user ? (
            <div className="py-6 text-center space-y-4">
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                برای ثبت درخواست مشاوره اختصاصی و پیگیری وضعیت تماس در حساب کاربری خود، ابتدا با حساب گوگل وارد شوید.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
              >
                ورود با گوگل
              </button>
            </div>
          ) : submitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900">
                  درخواست مشاوره شما با موفقیت ثبت شد
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  اطلاعات شما در سیستم ثبت گردید. کارشناس تخصصی حوزه انتخابی شما جهت هماهنگی زمان گفتگو با شما تماس خواهد گرفت.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  ثبت درخواست جدید
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  بستن پنجره
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    نام و نام خانوادگی
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="نام کامل شما"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    شماره تماس (موبایل یا ثابت)
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    minLength={7}
                    maxLength={24}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="0912 000 0000"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg text-left focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    حوزه تخصصی پروژه
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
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
                    بازه بودجه تقریبی
                  </label>
                  <select
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  >
                    {BUDGET_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  توضیح کوتاه درباره پروژه یا نیاز کسب‌وکار شما
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="هدف پروژه، زمان‌بندی مورد انتظار و سوالاتی که درباره انتخاب متخصص دارید بنویسید..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'در حال ثبت...' : 'ثبت درخواست مشاوره رایگان'}
                </button>
              </div>
            </form>
          )}

          {/* User's previous consultation requests */}
          {user && myRequests.length > 0 && (
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <h3 className="text-xs font-bold text-slate-700">درخواست‌های مشاوره ثبت‌شده شما</h3>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
                {myRequests.slice(0, 3).map((req) => (
                  <div key={req.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-slate-900">
                        {CATEGORY_MAP[req.category]?.shortLabel} · {req.budgetRange}
                      </div>
                      <p className="text-slate-500 truncate">{req.notes}</p>
                    </div>
                    <div className="text-left shrink-0 space-y-0.5">
                      <div className="font-semibold text-emerald-700">
                        {CONSULTATION_STATUS_LABELS[req.status]}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatRelativeDate(req.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
