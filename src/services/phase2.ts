import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { emitUserNotification } from './notifications';
import type {
  AdCampaignItem,
  AdCampaignStatus,
  AdPlacement,
  BigFiveResult,
  CategoryId,
  ConsultationRequestItem,
  DiscResult,
  IdentityVerificationStatus,
  InterviewRoomItem,
  InterviewRoomStatus,
  MondayDealItem,
  PersonalityResultItem,
  PersonalityTestId,
  ResumeCertification,
  ResumeEducation,
  ResumeExperience,
  ResumeItem,
  ResumeTemplateStyle,
  UserProfile,
  WorkStyleType,
} from '../types';

function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function sanitizeHttpsUrl(raw: string, fallback = ''): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 240);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function sortByTimeDesc<T extends { createdAt?: { toMillis?: () => number } | null; updatedAt?: { toMillis?: () => number } | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const aMs =
      a.createdAt && typeof a.createdAt.toMillis === 'function'
        ? a.createdAt.toMillis()
        : a.updatedAt && typeof a.updatedAt.toMillis === 'function'
          ? a.updatedAt.toMillis()
          : 0;
    const bMs =
      b.createdAt && typeof b.createdAt.toMillis === 'function'
        ? b.createdAt.toMillis()
        : b.updatedAt && typeof b.updatedAt.toMillis === 'function'
          ? b.updatedAt.toMillis()
          : 0;
    return bMs - aMs;
  });
}

// ============================================================================
// 1. Ponisha-Inspired Resume Builder (/resumes/{userId})
// ============================================================================

export function subscribeUserResume(
  userId: string,
  onUpdate: (resume: ResumeItem | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'resumes', userId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate({ id: snap.id, ...(snap.data() as Omit<ResumeItem, 'id'>) });
    },
    (err) => {
      onUpdate(null);
      handleFirestoreError(err, OperationType.GET, `resumes/${userId}`);
    },
  );
}

export async function fetchPublicResume(userId: string): Promise<ResumeItem | null> {
  try {
    const snap = await getDoc(doc(db, 'resumes', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Omit<ResumeItem, 'id'>;
    if (!data.isPublic) return null;
    return { id: snap.id, ...data };
  } catch {
    return null;
  }
}

export interface SaveResumeInput {
  fullName: string;
  jobTitle: string;
  city: string;
  contactNote: string;
  summary: string;
  skills: string[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  certifications: ResumeCertification[];
  languages: string[];
  portfolioLinks: string[];
  templateStyle: ResumeTemplateStyle;
  isPublic: boolean;
}

export async function saveUserResume(user: User, input: SaveResumeInput): Promise<void> {
  const fullName = input.fullName.trim().slice(0, 80);
  const jobTitle = input.jobTitle.trim().slice(0, 120);
  if (fullName.length < 2) throw new Error('نام و نام خانوادگی در رزومه باید حداقل ۲ کاراکتر باشد.');
  if (jobTitle.length < 2) throw new Error('عنوان شغلی در رزومه باید حداقل ۲ کاراکتر باشد.');

  const cleanExperiences = input.experiences
    .filter((e) => e.role.trim() && e.company.trim())
    .slice(0, 12)
    .map((e) => ({
      role: e.role.trim().slice(0, 80),
      company: e.company.trim().slice(0, 80),
      period: e.period.trim().slice(0, 40),
      summary: e.summary.trim().slice(0, 260),
    }));

  const cleanEducations = input.educations
    .filter((ed) => ed.degree.trim() && ed.institution.trim())
    .slice(0, 8)
    .map((ed) => ({
      degree: ed.degree.trim().slice(0, 60),
      field: ed.field.trim().slice(0, 80),
      institution: ed.institution.trim().slice(0, 80),
      year: ed.year.trim().slice(0, 24),
    }));

  const cleanCertifications = input.certifications
    .filter((c) => c.title.trim())
    .slice(0, 10)
    .map((c) => ({
      title: c.title.trim().slice(0, 90),
      issuer: c.issuer.trim().slice(0, 80),
      year: c.year.trim().slice(0, 24),
    }));

  const cleanLinks = input.portfolioLinks
    .map((l) => sanitizeHttpsUrl(l))
    .filter(Boolean)
    .slice(0, 6);

  const payload = {
    userId: user.uid,
    fullName,
    jobTitle,
    city: input.city.trim().slice(0, 60),
    contactNote: input.contactNote.trim().slice(0, 120),
    summary: input.summary.trim().slice(0, 1000),
    skills: input.skills.map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 15),
    experiences: cleanExperiences,
    educations: cleanEducations,
    certifications: cleanCertifications,
    languages: input.languages.map((l) => l.trim().slice(0, 40)).filter(Boolean).slice(0, 6),
    portfolioLinks: cleanLinks,
    templateStyle: input.templateStyle,
    isPublic: Boolean(input.isPublic),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'resumes', user.uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `resumes/${user.uid}`);
  }
}

// ============================================================================
// 2. Career Personality Assessments (/personalityResults/{userId})
// ============================================================================

export function subscribeUserPersonality(
  userId: string,
  onUpdate: (result: PersonalityResultItem | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'personalityResults', userId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate({ id: snap.id, ...(snap.data() as Omit<PersonalityResultItem, 'id'>) });
    },
    (err) => {
      onUpdate(null);
      handleFirestoreError(err, OperationType.GET, `personalityResults/${userId}`);
    },
  );
}

