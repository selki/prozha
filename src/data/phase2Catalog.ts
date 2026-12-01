import type {
  AdCampaignItem,
  MondayDealItem,
  WorkStyleType,
} from '../types';

export const SEED_MONDAY_DEALS: Omit<MondayDealItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'seed_monday_landing_audit',
    sellerId: 'seed_freelancer_1',
    sellerName: 'مهندس آرمان رضایی',
    title: 'طراحی صفحه فرود فروشگاهی (Landing Page) + بهینه‌سازی سرعت',
    category: 'web-dev',
    description:
      'طراحی و پیاده‌سازی صفحه فرود واکنش‌گرا با React یا وردپرس المنتور، اتصال فرم سرنخ و نمره سرعت بالای ۹۰ در موبایل، ویژه دوشنبه‌بازار پروژه‌لینکس.',
    originalPrice: 6800000,
    discountPercent: 35,
    dealPrice: 4420000,
    deliveryDays: 4,
    quotaLimit: 8,
    claimedCount: 3,
    isPublished: true,
    isLocalPreview: true,
  },
  {
    id: 'seed_monday_logo_brand',
    sellerId: 'seed_freelancer_2',
    sellerName: 'سارا موسوی',
    title: 'پکیج طراحی لوگوتایپ اختصاصی + کارت ویزیت و پالت رنگ برند',
    category: 'design',
    description:
      'ارائه ۲ اتود اولیه اختصاصی، اصلاحات تا تایید نهایی، تحویل فایل لایه‌باز وکتور و راهنمای کاربرد رنگ و تایپوگرافی برند با تخفیف ۴۰ درصدی دوشنبه.',
    originalPrice: 4500000,
    discountPercent: 40,
    dealPrice: 2700000,
    deliveryDays: 5,
    quotaLimit: 10,
    claimedCount: 6,
    isPublished: true,
    isLocalPreview: true,
  },
  {
    id: 'seed_monday_seo_pack',
    sellerId: 'seed_freelancer_3',
    sellerName: 'کیانوش فرهادی',
    title: 'آنالیز کامل سئو تکنیکال + نقشه کلمات کلیدی ۱۰ صفحه‌ای',
    category: 'marketing',
    description:
      'بررسی کامل سرچ کنسول، خطاهای ایندکس، ساختار لینک‌سازی داخلی و ارائه فایل اکسل استراتژی محتوا برای رشد ارگانیک ۳ ماهه کسب‌وکار.',
    originalPrice: 3900000,
    discountPercent: 30,
    dealPrice: 2730000,
    deliveryDays: 3,
    quotaLimit: 12,
    claimedCount: 5,
    isPublished: true,
    isLocalPreview: true,
  },
  {
    id: 'seed_monday_content_pack',
    sellerId: 'seed_freelancer_4',
    sellerName: 'نیلوفر شریفی',
    title: 'بسته ۶ مقاله سئوشده تخصصی (۱۰۰۰ کلمه‌ای) با تصویرسازی اختصاصی',
    category: 'content',
    description:
      'نگارش ۶ مقاله کاملاً یونیک و تحقیق‌شده مطابق استانداردهای سئو فارسی با چیدمان هدینگ‌ها، متادیسکریپشن و جدول مقایسه برای وبلاگ شما.',
    originalPrice: 2400000,
    discountPercent: 25,
    dealPrice: 1800000,
    deliveryDays: 4,
    quotaLimit: 15,
    claimedCount: 9,
    isPublished: true,
    isLocalPreview: true,
  },
];

export const SEED_AD_CAMPAIGNS: Omit<AdCampaignItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'seed_ad_cloud_server',
    ownerId: 'seed_sponsor_1',
    ownerName: 'تیم بازاریابی ابرپارس',
    brandName: 'ابرپارس کلود',
    title: 'سرور ابری ایران و اروپا با ۵۰٪ اعتبار هدیه برای توسعه‌دهندگان پروژه‌لینکس',
    description:
      'زیرساخت پرسرعت NVMe با گواهی SSL رایگان و بکاپ خودکار روزانه برای تحویل پروژه‌های وب و اپلیکیشن مشتریان.',
    targetUrl: 'https://prozhalinx.ir',
    ctaLabel: 'مشاهده پیشنهاد ابری',
    placement: 'home_banner',
    budgetToman: 4500000,
    durationDays: 30,
    status: 'active',
    clicksCount: 142,
    isLocalPreview: true,
  },
  {
    id: 'seed_ad_accounting_saas',
    ownerId: 'seed_sponsor_2',
    ownerName: 'واحد رشد حساب‌یار',
    brandName: 'حساب‌یار ابری',
    title: 'صدور فاکتور رسمی و مدیریت مالی فریلنسرها و آژانس‌های دیجیتال',
    description:
      'گزارش سود و زیان پروژه‌ها، یادآور سررسید اقساط و ثبت هزینه‌های تیم را در کمتر از ۵ دقیقه یکپارچه کنید.',
    targetUrl: 'https://prozhalinx.ir',
    ctaLabel: 'شروع رایگان ۱۴ روزه',
    placement: 'home_banner',
    budgetToman: 3200000,
    durationDays: 14,
    status: 'active',
    clicksCount: 98,
    isLocalPreview: true,
  },
];

