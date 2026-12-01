import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FolderGit2,
  GraduationCap,
  Link2,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, parseListInput } from '../lib/format';
import { saveUserResume } from '../services/phase2';
import {
  RESUME_TEMPLATE_LABELS,
  type CategoryId,
  type ResumeCertification,
  type ResumeEducation,
  type ResumeExperience,
  type ResumeTemplateStyle,
} from '../types';

export interface ResumeBuilderProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const SUGGESTED_SKILLS_BY_CATEGORY: Record<CategoryId, string[]> = {
  'web-dev': ['React', 'TypeScript', 'Next.js', 'Node.js', 'Tailwind CSS', 'PostgreSQL', 'REST API', 'Git'],
  design: ['Figma', 'UI/UX', 'طراحی لوگو', 'هویت بصری', 'Photoshop', 'Illustrator', 'Design System', 'موشن گرافیک'],
  content: ['تولید محتوای سئو', 'کپی‌رایتینگ', 'ترجمه تخصصی', 'ویراستاری', 'استراتژی محتوا', 'تولید سناریو'],
  marketing: ['سئو تکنیکال', 'گوگل ادز', 'تبلیغات اینستاگرام', 'تحلیل داده', 'Google Analytics', 'قیف فروش'],
  engineering: ['AutoCAD', 'SolidWorks', 'طراحی سه‌بعدی', '3ds Max', 'Revit', 'تحلیل سازه'],
  admin: ['اکسل پیشرفته', 'مدیریت پروژه', 'دستیار مجازی', 'پشتیبانی مشتریان', 'ورود اطلاعات', 'حسابداری'],
};

function detectPortfolioPlatform(rawUrl: string): { label: string; host: string } {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('github.com')) return { label: 'GitHub', host };
    if (host.includes('gitlab.com')) return { label: 'GitLab', host };
    if (host.includes('behance.net')) return { label: 'Behance', host };
    if (host.includes('dribbble.com')) return { label: 'Dribbble', host };
    if (host.includes('figma.com')) return { label: 'Figma', host };
    if (host.includes('linkedin.com')) return { label: 'LinkedIn', host };
    if (host.includes('youtube.com') || host.includes('youtu.be')) return { label: 'YouTube', host };
    if (host.includes('aparat.com')) return { label: 'آپارات', host };
    return { label: 'وب‌سایت / نمونه‌کار', host };
  } catch {
    return { label: 'لینک نمونه‌کار', host: rawUrl };
  }
}

function normalizePortfolioUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString().slice(0, 240);
  } catch {
    return null;
  }
}

function moveArrayItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}