export async function fetchPublicPersonality(userId: string): Promise<PersonalityResultItem | null> {
  try {
    const snap = await getDoc(doc(db, 'personalityResults', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Omit<PersonalityResultItem, 'id'>;
    if (!data.isPublic) return null;
    return { id: snap.id, ...data };
  } catch {
    return null;
  }
}

export interface SavePersonalityInput {
  mbtiType: string;
  mbtiTitle: string;
  workStyle: WorkStyleType;
  extraversion: number;
  intuition: number;
  thinking: number;
  judging: number;
  strengths: string[];
  idealRoles: string[];
  summary: string;
  bigFive?: BigFiveResult;
  disc?: DiscResult;
  completedTests?: PersonalityTestId[];
  isPublic: boolean;
}

function clampPct(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export async function savePersonalityResult(
  user: User,
  input: SavePersonalityInput,
): Promise<void> {
  const payload: Record<string, unknown> = {
    userId: user.uid,
    mbtiType: input.mbtiType,
    mbtiTitle: input.mbtiTitle.trim().slice(0, 80),
    workStyle: input.workStyle,
    extraversion: clampPct(input.extraversion),
    intuition: clampPct(input.intuition),
    thinking: clampPct(input.thinking),
    judging: clampPct(input.judging),
    strengths: input.strengths.map((s) => s.trim().slice(0, 80)).filter(Boolean).slice(0, 6),
    idealRoles: input.idealRoles.map((r) => r.trim().slice(0, 80)).filter(Boolean).slice(0, 6),
    summary: input.summary.trim().slice(0, 600),
    isPublic: Boolean(input.isPublic),
    completedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.bigFive) {
    payload.bigFive = {
      openness: clampPct(input.bigFive.openness),
      conscientiousness: clampPct(input.bigFive.conscientiousness),
      extraversion: clampPct(input.bigFive.extraversion),
      agreeableness: clampPct(input.bigFive.agreeableness),
      emotionalStability: clampPct(input.bigFive.emotionalStability),
      dominantTrait: input.bigFive.dominantTrait.trim().slice(0, 80),
      summary: input.bigFive.summary.trim().slice(0, 500),
    };
  }

  if (input.disc) {
    payload.disc = {
      primaryStyle: input.disc.primaryStyle,
      secondaryStyle: input.disc.secondaryStyle,
      title: input.disc.title.trim().slice(0, 100),
      d: clampPct(input.disc.d),
      i: clampPct(input.disc.i),
      s: clampPct(input.disc.s),
      c: clampPct(input.disc.c),
      communicationGuide: input.disc.communicationGuide.trim().slice(0, 500),
    };
  }

  if (input.completedTests && input.completedTests.length > 0) {
    const unique = Array.from(new Set(input.completedTests)).filter(
      (t): t is PersonalityTestId => t === 'mbti' || t === 'big_five' || t === 'disc',
    );
    if (unique.length > 0) {
      payload.completedTests = unique.slice(0, 3);
    }
  }

  try {
    await setDoc(doc(db, 'personalityResults', user.uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `personalityResults/${user.uid}`);
  }
}

// ============================================================================
// 3. Monday Market Weekly Deals (/mondayDeals/{dealId})
// ============================================================================

export function subscribePublishedMondayDeals(
  onUpdate: (deals: MondayDealItem[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'mondayDeals'), where('isPublished', '==', true)),
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MondayDealItem, 'id'>),
      }));
      onUpdate(sortByTimeDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'mondayDeals');
    },
  );
}