export interface PersonalityQuestion {
  id: number;
  axis: 'EI' | 'SN' | 'TF' | 'JP';
  prompt: string;
  optionA: { label: string; pole: 'E' | 'N' | 'T' | 'J' };
  optionB: { label: string; pole: 'I' | 'S' | 'F' | 'P' };
}

export const PERSONALITY_QUESTIONS: PersonalityQuestion[] = [
  {
    id: 1,
    axis: 'EI',
    prompt: 'در شروع یک پروژه جدید، کدام روش همکاری انرژی بیشتری به شما می‌دهد؟',
    optionA: { label: 'جلسه هم‌فکری زنده و گفتگوی سریع با کارفرما و اعضای تیم', pole: 'E' },
    optionB: { label: 'مطالعه دقیق مستندات پروژه در سکوت و ارسال جمع‌بندی مکتوب', pole: 'I' },
  },
  {
    id: 2,
    axis: 'EI',
    prompt: 'هنگام برخورد با یک چالش فنی یا طراحی غیرمنتظره چه می‌کنید؟',
    optionA: { label: 'بلافاصله با همکاران یا کارفرما مشورت می‌کنم و ایده‌ها را بلند بررسی می‌کنم', pole: 'E' },
    optionB: { label: 'ابتدا به‌تنهایی تحلیل و جستجو می‌کنم و سپس راه‌حل پخته ارائه می‌دهم', pole: 'I' },
  },
  {
    id: 3,
    axis: 'EI',
    prompt: 'در فضای فریلنسری، کدام سبک ارتباط با کارفرما را ترجیح می‌دهید؟',
    optionA: { label: 'جلسات منظم هفتگی و تعامل نزدیک با تیم کارفرما', pole: 'E' },
    optionB: { label: 'گزارش پیشرفت منظم متنی در میز کار و تمرکز عمیق روی اجرا', pole: 'I' },
  },
  {
    id: 4,
    axis: 'SN',
    prompt: 'وقتی بریف یک پروژه را می‌خوانید، بیشتر به چه چیزی توجه می‌کنید؟',
    optionA: { label: 'تصویر کلان کسب‌وکار، ایده‌های نوآورانه و آینده محصول', pole: 'N' },
    optionB: { label: 'جزئیات مشخص، چک‌لیست خروجی‌ها و نمونه‌های واقعی قابل اندازه‌گیری', pole: 'S' },
  },
  {
    id: 5,
    axis: 'SN',
    prompt: 'کدام نوع پروژه‌ها برای شما جذاب‌تر است؟',
    optionA: { label: 'خلق مفاهیم تازه، طراحی معماری جدید یا حل مسائل باز و بدون الگوی ثابت', pole: 'N' },
    optionB: { label: 'بهینه‌سازی دقیق، اجرای استاندارد و تحویل بی‌نقص مطابق مشخصات', pole: 'S' },
  },
  {
    id: 6,
    axis: 'SN',
    prompt: 'هنگام یادگیری یک مهارت جدید در حوزه کاری‌تان چگونه پیش می‌روید؟',
    optionA: { label: 'ابتدا فلسفه، مفاهیم پایه و ارتباط اجزا با هم را درک می‌کنم', pole: 'N' },
    optionB: { label: 'سریع سراغ مثال‌های عملی، پروژه‌های واقعی و تمرین گام‌به‌گام می‌روم', pole: 'S' },
  },
  {
    id: 7,
    axis: 'TF',
    prompt: 'اگر کارفرما درخواستی بدهد که از نظر فنی بهینه نیست، واکنش اصلی شما چیست؟',
    optionA: { label: 'با داده‌ها، مقایسه منطقی و تحلیل هزینه-فایده بهترین گزینه را پیشنهاد می‌دهم', pole: 'T' },
    optionB: { label: 'ابتدا دغدغه و هدف او را درک می‌کنم و با لحنی همدلانه گزینه بهتر را هم‌راستا می‌سازم', pole: 'F' },
  },
  {
    id: 8,
    axis: 'TF',
    prompt: 'در انتخاب بین دو پروژه با بودجه مشابه، معیار تعیین‌کننده شما چیست؟',
    optionA: { label: 'شفافیت ساختار فنی، منطقی بودن زمان‌بندی و چالش مهندسی/تحلیلی', pole: 'T' },
    optionB: { label: 'احترام متقابل، ارزش انسانی محصول و حس خوب همکاری با تیم کارفرما', pole: 'F' },
  },
  {
    id: 9,
    axis: 'TF',
    prompt: 'در بازبینی کار دیگران (یا دریافت بازخورد) چه سبک نقدی را کارآمدتر می‌دانید؟',
    optionA: { label: 'صریح، دقیق، مبتنی بر معیارهای کیفی و بدون تعارف اضافه', pole: 'T' },
    optionB: { label: 'سازنده، تشویقی و با حفظ انگیزه و آرامش فضای تیمی', pole: 'F' },
  },
  {
    id: 10,
    axis: 'JP',
    prompt: 'برنامه‌ریزی هفته کاری و تحویل مایلستون‌های شما معمولاً چگونه است؟',
    optionA: { label: 'از ابتدای هفته زمان‌بندی دقیق می‌چینم و پیش از ددلاین کار را می‌بندم', pole: 'J' },
    optionB: { label: 'برنامه منعطف دارم و در لحظه‌های اوج خلاقیت و تمرکز، جهش اصلی را انجام می‌دهم', pole: 'P' },
  },
  {
    id: 11,
    axis: 'JP',
    prompt: 'اگر وسط اجرای پروژه، ایده جدیدی برای بهبود محصول به ذهن برسد چه می‌کنید؟',
    optionA: { label: 'آن را در فاز بعدی ثبت می‌کنم تا زمان‌بندی و محدوده فعلی مختل نشود', pole: 'J' },
    optionB: { label: 'با اشتیاق بررسی می‌کنم آیا می‌توانیم همین الان طراحی را بهتر و انعطاف‌پذیرتر کنیم', pole: 'P' },
  },
  {
    id: 12,
    axis: 'JP',
    prompt: 'کدام محیط کاری بیشترین بهره‌وری را برای شما ایجاد می‌کند؟',
    optionA: { label: 'مایلستون‌های روشن، قرارداد دقیق و مراحل تحویل از پیش تعریف‌شده', pole: 'J' },
    optionB: { label: 'پروژه‌های پویا، آزمایش سریع نمونه‌ها و آزادی عمل در روش اجرا', pole: 'P' },
  },
];

