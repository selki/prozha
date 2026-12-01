import type { CategoryId } from '../types';

export interface TopFreelancerShowcase {
  uid: string;
  handle: string;
  displayName: string;
  category: CategoryId;
  headline: string;
  bio: string;
  rating: number;
  reviewsCount: number;
  completedProjects: number;
  initials: string;
  avatarTone: string;
}

export interface PortfolioWorkItem {
  id: string;
  title: string;
  category: CategoryId;
  image: string;
  freelancerId: string;
  freelancerName: string;
  freelancerHeadline: string;
  summary: string;
  deliverableNote: string;
  linkedPackageId?: string;
}

export interface ServiceDirectoryTab {
  id: 'top' | CategoryId;
  label: string;
  items: { label: string; query: string; target: 'shop' | 'projects' }[];
}

export const TRUSTED_BUSINESSES = [
  'آرمان‌تک',
  'گروه کیان‌سازه',
  'استودیو سپیده',
  'آکادمی نوین',
  'داده‌پویا',
];

export const TOP_FREELANCERS: TopFreelancerShowcase[] = [
  // Design & Creativity
  {
    uid: 'showcase_freelancer_amir',
    handle: 'amirmoradi',
    displayName: 'امیرحسین مرادی',
    category: 'design',
    headline: 'مدیر هنری و طراح هویت بصری برند',
    bio: 'طراح حرفه‌ای لوگو، کتابچه برند (Brand Book) و بسته‌بندی با بیش از ۱۲ سال تجربه همکاری با برندهای معتبر.',
    rating: 5.0,
    reviewsCount: 183,
    completedProjects: 238,
    initials: 'ام',
    avatarTone: 'bg-emerald-700 text-white',
  },
  {
    uid: 'showcase_freelancer_niloufar',
    handle: 'niloufar_ux',
    displayName: 'نیلوفر کاظمی',
    category: 'design',
    headline: 'طراح ارشد محصول و سیستم طراحی در Figma',
    bio: 'متخصص طراحی رابط کاربری اپلیکیشن‌های موبایل، داشبوردهای SaaS و پروتوتایپ تعاملی آماده تحویل به تیم فنی.',
    rating: 4.9,
    reviewsCount: 142,
    completedProjects: 164,
    initials: 'نک',
    avatarTone: 'bg-blue-700 text-white',
  },
  {
    uid: 'showcase_freelancer_reza_design',
    handle: 'rezagraphic',
    displayName: 'رضا شجاعی',
    category: 'design',
    headline: 'طراح بسته‌بندی، کاتالوگ و گرافیک چاپی',
    bio: 'بیش از ۱۰ سال تجربه در بازطراحی بسته‌بندی محصولات دارویی، غذایی و طراحی کاتالوگ‌های نمایشگاهی.',
    rating: 4.9,
    reviewsCount: 96,
    completedProjects: 129,
    initials: 'رش',
    avatarTone: 'bg-slate-800 text-white',
  },

  // Web Dev & IT
  {
    uid: 'showcase_freelancer_sara',
    handle: 'sararezaei_dev',
    displayName: 'سارا رضایی',
    category: 'web-dev',
    headline: 'مهندس ارشد فرانت‌اند و Next.js · ۷ سال سابقه',
    bio: 'توسعه وب‌سایت‌های فروشگاهی اختصاصی، پنل‌های مدیریتی React/TypeScript و بهینه‌سازی Core Web Vitals.',
    rating: 4.9,
    reviewsCount: 212,
    completedProjects: 275,
    initials: 'سر',
    avatarTone: 'bg-teal-700 text-white',
  },
  {
    uid: 'showcase_freelancer_kaveh_dev',
    handle: 'kaveh_fullstack',
    displayName: 'کاوه منصوری',
    category: 'web-dev',
    headline: 'معمار نرم‌افزار، Node.js و وردپرس اختصاصی',
    bio: 'طراحی و کدنویسی قالب و افزونه‌های اختصاصی وردپرس، APIهای پرسرعت و اتصال سیستم‌های انبارداری و پرداخت.',
    rating: 4.8,
    reviewsCount: 168,
    completedProjects: 214,
    initials: 'کم',
    avatarTone: 'bg-indigo-700 text-white',
  },
  {
    uid: 'showcase_freelancer_pouya_mobile',
    handle: 'pouya_apps',
    displayName: 'پویا فرهادی',
    category: 'web-dev',
    headline: 'توسعه‌دهنده اپلیکیشن Flutter و PWA',
    bio: 'پیاده‌سازی اپلیکیشن‌های چندسکویی اندروید و iOS با تجربه کاربری روان و انتشار بدون خطا در مارکت‌ها.',
    rating: 4.9,
    reviewsCount: 84,
    completedProjects: 98,
    initials: 'پف',
    avatarTone: 'bg-sky-700 text-white',
  },

  // Content & Translation
  {
    uid: 'showcase_freelancer_parsa',
    handle: 'parsa_seo_writer',
    displayName: 'پارسا نجفی',
    category: 'content',
    headline: 'استراتژیست سئو و تولید محتوای تخصصی فارسی',
    bio: 'تدوین استراتژی محتوا، تحقیق کلمات کلیدی و نگارش مقالات مرجع سئوشده برای افزایش پایدار ورودی گوگل.',
    rating: 4.8,
    reviewsCount: 154,
    completedProjects: 196,
    initials: 'پن',
    avatarTone: 'bg-emerald-800 text-white',
  },
  {
    uid: 'showcase_freelancer_maryam_tr',
    handle: 'maryam_translate',
    displayName: 'مریم بهرامی',
    category: 'content',
    headline: 'مترجم تخصصی متون فنی، پزشکی و بازرگانی',
    bio: 'ترجمه دقیق و ویراستاری ادبی مقالات، بروشورهای صادراتی، مستندات فنی و زیرنویس ویدیوهای آموزشی.',
    rating: 5.0,
    reviewsCount: 119,
    completedProjects: 158,
    initials: 'مب',
    avatarTone: 'bg-cyan-700 text-white',
  },
  {
    uid: 'showcase_freelancer_hamed_copy',
    handle: 'hamed_copywriter',
    displayName: 'حامد کریمی',
    category: 'content',
    headline: 'کپی‌رایتر صفحات فرود و سناریونویس تبلیغاتی',
    bio: 'نگارش متن صفحات فروش با نرخ تبدیل بالا، سناریو ریلز و کمپین‌های ایمیل مارکتینگ برای کسب‌وکارهای آنلاین.',
    rating: 4.9,
    reviewsCount: 73,
    completedProjects: 91,
    initials: 'حک',
    avatarTone: 'bg-slate-700 text-white',
  },

  // Marketing & Sales
  {
    uid: 'showcase_freelancer_mehdi',
    handle: 'mehdi_growth',
    displayName: 'مهدی شریفی',
    category: 'marketing',
    headline: 'مشاور بازاریابی عملکردی و کمپین‌های فروش آنلاین',
    bio: 'مدیریت کمپین‌های گوگل ادز، تنظیم Google Analytics 4، طراحی قیف فروش و بهینه‌سازی نرخ تبدیل (CRO).',
    rating: 4.9,
    reviewsCount: 127,
    completedProjects: 149,
    initials: 'مش',
    avatarTone: 'bg-blue-800 text-white',
  },
  {
    uid: 'showcase_freelancer_shiva_social',
    handle: 'shiva_social',
    displayName: 'شیوا حسینی',
    category: 'marketing',
    headline: 'استراتژیست اینستاگرام و رشد ارگانیک برند',
    bio: 'تقویم محتوایی، مدیریت ادمینی حرفه‌ای و اجرای کمپین‌های فروش فصلی برای فروشگاه‌های مد و خرده‌فروشی.',
    rating: 4.8,
    reviewsCount: 92,
    completedProjects: 115,
    initials: 'شح',
    avatarTone: 'bg-teal-800 text-white',
  },
  {
    uid: 'showcase_freelancer_navid_seo',
    handle: 'navid_techseo',
    displayName: 'نوید اکبری',
    category: 'marketing',
    headline: 'متخصص سئو تکنیکال و ممیزی سایت‌های فروشگاهی',
    bio: 'رفع خطاهای ایندکس، ساختار اسکیما و بهبود رتبه کلمات پول‌ساز با گزارش‌های شفاف ماهانه.',
    rating: 4.9,
    reviewsCount: 108,
    completedProjects: 134,
    initials: 'نا',
    avatarTone: 'bg-emerald-700 text-white',
  },

  // Engineering & Architecture
  {
    uid: 'showcase_freelancer_elham',
    handle: 'elham_arch3d',
    displayName: 'الهام تهرانی',
    category: 'engineering',
    headline: 'معمار و طراح داخلی سه‌بعدی · 3ds Max و V-Ray',
    bio: 'طراحی داخلی فضاهای اداری، تجاری و مسکونی با رندرهای 4K واقع‌گرایانه و نقشه‌های اجرایی دقیق.',
    rating: 5.0,
    reviewsCount: 131,
    completedProjects: 162,
    initials: 'ات',
    avatarTone: 'bg-slate-900 text-white',
  },
  {
    uid: 'showcase_freelancer_babak_cad',
    handle: 'babak_solidworks',
    displayName: 'بابک جلالی',
    category: 'engineering',
    headline: 'مهندس طراح صنعتی و مدل‌سازی SolidWorks',
    bio: 'مدل‌سازی قطعات صنعتی، تحلیل المان محدود و تهیه نقشه‌های ساخت آماده برای ماشین‌کاری CNC و پرینت سه‌بعدی.',
    rating: 4.9,
    reviewsCount: 68,
    completedProjects: 89,
    initials: 'بج',
    avatarTone: 'bg-blue-700 text-white',
  },
  {
    uid: 'showcase_freelancer_tara_bim',
    handle: 'tara_revit',
    displayName: 'تارا قاسمی',
    category: 'engineering',
    headline: 'متخصص مدل‌سازی اطلاعات ساختمان (Revit / BIM)',
    bio: 'تهیه مدل‌های کامل معماری و سازه در Revit، متره و برآورد دقیق و ارائه شیت‌های فاز دو.',
    rating: 4.8,
    reviewsCount: 54,
    completedProjects: 71,
    initials: 'تق',
    avatarTone: 'bg-teal-700 text-white',
  },

  // Admin & Business
  {
    uid: 'showcase_freelancer_farhad_fin',
    handle: 'farhad_finance',
    displayName: 'فرهاد نوری',
    category: 'admin',
    headline: 'مشاور مالی، حسابداری و طرح توجیهی کسب‌وکار',
    bio: 'تدوین مدل مالی اکسل، بودجه‌بندی سالانه، حسابداری شرکتی و آماده‌سازی گزارش‌های مدیریتی برای استارتاپ‌ها.',
    rating: 4.9,
    reviewsCount: 112,
    completedProjects: 141,
    initials: 'فن',
    avatarTone: 'bg-emerald-800 text-white',
  },
  {
    uid: 'showcase_freelancer_mina_ops',
    handle: 'mina_ecommerce',
    displayName: 'مینا صادقی',
    category: 'admin',
    headline: 'کارشناس مدیریت فروشگاه آنلاین و ورود اطلاعات',
    bio: 'استانداردسازی کاتالوگ محصولات، بارگذاری دقیق کالاها با جدول مشخصات فنی و پشتیبانی مشتریان.',
    rating: 4.9,
    reviewsCount: 89,
    completedProjects: 124,
    initials: 'مص',
    avatarTone: 'bg-indigo-700 text-white',
  },
  {
    uid: 'showcase_freelancer_ali_bi',
    handle: 'ali_powerbi',
    displayName: 'علی رستگاری',
    category: 'admin',
    headline: 'تحلیلگر داده و سازنده داشبوردهای Excel و Power BI',
    bio: 'تبدیل داده‌های خام فروش و انبار به داشبوردهای خودکار مدیریتی با شاخص‌های کلیدی عملکرد (KPI).',
    rating: 5.0,
    reviewsCount: 64,
    completedProjects: 83,
    initials: 'عر',
    avatarTone: 'bg-slate-800 text-white',
  },
];