export interface CreateMondayDealInput {
  title: string;
  category: CategoryId;
  description: string;
  originalPrice: number;
  discountPercent: number;
  deliveryDays: number;
  quotaLimit: number;
}

export async function createMondayDeal(
  user: User,
  profile: UserProfile,
  input: CreateMondayDealInput,
): Promise<string> {
  const originalPrice = Math.max(100000, Math.round(input.originalPrice));
  const discountPercent = Math.max(10, Math.min(70, Math.round(input.discountPercent)));
  const dealPrice = Math.max(50000, Math.round(originalPrice * (1 - discountPercent / 100)));
  if (dealPrice >= originalPrice) {
    throw new Error('قیمت با تخفیف باید کمتر از قیمت اصلی باشد.');
  }

  const dealId = createId('mon');
  try {
    await setDoc(doc(db, 'mondayDeals', dealId), {
      sellerId: user.uid,
      sellerName: profile.displayName.slice(0, 80),
      title: input.title.trim().slice(0, 140),
      category: input.category,
      description: input.description.trim().slice(0, 1200),
      originalPrice,
      discountPercent,
      dealPrice,
      deliveryDays: Math.max(1, Math.min(90, Math.round(input.deliveryDays))),
      quotaLimit: Math.max(1, Math.min(200, Math.round(input.quotaLimit))),
      claimedCount: 0,
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return dealId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `mondayDeals/${dealId}`);
  }
}

export async function claimMondayDeal(user: User, deal: MondayDealItem): Promise<void> {
  if (deal.isLocalPreview) {
    throw new Error('این پیشنهاد نمونه نمایشی است؛ پیشنهادهای ثبت‌شده در پایگاه داده قابل رزرو هستند.');
  }
  if (deal.sellerId === user.uid) {
    throw new Error('نمی‌توانید ظرفیت پیشنهاد دوشنبه‌بازار خودتان را رزرو کنید.');
  }
  const ref = doc(db, 'mondayDeals', deal.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('این پیشنهاد دوشنبه‌بازار یافت نشد.');
      const data = snap.data() as MondayDealItem;
      if (!data.isPublished) throw new Error('این پیشنهاد در حال حاضر غیرفعال است.');
      if (data.claimedCount >= data.quotaLimit) throw new Error('ظرفیت تخفیف این پیشنهاد تکمیل شده است.');
      tx.update(ref, {
        claimedCount: data.claimedCount + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission')) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `mondayDeals/${deal.id}`);
  }
}

export async function toggleMondayDealPublished(dealId: string, nextPublished: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'mondayDeals', dealId), {
      isPublished: nextPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mondayDeals/${dealId}`);
  }
}

// ============================================================================
// 4. Customer Advertising Campaigns (/adCampaigns/{adId})
// ============================================================================

export function subscribeActiveAdCampaigns(
  onUpdate: (ads: AdCampaignItem[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'adCampaigns'), where('status', '==', 'active')),
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdCampaignItem, 'id'>),
      }));
      onUpdate(sortByTimeDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'adCampaigns');
    },
  );
}

export function subscribeMyAdCampaigns(
  userId: string,
  onUpdate: (ads: AdCampaignItem[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'adCampaigns'), where('ownerId', '==', userId)),
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdCampaignItem, 'id'>),
      }));
      onUpdate(sortByTimeDesc(rows));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'adCampaigns');
    },
  );
}

export interface CreateAdCampaignInput {
  brandName: string;
  title: string;
  description: string;
  targetUrl: string;
  ctaLabel: string;
  placement: AdPlacement;
  budgetToman: number;
  durationDays: number;
}

export async function createAdCampaign(
  user: User,
  profile: UserProfile,
  input: CreateAdCampaignInput,
  autoActivate = false,
): Promise<string> {
  const safeUrl = sanitizeHttpsUrl(input.targetUrl);
  if (!safeUrl) {
    throw new Error('آدرس لینک مقصد تبلیغ باید معتبر و با پیشوند https:// باشد.');
  }

  const adId = createId('ad');
  try {
    await setDoc(doc(db, 'adCampaigns', adId), {
      ownerId: user.uid,
      ownerName: profile.displayName.slice(0, 80),
      brandName: input.brandName.trim().slice(0, 80),
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 360),
      targetUrl: safeUrl,
      ctaLabel: input.ctaLabel.trim().slice(0, 40),
      placement: input.placement,
      budgetToman: Math.max(500000, Math.min(500000000, Math.round(input.budgetToman))),
      durationDays: Math.max(1, Math.min(90, Math.round(input.durationDays))),
      status: autoActivate ? 'active' : 'pending_review',
      clicksCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return adId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adCampaigns/${adId}`);
  }
}

export async function recordAdClick(user: User | null, ad: AdCampaignItem): Promise<void> {
  if (!user || ad.isLocalPreview) return;
  const ref = doc(db, 'adCampaigns', ad.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as AdCampaignItem;
      if (data.status !== 'active') return;
      tx.update(ref, {
        clicksCount: (data.clicksCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-blocking analytics increment
  }
}

export async function adminUpdateAdStatus(
  adId: string,
  status: AdCampaignStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'adCampaigns', adId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `adCampaigns/${adId}`);
  }
}

// ============================================================================
// 5. Private Employer <-> Freelancer Interview Rooms (/interviewRooms/{roomId})
// ============================================================================

export function subscribeUserInterviewRooms(
  userId: string,
  onUpdate: (rooms: InterviewRoomItem[]) => void,
): Unsubscribe {
  let asClient: InterviewRoomItem[] = [];
  let asFreelancer: InterviewRoomItem[] = [];

  const emit = () => {
    const map = new Map<string, InterviewRoomItem>();
    for (const r of [...asClient, ...asFreelancer]) {
      map.set(r.id, r);
    }
    onUpdate(sortByTimeDesc(Array.from(map.values())));
  };

  const unsub1 = onSnapshot(
    query(collection(db, 'interviewRooms'), where('clientId', '==', userId)),
    (snap) => {
      asClient = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<InterviewRoomItem, 'id'>),
      }));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'interviewRooms'),
  );

  const unsub2 = onSnapshot(
    query(collection(db, 'interviewRooms'), where('freelancerId', '==', userId)),
    (snap) => {
      asFreelancer = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<InterviewRoomItem, 'id'>),
      }));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'interviewRooms'),
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export interface CreateInterviewRoomInput {
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  freelancerId: string;
  freelancerName: string;
  scheduledAtText: string;
  durationMinutes: number;
  agenda: string;
}

