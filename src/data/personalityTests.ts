import type { BigFiveResult, DiscResult, DiscStyleCode, WorkStyleType } from '../types';
export {
  evaluatePersonalityProfile,
  PERSONALITY_QUESTIONS,
  type PersonalityQuestion,
} from './phase2Catalog';

// ============================================================================
// 1. Standardized Big Five (OCEAN) Assessment for Freelancers (15 Likert Items)
// ============================================================================

export type BigFiveTraitKey =
  | 'openness'
  | 'conscientiousness'
  | 'extraversion'
  | 'agreeableness'
  | 'emotionalStability';

export interface BigFiveQuestion {
  id: number;
  trait: BigFiveTraitKey;
  reverse?: boolean;
  statement: string;
}

export const LIKERT_OPTIONS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: 'کاملاً مخالفم' },
  { value: 2, label: 'مخالفم' },
  { value: 3, label: 'نظری ندارم' },
  { value: 4, label: 'موافقم' },
  { value: 5, label: 'کاملاً موافقم' },
];

export const BIG_FIVE_TRAIT_META: Record<
  BigFiveTraitKey,
  { label: string; shortLabel: string; description: string }
> = {
  openness: {
    label: 'گشودگی به تجربه و نوآوری',
    shortLabel: 'نوآوری و خلاقیت',
    description: 'اشتیاق به یادگیری ابزارهای تازه، طراحی خلاقانه و حل مسائل غیرتکراری',
  },
  conscientiousness: {
    label: 'وظیفه‌شناسی و تعهد به زمان‌بندی',
    shortLabel: 'نظم و تعهد',
    description: 'انضباط فردی در دورکاری، دقت در جزئیات و تحویل به‌موقع مایلستون‌ها',
  },
  extraversion: {
    label: 'برون‌گرایی و پویایی تعامل',
    shortLabel: 'تعامل و ارتباط',
    description: 'انرژی در جلسات هم‌فکری، ارائه شفاف گزارش و ارتباط فعال با کارفرما',
  },
  agreeableness: {
    label: 'توافق‌پذیری و همدلی حرفه‌ای',
    shortLabel: 'همکاری و همدلی',
    description: 'پذیرش سازنده بازخوردها، احترام متقابل و انعطاف در تعامل تیمی',
  },
  emotionalStability: {
    label: 'ثبات هیجانی و مدیریت فشار',
    shortLabel: 'آرامش و تاب‌آوری',
    description: 'حفظ تمرکز و کیفیت خروجی در ددلاین‌های فشرده و شرایط بحرانی پروژه',
  },
};