interface MbtiProfileTemplate {
  title: string;
  workStyle: WorkStyleType;
  strengths: string[];
  idealRoles: string[];
  summary: string;
}

export function evaluatePersonalityProfile(answers: Record<number, 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P'>): {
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
} {
  let eCount = 0;
  let nCount = 0;
  let tCount = 0;
  let jCount = 0;

  for (const q of PERSONALITY_QUESTIONS) {
    const pick = answers[q.id];
    if (pick === 'E') eCount += 1;
    if (pick === 'N') nCount += 1;
    if (pick === 'T') tCount += 1;
    if (pick === 'J') jCount += 1;
  }

  const extraversion = Math.round((eCount / 3) * 100);
  const intuition = Math.round((nCount / 3) * 100);
  const thinking = Math.round((tCount / 3) * 100);
  const judging = Math.round((jCount / 3) * 100);

  const mbtiType = `${eCount >= 2 ? 'E' : 'I'}${nCount >= 2 ? 'N' : 'S'}${tCount >= 2 ? 'T' : 'F'}${jCount >= 2 ? 'J' : 'P'}`;

  const PROFILES: Record<string, MbtiProfileTemplate> = {
    INTJ: {
      title: 'معمار استراتژیک',
      workStyle: 'analytical',
      strengths: ['تفکر سیستمی عمیق', 'برنامه‌ریزی بلندمدت', 'حل مسائل پیچیده فنی', 'استقلال اجرایی بالا'],
      idealRoles: ['معمار نرم‌افزار', 'استراتژیست محصول', 'توسعه‌دهنده ارشد فول‌استک', 'تحلیل‌گر داده'],
      summary: 'شما پروژه‌ها را با دید سیستمی و ساختار دقیق پیش می‌برید و در تحویل راه‌حل‌های مقیاس‌پذیر و بی‌نقص عملکرد درخشانی دارید.',
    },
    INTP: {
      title: 'تحلیل‌گر خلاق و پژوهشگر',
      workStyle: 'analytical',
      strengths: ['تحلیل منطقی دقیق', 'یادگیری سریع فناوری‌ها', 'کشف راه‌حل‌های نوآورانه', 'انعطاف در حل مسئله'],
      idealRoles: ['توسعه‌دهنده بک‌اند و الگوریتم', 'متخصص سئو تکنیکال', 'پژوهشگر تجربه کاربری', 'مهندس هوش مصنوعی'],
      summary: 'کنجکاوی فنی و قدرت تحلیل بالای شما باعث می‌شود در پروژه‌های پیچیده و تخصصی بهترین معماری و راه‌حل را پیدا کنید.',
    },
    ENTJ: {
      title: 'راهبر اجرایی و مدیر پروژه',
      workStyle: 'executor',
      strengths: ['تصمیم‌گیری قاطع', 'مدیریت زمان و مایلستون', 'راهبری تیم‌های تخصصی', 'تمرکز بر بازگشت سرمایه'],
      idealRoles: ['مدیر فنی پروژه', 'مشاور رشد کسب‌وکار', 'کارفرمای حرفه‌ای محصول', 'مدیر دیجیتال مارکتینگ'],
      summary: 'با تمرکز قوی روی اهداف و زمان‌بندی، به‌راحتی پروژه‌های بزرگ را سازمان‌دهی و به نتیجه ملموس می‌رسانید.',
    },
    ENTP: {
      title: 'ایده‌پرداز و کارآفرین دیجیتال',
      workStyle: 'creative',
      strengths: ['ایده‌پردازی سریع', 'مذاکره و متقاعدسازی', 'تطبیق با تغییرات بازار', 'نگاه فرصت‌محور'],
      idealRoles: ['استراتژیست رشد و کمپین', 'طراح محصول و MVP', 'مشاور برندینگ', 'کپی‌رایتر تبلیغاتی'],
      summary: 'شما در کشف فرصت‌های تازه، طراحی کمپین‌های خلاقانه و راه‌اندازی سریع محصولات دیجیتال بسیار توانمند هستید.',
    },
    INFJ: {
      title: 'طراح بصیرت‌محور و مشاور',
      workStyle: 'creative',
      strengths: ['درک عمیق نیاز کاربر', 'کیفیت و ظرافت بالا', 'ارتباط محترمانه و شفاف', 'تعهد اخلاقی در قرارداد'],
      idealRoles: ['طراح UI/UX و محصول', 'استراتژیست محتوا', 'مشاور برند و هویت بصری', 'نویسنده تخصصی'],
      summary: 'ترکیب نگاه عمیق به تجربه انسان و نظم در اجرا باعث می‌شود خروجی کارهای شما هم زیبا و هم بسیار اثرگذار باشد.',
    },
    INFP: {
      title: 'آفریننده اصیل و داستان‌سرا',
      workStyle: 'creative',
      strengths: ['خلاقیت بصری و نوشتاری', 'همدلی با مخاطب هدف', 'سبک هنری منحصربه‌فرد', 'دقت در جزئیات احساسی'],
      idealRoles: ['طراح گرافیک و هویت برند', 'تولیدکننده محتوا و کپی‌رایتر', 'تصویرساز و موشن‌گرافیک', 'مترجم ادبی و تخصصی'],
      summary: 'اصالت هنری و درک بالای شما از لحن و احساس مخاطب، ارزش ویژه‌ای به پروژه‌های طراحی، برندینگ و محتوا می‌بخشد.',
    },
    ENFJ: {
      title: 'هماهنگ‌کننده و مربی تیمی',
      workStyle: 'collaborative',
      strengths: ['ارتباط عالی با کارفرما', 'مدیریت ذی‌نفعان', 'انگیزه‌بخشی به تیم', 'شفافیت در گزارش‌دهی'],
      idealRoles: ['مدیر حساب مشتریان', 'مدیر شبکه‌های اجتماعی', 'مدرس و تولیدکننده دوره', 'اسکرام‌مستر و مدیر پروژه'],
      summary: 'توانایی بالای شما در همدلی، ارتباط شفاف و سازمان‌دهی باعث می‌شود کارفرمایان از تجربه همکاری با شما رضایت بالایی داشته باشند.',
    },
    ENFP: {
      title: 'مبتکر پرانرژی و خلاق',
      workStyle: 'creative',
      strengths: ['تولید ایده‌های تازه', 'انرژی مثبت در تعامل', 'چندمهارته و چابک', 'نگاه کاربرمحور'],
      idealRoles: ['طراح کمپین خلاقانه', 'ادمین و استراتژیست محتوا', 'طراح تجربه کاربری', 'برنداستوری‌تلر'],
      summary: 'پویایی، خلاقیت و ارتباط گرم شما، پروژه‌های مارکتینگ، محتوا و طراحی را از حالت تکراری خارج و متمایز می‌کند.',
    },
    ISTJ: {
      title: 'متخصص دقیق و قابل اتکا',
      workStyle: 'executor',
      strengths: ['خوش‌قولی و نظم مثال‌زدنی', 'دقت بالا در جزئیات', 'پایبندی به استانداردها', 'مستندسازی شفاف'],
      idealRoles: ['توسعه‌دهنده فرانت‌اند/بک‌اند', 'حسابدار و تحلیل‌گر مالی', 'متخصص تضمین کیفیت (QA)', 'مهندس عمران و معماری'],
      summary: 'کارفرمایان روی قول، زمان‌بندی و کیفیت ثابت شما حساب کامل باز می‌کنند؛ نماد اعتماد و اجرای بی‌نقص در پروژه‌ها.',
    },
    ISFJ: {
      title: 'حامی مسئولیت‌پذیر و دقیق',
      workStyle: 'collaborative',
      strengths: ['پشتیبانی صبورانه و دقیق', 'وفاداری به تعهدات', 'توجه به جزئیات اجرایی', 'همکاری آرام و پایدار'],
      idealRoles: ['پشتیبان و مدیر سایت وردپرس', 'دستیار اجرایی و اداری', 'ویراستار و مترجم دقیق', 'متخصص پشتیبانی مشتریان'],
      summary: 'مسئولیت‌پذیری، دقت عملیاتی و پیگیری منظم شما باعث می‌شود پروژه‌های بلندمدت و پشتیبانی با آرامش کامل پیش بروند.',
    },
    ESTJ: {
      title: 'مدیر اجرایی ساختارمند',
      workStyle: 'executor',
      strengths: ['مدیریت دقیق بودجه و زمان', 'اجرای قاطع قراردادها', 'استانداردسازی فرآیندها', 'پیگیری منظم تحویل'],
      idealRoles: ['مدیر عملیات و پروژه', 'کارفرمای سازمانی', 'مشاور مالی و کسب‌وکار', 'سرپرست تیم فنی'],
      summary: 'با ساختار روشن و پیگیری مستمر، تمام مایلستون‌های پروژه را دقیقاً مطابق برنامه و با بالاترین کارایی به سرانجام می‌رسانید.',
    },
    ESFJ: {
      title: 'همکار ارتباط‌محور و منظم',
      workStyle: 'collaborative',
      strengths: ['پاسخ‌گویی سریع و محترمانه', 'ایجاد اعتماد سریع', 'هماهنگی بین اعضا', 'مشتری‌مداری حرفه‌ای'],
      idealRoles: ['مدیر ارتباط با مشتری', 'مدیر فروش و مارکتینگ', 'هماهنگ‌کننده پروژه', 'مدیر شبکه‌های اجتماعی'],
      summary: 'تعامل حرفه‌ای، خوش‌برخوردی و نظم اجرایی شما نقطه قوت بزرگی برای جذب پروژه‌های تکرارشونده و مشتریان وفادار است.',
    },
    ISTP: {
      title: 'حلال مسائل فنی و عمل‌گرا',
      workStyle: 'analytical',
      strengths: ['عیب‌یابی سریع و عملی', 'خونسردی در بحران', 'تسلط بر ابزارهای فنی', 'بهره‌وری بالا در اجرا'],
      idealRoles: ['توسعه‌دهنده فول‌استک و DevOps', 'رفع خطا و بهینه‌سازی سایت', 'مدل‌ساز سه‌بعدی و صنعتی', 'تدوین‌گر و تدوین فنی'],
      summary: 'به‌جای حاشیه‌روی، مستقیم سراغ اصل مسئله فنی می‌روید و در کمترین زمان راه‌حل کاربردی و قابل اتکا تحویل می‌دهید.',
    },
    ISFP: {
      title: 'هنرمند دقیق و زیباشناس',
      workStyle: 'creative',
      strengths: ['حس زیباشناسی قوی', 'توجه به رنگ و ترکیب‌بندی', 'انعطاف در اصلاحات', 'اجرای ظریف و تمیز'],
      idealRoles: ['طراح رابط کاربری و گرافیک', 'عکاسی و ادیت محصول', 'طراح بسته‌بندی و لوگو', 'طراح دکوراسیون داخلی'],
      summary: 'ذوق بصری بالا و دقت در جزئیات طراحی، خروجی‌های چشم‌نواز و حرفه‌ای برای برندها و فروشگاه‌های آنلاین خلق می‌کند.',
    },
    ESTP: {
      title: 'اجراگر چابک و نتیجه‌محور',
      workStyle: 'executor',
      strengths: ['سرعت عمل فوق‌العاده', 'مذاکره تجاری قوی', 'عملکرد عالی در پروژه‌های فوری', 'تمرکز بر فروش و نتیجه'],
      idealRoles: ['متخصص کمپین فروش و تبلیغات', 'توسعه‌دهنده سریع MVP', 'مشاور فروش B2B', 'تولیدکننده ویدیو تبلیغاتی'],
      summary: 'در پروژه‌های چابک با ددلاین فشرده و اهداف تجاری مشخص، سرعت عمل و تصمیم‌گیری دقیق شما تفاوت بزرگی می‌سازد.',
    },
    ESFP: {
      title: 'ارائه‌دهنده خلاق و پرانرژی',
      workStyle: 'collaborative',
      strengths: ['بیان جذاب و ارتباط‌گیری سریع', 'خلاقیت در محتوای تصویری', 'روحیه مثبت تیمی', 'شناخت ترندهای روز'],
      idealRoles: ['ادمین اینستاگرام و ریلز', 'گوینده و تولیدکننده پادکست', 'مجری کمپین‌های تعاملی', 'طراح محتوای تبلیغاتی'],
      summary: 'انرژی بالا، شناخت دقیق سلیقه مخاطب و مهارت ارتباطی شما، پروژه‌های رسانه‌ای و بازاریابی را به سرعت دیده و ماندگار می‌کند.',
    },
  };

  const matched = PROFILES[mbtiType] || PROFILES.INTJ;

  return {
    mbtiType,
    mbtiTitle: matched.title,
    workStyle: matched.workStyle,
    extraversion,
    intuition,
    thinking,
    judging,
    strengths: matched.strengths,
    idealRoles: matched.idealRoles,
    summary: matched.summary,
  };
}

