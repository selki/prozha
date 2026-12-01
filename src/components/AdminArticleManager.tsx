import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  FilePlus2,
  Globe,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { COVER_PRESETS } from '../data/seedCatalog';
import { formatNumber, formatRelativeDate, parseListInput } from '../lib/format';
import {
  createArticle,
  deleteArticle,
  estimateReadMinutes,
  normalizeSlug,
  toggleArticlePublishStatus,
  updateArticle,
  type ArticleDraftInput,
} from '../services/articles';
import {
  ARTICLE_CATEGORY_LABELS,
  ARTICLE_STATUS_LABELS,
  type ArticleCategory,
  type ArticleItem,
  type ArticleStatus,
} from '../types';

interface AdminArticleManagerProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onPreviewArticle?: (article: ArticleItem) => void;
}

const EMPTY_FORM: {
  title: string;
  slug: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  coverImage: string;
  tagsText: string;
  seoTitle: string;
  seoDescription: string;
  readMinutes: number;
  status: ArticleStatus;
  featured: boolean;
} = {
  title: '',
  slug: '',
  category: 'tutorial',
  excerpt: '',
  content: '',
  coverImage: COVER_PRESETS[5]?.url || COVER_PRESETS[0].url,
  tagsText: '',
  seoTitle: '',
  seoDescription: '',
  readMinutes: 4,
  status: 'published',
  featured: false,
};

