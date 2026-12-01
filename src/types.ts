import type { Timestamp } from 'firebase/firestore';

export type CategoryId =
  | 'web-dev'
  | 'design'
  | 'content'
  | 'marketing'
  | 'engineering'
  | 'admin';

export type ProjectStatus =
  | 'open'
  | 'in_progress'
  | 'delivered'
  | 'completed'
  | 'cancelled';

export type ProposalStatus = 'pending' | 'accepted' | 'rejected';

export type ShopTier = 'basic' | 'standard' | 'premium';

export type ShopOrderStatus = 'in_escrow' | 'delivered' | 'completed' | 'disputed' | 'refunded';

export type EscrowStatus = 'funded' | 'delivered' | 'released' | 'disputed' | 'refunded';

export type WalletTxType = 'deposit' | 'escrow_lock' | 'escrow_release' | 'refund';

export type ThreadPhase = 'pre_award' | 'active_work';

export type MilestoneStatus =
  | 'planned'
  | 'funded'
  | 'in_progress'
  | 'delivered'
  | 'released';

export type ReviewRefType = 'project' | 'shop_order';

export type ArticleCategory = 'news' | 'tutorial' | 'success_story';

export type ArticleStatus = 'draft' | 'published';

export type SavedItemType = 'project' | 'shop_package';

export type AppView = 'home' | 'projects' | 'shop' | 'articles' | 'escrow' | 'workspace' | 'admin';

export type UserSystemRole = 'user' | 'admin';

export type IdentityVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type ShahkarProviderMode = 'mock_shahkar' | 'live_shahkar';

export type AccountRole = 'freelancer' | 'employer' | 'both';

export type AvailabilityStatus = 'full_time' | 'part_time' | 'project_based' | 'unavailable';

export type EmployerEntityType = 'individual' | 'company';

export type TeamSize = '1' | '2_10' | '11_50' | '50_plus';

export type ReviewTargetRole = 'freelancer' | 'employer';

export type ResumeTemplateStyle = 'classic' | 'modern' | 'minimal';

export type WorkStyleType = 'analytical' | 'creative' | 'collaborative' | 'executor';

export type PersonalityTestId = 'mbti' | 'big_five' | 'disc';

export type DiscStyleCode = 'D' | 'I' | 'S' | 'C';

export type AdPlacement = 'home_banner' | 'projects_sidebar' | 'shop_banner';

export type AdCampaignStatus = 'pending_review' | 'active' | 'paused' | 'rejected';

export type InterviewRoomStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';

export type NotificationCategory =
  | 'project_status'
  | 'conference_message'
  | 'admin_announcement';

export type AnnouncementPriority = 'info' | 'important' | 'warning';

export type AnnouncementAudience = 'all' | 'freelancers' | 'employers';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  headline: string;
  bio: string;
  skills: string[];
  walletBalance: number;
  escrowBalance: number;
  completedProjects: number;
  rating: number;
  identityStatus?: IdentityVerificationStatus;
  identityTrackingCode?: string;
  maskedMobile?: string;
  maskedNationalId?: string;
  identityVerifiedAt?: Timestamp | null;
  role?: UserSystemRole;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicProfileItem {
  uid: string;
  displayName: string;
  headline: string;
  skills: string[];
  completedProjects: number;
  rating: number;
  identityStatus?: IdentityVerificationStatus;
  accountRole?: AccountRole;
  primaryCategory?: CategoryId;
  city?: string;
  experienceYears?: number;
  hourlyRate?: number;
  availability?: AvailabilityStatus;
  portfolioUrl?: string;
  entityType?: EmployerEntityType;
  companyName?: string;
  companyIndustry?: string;
  teamSize?: TeamSize;
  companyWebsite?: string;
  updatedAt?: Timestamp | null;
}