export const BIG_FIVE_QUESTIONS: BigFiveQuestion[] = [
  // Openness (3 items, 1 reverse)
  {
    id: 1,
    trait: 'openness',
    statement: 'در پروژه‌های فریلنسری از آزمودن فناوری‌ها، ابزارها یا سبک‌های طراحی جدید لذت می‌برم.',
  },
  {
    id: 2,
    trait: 'openness',
    statement: 'معمولاً برای مسائل پیچیده کارفرمایان چند راهکار خلاقانه و متفاوت پیشنهاد می‌دهم.',
  },
  {
    id: 3,
    trait: 'openness',
    reverse: true,
    statement: 'ترجیح می‌دهم فقط کارهای تکراری با دستورالعمل ثابت انجام دهم و وارد ایده‌های تازه نشوم.',
  },
  // Conscientiousness (3 items, 1 reverse)
  {
    id: 4,
    trait: 'conscientiousness',
    statement: 'برنامه مایلستون‌ها و چک‌لیست کارها را دقیق پیگیری می‌کنم و پیش از موعد تحویل می‌دهم.',
  },
  {
    id: 5,
    trait: 'conscientiousness',
    statement: 'حتی بدون نظارت مستقیم کارفرما در دورکاری، استاندارد کیفی و نظم روزانه خود را حفظ می‌کنم.',
  },
  {
    id: 6,
    trait: 'conscientiousness',
    reverse: true,
    statement: 'گاهی شروع کارهای اصلی را به تعویق می‌اندازم و در ساعات پایانی ددلاین فشار زیادی تحمل می‌کنم.',
  },
  // Extraversion (3 items, 1 reverse)
  {
    id: 7,
    trait: 'extraversion',
    statement: 'در جلسات آنلاین معرفی پروژه، ارائه دمو و مذاکره با کارفرما احساس راحتی و انرژی می‌کنم.',
  },
  {
    id: 8,
    trait: 'extraversion',
    statement: 'به‌صورت پیش‌قدم گزارش پیشرفت می‌دهم و ارتباط مستمر با تیم کارفرما را تقویت می‌کنم.',
  },
  {
    id: 9,
    trait: 'extraversion',
    reverse: true,
    statement: 'جلسات مکرر و تعامل کلامی طولانی با افراد جدید به‌سرعت انرژی کاری مرا کاهش می‌دهد.',
  },
  // Agreeableness (3 items, 1 reverse)
  {
    id: 10,
    trait: 'agreeableness',
    statement: 'وقتی کارفرما درخواست اصلاحیه می‌دهد، با صبوری و دیدگاه حل مسئله به بازخورد او گوش می‌دهم.',
  },
  {
    id: 11,
    trait: 'agreeableness',
    statement: 'حفظ فضای حرفه‌ای، محترمانه و برد-برد در قراردادها برایم اولویت بالایی دارد.',
  },
  {
    id: 12,
    trait: 'agreeableness',
    reverse: true,
    statement: 'در اختلاف‌نظرهای تخصصی، معمولاً به‌سختی انعطاف نشان می‌دهم و بر موضع اولیه خود پافشاری می‌کنم.',
  },
  // Emotional Stability (3 items, 1 reverse)
  {
    id: 13,
    trait: 'emotionalStability',
    statement: 'اگر باگ غیرمنتظره یا تغییر فوری نزدیک زمان تحویل رخ دهد، خونسردی و تمرکزم را حفظ می‌کنم.',
  },
  {
    id: 14,
    trait: 'emotionalStability',
    statement: 'انتقاد تخصصی نسبت به خروجی کار باعث کاهش اعتمادبه‌نفس یا واکنش هیجانی من نمی‌شود.',
  },
  {
    id: 15,
    trait: 'emotionalStability',
    reverse: true,
    statement: 'فشار ددلاین‌های هم‌زمان به‌راحتی مرا دچار اضطراب و افت کیفیت در اجرا می‌کند.',
  },
];

