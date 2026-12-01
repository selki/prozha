import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  SEED_ARTICLES,
  SEED_PROJECTS,
  SEED_PUBLIC_PROFILES,
  SEED_REVIEWS,
  SEED_SHOP_PACKAGES,
} from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calculatePlatformFee,
  formatToman,
  generateSafeId,
  sanitizeString,
} from '../lib/format';
import { emitUserNotification } from './notifications';
import {
  ADMIN_EMAIL,
  type AccountRole,
  type AvailabilityStatus,
  type CategoryId,
  type EmployerEntityType,
  type EscrowContractItem,
  type ProjectItem,
  type ProposalItem,
  type ShopOrderItem,
  type ShopPackageItem,
  type ShopTier,
  type TeamSize,
  type UserProfile,
} from '../types';

function sanitizeHttpsUrl(raw: string | undefined, maxLen = 200): string {
  const trimmed = sanitizeString(raw || '', maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('نشانی وب باید با https:// شروع شود.');
    }
    return parsed.toString().slice(0, maxLen);
  } catch {
    throw new Error('لطفاً نشانی وب معتبر (شروع با https://) وارد کنید یا فیلد را خالی بگذارید.');
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const isBootstrapAdmin = Boolean(user.emailVerified && user.email === ADMIN_EMAIL);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existingProfile = snap.data() as UserProfile;
      // Ensure the bootstrap admin always has role: 'admin' populated in Firestore
      if (isBootstrapAdmin && existingProfile.role !== 'admin') {
        await setDoc(
          userRef,
          { role: 'admin', updatedAt: serverTimestamp() },
          { merge: true },
        );
        return { ...existingProfile, role: 'admin' };
      }
      return existingProfile;
    }

    const displayName = sanitizeString(
      user.displayName || user.email?.split('@')[0] || 'کاربر پروژه‌لینکس',
      80,
    );
    const email = sanitizeString(user.email || 'user@prozhalinx.ir', 160);

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName,
      email,
      headline: 'عضو فعال پروژه‌لینکس',
      bio: '',
      skills: [],
      walletBalance: 0,
      escrowBalance: 0,
      completedProjects: 0,
      rating: 5,
      identityStatus: 'unverified',
      role: isBootstrapAdmin ? 'admin' : 'user',
    };

    const batch = writeBatch(db);
    batch.set(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'publicProfiles', user.uid), {
      uid: user.uid,
      displayName,
      headline: newProfile.headline,
      skills: [],
      completedProjects: 0,
      rating: 5,
      identityStatus: 'unverified',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialCatalogIfAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified || user.email !== ADMIN_EMAIL) {
    return false;
  }
  try {
    const [firstPkgSnap, firstProjSnap, firstProfileSnap, firstReviewSnap, firstArticleSnap] =
      await Promise.all([
        getDoc(doc(db, 'shopPackages', SEED_SHOP_PACKAGES[0].id)),
        getDoc(doc(db, 'projects', SEED_PROJECTS[0].id)),
        getDoc(doc(db, 'publicProfiles', SEED_PUBLIC_PROFILES[0].uid)),
        getDoc(doc(db, 'reviews', SEED_REVIEWS[0].id)),
        getDoc(doc(db, 'articles', SEED_ARTICLES[0].id)),
      ]);

    if (
      firstPkgSnap.exists() &&
      firstProjSnap.exists() &&
      firstProfileSnap.exists() &&
      firstReviewSnap.exists() &&
      firstArticleSnap.exists()
    ) {
      return false;
    }

    const batch = writeBatch(db);
    if (!firstPkgSnap.exists()) {
      for (const pkg of SEED_SHOP_PACKAGES) {
        const { id, isLocalPreview: _ignore, ...rest } = pkg;
        batch.set(doc(db, 'shopPackages', id), {
          ...rest,
          ordersCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    if (!firstProjSnap.exists()) {
      for (const proj of SEED_PROJECTS) {
        const { id, isLocalPreview: _ignore, ...rest } = proj;
        batch.set(doc(db, 'projects', id), {
          ...rest,
          proposalsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    if (!firstProfileSnap.exists()) {
      for (const pub of SEED_PUBLIC_PROFILES) {
        batch.set(doc(db, 'publicProfiles', pub.uid), {
          ...pub,
          updatedAt: serverTimestamp(),
        });
      }
    }
    if (!firstReviewSnap.exists()) {
      for (const rev of SEED_REVIEWS) {
        const { id, isLocalPreview: _ignore, ...rest } = rev;
        batch.set(doc(db, 'reviews', id), {
          ...rest,
          createdAt: serverTimestamp(),
        });
      }
    }
    if (!firstArticleSnap.exists()) {
      for (const art of SEED_ARTICLES) {
        const { id, isLocalPreview: _ignore, ...rest } = art;
        batch.set(doc(db, 'articles', id), {
          ...rest,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'shopPackages/seed');
  }
}

export interface UpdateUserProfileInput {
  displayName: string;
  headline: string;
  bio: string;
  skills: string[];
  accountRole?: AccountRole;
  onboardingCompleted?: boolean;
  primaryCategory?: CategoryId;
  city?: string;
  experienceYears?: number;
  hourlyRate?: number;
  availability?: AvailabilityStatus;
  education?: string;
  portfolioUrl?: string;
  languages?: string[];
  entityType?: EmployerEntityType;
  companyName?: string;
  companyIndustry?: string;
  teamSize?: TeamSize;
  companyWebsite?: string;
  hiringFocus?: string;
}

export async function updateUserProfile(
  user: User,
  input: UpdateUserProfileInput,
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const displayName = sanitizeString(input.displayName, 80);
    if (displayName.length < 2) {
      throw new Error('نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.');
    }
    const headline = sanitizeString(input.headline, 120);
    const bio = sanitizeString(input.bio, 600);
    const skills = input.skills
      .map((s) => sanitizeString(s, 80))
      .filter(Boolean)
      .slice(0, 10);

    const userUpdate: Record<string, unknown> = {
      displayName,
      headline,
      bio,
      skills,
      updatedAt: serverTimestamp(),
    };
    const publicUpdate: Record<string, unknown> = {
      displayName,
      headline,
      skills,
      updatedAt: serverTimestamp(),
    };

    if (input.accountRole) {
      userUpdate.accountRole = input.accountRole;
      publicUpdate.accountRole = input.accountRole;
    }
    if (typeof input.onboardingCompleted === 'boolean') {
      userUpdate.onboardingCompleted = input.onboardingCompleted;
    }
    if (input.primaryCategory) {
      userUpdate.primaryCategory = input.primaryCategory;
      publicUpdate.primaryCategory = input.primaryCategory;
    }
    if (typeof input.city === 'string') {
      const cleanCity = sanitizeString(input.city, 60);
      userUpdate.city = cleanCity;
      publicUpdate.city = cleanCity;
    }
    if (typeof input.experienceYears === 'number' && !Number.isNaN(input.experienceYears)) {
      const yrs = Math.min(50, Math.max(0, Math.round(input.experienceYears)));
      userUpdate.experienceYears = yrs;
      publicUpdate.experienceYears = yrs;
    }
    if (typeof input.hourlyRate === 'number' && !Number.isNaN(input.hourlyRate)) {
      const rate = Math.min(50000000, Math.max(0, Math.round(input.hourlyRate)));
      userUpdate.hourlyRate = rate;
      publicUpdate.hourlyRate = rate;
    }
    if (input.availability) {
      userUpdate.availability = input.availability;
      publicUpdate.availability = input.availability;
    }
    if (typeof input.education === 'string') {
      userUpdate.education = sanitizeString(input.education, 140);
    }
    if (typeof input.portfolioUrl === 'string') {
      const cleanUrl = sanitizeHttpsUrl(input.portfolioUrl, 200);
      userUpdate.portfolioUrl = cleanUrl;
      publicUpdate.portfolioUrl = cleanUrl;
    }
    if (Array.isArray(input.languages)) {
      userUpdate.languages = input.languages
        .map((l) => sanitizeString(l, 80))
        .filter(Boolean)
        .slice(0, 6);
    }
    if (input.entityType) {
      userUpdate.entityType = input.entityType;
      publicUpdate.entityType = input.entityType;
    }
    if (typeof input.companyName === 'string') {
      const cleanCompany = sanitizeString(input.companyName, 100);
      userUpdate.companyName = cleanCompany;
      publicUpdate.companyName = cleanCompany;
    }
    if (typeof input.companyIndustry === 'string') {
      const cleanIndustry = sanitizeString(input.companyIndustry, 80);
      userUpdate.companyIndustry = cleanIndustry;
      publicUpdate.companyIndustry = cleanIndustry;
    }
    if (input.teamSize) {
      userUpdate.teamSize = input.teamSize;
      publicUpdate.teamSize = input.teamSize;
    }
    if (typeof input.companyWebsite === 'string') {
      const cleanSite = sanitizeHttpsUrl(input.companyWebsite, 200);
      userUpdate.companyWebsite = cleanSite;
      publicUpdate.companyWebsite = cleanSite;
    }
    if (typeof input.hiringFocus === 'string') {
      userUpdate.hiringFocus = sanitizeString(input.hiringFocus, 240);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), userUpdate);
    batch.update(doc(db, 'publicProfiles', user.uid), publicUpdate);
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('نشانی وب')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function depositWalletFunds(
  user: User,
  profile: UserProfile,
  amount: number,
): Promise<void> {
  const cleanAmount = Math.round(amount);
  if (cleanAmount < 50000 || cleanAmount > 500000000) {
    throw new Error('مبلغ شارژ باید بین ۵۰,۰۰۰ تا ۵۰۰,۰۰۰,۰۰۰ تومان باشد.');
  }
  const newBalance = profile.walletBalance + cleanAmount;
  const txId = generateSafeId('tx');
  const path = `users/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      walletBalance: newBalance,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'deposit',
      amount: cleanAmount,
      balanceAfter: newBalance,
      description: 'افزایش اعتبار کیف پول پروژه‌لینکس',
      refId: txId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createProject(
  user: User,
  profile: UserProfile,
  input: {
    title: string;
    category: CategoryId;
    description: string;
    budgetMin: number;
    budgetMax: number;
    deadlineDays: number;
    skills: string[];
  },
): Promise<string> {
  const projectId = generateSafeId('proj');
  const path = `projects/${projectId}`;
  const title = sanitizeString(input.title, 140);
  const description = sanitizeString(input.description, 3000);
  const skills = input.skills
    .map((s) => sanitizeString(s, 80))
    .filter(Boolean)
    .slice(0, 10);

  if (title.length < 5) {
    throw new Error('عنوان پروژه باید حداقل ۵ کاراکتر باشد.');
  }
  if (description.length < 15) {
    throw new Error('توضیحات پروژه باید حداقل ۱۵ کاراکتر باشد.');
  }
  if (skills.length < 1) {
    throw new Error('حداقل یک مهارت مورد نیاز وارد کنید.');
  }
  const budgetMin = Math.max(100000, Math.round(input.budgetMin));
  const budgetMax = Math.max(budgetMin, Math.round(input.budgetMax));
  const deadlineDays = Math.min(365, Math.max(1, Math.round(input.deadlineDays)));

  try {
    await setDoc(doc(db, 'projects', projectId), {
      clientId: user.uid,
      clientName: sanitizeString(profile.displayName, 80),
      title,
      category: input.category,
      description,
      budgetMin,
      budgetMax,
      deadlineDays,
      skills,
      status: 'open',
      proposalsCount: 0,
      selectedFreelancerId: '',
      selectedFreelancerName: '',
      agreedAmount: 0,
      deliveryNote: '',
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchProjectProposals(
  project: ProjectItem,
  user: User,
): Promise<ProposalItem[]> {
  const path = `projects/${project.id}/proposals`;
  const isAdmin = user.emailVerified && user.email === ADMIN_EMAIL;
  try {
    const colRef = collection(db, 'projects', project.id, 'proposals');
    let q;
    if (isAdmin) {
      q = query(colRef);
    } else if (project.clientId === user.uid) {
      q = query(colRef, where('clientId', '==', user.uid));
    } else {
      q = query(colRef, where('freelancerId', '==', user.uid));
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProposalItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitProposal(
  user: User,
  profile: UserProfile,
  project: ProjectItem,
  input: {
    amount: number;
    deliveryDays: number;
    coverLetter: string;
  },
): Promise<string> {
  const proposalId = generateSafeId('prop');
  const path = `projects/${project.id}/proposals/${proposalId}`;
  const amount = Math.round(input.amount);
  const deliveryDays = Math.min(365, Math.max(1, Math.round(input.deliveryDays)));
  const coverLetter = sanitizeString(input.coverLetter, 2000);

  if (amount < 50000) {
    throw new Error('مبلغ پیشنهادی باید حداقل ۵۰,۰۰۰ تومان باشد.');
  }
  if (coverLetter.length < 10) {
    throw new Error('متن پیشنهاد باید حداقل ۱۰ کاراکتر باشد.');
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', project.id, 'proposals', proposalId), {
      projectId: project.id,
      clientId: project.clientId,
      freelancerId: user.uid,
      freelancerName: sanitizeString(profile.displayName, 80),
      freelancerHeadline: sanitizeString(profile.headline || 'فریلنسر متخصص', 120),
      amount,
      deliveryDays,
      coverLetter,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', project.id), {
      proposalsCount: project.proposalsCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void emitUserNotification({
      recipientId: project.clientId,
      senderName: profile.displayName,
      category: 'project_status',
      title: `پیشنهاد جدید برای «${project.title}»`,
      body: `${profile.displayName} پیشنهادی با مبلغ ${formatToman(amount)} و زمان تحویل ${deliveryDays} روز ثبت کرد.`,
      refId: project.id,
      targetView: 'projects',
    });
    return proposalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptProposalAndFundEscrow(
  user: User,
  profile: UserProfile,
  project: ProjectItem,
  proposal: ProposalItem,
): Promise<string> {
  if (profile.walletBalance < proposal.amount) {
    throw new Error('موجودی کیف پول برای گروگذاری مبلغ این پیشنهاد کافی نیست. ابتدا کیف پول را شارژ کنید.');
  }
  const escrowId = generateSafeId('esc');
  const txId = generateSafeId('tx');
  const newWallet = profile.walletBalance - proposal.amount;
  const newEscrow = profile.escrowBalance + proposal.amount;
  const platformFee = calculatePlatformFee(proposal.amount);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'projects', project.id), {
      status: 'in_progress',
      selectedFreelancerId: proposal.freelancerId,
      selectedFreelancerName: sanitizeString(proposal.freelancerName, 80),
      agreedAmount: proposal.amount,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', project.id, 'proposals', proposal.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'escrowContracts', escrowId), {
      refType: 'project',
      refId: project.id,
      title: sanitizeString(project.title, 160),
      payerId: user.uid,
      payerName: sanitizeString(profile.displayName, 80),
      payeeId: proposal.freelancerId,
      payeeName: sanitizeString(proposal.freelancerName, 80),
      amount: proposal.amount,
      platformFee,
      status: 'funded',
      deliveryNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      walletBalance: newWallet,
      escrowBalance: newEscrow,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'escrow_lock',
      amount: proposal.amount,
      balanceAfter: newWallet,
      description: sanitizeString(`گروگذاری پرداخت امن پروژه: ${project.title}`, 240),
      refId: escrowId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void emitUserNotification({
      recipientId: proposal.freelancerId,
      senderName: profile.displayName,
      category: 'project_status',
      title: `پیشنهاد شما برای «${project.title}» پذیرفته شد`,
      body: `کارفرما (${profile.displayName}) مبلغ ${formatToman(proposal.amount)} را در حساب پرداخت امن گروگذاری کرد. وضعیت پروژه به «در حال اجرا» تغییر یافت.`,
      refId: project.id,
      targetView: 'workspace',
      targetTab: 'projects',
    });
    return escrowId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `escrowContracts/${escrowId}`);
  }
}

export async function createShopPackage(
  user: User,
  profile: UserProfile,
  input: {
    title: string;
    category: CategoryId;
    summary: string;
    description: string;
    coverImage: string;
    deliverables: string[];
    basicPrice: number;
    basicDays: number;
    basicRevisions: number;
    standardPrice: number;
    standardDays: number;
    standardRevisions: number;
    premiumPrice: number;
    premiumDays: number;
    premiumRevisions: number;
  },
): Promise<string> {
  const pkgId = generateSafeId('pkg');
  const path = `shopPackages/${pkgId}`;

  const title = sanitizeString(input.title, 140);
  const summary = sanitizeString(input.summary, 300);
  const description = sanitizeString(input.description, 3000);
  const deliverables = input.deliverables
    .map((d) => sanitizeString(d, 80))
    .filter(Boolean)
    .slice(0, 10);

  if (title.length < 5) throw new Error('عنوان بسته خدماتی باید حداقل ۵ کاراکتر باشد.');
  if (summary.length < 10) throw new Error('خلاصه بسته باید حداقل ۱۰ کاراکتر باشد.');
  if (description.length < 20) throw new Error('توضیحات کامل بسته باید حداقل ۲۰ کاراکتر باشد.');
  if (deliverables.length < 1) throw new Error('حداقل یک مورد تحویلی برای بسته تعریف کنید.');

  const basicPrice = Math.max(100000, Math.round(input.basicPrice));
  const standardPrice = Math.max(basicPrice, Math.round(input.standardPrice));
  const premiumPrice = Math.max(standardPrice, Math.round(input.premiumPrice));

  try {
    await setDoc(doc(db, 'shopPackages', pkgId), {
      sellerId: user.uid,
      sellerName: sanitizeString(profile.displayName, 80),
      sellerHeadline: sanitizeString(profile.headline || 'متخصص تاییدشده پروژه‌لینکس', 120),
      title,
      category: input.category,
      summary,
      description,
      coverImage: sanitizeString(input.coverImage, 300),
      deliverables,
      basicPrice,
      basicDays: Math.min(180, Math.max(1, Math.round(input.basicDays))),
      basicRevisions: Math.min(20, Math.max(0, Math.round(input.basicRevisions))),
      standardPrice,
      standardDays: Math.min(180, Math.max(1, Math.round(input.standardDays))),
      standardRevisions: Math.min(30, Math.max(0, Math.round(input.standardRevisions))),
      premiumPrice,
      premiumDays: Math.min(180, Math.max(1, Math.round(input.premiumDays))),
      premiumRevisions: Math.min(50, Math.max(0, Math.round(input.premiumRevisions))),
      ordersCount: 0,
      rating: 5,
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return pkgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function orderShopPackageWithEscrow(
  user: User,
  profile: UserProfile,
  pkg: ShopPackageItem,
  tier: ShopTier,
  requirements: string,
): Promise<{ orderId: string; escrowId: string }> {
  const cleanReq = sanitizeString(requirements, 2000);
  if (cleanReq.length < 5) {
    throw new Error('لطفاً توضیح کوتاهی از نیازمندی‌های سفارش (حداقل ۵ کاراکتر) بنویسید.');
  }

  const amount =
    tier === 'basic'
      ? pkg.basicPrice
      : tier === 'standard'
        ? pkg.standardPrice
        : pkg.premiumPrice;
  const deliveryDays =
    tier === 'basic'
      ? pkg.basicDays
      : tier === 'standard'
        ? pkg.standardDays
        : pkg.premiumDays;

  if (profile.walletBalance < amount) {
    throw new Error('موجودی کیف پول برای خرید این بسته کافی نیست. ابتدا کیف پول را شارژ کنید.');
  }

  const orderId = generateSafeId('ord');
  const escrowId = generateSafeId('esc');
  const txId = generateSafeId('tx');
  const platformFee = calculatePlatformFee(amount);
  const newWallet = profile.walletBalance - amount;
  const newEscrow = profile.escrowBalance + amount;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'shopOrders', orderId), {
      packageId: pkg.id,
      packageTitle: sanitizeString(pkg.title, 140),
      tier,
      buyerId: user.uid,
      buyerName: sanitizeString(profile.displayName, 80),
      sellerId: pkg.sellerId,
      sellerName: sanitizeString(pkg.sellerName, 80),
      amount,
      platformFee,
      deliveryDays,
      requirements: cleanReq,
      deliveryNote: '',
      status: 'in_escrow',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'escrowContracts', escrowId), {
      refType: 'shop_order',
      refId: orderId,
      title: sanitizeString(`سفارش شاپ: ${pkg.title}`, 160),
      payerId: user.uid,
      payerName: sanitizeString(profile.displayName, 80),
      payeeId: pkg.sellerId,
      payeeName: sanitizeString(pkg.sellerName, 80),
      amount,
      platformFee,
      status: 'funded',
      deliveryNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'shopPackages', pkg.id), {
      ordersCount: pkg.ordersCount + 1,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      walletBalance: newWallet,
      escrowBalance: newEscrow,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'escrow_lock',
      amount,
      balanceAfter: newWallet,
      description: sanitizeString(`خرید بسته شاپ با پرداخت امن: ${pkg.title}`, 240),
      refId: escrowId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void emitUserNotification({
      recipientId: pkg.sellerId,
      senderName: profile.displayName,
      category: 'project_status',
      title: `سفارش جدید شاپ: ${pkg.title}`,
      body: `${profile.displayName} سفارش بسته «${pkg.title}» را به مبلغ ${formatToman(amount)} با پرداخت امن ثبت کرد.`,
      refId: orderId,
      targetView: 'escrow',
    });
    return { orderId, escrowId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `shopOrders/${orderId}`);
  }
}

export async function deliverEscrowWork(
  escrow: EscrowContractItem,
  deliveryNote: string,
): Promise<void> {
  const cleanNote = sanitizeString(deliveryNote, 1500);
  if (cleanNote.length < 5) {
    throw new Error('لطفاً یادداشت تحویل یا لینک فایل‌های نهایی را وارد کنید.');
  }
  const path = `escrowContracts/${escrow.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'escrowContracts', escrow.id), {
      status: 'delivered',
      deliveryNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    if (escrow.refType === 'project') {
      batch.update(doc(db, 'projects', escrow.refId), {
        status: 'delivered',
        deliveryNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'shopOrders', escrow.refId), {
        status: 'delivered',
        deliveryNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    void emitUserNotification({
      recipientId: escrow.payerId,
      senderName: escrow.payeeName,
      category: 'project_status',
      title: `تحویل کار برای «${escrow.title}»`,
      body: `${escrow.payeeName} کار را تحویل داد و وضعیت پروژه به «تحویل داده شد» تغییر یافت. لطفاً بررسی و پرداخت را آزاد کنید.`,
      refId: escrow.refId,
      targetView: 'escrow',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function releaseEscrowFunds(
  user: User,
  profile: UserProfile,
  escrow: EscrowContractItem,
): Promise<void> {
  const txId = generateSafeId('tx');
  const nextEscrowBalance = Math.max(0, profile.escrowBalance - escrow.amount);
  const path = `escrowContracts/${escrow.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'escrowContracts', escrow.id), {
      status: 'released',
      updatedAt: serverTimestamp(),
    });
    if (escrow.refType === 'project') {
      batch.update(doc(db, 'projects', escrow.refId), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'shopOrders', escrow.refId), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', user.uid), {
      escrowBalance: nextEscrowBalance,
      completedProjects: profile.completedProjects + 1,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'walletTransactions', txId), {
      userId: user.uid,
      type: 'escrow_release',
      amount: escrow.amount,
      balanceAfter: profile.walletBalance,
      description: sanitizeString(`آزادسازی پرداخت امن به ${escrow.payeeName}: ${escrow.title}`, 240),
      refId: escrow.id,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void emitUserNotification({
      recipientId: escrow.payeeId,
      senderName: profile.displayName,
      category: 'project_status',
      title: `پرداخت امن «${escrow.title}» آزاد شد`,
      body: `${profile.displayName} تحویل کار را تایید کرد؛ مبلغ ${formatToman(escrow.amount)} آزاد شد و پروژه تکمیل گردید.`,
      refId: escrow.refId,
      targetView: 'escrow',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function disputeEscrow(escrow: EscrowContractItem): Promise<void> {
  const path = `escrowContracts/${escrow.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'escrowContracts', escrow.id), {
      status: 'disputed',
      updatedAt: serverTimestamp(),
    });
    if (escrow.refType === 'shop_order') {
      batch.update(doc(db, 'shopOrders', escrow.refId), {
        status: 'disputed',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    const disputePayload = {
      category: 'project_status' as const,
      title: `درخواست داوری برای «${escrow.title}» ثبت شد`,
      body: 'وضعیت قرارداد پرداخت امن به «در انتظار داوری» تغییر کرد. مدیریت پروژه‌لینکس پرونده را بررسی خواهد کرد.',
      refId: escrow.refId,
      targetView: 'escrow' as const,
    };
    void emitUserNotification({ recipientId: escrow.payeeId, ...disputePayload });
    void emitUserNotification({ recipientId: escrow.payerId, ...disputePayload });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type ShopOrderWithEscrow = ShopOrderItem;