export function AdminArticleManager({
  onNotify,
  onPreviewArticle,
}: AdminArticleManagerProps) {
  const { user, profile, isAdmin, adminArticles } = useMarketplace();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ArticleCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ArticleStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<ArticleItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const published = adminArticles.filter((a) => a.status === 'published').length;
    const drafts = adminArticles.filter((a) => a.status === 'draft').length;
    const featured = adminArticles.filter((a) => a.featured).length;
    return {
      total: adminArticles.length,
      published,
      drafts,
      featured,
    };
  }, [adminArticles]);

  const filteredArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminArticles.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [adminArticles, categoryFilter, statusFilter, searchTerm]);

  if (!isAdmin || !user || !profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
        <h2 className="text-base font-bold text-slate-900">دسترسی ویژه مدیران سایت</h2>
        <p className="text-sm text-slate-600">
          انتشار و ویرایش اخبار، مقالات آموزشی و داستان‌های موفقیت تنها با حساب مدیر تاییدشده امکان‌پذیر است.
        </p>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingArticle(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (article: ArticleItem) => {
    setEditingArticle(article);
    setForm({
      title: article.title,
      slug: article.slug,
      category: article.category,
      excerpt: article.excerpt,
      content: article.content,
      coverImage: article.coverImage || COVER_PRESETS[0].url,
      tagsText: article.tags.join('، '),
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
      readMinutes: article.readMinutes,
      status: article.status,
      featured: article.featured,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: ArticleDraftInput = {
        title: form.title,
        slug: form.slug,
        category: form.category,
        excerpt: form.excerpt,
        content: form.content,
        coverImage: form.coverImage,
        tags: parseListInput(form.tagsText, 8),
        seoTitle: form.seoTitle || form.title.slice(0, 70),
        seoDescription: form.seoDescription || form.excerpt.slice(0, 170),
        readMinutes: form.readMinutes || estimateReadMinutes(form.content),
        status: form.status,
        featured: form.featured,
      };

      if (editingArticle) {
        await updateArticle(user, profile, editingArticle.id, payload);
        onNotify('تغییرات مقاله ذخیره و در پایگاه‌داده همگام‌سازی شد.');
      } else {
        await createArticle(user, profile, payload);
        onNotify(
          payload.status === 'published'
            ? 'مقاله جدید با موفقیت در مجله پروژه‌لینکس منتشر شد.'
            : 'پیش‌نویس مقاله با موفقیت ذخیره شد.',
        );
      }
      setModalOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره مقاله.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (article: ArticleItem) => {
    setTogglingId(article.id);
    try {
      const next = await toggleArticlePublishStatus(user, article);
      onNotify(
        next === 'published'
          ? 'مقاله به حالت منتشرشده تغییر یافت و برای عموم قابل مشاهده است.'
          : 'مقاله به پیش‌نویس منتقل شد و از مجله عمومی پنهان گردید.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت مقاله.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (articleId: string) => {
    setDeletingId(articleId);
    try {
      await deleteArticle(user, articleId);
      setConfirmDeleteId(null);
      onNotify('مقاله با موفقیت حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف مقاله.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const previewSlug = normalizeSlug(form.slug) || 'article-url-slug';
  const previewSeoTitle = (form.seoTitle || form.title || 'عنوان سئو مقاله در نتایج گوگل').slice(
    0,
    70,
  );
  const previewSeoDesc = (
    form.seoDescription ||
    form.excerpt ||
    'توضیحات متا (Meta Description) برای افزایش نرخ کلیک کاربران در موتورهای جستجو در این بخش نمایش داده می‌شود.'
  ).slice(0, 170);

  return (
    <div className="space-y-6">
      {/* Header + Primary Create CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">مدیریت مقالات، اخبار و داستان‌های موفقیت</h2>
          <p className="text-xs text-slate-500 mt-1">
            انتشار محتوای تخصصی با ساختار سئو (Meta &amp; Schema.org Article) جهت رشد ورودی ارگانیک و اعتماد کاربران
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>نوشتن مقاله جدید</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">کل مقالات ثبت‌شده</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatNumber(stats.total)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">منتشرشده (نمایش عمومی)</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatNumber(stats.published)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">پیش‌نویس‌ها</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {formatNumber(stats.drafts)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">مقالات ویژه (Featured)</div>
          <div className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {formatNumber(stats.featured)}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جستجو در عنوان، نامک سئو یا برچسب..."
            className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="فیلتر دسته‌بندی مقاله"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ArticleCategory | 'all')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">همه دسته‌بندی‌ها</option>
            <option value="news">{ARTICLE_CATEGORY_LABELS.news}</option>
            <option value="tutorial">{ARTICLE_CATEGORY_LABELS.tutorial}</option>
            <option value="success_story">{ARTICLE_CATEGORY_LABELS.success_story}</option>
          </select>

          <select
            aria-label="فیلتر وضعیت انتشار"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ArticleStatus | 'all')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="published">{ARTICLE_STATUS_LABELS.published}</option>
            <option value="draft">{ARTICLE_STATUS_LABELS.draft}</option>
          </select>
        </div>
      </div>

      {/* Articles Management List */}
      {filteredArticles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">
            مقاله‌ای با این فیلتر یافت نشد. می‌توانید اولین خبر، آموزش یا داستان موفقیت خود را منتشر کنید.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            ایجاد مقاله جدید
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {filteredArticles.map((article) => {
            const isDeleting = deletingId === article.id;
            const isToggling = togglingId === article.id;
            return (
              <div
                key={article.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={article.coverImage || COVER_PRESETS[0].url}
                    alt={article.title}
                    className="w-24 h-16 rounded-lg object-cover border border-slate-200 shrink-0 hidden sm:block"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">
                        {ARTICLE_CATEGORY_LABELS[article.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          article.status === 'published'
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {ARTICLE_STATUS_LABELS[article.status]}
                      </span>
                      {article.featured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                            ویژه
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatNumber(article.readMinutes)} دقیقه مطالعه</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(article.updatedAt || article.createdAt)}</span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 line-clamp-1">
                      {article.title}
                    </h3>

                    <div className="text-[11px] font-mono text-slate-400 truncate" dir="ltr">
                      /articles/{article.slug}
                    </div>
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onPreviewArticle && article.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => onPreviewArticle(article)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>مشاهده</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => void handleToggleStatus(article)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isToggling
                        ? 'در حال تغییر...'
                        : article.status === 'published'
                          ? 'تبدیل به پیش‌نویس'
                          : 'انتشار عمومی'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(article)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>ویرایش</span>
                  </button>

                  {confirmDeleteId === article.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(article.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        {isDeleting ? 'حذف...' : 'تایید حذف'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(article.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Article Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingArticle ? 'ویرایش مقاله' : 'ایجاد مقاله جدید'}
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingArticle ? 'ویرایش مقاله تحریریه' : 'انتشار مقاله جدید در مجله پروژه‌لینکس'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تنظیم محتوا، تصویر شاخص و ابرداده‌های سئو برای موتورهای جستجو
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-6">
              {/* Row 1: Title & Category */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    عنوان اصلی مقاله (H1)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    maxLength={160}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="مثلاً: راهنمای کامل قرارداد فریلنسری و مدیریت مراحل پرداخت امن"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    دسته‌بندی محتوا
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as ArticleCategory }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                  >
                    <option value="tutorial">{ARTICLE_CATEGORY_LABELS.tutorial}</option>
                    <option value="news">{ARTICLE_CATEGORY_LABELS.news}</option>
                    <option value="success_story">{ARTICLE_CATEGORY_LABELS.success_story}</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Excerpt */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    چکیده مقاله (نمایش در کارت مجله و معرفی اولیه)
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {formatNumber(form.excerpt.length)} / ۳۲۰
                  </span>
                </div>
                <textarea
                  required
                  minLength={20}
                  maxLength={320}
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                  placeholder="خلاصه‌ای جذاب و شفاف از موضوع مقاله که خواننده را به مطالعه کامل ترغیب کند..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              {/* Row 3: Body Content */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    متن کامل مقاله (برای تیتر فرعی خط را با <code dir="ltr">## </code> شروع کنید)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    تخمین زمان مطالعه: {formatNumber(estimateReadMinutes(form.content))} دقیقه
                  </span>
                </div>
                <textarea
                  required
                  minLength={50}
                  maxLength={15000}
                  rows={9}
                  value={form.content}
                  onChange={(e) => {
                    const nextContent = e.target.value;
                    setForm((f) => ({
                      ...f,
                      content: nextContent,
                      readMinutes: estimateReadMinutes(nextContent),
                    }));
                  }}
                  placeholder={
                    'پاراگراف مقدمه را اینجا بنویسید...\n\n## تیتر فرعی بخش اول\nتوضیحات تخصصی و نکات کاربردی این بخش را با جزئیات بنویسید...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm leading-7 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              {/* Row 4: Cover Image Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  تصویر شاخص مقاله (انتخاب از گالری تحریریه)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {COVER_PRESETS.map((preset) => {
                    const active = form.coverImage === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, coverImage: preset.url }))}
                        className={`text-right rounded-lg overflow-hidden border transition-all cursor-pointer ${
                          active
                            ? 'border-blue-700 ring-2 ring-blue-700/20'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full aspect-video object-cover"
                        />
                        <div className="px-2 py-1.5 text-[11px] font-medium text-slate-700 truncate">
                          {preset.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 5: Tags, Read Time, Status & Featured */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    برچسب‌ها و کلمات کلیدی (با ویرگول جدا کنید — حداکثر ۸ مورد)
                  </label>
                  <input
                    type="text"
                    value={form.tagsText}
                    onChange={(e) => setForm((f) => ({ ...f, tagsText: e.target.value }))}
                    placeholder="پرداخت امن، سئو، فریلنسری، داستان موفقیت"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    وضعیت انتشار
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as ArticleStatus }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                  >
                    <option value="published">{ARTICLE_STATUS_LABELS.published}</option>
                    <option value="draft">{ARTICLE_STATUS_LABELS.draft}</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                <span>نمایش به عنوان مقاله ویژه (Featured) در بالای صفحه مجله و آموزش</span>
              </label>

              {/* SEO & Schema.org Box + Live Google SERP Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Globe className="w-4 h-4 text-blue-700" />
                  <span>تنظیمات سئو (SEO) و پیش‌نمایش نتایج جستجوی گوگل</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      نامک آدرس انگلیسی (URL Slug)
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                      placeholder="freelance-escrow-guide-2026"
                      className="w-full px-3.5 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                    />
                    <p className="text-[11px] text-slate-500 mt-1" dir="ltr">
                      prozhalinx.ir/articles/{previewSlug}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        عنوان سئو (Meta Title)
                      </label>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatNumber(form.seoTitle.length)} / ۷۰
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={70}
                      value={form.seoTitle}
                      onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))}
                      placeholder="خالی بگذارید تا از عنوان اصلی استفاده شود"
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      توضیحات متا (Meta Description)
                    </label>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatNumber(form.seoDescription.length)} / ۱۷۰
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={170}
                    value={form.seoDescription}
                    onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))}
                    placeholder="توضیح کوتاه برای موتورهای جستجو (در صورت خالی بودن از چکیده استفاده می‌شود)"
                    className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                  />
                </div>

                {/* Live SERP Preview */}
                <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
                  <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                    https://prozhalinx.ir/articles/{previewSlug}
                  </div>
                  <div className="text-sm font-bold text-blue-800 line-clamp-1">
                    {previewSeoTitle} | پروژه‌لینکس
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {previewSeoDesc}
                  </p>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {saving
                    ? 'در حال ذخیره...'
                    : editingArticle
                      ? 'ذخیره تغییرات مقاله'
                      : form.status === 'published'
                        ? 'انتشار مقاله'
                        : 'ذخیره پیش‌نویس'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