export const PORTFOLIO_WORKS: PortfolioWorkItem[] = [
  {
    id: 'work_01',
    title: 'پنل مدیریت سفارش‌ها و فروشگاه آنلاین آرمان‌تک',
    category: 'web-dev',
    image: '/src/assets/images/shop_pkg_webdev_1796062750347.jpg',
    freelancerId: 'showcase_freelancer_sara',
    freelancerName: 'سارا رضایی',
    freelancerHeadline: 'مهندس ارشد فرانت‌اند و Next.js',
    summary: 'پیاده‌سازی کامل داشبورد و فروشگاه اختصاصی با سرعت بارگذاری زیر ۱.۲ ثانیه و امتیاز ۹۸ در Lighthouse.',
    deliverableNote: 'تحویل در ۱۲ روز کاری · React & Next.js',
    linkedPackageId: 'pkg_shop_webdev_01',
  },
  {
    id: 'work_02',
    title: 'هویت بصری کامل و کتابچه برند استودیو قهوه سپیده',
    category: 'design',
    image: '/src/assets/images/shop_pkg_branding_1796062752482.jpg',
    freelancerId: 'showcase_freelancer_amir',
    freelancerName: 'امیرحسین مرادی',
    freelancerHeadline: 'مدیر هنری و طراح هویت بصری برند',
    summary: 'طراحی لوگوتایپ اختصاصی، بسته‌بندی محصول، ست اداری و راهنمای کامل استفاده از رنگ و تایپوگرافی برند.',
    deliverableNote: 'تحویل در ۹ روز کاری · Brand Book کامل',
    linkedPackageId: 'pkg_shop_branding_02',
  },
  {
    id: 'work_03',
    title: 'طراحی رابط کاربری (UI/UX) و دیزاین سیستم پنل مالی نوین',
    category: 'design',
    image: '/src/assets/images/shop_pkg_uiux_1796062753194.jpg',
    freelancerId: 'showcase_freelancer_niloufar',
    freelancerName: 'نیلوفر کاظمی',
    freelancerHeadline: 'طراح ارشد محصول و سیستم طراحی در Figma',
    summary: 'طراحی ۲۸ صفحه کلیدی دسکتاپ و موبایل همراه با کتابخانه کامپوننت‌های استاندارد و پروتوتایپ قابل کلیک.',
    deliverableNote: 'تحویل در ۱۱ روز کاری · Figma Auto Layout',
    linkedPackageId: 'pkg_shop_uiux_03',
  },
  {
    id: 'work_04',
    title: 'رشد ۲.۴ برابری ورودی ارگانیک و تدوین مرجع محتوایی کیان‌سازه',
    category: 'content',
    image: '/src/assets/images/shop_pkg_content_seo_1796062754136.jpg',
    freelancerId: 'showcase_freelancer_parsa',
    freelancerName: 'پارسا نجفی',
    freelancerHeadline: 'استراتژیست سئو و تولید محتوای تخصصی',
    summary: 'ممیزی فنی کامل، خوشه‌بندی کلمات کلیدی و انتشار ۲۴ مقاله تخصصی که منجر به حضور در صفحه اول گوگل شد.',
    deliverableNote: 'تحویل مرحله‌ای · سئو تکنیکال و محتوا',
    linkedPackageId: 'pkg_shop_seo_04',
  },
  {
    id: 'work_05',
    title: 'قیف فروش و داشبورد بازگشت سرمایه کمپین‌های گوگل ادز',
    category: 'marketing',
    image: '/src/assets/images/shop_pkg_marketing_1796062754256.jpg',
    freelancerId: 'showcase_freelancer_mehdi',
    freelancerName: 'مهدی شریفی',
    freelancerHeadline: 'مشاور بازاریابی عملکردی و کمپین‌های فروش',
    summary: 'راه‌اندازی Conversion Tracking دقیق و بهینه‌سازی صفحات فرود با کاهش ۳۸ درصدی هزینه جذب هر مشتری.',
    deliverableNote: 'تحویل در ۱۰ روز کاری · GA4 & Google Ads',
    linkedPackageId: 'pkg_shop_marketing_05',
  },
  {
    id: 'work_06',
    title: 'طراحی سه‌بعدی و رندر 4K فضای کاری مدرن شرکت فناوری',
    category: 'engineering',
    image: '/src/assets/images/hero_prozhalinx_workspace_1796062749191.jpg',
    freelancerId: 'showcase_freelancer_elham',
    freelancerName: 'الهام تهرانی',
    freelancerHeadline: 'معمار و طراح داخلی سه‌بعدی',
    summary: 'چیدمان بهینه پلان ۳۲۰ متری، طراحی نورپردازی طبیعی و تحویل نقشه‌های اجرایی همراه با رندرهای واقع‌گرایانه.',
    deliverableNote: 'تحویل در ۱۲ روز کاری · 3ds Max & V-Ray',
    linkedPackageId: 'pkg_shop_arch_06',
  },
];