export function evaluateBigFive(
  answers: Record<number, 1 | 2 | 3 | 4 | 5>,
): BigFiveResult {
  const totals: Record<BigFiveTraitKey, number> = {
    openness: 0,
    conscientiousness: 0,
    extraversion: 0,
    agreeableness: 0,
    emotionalStability: 0,
  };
  const counts: Record<BigFiveTraitKey, number> = {
    openness: 0,
    conscientiousness: 0,
    extraversion: 0,
    agreeableness: 0,
    emotionalStability: 0,
  };

  for (const q of BIG_FIVE_QUESTIONS) {
    const raw = answers[q.id] ?? 3;
    const score = q.reverse ? 6 - raw : raw;
    totals[q.trait] += score;
    counts[q.trait] += 1;
  }

  const toPct = (key: BigFiveTraitKey) => {
    const c = counts[key] || 1;
    // Map range [1..5] linearly to [0..100]
    const avg = totals[key] / c;
    return Math.round(((avg - 1) / 4) * 100);
  };

  const scores: Record<BigFiveTraitKey, number> = {
    openness: toPct('openness'),
    conscientiousness: toPct('conscientiousness'),
    extraversion: toPct('extraversion'),
    agreeableness: toPct('agreeableness'),
    emotionalStability: toPct('emotionalStability'),
  };

  const sortedTraits = (Object.keys(scores) as BigFiveTraitKey[]).sort(
    (a, b) => scores[b] - scores[a],
  );
  const topKey = sortedTraits[0];
  const secondKey = sortedTraits[1];
  const dominantTrait = BIG_FIVE_TRAIT_META[topKey].label;

  const summary = `در ارزیابی استاندارد پنج عامل بزرگ (OCEAN)، شاخص‌ترین ویژگی حرفه‌ای شما «${BIG_FIVE_TRAIT_META[topKey].label}» (${scores[topKey]}٪) در کنار «${BIG_FIVE_TRAIT_META[secondKey].label}» (${scores[secondKey]}٪) است. این ترکیب نشان‌دهنده توانمندی بالا در ${
    topKey === 'conscientiousness'
      ? 'مدیریت خودکار زمان، پایبندی به مایلستون‌ها و اعتمادپذیری در پروژه‌های دورکاری'
      : topKey === 'openness'
        ? 'طراحی راهکارهای نوآورانه، یادگیری سریع و اجرای پروژه‌های خلاقانه'
        : topKey === 'agreeableness'
          ? 'تعامل سازنده با کارفرمایان، مدیریت آرام اصلاحیه‌ها و همکاری تیمی پایدار'
          : topKey === 'emotionalStability'
            ? 'حفظ کیفیت در شرایط پرفشار، حل بحران‌های فنی و پاسخ‌گویی منطقی'
            : 'ارتباط‌گیری موثر، ارائه شفاف پیشرفت و هماهنگی فعال با ذی‌نفعان پروژه'
  } است.`;

  return {
    ...scores,
    dominantTrait,
    summary,
  };
}

// ============================================================================
// 2. Standardized DISC Workplace Behavioral Assessment (8 Scenarios)
// ============================================================================

export interface DiscQuestion {
  id: number;
  scenario: string;
  options: { style: DiscStyleCode; label: string }[];
}

