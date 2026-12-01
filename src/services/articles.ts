import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeId, sanitizeString } from '../lib/format';
import {
  ADMIN_EMAIL,
  type ArticleCategory,
  type ArticleItem,
  type ArticleStatus,
  type UserProfile,
} from '../types';

export interface ArticleDraftInput {
  slug: string;
  title: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  coverImage: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  readMinutes: number;
  status: ArticleStatus;
  featured: boolean;
}

function sortArticlesDesc(items: ArticleItem[]): ArticleItem[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export function normalizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return cleaned;
}

export function estimateReadMinutes(content: string): number {
  const words = content
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.min(60, Math.max(1, Math.round(words / 180) || 1));
}

function assertAdmin(user: User): void {
  if (!user.emailVerified || user.email !== ADMIN_EMAIL) {
    throw new Error('تنها مدیر سایت مجاز به ایجاد، ویرایش یا انتشار مقالات است.');
  }
}

function validateArticlePayload(input: ArticleDraftInput) {
  const slug = normalizeSlug(input.slug);
  if (slug.length < 3) {
    throw new Error('نامک سئو (Slug) باید حداقل ۳ کاراکتر انگلیسی، عدد یا خط تیره باشد.');
  }

  const title = sanitizeString(input.title, 160);
  if (title.length < 6) {
    throw new Error('عنوان مقاله باید حداقل ۶ کاراکتر باشد.');
  }

  const excerpt = sanitizeString(input.excerpt, 320);
  if (excerpt.length < 20) {
    throw new Error('چکیده مقاله باید حداقل ۲۰ کاراکتر باشد.');
  }

  const content = sanitizeString(input.content, 15000);
  if (content.length < 50) {
    throw new Error('متن مقاله باید حداقل ۵۰ کاراکتر باشد.');
  }

  const coverImage = sanitizeString(input.coverImage, 300);
  const tags = input.tags
    .map((t) => sanitizeString(t, 80))
    .filter(Boolean)
    .slice(0, 8);
  const seoTitle = sanitizeString(input.seoTitle, 70);
  const seoDescription = sanitizeString(input.seoDescription, 170);
  const readMinutes = Math.min(
    60,
    Math.max(1, Math.round(input.readMinutes || estimateReadMinutes(content))),
  );

  return {
    slug,
    title,
    category: input.category,
    excerpt,
    content,
    coverImage,
    tags,
    seoTitle,
    seoDescription,
    readMinutes,
    status: input.status,
    featured: Boolean(input.featured),
  };
}

export function subscribePublishedArticles(
  onUpdate: (articles: ArticleItem[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'articles'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ArticleItem, 'id'>),
      }));
      onUpdate(sortArticlesDesc(rows));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'articles?status=published'),
  );
}

export function subscribeAllArticlesForAdmin(
  onUpdate: (articles: ArticleItem[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'articles'));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ArticleItem, 'id'>),
      }));
      onUpdate(sortArticlesDesc(rows));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'articles'),
  );
}

export async function createArticle(
  user: User,
  profile: UserProfile,
  input: ArticleDraftInput,
): Promise<string> {
  assertAdmin(user);
  const validated = validateArticlePayload(input);
  const articleId = generateSafeId('art');
  const path = `articles/${articleId}`;

  try {
    await setDoc(doc(db, 'articles', articleId), {
      ...validated,
      authorId: user.uid,
      authorName: sanitizeString(profile.displayName || 'تحریریه پروژه‌لینکس', 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return articleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateArticle(
  user: User,
  profile: UserProfile,
  articleId: string,
  input: ArticleDraftInput,
): Promise<void> {
  assertAdmin(user);
  const validated = validateArticlePayload(input);
  const path = `articles/${articleId}`;

  try {
    await updateDoc(doc(db, 'articles', articleId), {
      ...validated,
      authorName: sanitizeString(profile.displayName || 'تحریریه پروژه‌لینکس', 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArticlePublishStatus(
  user: User,
  article: ArticleItem,
): Promise<ArticleStatus> {
  assertAdmin(user);
  const nextStatus: ArticleStatus = article.status === 'published' ? 'draft' : 'published';
  const path = `articles/${article.id}`;

  try {
    await updateDoc(doc(db, 'articles', article.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    return nextStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteArticle(user: User, articleId: string): Promise<void> {
  assertAdmin(user);
  const path = `articles/${articleId}`;
  try {
    await deleteDoc(doc(db, 'articles', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