export async function createInterviewRoom(input: CreateInterviewRoomInput): Promise<string> {
  if (input.clientId === input.freelancerId) {
    throw new Error('کارفرما و فریلنسر در اتاق مصاحبه نمی‌توانند یک کاربر واحد باشند.');
  }
  const roomId = createId('intv');
  const slugSuffix = createId('px').replace(/[^a-zA-Z0-9_-]/g, '');
  const roomSlug = `ProzhalinxInterview_${slugSuffix}`.slice(0, 64);

  try {
    await setDoc(doc(db, 'interviewRooms', roomId), {
      projectId: input.projectId,
      projectTitle: input.projectTitle.trim().slice(0, 160),
      clientId: input.clientId,
      clientName: input.clientName.trim().slice(0, 80),
      freelancerId: input.freelancerId,
      freelancerName: input.freelancerName.trim().slice(0, 80),
      roomSlug,
      scheduledAtText: input.scheduledAtText.trim().slice(0, 80),
      durationMinutes: Math.max(10, Math.min(180, Math.round(input.durationMinutes))),
      agenda: input.agenda.trim().slice(0, 1000),
      notes: '',
      status: 'scheduled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const currentUid = auth.currentUser?.uid;
    const recipientId = currentUid === input.clientId ? input.freelancerId : input.clientId;
    const senderName = currentUid === input.clientId ? input.clientName : input.freelancerName;
    void emitUserNotification({
      recipientId,
      senderName,
      category: 'conference_message',
      title: `اتاق کنفرانس مصاحبه: ${input.projectTitle}`,
      body: `${senderName} اتاق کنفرانس مصاحبه را برای زمان «${input.scheduledAtText}» (${input.durationMinutes} دقیقه) ایجاد کرد.`,
      refId: roomId,
      targetView: 'workspace',
      targetTab: 'interviews',
    });
    return roomId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `interviewRooms/${roomId}`);
  }
}

export async function updateInterviewRoom(
  roomId: string,
  updates: {
    status?: InterviewRoomStatus;
    notes?: string;
    agenda?: string;
    scheduledAtText?: string;
    durationMinutes?: number;
  },
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status) payload.status = updates.status;
  if (typeof updates.notes === 'string') payload.notes = updates.notes.trim().slice(0, 2000);
  if (typeof updates.agenda === 'string') payload.agenda = updates.agenda.trim().slice(0, 1000);
  if (typeof updates.scheduledAtText === 'string') {
    payload.scheduledAtText = updates.scheduledAtText.trim().slice(0, 80);
  }
  if (typeof updates.durationMinutes === 'number') {
    payload.durationMinutes = Math.max(10, Math.min(180, Math.round(updates.durationMinutes)));
  }

  try {
    await updateDoc(doc(db, 'interviewRooms', roomId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `interviewRooms/${roomId}`);
  }
}

// ============================================================================
// 6. Super Admin Console & Database Management Service (Strictly Admin Only)
// ============================================================================

export interface AdminCollectionSnapshot {
  key: string;
  label: string;
  count: number;
  deletable: boolean;
  docs: Record<string, unknown>[];
}

export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfile, 'uid'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminFetchAllAdCampaigns(): Promise<AdCampaignItem[]> {
  try {
    const snap = await getDocs(collection(db, 'adCampaigns'));
    return sortByTimeDesc(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdCampaignItem, 'id'>) })),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adCampaigns');
  }
}