export const DISC_QUESTIONS: DiscQuestion[] = [
  {
    id: 1,
    scenario: 'در جلسه اول بررسی یک پروژه جدید با کارفرما، نقش طبیعی شما چیست؟',
    options: [
      { style: 'D', label: 'مستقیم سراغ هدف نهایی، ددلاین و شاخص موفقیت کسب‌وکار می‌روم.' },
      { style: 'I', label: 'فضای صمیمی می‌سازم، ایده‌های هیجان‌انگیز مطرح می‌کنم و اشتیاق ایجاد می‌کنم.' },
      { style: 'S', label: 'با آرامش گوش می‌دهم، دغدغه‌های تیم را می‌سنجم و روند مطمئنی پیشنهاد می‌کنم.' },
      { style: 'C', label: 'نیازمندی‌ها، محدودیت‌های فنی و معیارهای پذیرش خروجی را دقیق مکتوب می‌کنم.' },
    ],
  },
  {
    id: 2,
    scenario: 'وقتی پروژه در نیمه‌راه با تغییر ناگهانی کارفرما مواجه می‌شود چه می‌کنید؟',
    options: [
      { style: 'D', label: 'سریع تصمیم می‌گیرم، تاثیر روی زمان/بودجه را صریح اعلام می‌کنم و مسیر را می‌بندم.' },
      { style: 'I', label: 'در یک تماس کوتاه کارفرما را همراه می‌کنم و روی نسخه بهینه جدید توافق می‌سازم.' },
      { style: 'S', label: 'تلاش می‌کنم با کمترین تنش، تغییرات را به شکل تدریجی و پایدار در برنامه جا بدهم.' },
      { style: 'C', label: 'ابتدا پیامدهای فنی تغییر را تحلیل می‌کنم و اصلاحیه مستند و دقیق ارائه می‌دهم.' },
    ],
  },
  {
    id: 3,
    scenario: 'کدام ویژگی در همکاری با کارفرما بیشترین رضایت را برای شما ایجاد می‌کند؟',
    options: [
      { style: 'D', label: 'آزادی عمل در تصمیم‌گیری و تمرکز صرف بر نتیجه نهایی قابل اندازه‌گیری' },
      { style: 'I', label: 'تعامل پویا، قدردانی از خلاقیت و همکاری در برندهای پرانرژی' },
      { style: 'S', label: 'روابط پایدار بلندمدت، احترام متقابل و برنامه کاری بدون تنش' },
      { style: 'C', label: 'بریف شفاف، استاندارد کیفی مشخص و فرصت کافی برای اجرای بی‌نقص' },
    ],
  },
  {
    id: 4,
    scenario: 'سبک غالب شما در ارائه گزارش پیشرفت به کارفرما چگونه است؟',
    options: [
      { style: 'D', label: 'خلاصه، تیتر وار و متمرکز بر درصد پیشرفت و موانع پیش‌رو' },
      { style: 'I', label: 'همراه با دمو، توضیح داستانی مزایا و ایجاد حس اطمینان و انگیزه' },
      { style: 'S', label: 'منظم، دوره‌ای و آرام با اطمینان دادن از ثبات روند اجرا' },
      { style: 'C', label: 'گزارش مستند شامل جزئیات فنی، لینک تست‌ها و چک‌لیست تکمیل‌شده' },
    ],
  },
  {
    id: 5,
    scenario: 'بزرگ‌ترین مزیت رقابتی شما نسبت به سایر فریلنسرها کدام است؟',
    options: [
      { style: 'D', label: 'سرعت تصمیم‌گیری، قاطعیت در اجرا و تحویل پروژه‌های چالشی' },
      { style: 'I', label: 'ارتباط عالی با مشتری، ایده‌پردازی جذاب و ارائه حرفه‌ای' },
      { style: 'S', label: 'پشتیبانی وفادارانه، صبوری در اصلاحات و همکاری طولانی‌مدت بدون حاشیه' },
      { style: 'C', label: 'دقت وسواس‌گونه در کیفیت، کمترین خطا و پایبندی به استاندارد مهندسی' },
    ],
  },
  {
    id: 6,
    scenario: 'اگر در یک تیم چندنفره فریلنسری کار کنید، معمولاً چه نقشی می‌گیرید؟',
    options: [
      { style: 'D', label: 'هدایت‌کننده مسیر، تعیین اولویت‌ها و تضمین رسیدن به ددلاین' },
      { style: 'I', label: 'رابط تیم با کارفرما و ایجاد هماهنگی و انگیزه بین اعضا' },
      { style: 'S', label: 'ستون پایدار تیم که وظایف را پیوسته و قابل اتکا به سرانجام می‌رساند' },
      { style: 'C', label: 'مسئول بازبینی کیفیت، ساختار فنی و مستندسازی استانداردها' },
    ],
  },
  {
    id: 7,
    scenario: 'وقتی بازخورد انتقادی از کارفرما دریافت می‌کنید، اولین واکنش ذهنی شما چیست؟',
    options: [
      { style: 'D', label: 'ببینم سریع‌ترین راه اصلاح برای رسیدن به نتیجه مطلوب چیست.' },
      { style: 'I', label: 'با گفتگوی سازنده مطمئن شوم حس و رضایت کارفرما کاملاً حفظ شود.' },
      { style: 'S', label: 'با آرامش نکته را بپذیرم و بدون ایجاد تنش اصلاح را انجام دهم.' },
      { style: 'C', label: 'بررسی دقیق کنم آیا نقد با استاندارد فنی و مشخصات قرارداد منطبق است.' },
    ],
  },
  {
    id: 8,
    scenario: 'در انتخاب یک پروژه جدید در پروژه‌لینکس، کدام مورد شما را سریع‌تر جذب می‌کند؟',
    options: [
      { style: 'D', label: 'پروژه بزرگ و اثرگذار با چالش تجاری جدی و بودجه مناسب' },
      { style: 'I', label: 'پروژه خلاقانه با تیم پرانرژی و امکان دیده شدن نمونه‌کار' },
      { style: 'S', label: 'همکاری مستمر و منظم با یک کارفرمای خوش‌حساب و قابل اعتماد' },
      { style: 'C', label: 'پروژه تخصصی با شرح کار دقیق، معیارهای روشن و نیاز به مهارت عمیق' },
    ],
  },
];