export function ResumeBuilder({ onNotify }: ResumeBuilderProps) {
  const { user, profile, myResume, myPersonality } = useMarketplace();
  const sheetRef = useRef<HTMLElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [city, setCity] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [summary, setSummary] = useState('');

  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState('');
  const [languagesText, setLanguagesText] = useState('فارسی، انگلیسی');

  const [portfolioLinks, setPortfolioLinks] = useState<string[]>([]);
  const [portfolioDraft, setPortfolioDraft] = useState('');
  const [portfolioError, setPortfolioError] = useState('');

  const [templateStyle, setTemplateStyle] = useState<ResumeTemplateStyle>('classic');
  const [isPublic, setIsPublic] = useState(true);

  const [experiences, setExperiences] = useState<ResumeExperience[]>([
    { role: '', company: '', period: '', summary: '' },
  ]);
  const [educations, setEducations] = useState<ResumeEducation[]>([
    { degree: '', field: '', institution: '', year: '' },
  ]);
  const [certifications, setCertifications] = useState<ResumeCertification[]>([]);

  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (myResume) {
      setFullName(myResume.fullName || '');
      setJobTitle(myResume.jobTitle || '');
      setCity(myResume.city || '');
      setContactNote(myResume.contactNote || '');
      setSummary(myResume.summary || '');
      setSkills((myResume.skills || []).slice(0, 15));
      setLanguagesText((myResume.languages || []).join('، '));
      setPortfolioLinks((myResume.portfolioLinks || []).slice(0, 6));
      setTemplateStyle(myResume.templateStyle || 'classic');
      setIsPublic(myResume.isPublic);
      setExperiences(
        myResume.experiences && myResume.experiences.length > 0
          ? myResume.experiences
          : [{ role: '', company: '', period: '', summary: '' }],
      );
      setEducations(
        myResume.educations && myResume.educations.length > 0
          ? myResume.educations
          : [{ degree: '', field: '', institution: '', year: '' }],
      );
      setCertifications(myResume.certifications || []);
    } else if (profile) {
      setFullName(profile.displayName || '');
      setJobTitle(profile.headline || '');
      setCity(profile.city || 'تهران');
      setSummary(profile.bio || '');
      setSkills((profile.skills || []).slice(0, 15));
      setLanguagesText(
        (profile.languages && profile.languages.length > 0 ? profile.languages : ['فارسی']).join('، '),
      );
      const initialLink = profile.portfolioUrl ? normalizePortfolioUrl(profile.portfolioUrl) : null;
      setPortfolioLinks(initialLink ? [initialLink] : []);
    }
  }, [myResume, profile]);

  const parsedLanguages = useMemo(() => parseListInput(languagesText, 6), [languagesText]);

  const filledExperiences = useMemo(
    () => experiences.filter((e) => e.role.trim() || e.company.trim()),
    [experiences],
  );
  const filledEducations = useMemo(
    () => educations.filter((ed) => ed.degree.trim() || ed.institution.trim()),
    [educations],
  );
  const filledCertifications = useMemo(
    () => certifications.filter((c) => c.title.trim()),
    [certifications],
  );

  const completedSectionsCount = useMemo(() => {
    let count = 0;
    if (fullName.trim().length >= 2 && jobTitle.trim().length >= 2) count += 1;
    if (summary.trim().length >= 20) count += 1;
    if (skills.length >= 2) count += 1;
    if (filledExperiences.length >= 1) count += 1;
    if (portfolioLinks.length >= 1) count += 1;
    if (filledEducations.length >= 1 || filledCertifications.length >= 1) count += 1;
    return count;
  }, [
    fullName,
    jobTitle,
    summary,
    skills.length,
    filledExperiences.length,
    portfolioLinks.length,
    filledEducations.length,
    filledCertifications.length,
  ]);

  if (!user || !profile) return null;

  const suggestedSkills =
    SUGGESTED_SKILLS_BY_CATEGORY[profile.primaryCategory || 'web-dev'] ||
    SUGGESTED_SKILLS_BY_CATEGORY['web-dev'];

  const handleAddSkill = (raw?: string) => {
    const source = typeof raw === 'string' ? raw : skillDraft;
    const incoming = parseListInput(source, 15);
    if (incoming.length === 0) return;
    setSkills((prev) => {
      const next = [...prev];
      for (const item of incoming) {
        const clean = item.slice(0, 60);
        if (
          clean &&
          next.length < 15 &&
          !next.some((s) => s.toLowerCase() === clean.toLowerCase())
        ) {
          next.push(clean);
        }
      }
      return next;
    });
    if (typeof raw !== 'string') {
      setSkillDraft('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleAddPortfolioLink = () => {
    setPortfolioError('');
    if (portfolioLinks.length >= 6) {
      setPortfolioError('حداکثر ۶ لینک نمونه‌کار قابل ثبت است.');
      return;
    }
    const normalized = normalizePortfolioUrl(portfolioDraft);
    if (!normalized) {
      setPortfolioError('آدرس نمونه‌کار باید یک نشانی وب معتبر با پیشوند https:// باشد.');
      return;
    }
    if (portfolioLinks.includes(normalized)) {
      setPortfolioError('این لینک قبلاً به فهرست نمونه‌کارها اضافه شده است.');
      return;
    }
    setPortfolioLinks((prev) => [...prev, normalized]);
    setPortfolioDraft('');
  };

  const handleSyncFromProfile = () => {
    setFullName(profile.displayName || fullName);
    setJobTitle(profile.headline || jobTitle);
    if (profile.city) setCity(profile.city);
    if (profile.bio) setSummary(profile.bio);
    if (profile.skills && profile.skills.length > 0) {
      setSkills((prev) => {
        const merged = [...prev];
        for (const s of profile.skills) {
          if (merged.length < 15 && !merged.some((x) => x.toLowerCase() === s.toLowerCase())) {
            merged.push(s);
          }
        }
        return merged;
      });
    }
    if (profile.languages && profile.languages.length > 0) {
      setLanguagesText(profile.languages.join('، '));
    }
    if (profile.portfolioUrl) {
      const normalized = normalizePortfolioUrl(profile.portfolioUrl);
      if (normalized && !portfolioLinks.includes(normalized) && portfolioLinks.length < 6) {
        setPortfolioLinks((prev) => [...prev, normalized]);
      }
    }
    if (profile.education && !educations.some((ed) => ed.degree.trim() || ed.institution.trim())) {
      setEducations([{ degree: profile.education.slice(0, 60), field: '', institution: '', year: '' }]);
    }
    onNotify('اطلاعات پروفایل حرفه‌ای شما با فرم رزومه‌ساز همگام‌سازی شد.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveUserResume(user, {
        fullName,
        jobTitle,
        city,
        contactNote,
        summary,
        skills,
        experiences,
        educations,
        certifications,
        languages: parsedLanguages,
        portfolioLinks,
        templateStyle,
        isPublic,
      });
      onNotify('رزومه حرفه‌ای شما ذخیره و در پروفایل همگام‌سازی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره رزومه.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    const node = sheetRef.current;
    if (!node) {
      window.print();
      return;
    }

    setExportingPdf(true);
    try {
      if (document.fonts && typeof document.fonts.ready !== 'undefined') {
        await document.fonts.ready;
      }

      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: false,
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image render failed'));
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;

      const imgRatio = img.height / img.width;
      const scaledHeight = printableWidth * imgRatio;

      if (scaledHeight <= printableHeight) {
        pdf.addImage(dataUrl, 'PNG', margin, margin, printableWidth, scaledHeight, undefined, 'FAST');
      } else {
        // Slice cleanly across A4 pages when resume is longer than one page
        let remainingHeight = scaledHeight;
        let positionY = margin;
        pdf.addImage(dataUrl, 'PNG', margin, positionY, printableWidth, scaledHeight, undefined, 'FAST');
        remainingHeight -= printableHeight;

        while (remainingHeight > 2) {
          positionY -= printableHeight;
          pdf.addPage();
          pdf.addImage(dataUrl, 'PNG', margin, positionY, printableWidth, scaledHeight, undefined, 'FAST');
          remainingHeight -= printableHeight;
        }
      }

      const safeFileSlug = (fullName || 'prozhalinx-resume')
        .trim()
        .replace(/[^\p{L}\p{N}_-]+/gu, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);

      pdf.save(`Resume-${safeFileSlug || 'Prozhalinx'}.pdf`);
      onNotify('فایل PDF رزومه شما با کیفیت چاپی A4 دانلود شد.');
    } catch {
      onNotify('خروجی مستقیم PDF با محدودیت مرورگر مواجه شد؛ پنجره چاپ A4 باز می‌شود.', 'error');
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 print:hidden">
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">رزومه‌ساز تخصصی فریلنسر</h2>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span>ساخت پروفایل ساختارمند شامل سوابق، مهارت‌ها و نمونه‌کارها با خروجی مستقیم PDF</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-700 tabular-nums">
              {formatNumber(completedSectionsCount)} از ۶ بخش تکمیل‌شده
            </span>
            {myResume && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ذخیره‌شده در حساب</span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSyncFromProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>همگام‌سازی از پروفایل</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>چاپ مستقیم</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{exportingPdf ? 'در حال تولید PDF...' : 'دانلود خروجی PDF'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Structured Form (Left) + Live A4 Preview Sheet (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6 print:hidden"
        >
          {/* Template Selector (Segmented Control) & Visibility */}
          <div className="space-y-4 pb-5 border-b border-slate-200">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">قالب نمایش و خروجی PDF</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(Object.keys(RESUME_TEMPLATE_LABELS) as ResumeTemplateStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setTemplateStyle(style)}
                    className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      templateStyle === style
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {RESUME_TEMPLATE_LABELS[style]}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span>انتشار عمومی این رزومه در پروفایل فریلنسر برای مشاهده کارفرمایان</span>
            </label>
          </div>

          {/* 01. Core Identity & Executive Summary */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-900">۰۱. مشخصات و خلاصه حرفه‌ای</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  نام و نام خانوادگی *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  عنوان شغلی / تخصص اصلی *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="مثلاً: توسعه‌دهنده ارشد فرانت‌اند و React"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شهر سکونت</label>
                <input
                  type="text"
                  maxLength={60}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="تهران"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  راه ارتباطی عمومی (ایمیل کاری یا وب‌سایت)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  placeholder="name@domain.ir · آماده دورکاری"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  درباره من (خلاصه اجرایی و دستاوردها)
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatNumber(summary.length)} / ۱,۰۰۰
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={1000}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="بیش از ۵ سال تجربه طراحی و توسعه سامانه‌های تحت وب، با تمرکز بر سرعت، تجربه کاربری و تحویل به‌موقع پروژه‌ها..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {/* 02. Interactive Skills & Languages */}
          <div className="space-y-3.5 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">۰۲. مهارت‌های تخصصی و زبان‌ها</h3>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {formatNumber(skills.length)} از ۱۵ مهارت
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={60}
                value={skillDraft}
                onChange={(e) => setSkillDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="نام مهارت را بنویسید و Enter بزنید (مثلاً TypeScript یا Figma)..."
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
              <button
                type="button"
                disabled={skills.length >= 15 || !skillDraft.trim()}
                onClick={() => handleAddSkill()}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن</span>
              </button>
            </div>

            {skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    title="کلیک برای حذف مهارت"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-red-50 hover:text-red-700 rounded-md transition-colors cursor-pointer"
                  >
                    <span>{skill}</span>
                    <X className="w-3 h-3 opacity-70" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-500">پیشنهاد سریع بر اساس حوزه فعالیت شما:</div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedSkills
                  .filter((s) => !skills.some((x) => x.toLowerCase() === s.toLowerCase()))
                  .slice(0, 6)
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={skills.length >= 15}
                      onClick={() => handleAddSkill(suggestion)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-600 border border-slate-200 hover:border-blue-600 hover:text-blue-700 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{suggestion}</span>
                    </button>
                  ))}
              </div>
            </div>

            <div className="pt-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                زبان‌ها (با ویرگول جدا کنید — حداکثر ۶ مورد)
              </label>
              <input
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                placeholder="فارسی (بومی)، انگلیسی (پیشرفته)"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {/* 03. Work & Freelance Experiences */}
          <div className="space-y-3.5 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">۰۳. سوابق شغلی و پروژه‌ای</h3>
              {experiences.length < 12 && (
                <button
                  type="button"
                  onClick={() =>
                    setExperiences((prev) => [
                      ...prev,
                      { role: '', company: '', period: '', summary: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن سابقه</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-100">
              {experiences.map((exp, idx) => (
                <div key={idx} className="py-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      سابقه شماره {formatNumber(idx + 1)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label="جابه‌جایی به بالا"
                        onClick={() => setExperiences((prev) => moveArrayItem(prev, idx, -1))}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === experiences.length - 1}
                        aria-label="جابه‌جایی به پایین"
                        onClick={() => setExperiences((prev) => moveArrayItem(prev, idx, 1))}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {experiences.length > 1 && (
                        <button
                          type="button"
                          aria-label="حذف سابقه"
                          onClick={() => setExperiences((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      maxLength={80}
                      value={exp.role}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, role: e.target.value } : row)),
                        )
                      }
                      placeholder="سمت / نقش"
                      className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={exp.company}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, company: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="شرکت / کارفرما"
                      className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                    />
                    <input
                      type="text"
                      maxLength={40}
                      value={exp.period}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, period: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="مثلاً: ۱۴۰۱ تا اکنون"
                      className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <textarea
                    rows={2}
                    maxLength={260}
                    value={exp.summary}
                    onChange={(e) =>
                      setExperiences((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, summary: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="دستاورد کلیدی یا خروجی قابل اندازه‌گیری شما در این موقعیت..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 04. Structured Portfolio Manager */}
          <div className="space-y-3.5 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">۰۴. نمونه‌کارها و پورتفولیو</h3>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {formatNumber(portfolioLinks.length)} از ۶ لینک
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="url"
                dir="ltr"
                maxLength={240}
                value={portfolioDraft}
                onChange={(e) => {
                  setPortfolioDraft(e.target.value);
                  if (portfolioError) setPortfolioError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPortfolioLink();
                  }
                }}
                placeholder="https://github.com/username یا https://behance.net/..."
                className="flex-1 px-3 py-2 text-xs text-left border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
              <button
                type="button"
                disabled={portfolioLinks.length >= 6 || !portfolioDraft.trim()}
                onClick={handleAddPortfolioLink}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن لینک</span>
              </button>
            </div>

            {portfolioError && <p className="text-xs text-red-600">{portfolioError}</p>}

            {portfolioLinks.length === 0 ? (
              <p className="text-xs text-slate-500">
                لینک گیت‌هاب، بیهنس، دریبل یا وب‌سایت نمونه‌کار خود را اضافه کنید تا در رزومه و فایل PDF نمایش داده شود.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                {portfolioLinks.map((url, idx) => {
                  const meta = detectPortfolioPlatform(url);
                  return (
                    <div key={url} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-800">{meta.label}</div>
                        <div className="text-[11px] font-mono text-blue-700 truncate text-left" dir="ltr">
                          {url}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="باز کردن لینک نمونه‌کار"
                          className="p-1.5 text-slate-400 hover:text-blue-700"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="انتقال به بالا"
                          onClick={() => setPortfolioLinks((prev) => moveArrayItem(prev, idx, -1))}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="حذف لینک نمونه‌کار"
                          onClick={() =>
                            setPortfolioLinks((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 05. Education */}
          <div className="space-y-3 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">۰۵. سوابق تحصیلی</h3>
              {educations.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    setEducations((prev) => [
                      ...prev,
                      { degree: '', field: '', institution: '', year: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن مدرک</span>
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {educations.map((ed, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 py-2 border-b border-slate-100 last:border-b-0 items-center"
                >
                  <input
                    type="text"
                    maxLength={60}
                    value={ed.degree}
                    onChange={(e) =>
                      setEducations((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, degree: e.target.value } : row)),
                      )
                    }
                    placeholder="مقطع (کارشناسی)"
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={ed.field}
                    onChange={(e) =>
                      setEducations((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, field: e.target.value } : row)),
                      )
                    }
                    placeholder="رشته تحصیلی"
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={ed.institution}
                    onChange={(e) =>
                      setEducations((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, institution: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="دانشگاه / موسسه"
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <input
                      type="text"
                      maxLength={24}
                      value={ed.year}
                      onChange={(e) =>
                        setEducations((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, year: e.target.value } : row)),
                        )
                      }
                      placeholder="سال"
                      className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md tabular-nums focus:outline-none focus:border-blue-700"
                    />
                    {educations.length > 1 && (
                      <button
                        type="button"
                        aria-label="حذف تحصیلات"
                        onClick={() => setEducations((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 06. Certifications */}
          <div className="space-y-3 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">۰۶. گواهینامه‌ها و دوره‌های تخصصی</h3>
              {certifications.length < 10 && (
                <button
                  type="button"
                  onClick={() =>
                    setCertifications((prev) => [...prev, { title: '', issuer: '', year: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن گواهینامه</span>
                </button>
              )}
            </div>
            {certifications.length > 0 && (
              <div className="space-y-2">
                {certifications.map((cert, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 py-2 border-b border-slate-100 last:border-b-0 items-center"
                  >
                    <input
                      type="text"
                      maxLength={90}
                      value={cert.title}
                      onChange={(e) =>
                        setCertifications((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row)),
                        )
                      }
                      placeholder="عنوان دوره / گواهینامه"
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={cert.issuer}
                      onChange={(e) =>
                        setCertifications((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, issuer: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="مرجع صادرکننده"
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                    />
                    <div className="sm:col-span-3 flex items-center gap-1">
                      <input
                        type="text"
                        maxLength={24}
                        value={cert.year}
                        onChange={(e) =>
                          setCertifications((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, year: e.target.value } : row)),
                          )
                        }
                        placeholder="سال"
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md tabular-nums focus:outline-none focus:border-blue-700"
                      />
                      <button
                        type="button"
                        aria-label="حذف گواهینامه"
                        onClick={() =>
                          setCertifications((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'در حال ذخیره رزومه...' : 'ذخیره و همگام‌سازی رزومه'}</span>
            </button>
          </div>
        </form>

        {/* Right: Live Printable & PDF-Exportable A4 Resume Sheet */}
        <div className="xl:col-span-6 xl:sticky xl:top-24 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 print:hidden">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Eye className="w-3.5 h-3.5" />
              <span>پیش‌نمایش زنده برگه A4 · {RESUME_TEMPLATE_LABELS[templateStyle]}</span>
            </span>
            <span className="text-[11px] text-slate-500">آماده دانلود PDF</span>
          </div>

          <article
            ref={sheetRef}
            id="printable-resume-sheet"
            className={`bg-white border border-slate-200 rounded-xl overflow-hidden print:border-0 print:rounded-none ${
              templateStyle === 'modern'
                ? 'grid grid-cols-1 md:grid-cols-12'
                : 'p-7 sm:p-9 space-y-6'
            }`}
          >
            {templateStyle === 'modern' ? (
              <>
                <aside className="md:col-span-4 bg-slate-900 text-white p-6 space-y-5 flex flex-col justify-between">
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-extrabold leading-snug">
                        {fullName || 'نام و نام خانوادگی'}
                      </h3>
                      <p className="text-xs text-emerald-400 font-medium">
                        {jobTitle || 'عنوان تخصصی شما'}
                      </p>
                    </div>

                    <div className="text-xs text-slate-300 space-y-1.5 pt-3 border-t border-slate-700">
                      {city && <div>موقعیت: {city}</div>}
                      {contactNote && <div className="break-words">ارتباط: {contactNote}</div>}
                      {profile.identityStatus === 'verified' && (
                        <div className="text-emerald-400 font-semibold">هویت تاییدشده شاهکار</div>
                      )}
                      {myPersonality && (
                        <div className="text-slate-200">
                          تیپ شغلی: {myPersonality.mbtiType} ({myPersonality.mbtiTitle})
                        </div>
                      )}
                    </div>

                    {skills.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-slate-700">
                        <div className="text-xs font-bold text-white">مهارت‌های تخصصی</div>
                        <div className="text-xs text-slate-300 leading-6">
                          {skills.join(' · ')}
                        </div>
                      </div>
                    )}

                    {parsedLanguages.length > 0 && (
                      <div className="space-y-1.5 pt-3 border-t border-slate-700">
                        <div className="text-xs font-bold text-white">زبان‌ها</div>
                        <div className="text-xs text-slate-300">{parsedLanguages.join(' · ')}</div>
                      </div>
                    )}

                    {portfolioLinks.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-slate-700">
                        <div className="text-xs font-bold text-white">نمونه‌کارها</div>
                        <div className="space-y-1.5">
                          {portfolioLinks.map((url) => {
                            const meta = detectPortfolioPlatform(url);
                            return (
                              <div key={url} className="space-y-0.5">
                                <div className="text-[11px] font-semibold text-emerald-400">
                                  {meta.label}
                                </div>
                                <div
                                  className="text-[11px] font-mono text-slate-300 break-all text-left"
                                  dir="ltr"
                                >
                                  {url}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-800 text-[10px] text-slate-400">
                    پروفایل تخصصی پروژه‌لینکس · prozhalinx.ir
                  </div>
                </aside>

                <div className="md:col-span-8 p-6 sm:p-7 space-y-6">
                  {summary && (
                    <section className="space-y-1.5">
                      <h4 className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                        درباره من
                      </h4>
                      <p className="text-xs text-slate-700 leading-6 whitespace-pre-line">
                        {summary}
                      </p>
                    </section>
                  )}

                  {filledExperiences.length > 0 && (
                    <section className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                        سوابق شغلی و اجرایی
                      </h4>
                      {filledExperiences.map((e, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-900">
                              {e.role} {e.company ? `— ${e.company}` : ''}
                            </span>
                            {e.period && <span className="text-slate-500">{e.period}</span>}
                          </div>
                          {e.summary && (
                            <p className="text-xs text-slate-600 leading-relaxed">{e.summary}</p>
                          )}
                        </div>
                      ))}
                    </section>
                  )}

                  {filledEducations.length > 0 && (
                    <section className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                        تحصیلات
                      </h4>
                      {filledEducations.map((ed, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-800 font-medium">
                            {ed.degree} {ed.field} {ed.institution ? `· ${ed.institution}` : ''}
                          </span>
                          <span className="text-slate-500 tabular-nums shrink-0">{ed.year}</span>
                        </div>
                      ))}
                    </section>
                  )}

                  {filledCertifications.length > 0 && (
                    <section className="space-y-1.5">
                      <h4 className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                        گواهینامه‌ها
                      </h4>
                      {filledCertifications.map((c, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-800">
                            {c.title} {c.issuer ? `(${c.issuer})` : ''}
                          </span>
                          <span className="text-slate-500 tabular-nums shrink-0">{c.year}</span>
                        </div>
                      ))}
                    </section>
                  )}
                </div>
              </>
            ) : (
              /* Classic & Minimal A4 Templates */
              <>
                <header
                  className={`pb-5 border-b ${
                    templateStyle === 'classic' ? 'border-emerald-700/30' : 'border-slate-200'
                  } space-y-2`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xl font-extrabold text-slate-900">
                      {fullName || 'نام و نام خانوادگی'}
                    </h3>
                    {profile.identityStatus === 'verified' && (
                      <span className="text-xs font-semibold text-emerald-700">
                        احراز هویت تاییدشده پروژه‌لینکس
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      templateStyle === 'classic' ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {jobTitle || 'عنوان تخصصی شما'}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {city && <span>{city}</span>}
                    {contactNote && (
                      <>
                        {city && <span aria-hidden="true">·</span>}
                        <span>{contactNote}</span>
                      </>
                    )}
                    {myPersonality && (
                      <>
                        {(city || contactNote) && <span aria-hidden="true">·</span>}
                        <span>
                          تیپ کاری {myPersonality.mbtiType} ({myPersonality.mbtiTitle})
                        </span>
                      </>
                    )}
                  </div>
                </header>

                {summary && (
                  <section className="space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-900">خلاصه حرفه‌ای</h4>
                    <p className="text-xs text-slate-700 leading-6 whitespace-pre-line">{summary}</p>
                  </section>
                )}

                {skills.length > 0 && (
                  <section className="space-y-1.5 pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-900">مهارت‌های کلیدی</h4>
                    <p className="text-xs text-slate-700 leading-6">{skills.join(' · ')}</p>
                  </section>
                )}

                {filledExperiences.length > 0 && (
                  <section className="space-y-3 pt-4 border-t border-slate-100">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                      <span>سوابق شغلی و پروژه‌ها</span>
                    </h4>
                    <div className="space-y-3">
                      {filledExperiences.map((e, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-900">
                              {e.role} {e.company ? `در ${e.company}` : ''}
                            </span>
                            {e.period && <span className="text-slate-500">{e.period}</span>}
                          </div>
                          {e.summary && (
                            <p className="text-xs text-slate-600 leading-relaxed">{e.summary}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {portfolioLinks.length > 0 && (
                  <section className="space-y-2 pt-4 border-t border-slate-100">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <FolderGit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>نمونه‌کارها و پورتفولیو</span>
                    </h4>
                    <div className="space-y-1.5">
                      {portfolioLinks.map((url) => {
                        const meta = detectPortfolioPlatform(url);
                        return (
                          <div
                            key={url}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-semibold text-slate-800">{meta.label}</span>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-700 hover:underline truncate max-w-[320px]"
                            >
                              <Link2 className="w-3 h-3 shrink-0" />
                              <span className="truncate">{url}</span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {filledEducations.length > 0 && (
                  <section className="space-y-2 pt-4 border-t border-slate-100">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                      <span>تحصیلات</span>
                    </h4>
                    {filledEducations.map((ed, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-800">
                          {ed.degree} {ed.field} {ed.institution ? `— ${ed.institution}` : ''}
                        </span>
                        <span className="text-slate-500 tabular-nums shrink-0">{ed.year}</span>
                      </div>
                    ))}
                  </section>
                )}

                {filledCertifications.length > 0 && (
                  <section className="space-y-2 pt-4 border-t border-slate-100">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Award className="w-3.5 h-3.5 text-slate-500" />
                      <span>گواهینامه‌ها و دوره‌ها</span>
                    </h4>
                    {filledCertifications.map((c, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-800">
                          {c.title} {c.issuer ? `· ${c.issuer}` : ''}
                        </span>
                        <span className="text-slate-500 tabular-nums shrink-0">{c.year}</span>
                      </div>
                    ))}
                  </section>
                )}

                {parsedLanguages.length > 0 && (
                  <section className="space-y-1 pt-4 border-t border-slate-100 text-xs">
                    <div className="font-bold text-slate-900">زبان‌ها</div>
                    <div className="text-slate-600">{parsedLanguages.join(' · ')}</div>
                  </section>
                )}

                <footer className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>پروفایل تخصصی ثبت‌شده در پروژه‌لینکس</span>
                  <span className="font-mono" dir="ltr">
                    prozhalinx.ir
                  </span>
                </footer>
              </>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
