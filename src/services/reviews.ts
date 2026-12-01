import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { SEED_PUBLIC_PROFILES, SEED_REVIEWS } from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeString } from '../lib/format';
import type {
  PublicProfileItem,
  ReviewItem,
  ReviewRefType,
  ReviewTargetRole,
  UserProfile,
} from '../types';

export interface ReviewAggregate {
  count: number;
  overallAvg: number;
  qualityAvg: number;
  communicationAvg: number;
  professionalismAvg: number;
}

export function buildReviewId(
  refType: ReviewRefType,
  refId: string,
  targetRole: ReviewTargetRole = 'freelancer',
): string {
  if (targetRole === 'employer') {
    return `rev_employer_${refType}_${refId}`;
  }
  return `rev_${refType}_${refId}`;
}

export function computeReviewAggregate(reviews: ReviewItem[]): ReviewAggregate {
  if (reviews.length === 0) {
    return {
      count: 0,
      overallAvg: 0,
      qualityAvg: 0,
      communicationAvg: 0,
      professionalismAvg: 0,
    };
  }
  const totals = reviews.reduce(
    (acc, r) => ({
      overall: acc.overall + r.overallRating,
      quality: acc.quality + r.qualityRating,
      communication: acc.communication + r.communicationRating,
      professionalism: acc.professionalism + r.professionalismRating,
    }),
    { overall: 0, quality: 0, communication: 0, professionalism: 0 },
  );
  const n = reviews.length;
  return {
    count: n,
    overallAvg: Math.round((totals.overall / n) * 10) / 10,
    qualityAvg: Math.round((totals.quality / n) * 10) / 10,
    communicationAvg: Math.round((totals.communication / n) * 10) / 10,
    professionalismAvg: Math.round((totals.professionalism / n) * 10) / 10,
  };
}

function sortReviewsDesc(items: ReviewItem[]): ReviewItem[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export function subscribePackageReviews(
  packageId: string,
  allowSeedFallback: boolean,
  onUpdate: (reviews: ReviewItem[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reviews'),
    where('isPublic', '==', true),
    where('packageId', '==', packageId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReviewItem, 'id'>),
      }));
      if (rows.length === 0 && allowSeedFallback) {
        const seeded = SEED_REVIEWS.filter((r) => r.packageId === packageId).map((r) => ({
          ...r,
          createdAt: null,
        }));
        onUpdate(seeded);
        return;
      }
      onUpdate(sortReviewsDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `reviews?packageId=${packageId}`);
    },
  );
}

export function subscribeFreelancerReviews(
  freelancerId: string,
  allowSeedFallback: boolean,
  onUpdate: (reviews: ReviewItem[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reviews'),
    where('isPublic', '==', true),
    where('freelancerId', '==', freelancerId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReviewItem, 'id'>),
        }))
        .filter((r) => (r.targetRole || 'freelancer') === 'freelancer');
      if (rows.length === 0 && allowSeedFallback) {
        const seeded = SEED_REVIEWS.filter((r) => r.freelancerId === freelancerId).map((r) => ({
          ...r,
          createdAt: null,
        }));
        onUpdate(seeded);
        return;
      }
      onUpdate(sortReviewsDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `reviews?freelancerId=${freelancerId}`);
    },
  );
}

export function subscribeEmployerReviews(
  employerId: string,
  onUpdate: (reviews: ReviewItem[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reviews'),
    where('isPublic', '==', true),
    where('freelancerId', '==', employerId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReviewItem, 'id'>),
        }))
        .filter((r) => r.targetRole === 'employer');
      onUpdate(sortReviewsDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `reviews?employerId=${employerId}`);
    },
  );
}

export function subscribeUserAuthoredReviews(
  userId: string,
  onUpdate: (reviews: ReviewItem[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'reviews'),
    where('isPublic', '==', true),
    where('reviewerId', '==', userId),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReviewItem, 'id'>),
      }));
      onUpdate(sortReviewsDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `reviews?reviewerId=${userId}`);
    },
  );
}

export async function fetchPublicProfile(
  uid: string,
  fallback?: { displayName?: string; headline?: string },
): Promise<PublicProfileItem | null> {
  const path = `publicProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', uid));
    if (snap.exists()) {
      return snap.data() as PublicProfileItem;
    }
    const seeded = SEED_PUBLIC_PROFILES.find((p) => p.uid === uid);
    if (seeded) {
      return { ...seeded, updatedAt: null };
    }
    if (fallback?.displayName) {
      return {
        uid,
        displayName: fallback.displayName,
        headline: fallback.headline || 'فریلنسر متخصص در پروژه‌لینکس',
        skills: [],
        completedProjects: 0,
        rating: 0,
        updatedAt: null,
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface SubmitReviewInput {
  refType: ReviewRefType;
  refId: string;
  refTitle: string;
  packageId: string;
  freelancerId: string;
  freelancerName: string;
  targetRole?: ReviewTargetRole;
  qualityRating: number;
  communicationRating: number;
  professionalismRating: number;
  comment: string;
}

export async function submitVerifiedReview(
  user: User,
  profile: UserProfile,
  input: SubmitReviewInput,
): Promise<string> {
  const targetRole: ReviewTargetRole = input.targetRole || 'freelancer';
  const quality = Math.round(input.qualityRating);
  const communication = Math.round(input.communicationRating);
  const professionalism = Math.round(input.professionalismRating);

  if (
    quality < 1 ||
    quality > 5 ||
    communication < 1 ||
    communication > 5 ||
    professionalism < 1 ||
    professionalism > 5
  ) {
    throw new Error('امتیاز هر معیار باید عددی صحیح بین ۱ تا ۵ ستاره باشد.');
  }

  const comment = sanitizeString(input.comment, 1500);
  if (comment.length < 10) {
    throw new Error('لطفاً دیدگاه خود را با حداقل ۱۰ کاراکتر بنویسید.');
  }

  if (input.freelancerId === user.uid) {
    throw new Error('امکان ثبت امتیاز برای حساب کاربری خودتان وجود ندارد.');
  }

  const refTitle = sanitizeString(input.refTitle, 160);
  if (refTitle.length < 3) {
    throw new Error('عنوان پروژه یا خدمت برای ثبت نظر معتبر نیست.');
  }

  const packageId = input.refType === 'shop_order' ? sanitizeString(input.packageId, 128) : '';
  if (input.refType === 'shop_order' && !packageId) {
    throw new Error('شناسه بسته خدماتی معتبر نیست.');
  }

  const reviewId = buildReviewId(input.refType, input.refId, targetRole);
  const path = `reviews/${reviewId}`;
  const overallRating = Math.round(((quality + communication + professionalism) / 3) * 10) / 10;

  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      refType: input.refType,
      refId: input.refId,
      refTitle,
      packageId,
      freelancerId: input.freelancerId,
      freelancerName: sanitizeString(input.freelancerName, 80),
      reviewerId: user.uid,
      reviewerName: sanitizeString(profile.displayName, 80),
      qualityRating: quality,
      communicationRating: communication,
      professionalismRating: professionalism,
      overallRating,
      comment,
      isPublic: true,
      targetRole,
      createdAt: serverTimestamp(),
    });
    return reviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