const DISC_PROFILES: Record<
  DiscStyleCode,
  { title: string; guide: string; workStyle: WorkStyleType }
> = {
  D: {
    title: 'تیپ D — نتیجه‌گرا، قاطع و راهبر اجرا',
    workStyle: 'executor',
    guide:
      'برای بهترین نتیجه با این فریلنسر، هدف نهایی، شاخص موفقیت و ددلاین را شفاف و مختصر بیان کنید و در روش اجرای جزئیات به او اختیار عمل بدهید.',
  },
  I: {
    title: 'تیپ I — ارتباط‌محور، خلاق و الهام‌بخش',
    workStyle: 'creative',
    guide:
      'این فریلنسر در جلسات هم‌فکری کوتاه، بازخوردهای تشویقی و پروژه‌هایی که فرصت نوآوری و تعامل زنده دارند بهترین خروجی را ارائه می‌دهد.',
  },
  S: {
    title: 'تیپ S — پایدار، صبور و پشتیبان قابل اعتماد',
    workStyle: 'collaborative',
    guide:
      'برنامه‌ریزی منظم، احترام متقابل و اعلام به‌موقع تغییرات باعث می‌شود این فریلنسر یکی از پایدارترین و خوش‌قول‌ترین همکاران بلندمدت شما باشد.',
  },
  C: {
    title: 'تیپ C — تحلیل‌گر، دقیق و استانداردگرا',
    workStyle: 'analytical',
    guide:
      'ارائه بریف مکتوب، معیارهای پذیرش روشن و زمان کافی برای بررسی فنی باعث می‌شود این فریلنسر خروجی کاملاً دقیق، مستند و کم‌خطا تحویل دهد.',
  },
};

export function evaluateDisc(answers: Record<number, DiscStyleCode>): DiscResult {
  const counts: Record<DiscStyleCode, number> = { D: 0, I: 0, S: 0, C: 0 };
  const total = DISC_QUESTIONS.length || 1;

  for (const q of DISC_QUESTIONS) {
    const pick = answers[q.id];
    if (pick && pick in counts) {
      counts[pick] += 1;
    }
  }

  const ordered = (['D', 'I', 'S', 'C'] as DiscStyleCode[]).sort(
    (a, b) => counts[b] - counts[a],
  );
  const primaryStyle = ordered[0];
  const secondaryStyle = ordered[1];
  const meta = DISC_PROFILES[primaryStyle];

  return {
    primaryStyle,
    secondaryStyle,
    title: `${meta.title} (گرایش ثانویه ${secondaryStyle})`,
    d: Math.round((counts.D / total) * 100),
    i: Math.round((counts.I / total) * 100),
    s: Math.round((counts.S / total) * 100),
    c: Math.round((counts.C / total) * 100),
    communicationGuide: meta.guide,
  };
}

/**
 * Fallback base MBTI shell used only if a user completes Big Five or DISC before taking MBTI.
 */
export function buildDefaultMbtiShell(workStyle: WorkStyleType = 'analytical') {
  return {
    mbtiType: 'INTJ',
    mbtiTitle: 'ارزیابی مقدماتی (آزمون MBTI تکمیل نشده)',
    workStyle,
    extraversion: 50,
    intuition: 50,
    thinking: 50,
    judging: 50,
    strengths: ['تعهد حرفه‌ای به تحویل پروژه', 'رویکرد ساختارمند در همکاری'],
    idealRoles: ['متخصص پروژه‌ای در پروژه‌لینکس'],
    summary:
      'این فریلنسر ارزیابی استاندارد رفتار کاری را ثبت کرده است. برای نمایش کامل چهار محور MBTI می‌توانید آزمون ۱۲ سوالی MBTI را نیز تکمیل کنید.',
  };
}
