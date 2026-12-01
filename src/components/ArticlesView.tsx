import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  FileEdit,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { COVER_PRESETS } from '../data/seedCatalog';
import { formatNumber, formatRelativeDate } from '../lib/format';
import { applyArticleSeo } from '../lib/seo';
import {
  ARTICLE_CATEGORY_LABELS,
  type AppView,
  type ArticleCategory,
  type ArticleItem,
} from '../types';
import { AdminArticleManager } from './AdminArticleManager';

interface ArticlesViewProps {
  selectedArticleId: string | null;
  onSelectArticle: (article: ArticleItem | null) => void;
  onNavigate: (view: AppView) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORY_TABS: { id: ArticleCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'همه مطالب' },
  { id: 'tutorial', label: ARTICLE_CATEGORY_LABELS.tutorial },
  { id: 'success_story', label: ARTICLE_CATEGORY_LABELS.success_story },
  { id: 'news', label: ARTICLE_CATEGORY_LABELS.news },
];

function renderArticleBlocks(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return null;

    if (lines[0].startsWith('## ')) {
      const heading = lines[0].replace(/^##\s+/, '');
      const bodyLines = lines.slice(1).join(' ');
      return (
        <section key={index} className="space-y-3 pt-4">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">{heading}</h2>
          {bodyLines && (
            <p className="text-base text-slate-700 leading-8">{bodyLines}</p>
          )}
        </section>
      );
    }

    return (
      <p key={index} className="text-base text-slate-700 leading-8">
        {lines.join(' ')}
      </p>
    );
  });
}

