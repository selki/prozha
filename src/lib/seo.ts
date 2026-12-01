import { ARTICLE_CATEGORY_LABELS, type ArticleItem } from '../types';

const DEFAULT_TITLE = 'پروژه‌لینکس | بازارکار فریلنسری و فروشگاه بسته‌های خدماتی (prozhalinx.ir)';
const DEFAULT_DESC =
  'پروژه‌لینکس (prozhalinx.ir) — برون‌سپاری پروژه‌ها، خرید بسته‌های خدماتی آماده در پروژه‌لینکس شاپ و پرداخت امن مرحله‌ای (Escrow).';
const JSONLD_SCRIPT_ID = 'prozhalinx-article-jsonld';

function upsertMeta(selector: string, attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyArticleSeo(article: ArticleItem | null): void {
  if (typeof document === 'undefined') return;

  const existingScript = document.getElementById(JSONLD_SCRIPT_ID);

  if (!article) {
    document.title = DEFAULT_TITLE;
    upsertMeta('meta[name="description"]', 'name', 'description', DEFAULT_DESC);
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', DEFAULT_TITLE);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', DEFAULT_DESC);
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', DEFAULT_TITLE);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', DEFAULT_DESC);
    if (existingScript) existingScript.remove();
    return;
  }

  const pageTitle = (article.seoTitle || article.title).trim();
  const pageDescription = (article.seoDescription || article.excerpt).trim();
  const canonicalUrl = `${window.location.origin}/articles/${article.slug}`;

  document.title = `${pageTitle} | پروژه‌لینکس`;
  upsertMeta('meta[name="description"]', 'name', 'description', pageDescription);
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', pageDescription);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', pageDescription);

  const publishedIso =
    article.createdAt && typeof article.createdAt.toDate === 'function'
      ? article.createdAt.toDate().toISOString()
      : new Date().toISOString();
  const modifiedIso =
    article.updatedAt && typeof article.updatedAt.toDate === 'function'
      ? article.updatedAt.toDate().toISOString()
      : publishedIso;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: pageTitle,
    description: pageDescription,
    articleSection: ARTICLE_CATEGORY_LABELS[article.category],
    keywords: article.tags.join(', '),
    inLanguage: 'fa-IR',
    url: canonicalUrl,
    datePublished: publishedIso,
    dateModified: modifiedIso,
    author: {
      '@type': 'Person',
      name: article.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'پروژه‌لینکس (prozhalinx.ir)',
      url: 'https://prozhalinx.ir',
    },
  };

  let scriptEl = existingScript as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = JSONLD_SCRIPT_ID;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(jsonLd);
}