export interface IdentityVerificationItem {
  id: string;
  userId: string;
  trackingCode: string;
  maskedMobile: string;
  maskedNationalId: string;
  nationalIdHash: string;
  operatorName: string;
  providerMode: ShahkarProviderMode;
  status: 'verified' | 'rejected';
  responseCode: string;
  responseMessage: string;
  createdAt?: Timestamp | null;
}

export interface ProjectItem {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  category: CategoryId;
  description: string;
  budgetMin: number;
  budgetMax: number;
  deadlineDays: number;
  skills: string[];
  status: ProjectStatus;
  proposalsCount: number;
  selectedFreelancerId: string;
  selectedFreelancerName: string;
  agreedAmount: number;
  deliveryNote: string;
  isPublic: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface ProposalItem {
  id: string;
  projectId: string;
  clientId: string;
  freelancerId: string;
  freelancerName: string;
  freelancerHeadline: string;
  amount: number;
  deliveryDays: number;
  coverLetter: string;
  status: ProposalStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ShopPackageItem {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerHeadline: string;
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
  ordersCount: number;
  rating: number;
  isPublished: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface ShopOrderItem {
  id: string;
  packageId: string;
  packageTitle: string;
  tier: ShopTier;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  amount: number;
  platformFee: number;
  deliveryDays: number;
  requirements: string;
  deliveryNote: string;
  status: ShopOrderStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EscrowContractItem {
  id: string;
  refType: 'project' | 'shop_order';
  refId: string;
  title: string;
  payerId: string;
  payerName: string;
  payeeId: string;
  payeeName: string;
  amount: number;
  platformFee: number;
  status: EscrowStatus;
  deliveryNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WalletTransactionItem {
  id: string;
  userId: string;
  type: WalletTxType;
  amount: number;
  balanceAfter: number;
  description: string;
  refId: string;
  createdAt?: Timestamp | null;
}

export interface ProjectThreadItem {
  id: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  freelancerId: string;
  freelancerName: string;
  phase: ThreadPhase;
  lastMessageText: string;
  lastSenderId: string;
  messagesCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ThreadMessageItem {
  id: string;
  threadId: string;
  projectId: string;
  clientId: string;
  freelancerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'freelancer';
  body: string;
  createdAt?: Timestamp | null;
}

export interface ProjectMilestoneItem {
  id: string;
  projectId: string;
  clientId: string;
  freelancerId: string;
  title: string;
  description: string;
  amount: number;
  dueDays: number;
  progress: number;
  status: MilestoneStatus;
  escrowId: string;
  deliveryNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReviewItem {
  id: string;
  refType: ReviewRefType;
  refId: string;
  refTitle: string;
  packageId: string;
  freelancerId: string;
  freelancerName: string;
  reviewerId: string;
  reviewerName: string;
  qualityRating: number;
  communicationRating: number;
  professionalismRating: number;
  overallRating: number;
  comment: string;
  isPublic: boolean;
  targetRole?: ReviewTargetRole;
  createdAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface ArticleItem {
  id: string;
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
  authorId: string;
  authorName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface SavedItem {
  id: string;
  userId: string;
  itemType: SavedItemType;
  itemId: string;
  title: string;
  category: CategoryId;
  ownerName: string;
  priceMin: number;
  priceMax: number;
  coverImage: string;
  createdAt?: Timestamp | null;
}

export interface ResumeExperience {
  role: string;
  company: string;
  period: string;
  summary: string;
}

export interface ResumeEducation {
  degree: string;
  field: string;
  institution: string;
  year: string;
}

export interface ResumeCertification {
  title: string;
  issuer: string;
  year: string;
}

export interface ResumeItem {
  id: string;
  userId: string;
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
  updatedAt?: Timestamp | null;
}

export interface BigFiveResult {
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  emotionalStability: number;
  dominantTrait: string;
  summary: string;
}

export interface DiscResult {
  primaryStyle: DiscStyleCode;
  secondaryStyle: DiscStyleCode;
  title: string;
  d: number;
  i: number;
  s: number;
  c: number;
  communicationGuide: string;
}

export interface PersonalityResultItem {
  id: string;
  userId: string;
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
  completedAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MondayDealItem {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  category: CategoryId;
  description: string;
  originalPrice: number;
  discountPercent: number;
  dealPrice: number;
  deliveryDays: number;
  quotaLimit: number;
  claimedCount: number;
  isPublished: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface AdCampaignItem {
  id: string;
  ownerId: string;
  ownerName: string;
  brandName: string;
  title: string;
  description: string;
  targetUrl: string;
  ctaLabel: string;
  placement: AdPlacement;
  budgetToman: number;
  durationDays: number;
  status: AdCampaignStatus;
  clicksCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isLocalPreview?: boolean;
}

export interface InterviewRoomItem {
  id: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  freelancerId: string;
  freelancerName: string;
  roomSlug: string;
  scheduledAtText: string;
  durationMinutes: number;
  agenda: string;
  notes: string;
  status: InterviewRoomStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InterviewMessageItem {
  id: string;
  roomId: string;
  clientId: string;
  freelancerId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt?: Timestamp | null;
}

export interface UserNotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  category: NotificationCategory;
  title: string;
  body: string;
  refId: string;
  targetView: 'projects' | 'workspace' | 'escrow' | 'admin' | 'home';
  targetTab: string;
  isRead: boolean;
  createdAt?: Timestamp | null;
}

export interface AdminAnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementAudience;
  authorId: string;
  authorName: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ConsultationRequestItem {
  id: string;
  userId: string;
  fullName: string;
  contactPhone: string;
  category: CategoryId;
  budgetRange: string;
  notes: string;
  status: 'pending' | 'contacted' | 'scheduled';
  createdAt?: Timestamp | null;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'web-dev',
    label: 'برنامه‌نویسی و توسعه وب',
    shortLabel: 'برنامه‌نویسی',
    description: 'وب‌سایت فروشگاهی، اپلیکیشن React، بک‌اند و وردپرس تخصصی',
  },
  {
    id: 'design',
    label: 'طراحی گرافیک و UI/UX',
    shortLabel: 'طراحی و گرافیک',
    description: 'طراحی رابط کاربری، هویت بصری برند، لوگو و سیستم طراحی',
  },
  {
    id: 'content',
    label: 'تولید محتوا و ترجمه',
    shortLabel: 'محتوا و ترجمه',
    description: 'مقاله تخصصی سئو، کپی‌رایتینگ فروش، ترجمه فنی و ویراستاری',
  },
  {
    id: 'marketing',
    label: 'دیجیتال مارکتینگ و سئو',
    shortLabel: 'مارکتینگ و سئو',
    description: 'سئو تکنیکال، کمپین‌های تبلیغاتی، استراتژی رشد و شبکه‌های اجتماعی',
  },
  {
    id: 'engineering',
    label: 'مهندسی و معماری',
    shortLabel: 'مهندسی و معماری',
    description: 'مدل‌سازی سه‌بعدی، نقشه‌کشی صنعتی، معماری داخلی و شبیه‌سازی',
  },
  {
    id: 'admin',
    label: 'امور اداری و پشتیبانی',
    shortLabel: 'اداری و پشتیبانی',
    description: 'ورود اطلاعات، تحقیق بازار، پشتیبانی مشتریان و مستندسازی',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>,
);

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  open: 'باز برای پیشنهاد',
  in_progress: 'در حال اجرا (پرداخت امن)',
  delivered: 'تحویل داده‌شده — در انتظار تایید',
  completed: 'تکمیل و تسویه‌شده',
  cancelled: 'لغوشده',
};

export const ORDER_STATUS_LABELS: Record<ShopOrderStatus, string> = {
  in_escrow: 'در حال انجام (پرداخت امن)',
  delivered: 'تحویل داده‌شده — در انتظار تایید',
  completed: 'تکمیل و آزادسازی وجه',
  disputed: 'در حال بررسی داوری',
  refunded: 'بازگشت وجه به خریدار',
};

export const ESCROW_STATUS_LABELS: Record<EscrowStatus, string> = {
  funded: 'بلوکه‌شده در پرداخت امن',
  delivered: 'تحویل‌شده توسط مجری',
  released: 'آزادشده و تسویه نهایی',
  disputed: 'در حال بررسی داوری',
  refunded: 'بازگشت‌داده‌شده',
};

export const TIER_LABELS: Record<ShopTier, string> = {
  basic: 'بسته پایه',
  standard: 'بسته استاندارد',
  premium: 'بسته ویژه',
};

export const TX_TYPE_LABELS: Record<WalletTxType, string> = {
  deposit: 'شارژ کیف پول',
  escrow_lock: 'گروگذاری در پرداخت امن',
  escrow_release: 'آزادسازی پرداخت امن',
  refund: 'بازگشت وجه',
};

export const THREAD_PHASE_LABELS: Record<ThreadPhase, string> = {
  pre_award: 'گفتگوی پیش از قرارداد',
  active_work: 'اتاق کار پروژه فعال',
};

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  planned: 'برنامه‌ریزی‌شده (پیش از گروگذاری)',
  funded: 'گروگذاری‌شده در پرداخت امن',
  in_progress: 'در حال اجرا (پرداخت امن فعال)',
  delivered: 'تحویل داده‌شده — در انتظار آزادسازی',
  released: 'آزادشده و تسویه نهایی',
};

export const REVIEW_CRITERIA = [
  {
    key: 'qualityRating' as const,
    label: 'کیفیت انجام کار',
    description: 'دقت فنی، تطابق خروجی با نیازمندی‌ها و استاندارد اجرا',
  },
  {
    key: 'communicationRating' as const,
    label: 'ارتباط و پاسخ‌گویی',
    description: 'سرعت پاسخ‌دهی، شفافیت در هماهنگی و درک دقیق نیازها',
  },
  {
    key: 'professionalismRating' as const,
    label: 'حرفه‌ای‌گری و تعهد',
    description: 'خوش‌قولی در زمان تحویل، رفتار حرفه‌ای و مسئولیت‌پذیری',
  },
];

export const EMPLOYER_REVIEW_CRITERIA = [
  {
    key: 'qualityRating' as const,
    label: 'شفافیت نیازمندی‌ها و تعریف پروژه',
    description: 'وضوح شرح کار، مستندات دقیق و عدم تغییر ناگهانی محدوده پروژه',
  },
  {
    key: 'communicationRating' as const,
    label: 'تعامل، پاسخ‌گویی و هماهنگی',
    description: 'دسترس‌پذیری به‌موقع، بازخورد سازنده و همکاری محترمانه در طول اجرا',
  },
  {
    key: 'professionalismRating' as const,
    label: 'خوش‌حسابی و سرعت تایید پرداخت امن',
    description: 'گروگذاری به‌موقع، پایبندی به توافق و آزادسازی سریع وجه پس از تحویل',
  },
];

export const ACCOUNT_ROLE_LABELS: Record<AccountRole, string> = {
  freelancer: 'فریلنسر و متخصص',
  employer: 'کارفرما و کسب‌وکار',
  both: 'فریلنسر و کارفرما (هر دو نقش)',
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  full_time: 'آماده همکاری تمام‌وقت',
  part_time: 'آماده همکاری پاره‌وقت',
  project_based: 'فقط پروژه‌ای',
  unavailable: 'تکمیل ظرفیت موقت',
};

export const ENTITY_TYPE_LABELS: Record<EmployerEntityType, string> = {
  individual: 'شخص حقیقی',
  company: 'شرکت / سازمان حقوقی',
};

export const TEAM_SIZE_LABELS: Record<TeamSize, string> = {
  '1': 'کسب‌وکار تک‌نفره',
  '2_10': 'تیم ۲ تا ۱۰ نفر',
  '11_50': 'شرکت ۱۱ تا ۵۰ نفر',
  '50_plus': 'سازمان بیش از ۵۰ نفر',
};

export const ARTICLE_CATEGORY_LABELS: Record<ArticleCategory, string> = {
  news: 'اخبار پلتفرم',
  tutorial: 'آموزش و راهنما',
  success_story: 'داستان موفقیت',
};

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: 'پیش‌نویس',
  published: 'منتشرشده',
};

export const IDENTITY_STATUS_LABELS: Record<IdentityVerificationStatus, string> = {
  unverified: 'احراز هویت نشده',
  pending: 'در حال بررسی',
  verified: 'تاییدشده توسط شاهکار',
  rejected: 'عدم تطابق مالکیت (رد شده)',
};

export const RESUME_TEMPLATE_LABELS: Record<ResumeTemplateStyle, string> = {
  classic: 'کلاسیک استاندارد (الهام از پونیشا)',
  modern: 'مدرن فنی دو‌ستونه',
  minimal: 'مینیمال ادیتوریال',
};

export const WORK_STYLE_LABELS: Record<WorkStyleType, string> = {
  analytical: 'تحلیل‌گر و معمار سیستم',
  creative: 'خلاق و ایده‌پرداز محصول',
  collaborative: 'تیم‌محور و راهبر ارتباطی',
  executor: 'اجراگرا، دقیق و متعهد به زمان‌بندی',
};

export const DISC_STYLE_LABELS: Record<DiscStyleCode, string> = {
  D: 'نتیجه‌گرا و قاطع (Dominance)',
  I: 'ارتباط‌محور و الهام‌بخش (Influence)',
  S: 'پایدار، صبور و پشتیبان (Steadiness)',
  C: 'دقیق، تحلیل‌گر و استانداردگرا (Conscientiousness)',
};

export const AD_PLACEMENT_LABELS: Record<AdPlacement, string> = {
  home_banner: 'جایگاه ویژه صفحه اصلی',
  projects_sidebar: 'جایگاه کنار فهرست پروژه‌ها',
  shop_banner: 'جایگاه ویژه پروژه‌لینکس شاپ',
};

export const AD_STATUS_LABELS: Record<AdCampaignStatus, string> = {
  pending_review: 'در انتظار تایید مدیریت',
  active: 'فعال و در حال نمایش',
  paused: 'متوقف‌شده',
  rejected: 'رد شده',
};

export const INTERVIEW_STATUS_LABELS: Record<InterviewRoomStatus, string> = {
  scheduled: 'زمان‌بندی‌شده',
  live: 'در حال برگزاری',
  completed: 'برگزار شده',
  cancelled: 'لغو شده',
};

export const CONSULTATION_STATUS_LABELS: Record<'pending' | 'contacted' | 'scheduled', string> = {
  pending: 'در انتظار تماس',
  contacted: 'تماس گرفته شد',
  scheduled: 'جلسه مشاوره تنظیم شد',
};

export const USER_SYSTEM_ROLE_LABELS: Record<UserSystemRole, string> = {
  user: 'کاربر عادی',
  admin: 'مدیر کل سامانه (Admin)',
};

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  project_status: 'تغییر وضعیت پروژه',
  conference_message: 'پیام اتاق کنفرانس',
  admin_announcement: 'اطلاعیه مدیریت',
};

export const ANNOUNCEMENT_PRIORITY_LABELS: Record<AnnouncementPriority, string> = {
  info: 'اطلاع‌رسانی عمومی',
  important: 'مهم و فوری',
  warning: 'هشدار و نگهداری سامانه',
};

export const ANNOUNCEMENT_AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'همه کاربران سامانه',
  freelancers: 'فریلنسرها و متخصصان',
  employers: 'کارفرمایان و کسب‌وکارها',
};

export const ADMIN_EMAIL = 'selki.ir@gmail.com';
export const PLATFORM_FEE_RATE = 0.05;