/**
 * Computes Monday Market countdown & active status in Asia/Tehran timezone.
 */
export function getMondayMarketClock(now = new Date()): {
  isMondayToday: boolean;
  daysUntilMonday: number;
  hoursRemaining: number;
  minutesRemaining: number;
  tehranDayLabel: string;
} {
  // Tehran is UTC+03:30 (fixed year-round since Iran abolished DST)
  const tehranMs = now.getTime() + (3 * 60 + 30) * 60 * 1000;
  const tehranDate = new Date(tehranMs);
  const day = tehranDate.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const hours = tehranDate.getUTCHours();
  const minutes = tehranDate.getUTCMinutes();

  const PERSIAN_DAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'];
  const isMondayToday = day === 1;

  if (isMondayToday) {
    const minsLeftToday = (24 - hours) * 60 - minutes;
    return {
      isMondayToday: true,
      daysUntilMonday: 0,
      hoursRemaining: Math.max(0, Math.floor(minsLeftToday / 60)),
      minutesRemaining: Math.max(0, minsLeftToday % 60),
      tehranDayLabel: PERSIAN_DAYS[day],
    };
  }

  const daysUntil = (8 - day) % 7 || 7;
  const totalMins = (daysUntil - 1) * 24 * 60 + (24 - hours) * 60 - minutes;
  const days = Math.floor(totalMins / (24 * 60));
  const remHours = Math.floor((totalMins % (24 * 60)) / 60);
  const remMins = totalMins % 60;

  return {
    isMondayToday: false,
    daysUntilMonday: days,
    hoursRemaining: remHours,
    minutesRemaining: remMins,
    tehranDayLabel: PERSIAN_DAYS[day],
  };
}