export async function adminFetchAllMondayDeals(): Promise<MondayDealItem[]> {
  try {
    const snap = await getDocs(collection(db, 'mondayDeals'));
    return sortByTimeDesc(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MondayDealItem, 'id'>) })),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mondayDeals');
  }
}

export async function adminFetchAllConsultations(): Promise<ConsultationRequestItem[]> {
  try {
    const snap = await getDocs(collection(db, 'consultationRequests'));
    return sortByTimeDesc(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ConsultationRequestItem, 'id'>),
      })),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'consultationRequests');
  }
}

export async function adminUpdateUserKycStatus(
  userId: string,
  status: IdentityVerificationStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', userId), {
      identityStatus: status,
      updatedAt: serverTimestamp(),
    });
    const pubRef = doc(db, 'publicProfiles', userId);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      await updateDoc(pubRef, {
        identityStatus: status,
        updatedAt: serverTimestamp(),
      });
    }
    const statusTextMap: Record<IdentityVerificationStatus, string> = {
      verified: 'احراز هویت شاهکار حساب شما توسط مدیریت تایید شد و نشان تایید فعال گردید.',
      pending: 'وضعیت احراز هویت شاهکار شما در صف بررسی مدیریت قرار گرفت.',
      rejected: 'درخواست احراز هویت شاهکار شما نیاز به اصلاح اطلاعات دارد؛ لطفاً مجدداً اقدام کنید.',
      unverified: 'وضعیت احراز هویت حساب شما به حالت تاییدنشده بازنشانی شد.',
    };
    void emitUserNotification({
      recipientId: userId,
      senderName: 'مدیریت پروژه‌لینکس',
      category: 'admin_announcement',
      title: 'به‌روزرسانی وضعیت احراز هویت شاهکار',
      body: statusTextMap[status],
      refId: userId,
      targetView: 'workspace',
      targetTab: 'identity',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminUpdateConsultationStatus(
  requestId: string,
  status: 'pending' | 'contacted' | 'scheduled',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'consultationRequests', requestId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `consultationRequests/${requestId}`);
  }
}