export function ArticlesView({
  selectedArticleId,
  onSelectArticle,
  onNavigate,
  onNotify,
}: ArticlesViewProps) {
  const { articles, adminArticles, isAdmin } = useMarketplace();
  const [category, setCategory] = useState<ArticleCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [manageMode, setManageMode] = useState(false);

  const selectedArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return (
      articles.find((a) => a.id === selectedArticleId) ||
      (isAdmin ? adminArticles.find((a) => a.id === selectedArticleId) : null) ||
      null
    );
  }, [articles, adminArticles, isAdmin, selectedArticleId]);

  // Dynamically inject SEO meta tags & Schema.org Article JSON-LD when reading an article
  useEffect(() => {
    applyArticleSeo(selectedArticle);
    return () => {
      applyArticleSeo(null);
    };
  }, [selectedArticle]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [articles, category, searchQuery]);

  const featuredArticle = useMemo(() => {
    if (category !== 'all' || searchQuery.trim()) return null;
    return filteredArticles.find((a) => a.featured) || filteredArticles[0] || null;
  }, [filteredArticles, category, searchQuery]);

  const gridArticles = useMemo(() => {
    if (!featuredArticle) return filteredArticles;
    return filteredArticles.filter((a) => a.id !== featuredArticle.id);
  }, [filteredArticles, featuredArticle]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    return articles.filter((a) => a.id !== selectedArticle.id).slice(0, 3);
  }, [articles, selectedArticle]);

  // Admin Management Mode inside Magazine View
  if (manageMode && isAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setManageMode(false)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به مجله و آموزش عمومی</span>
          </button>
        </div>

        <AdminArticleManager
          onNotify={onNotify}
          onPreviewArticle={(art) => {
            setManageMode(false);
            onSelectArticle(art);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </div>
    );
  }

  // Full Editorial Article Reader View
  if (selectedArticle) {
    return (
      <article className="max-w-4xl mx-auto px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectArticle(null)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به فهرست مقالات</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onSelectArticle(null);
                setManageMode(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg cursor-pointer"
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>مدیریت مقالات (ادمین)</span>
            </button>
          )}
        </div>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-blue-700">
              {ARTICLE_CATEGORY_LABELS[selectedArticle.category]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <UserIcon className="w-3.5 h-3.5" />
              {selectedArticle.authorName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatNumber(selectedArticle.readMinutes)} دقیقه مطالعه
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeDate(selectedArticle.createdAt)}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-snug tracking-tight">
            {selectedArticle.title}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed">{selectedArticle.excerpt}</p>
        </header>

        <figure className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
          <img
            src={selectedArticle.coverImage || COVER_PRESETS[5].url}
            alt={selectedArticle.title}
            className="w-full aspect-16/9 object-cover"
          />
        </figure>

        {/* Safe Structured Body Content */}
        <div className="space-y-5">{renderArticleBlocks(selectedArticle.content)}</div>

        {/* Tags & URL Metadata */}
        {selectedArticle.tags.length > 0 && (
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">موضوعات مرتبط:</span>
            {selectedArticle.tags.map((tag, idx) => (
              <span key={tag} className="text-slate-600">
                #{tag}
                {idx < selectedArticle.tags.length - 1 ? ' · ' : ''}
              </span>
            ))}
          </div>
        )}

        {/* Marketplace Conversion Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              آماده شروع پروژه بعدی با پرداخت امن هستید؟
            </h2>
            <p className="text-xs text-slate-600">
              پروژه اختصاصی ثبت کنید یا از بسته‌های آماده متخصصان در پروژه‌لینکس شاپ سفارش دهید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              مشاهده پروژه‌ها
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              پروژه‌لینکس شاپ
            </button>
          </div>
        </div>

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <section className="pt-4 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">سایر مطالب مجله پروژه‌لینکس</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedArticles.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => {
                    onSelectArticle(art);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-right group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors cursor-pointer flex flex-col"
                >
                  <img
                    src={art.coverImage || COVER_PRESETS[0].url}
                    alt={art.title}
                    className="w-full aspect-16/9 object-cover"
                  />
                  <div className="p-4 space-y-2 flex-1 flex flex-col">
                    <div className="text-[11px] text-slate-500">
                      <span className="font-semibold text-blue-700">
                        {ARTICLE_CATEGORY_LABELS[art.category]}
                      </span>
                      {' · '}
                      {formatNumber(art.readMinutes)} دقیقه
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2">
                      {art.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    );
  }

  // Main Editorial Hub View
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <BookOpen className="w-4 h-4" />
            <span>مجله، آموزش و اخبار پروژه‌لینکس</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            راهنمای رشد فریلنسرها و مدیریت هوشمند پروژه‌ها
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            تازه‌ترین اخبار پلتفرم، آموزش‌های کاربردی قراردادنویسی و پرداخت امن، و داستان موفقیت متخصصان در prozhalinx.ir
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setManageMode(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileEdit className="w-4 h-4" />
              <span>مدیریت و انتشار مقالات</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                category === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در مقالات و آموزش‌ها..."
            className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-700"
          />
        </div>
      </div>

      {/* Featured Story */}
      {featuredArticle && (
        <section
          onClick={() => {
            onSelectArticle(featuredArticle);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="group cursor-pointer bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 hover:border-slate-300 transition-colors"
        >
          <div className="lg:col-span-6 bg-slate-100">
            <img
              src={featuredArticle.coverImage || COVER_PRESETS[5].url}
              alt={featuredArticle.title}
              className="w-full h-full min-h-[240px] max-h-[380px] object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-blue-700">
                  {ARTICLE_CATEGORY_LABELS[featuredArticle.category]}
                </span>
                <span aria-hidden="true">·</span>
                <span>مقاله ویژه</span>
                <span aria-hidden="true">·</span>
                <span>{formatNumber(featuredArticle.readMinutes)} دقیقه مطالعه</span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug">
                {featuredArticle.title}
              </h2>

              <p className="text-sm text-slate-600 leading-7 line-clamp-3">
                {featuredArticle.excerpt}
              </p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                {featuredArticle.authorName} · {formatRelativeDate(featuredArticle.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                <span>مطالعه مقاله</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Articles Grid */}
      {filteredArticles.length === 0 ? (
        <div className="border border-slate-200 rounded-2xl p-12 text-center space-y-2 bg-white">
          <p className="text-sm font-semibold text-slate-800">
            مطلبی مطابق جستجوی شما پیدا نشد.
          </p>
          <p className="text-xs text-slate-500">
            کلیدواژه دیگری امتحان کنید یا دسته‌بندی را روی «همه مطالب» قرار دهید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {gridArticles.map((article) => (
            <article
              key={article.id}
              onClick={() => {
                onSelectArticle(article);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group cursor-pointer bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
            >
              <div className="bg-slate-100">
                <img
                  src={article.coverImage || COVER_PRESETS[0].url}
                  alt={article.title}
                  className="w-full aspect-16/9 object-cover"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">
                      {ARTICLE_CATEGORY_LABELS[article.category]}
                    </span>
                    {' · '}
                    <span>{formatNumber(article.readMinutes)} دقیقه مطالعه</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug line-clamp-2">
                    {article.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-6 line-clamp-3">
                    {article.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                  <span>{article.authorName}</span>
                  <span>{formatRelativeDate(article.createdAt)}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