export const SERVICE_DIRECTORY_TABS: ServiceDirectoryTab[] = [
  {
    id: 'top',
    label: 'برترین سرویس‌ها',
    items: [
      { label: 'استخدام برنامه‌نویس', query: 'برنامه‌نویسی', target: 'projects' },
      { label: 'طراحی سایت', query: 'وب‌سایت', target: 'shop' },
      { label: 'خدمات سئو', query: 'سئو', target: 'shop' },
      { label: 'طراحی اپلیکیشن', query: 'اپلیکیشن', target: 'shop' },
      { label: 'طراحی لوگو', query: 'لوگو', target: 'shop' },
      { label: 'طراحی ست اداری', query: 'ست اداری', target: 'shop' },
      { label: 'طراحی کارت ویزیت', query: 'هویت بصری', target: 'shop' },
      { label: 'طراحی کاتالوگ', query: 'طراحی', target: 'projects' },
      { label: 'طراحی سربرگ شرکت', query: 'برند', target: 'shop' },
      { label: 'صفحه‌آرایی و طراحی مجله', query: 'طراحی', target: 'projects' },
      { label: 'طراحی بسته‌بندی', query: 'بسته‌بندی', target: 'projects' },
      { label: 'طراحی بنر و گرافیک', query: 'گرافیک', target: 'shop' },
      { label: 'استخدام تایپیست و ورود اطلاعات', query: 'ورود اطلاعات', target: 'projects' },
      { label: 'استخدام ادمین فروشگاه', query: 'ادمین', target: 'projects' },
      { label: 'مشاوره بازاریابی و تبلیغات', query: 'کمپین', target: 'shop' },
      { label: 'طراحی داخلی سه‌بعدی', query: 'سه‌بعدی', target: 'shop' },
    ],
  },
  {
    id: 'web-dev',
    label: 'توسعه نرم‌افزار و آی‌تی',
    items: [
      { label: 'طراحی سایت فروشگاهی', query: 'فروشگاهی', target: 'shop' },
      { label: 'برنامه‌نویسی React و Next.js', query: 'React', target: 'projects' },
      { label: 'طراحی قالب اختصاصی وردپرس', query: 'وب‌سایت', target: 'shop' },
      { label: 'توسعه داشبورد و پنل مدیریت', query: 'داشبورد', target: 'projects' },
      { label: 'طراحی اپلیکیشن موبایل', query: 'اپلیکیشن', target: 'shop' },
      { label: 'بهینه‌سازی سرعت سایت', query: 'سرعت', target: 'shop' },
      { label: 'اتصال درگاه پرداخت و API', query: 'API', target: 'projects' },
      { label: 'پشتیبانی و رفع خطای سایت', query: 'وب‌سایت', target: 'projects' },
    ],
  },
  {
    id: 'content',
    label: 'محتوا و ترجمه',
    items: [
      { label: 'تولید محتوای سئوشده', query: 'مقاله', target: 'shop' },
      { label: 'تحقیق کلمات کلیدی', query: 'کلمات کلیدی', target: 'shop' },
      { label: 'کپی‌رایتینگ صفحه فرود', query: 'محتوا', target: 'projects' },
      { label: 'ترجمه تخصصی فنی و مهندسی', query: 'ترجمه', target: 'projects' },
      { label: 'ویراستاری و بازنویسی متون', query: 'محتوا', target: 'projects' },
      { label: 'تدوین تقویم محتوایی', query: 'محتوا', target: 'shop' },
      { label: 'نگارش رپورتاژ آگهی', query: 'سئو', target: 'shop' },
      { label: 'سناریونویسی تبلیغاتی', query: 'محتوا', target: 'projects' },
    ],
  },
  {
    id: 'design',
    label: 'طراحی و خلاقیت',
    items: [
      { label: 'طراحی لوگوتایپ اختصاصی', query: 'لوگو', target: 'shop' },
      { label: 'کتابچه هویت بصری برند', query: 'Brand Book', target: 'shop' },
      { label: 'طراحی رابط کاربری UI/UX', query: 'UI/UX', target: 'shop' },
      { label: 'طراحی دیزاین سیستم در فیگما', query: 'Figma', target: 'shop' },
      { label: 'طراحی ست اداری و کارت ویزیت', query: 'ست اداری', target: 'shop' },
      { label: 'طراحی بسته‌بندی محصول', query: 'هویت بصری', target: 'shop' },
      { label: 'طراحی پست و استوری اینستاگرام', query: 'طراحی', target: 'projects' },
      { label: 'طراحی پاورپوینت و ارائه سرمایه‌گذار', query: 'طراحی', target: 'projects' },
    ],
  },
  {
    id: 'marketing',
    label: 'بازاریابی و فروش',
    items: [
      { label: 'راه‌اندازی کمپین گوگل ادز', query: 'گوگل ادز', target: 'shop' },
      { label: 'طراحی قیف فروش آنلاین', query: 'قیف فروش', target: 'shop' },
      { label: 'ممیزی سئو تکنیکال', query: 'سئو تکنیکال', target: 'shop' },
      { label: 'تنظیم Google Analytics 4', query: 'Analytics', target: 'shop' },
      { label: 'بهینه‌سازی نرخ تبدیل (CRO)', query: 'تبدیل', target: 'shop' },
      { label: 'مدیریت شبکه‌های اجتماعی', query: 'بازاریابی', target: 'projects' },
      { label: 'استراتژی رشد استارتاپ', query: 'بازاریابی', target: 'shop' },
      { label: 'گزارش‌دهی بازگشت سرمایه (ROI)', query: 'ROI', target: 'shop' },
    ],
  },
  {
    id: 'engineering',
    label: 'مهندسی و معماری',
    items: [
      { label: 'طراحی داخلی سه‌بعدی', query: 'سه‌بعدی', target: 'shop' },
      { label: 'رندرگیری 4K با V-Ray', query: 'رندر', target: 'shop' },
      { label: 'نقشه‌کشی پلان در AutoCAD', query: 'AutoCAD', target: 'shop' },
      { label: 'طراحی فضای اداری و تجاری', query: 'اداری', target: 'shop' },
      { label: 'مدل‌سازی صنعتی و SolidWorks', query: 'مهندسی', target: 'projects' },
      { label: 'طراحی نما و محوطه‌سازی', query: 'معماری', target: 'projects' },
      { label: 'مدل‌سازی BIM و Revit', query: 'معماری', target: 'projects' },
      { label: 'لیست متریال و برآورد اجرایی', query: 'متریال', target: 'shop' },
    ],
  },
];