export const ADMIN_MANAGED_COLLECTIONS: {
  key: string;
  label: string;
  deletable: boolean;
}[] = [
  { key: 'users', label: 'کاربران (users)', deletable: false },
  { key: 'publicProfiles', label: 'پروفایل‌های عمومی (publicProfiles)', deletable: false },
  { key: 'projects', label: 'پروژه‌ها (projects)', deletable: true },
  { key: 'shopPackages', label: 'بسته‌های شاپ (shopPackages)', deletable: true },
  { key: 'shopOrders', label: 'سفارش‌های شاپ (shopOrders)', deletable: false },
  { key: 'escrowContracts', label: 'قراردادهای پرداخت امن (escrowContracts)', deletable: false },
  { key: 'reviews', label: 'امتیازها و نظرات (reviews)', deletable: true },
  { key: 'articles', label: 'مقالات و آموزش (articles)', deletable: true },
  { key: 'mondayDeals', label: 'دوشنبه‌بازار (mondayDeals)', deletable: true },
  { key: 'adCampaigns', label: 'کمپین‌های تبلیغاتی (adCampaigns)', deletable: true },
  { key: 'interviewRooms', label: 'اتاق‌های مصاحبه (interviewRooms)', deletable: true },
  { key: 'resumes', label: 'رزومه‌ها (resumes)', deletable: true },
  { key: 'personalityResults', label: 'نتایج تست شخصیت (personalityResults)', deletable: true },
  { key: 'consultationRequests', label: 'درخواست‌های مشاوره (consultationRequests)', deletable: true },
  { key: 'announcements', label: 'اطلاعیه‌های مدیریت (announcements)', deletable: true },
];

export async function adminInspectDatabase(): Promise<AdminCollectionSnapshot[]> {
  const results: AdminCollectionSnapshot[] = [];
  for (const col of ADMIN_MANAGED_COLLECTIONS) {
    try {
      const snap = await getDocs(collection(db, col.key));
      const docs = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Record<string, unknown>),
      }));
      results.push({
        key: col.key,
        label: col.label,
        count: docs.length,
        deletable: col.deletable,
        docs,
      });
    } catch {
      results.push({
        key: col.key,
        label: col.label,
        count: 0,
        deletable: col.deletable,
        docs: [],
      });
    }
  }
  return results;
}

export async function adminDeleteDocument(collectionKey: string, docId: string): Promise<void> {
  const allowed = ADMIN_MANAGED_COLLECTIONS.find((c) => c.key === collectionKey && c.deletable);
  if (!allowed) {
    throw new Error('حذف رکوردهای مالی یا حساب کاربر از این بخش مجاز نیست.');
  }
  try {
    await deleteDoc(doc(db, collectionKey, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionKey}/${docId}`);
  }
}
