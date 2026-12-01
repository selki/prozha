import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatNumber } from '../lib/format';
import type { AppView } from '../types';

type FaqAudience = 'all' | 'client' | 'freelancer';

interface FaqItem {
  id: string;
  audience: 'client' | 'freelancer';
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'client-escrow-protection',
    audience: 'client',
    question: 'سیستم پرداخت امن مرحله‌ای (Escrow) چگونه از سرمایه کارفرما محافظت می‌کند؟',
    answer:
      'هنگام انتخاب پیشنهاد فریلنسر یا خرید بسته از پروژه‌لینکس شاپ، مبلغ توافق به‌جای واریز مستقیم به حساب مجری، در حساب پرداخت امن پروژه‌لینکس بلوکه می‌شود. برای پروژه‌های چندمرحله‌ای نیز می‌توانید در میز کار، مایلستون‌های جداگانه تعریف کنید و وجه هر مرحله را تنها پس از بررسی و تایید کیفیت تحویل آزاد نمایید.',
  },
  {
    id: 'client-project-vs-shop',
    audience: 'client',
    question: 'تفاوت ثبت پروژه اختصاصی با خرید بسته از پروژه‌لینکس شاپ چیست؟',
    answer:
      'اگر نیاز شما اختصاصی است و می‌خواهید پیشنهاد قیمت و زمان‌بندی چندین متخصص را مقایسه کنید، ثبت پروژه بهترین گزینه است. اما اگر به‌دنبال خدمات استاندارد با قیمت قطعی، اقلام تحویلی مشخص و شروع فوری هستید، می‌توانید یکی از بسته‌های سه‌سطحی (پایه، استاندارد یا ویژه) را مستقیماً از پروژه‌لینکس شاپ سفارش دهید.',
  },
  {
    id: 'client-pre-award-chat',
    audience: 'client',
    question: 'آیا می‌توانم پیش از انتخاب نهایی و پرداخت با فریلنسر گفتگو کنم؟',
    answer:
      'بله. در صفحه هر پروژه، بخش گفتگوی زنده پیش از قرارداد فعال است تا پیش از پذیرش پیشنهاد و گروگذاری بودجه، جزئیات فنی، نمونه‌کارها و زمان‌بندی اجرا را با فریلنسرهای پیشنهاددهنده نهایی کنید.',
  },
  {
    id: 'client-dispute-protection',
    audience: 'client',
    question: 'در صورت عدم تطابق خروجی با توافق یا بروز اختلاف چه اتفاقی می‌افتد؟',
    answer:
      'تا زمانی که شما تحویل نهایی را تایید نکنید، وجه از حساب پرداخت امن آزاد نمی‌شود. اگر خروجی با نیازمندی‌های ثبت‌شده منطبق نباشد، می‌توانید درخواست اصلاح دهید یا از بخش «پرداخت امن و کیف پول» گزینه «درخواست داوری» را ثبت کنید تا وجه تا زمان بررسی دقیق مستندات و گفتگوها محفوظ بماند.',
  },
  {
    id: 'client-posting-cost',
    audience: 'client',
    question: 'ثبت پروژه در پروژه‌لینکس چه هزینه‌ای برای کارفرما دارد؟',
    answer:
      'ثبت پروژه، دریافت پیشنهادهای فریلنسرها و گفتگو با متخصصان برای کارفرمایان کاملاً رایگان است. تنها پس از انتخاب فریلنسر یا سفارش بسته شاپ، مبلغ توافق‌شده در حساب پرداخت امن گروگذاری می‌شود و کارمزد شفاف ۵٪ پلتفرم در زمان تسویه نهایی از سهم مجری کسر می‌گردد.',
  },
  {
    id: 'freelancer-first-order',
    audience: 'freelancer',
    question: 'به‌عنوان فریلنسر تازه‌کار چگونه اولین پروژه یا سفارش شاپ خود را بگیرم؟',
    answer:
      'ابتدا در تب «پروفایل حرفه‌ای» میز کار، عنوان تخصصی، مهارت‌های کلیدی و معرفی سوابق خود را کامل کنید. سپس مهارت‌های پرتکرار خود را در قالب یک بسته سه‌سطحی در پروژه‌لینکس شاپ منتشر کنید و برای پروژه‌های باز، پیشنهادهایی با شرح دقیق رویکرد اجرایی و زمان‌بندی واقعی ارسال نمایید.',
  },
  {
    id: 'freelancer-payment-guarantee',
    audience: 'freelancer',
    question: 'چطور مطمئن شوم پس از تحویل کار دستمزد من پرداخت می‌شود؟',
    answer:
      'در پروژه‌لینکس اجرای پروژه یا سفارش شاپ تنها زمانی آغاز می‌شود که کارفرما مبلغ قرارداد یا مرحله مربوطه را پیشاپیش در سیستم پرداخت امن بلوکه کرده باشد. به این ترتیب از وجود بودجه پیش از شروع کار مطمئن هستید و تمام مراحل تحویل و آزادسازی در دفتر کل تراکنش‌ها ثبت می‌شود.',
  },
  {
    id: 'freelancer-fees-tracking',
    audience: 'freelancer',
    question: 'میزان کارمزد پلتفرم و نحوه پیگیری درآمد و تسویه چگونه است؟',
    answer:
      'کارمزد پلتفرم به‌صورت شفاف ۵٪ از مبلغ قرارداد است و پیش از تایید هر قرارداد نمایش داده می‌شود. پس از تایید تحویل، درآمد خالص شما ثبت شده و در نمودار تحلیل عملکرد میز کار و دفتر کل تراکنش‌های کیف پول به‌صورت لحظه‌ای قابل پیگیری است.',
  },
  {
    id: 'freelancer-shop-packages',
    audience: 'freelancer',
    question: 'انتشار بسته خدماتی در پروژه‌لینکس شاپ چه مزیتی برای فریلنسرها دارد؟',
    answer:
      'به‌جای ارسال پیشنهادهای تکراری برای پروژه‌های مشابه، می‌توانید خدمات تخصصی خود را یک‌بار با سه سطح قیمتی (پایه، استاندارد و ویژه)، تعداد ویرایش مجاز و زمان تحویل دقیق تعریف کنید تا کارفرمایان مستقیماً بسته شما را با پرداخت امن خریداری نمایند.',
  },
  {
    id: 'freelancer-verified-reviews',
    audience: 'freelancer',
    question: 'سیستم امتیازدهی و نظرات چگونه به افزایش اعتماد و جذب کارفرما کمک می‌کند؟',
    answer:
      'ثبت امتیاز و دیدگاه تنها پس از تکمیل واقعی پروژه یا سفارش شاپ و آزادسازی پرداخت امن فعال می‌شود. کارفرمایان عملکرد شما را در سه معیار «کیفیت انجام کار»، «ارتباط و پاسخ‌گویی» و «حرفه‌ای‌گری و تعهد» ارزیابی می‌کنند و میانگین زنده آن روی پروفایل تخصصی و بسته‌های شاپ شما نمایش داده می‌شود.',
  },
];

interface FaqSectionProps {
  onNavigate: (view: AppView) => void;
  onOpenPostProject: () => void;
}

export function FaqSection({ onNavigate, onOpenPostProject }: FaqSectionProps) {
  const [audience, setAudience] = useState<FaqAudience>('all');
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  const visibleItems = useMemo(() => {
    if (audience === 'all') return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) => item.audience === audience);
  }, [audience]);

  const handleSelectAudience = (next: FaqAudience) => {
    setAudience(next);
    const nextList =
      next === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.audience === next);
    if (nextList.length > 0 && !nextList.some((item) => item.id === openId)) {
      setOpenId(nextList[0].id);
    }
  };

  return (
    <section
      aria-labelledby="home-faq-heading"
      className="border-t border-slate-200 bg-white py-14 lg:py-16"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Sticky Editorial Header + Audience Switcher */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-blue-700">
                پاسخ به پرسش‌های متداول
              </p>
              <h2
                id="home-faq-heading"
                className="text-2xl font-bold text-slate-900 leading-snug text-balance"
              >
                شفافیت کامل برای کارفرمایان و فریلنسرهای تازه‌کار
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                سازوکار پرداخت امن مرحله‌ای، تفاوت مناقصه و پروژه‌لینکس شاپ، و نحوه تضمین کیفیت و تسویه حساب در یک نگاه.
              </p>
            </div>

            {/* Functional Audience Segmented Control */}
            <div
              role="tablist"
              aria-label="فیلتر پرسش‌های متداول بر اساس نقش"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {[
                { id: 'all' as const, label: 'همه' },
                { id: 'client' as const, label: 'کارفرمایان' },
                { id: 'freelancer' as const, label: 'فریلنسرها' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={audience === tab.id}
                  onClick={() => handleSelectAudience(tab.id)}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    audience === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Quiet Next-Step Guidance */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <p className="text-xs text-slate-500 leading-relaxed">
                آماده شروع اولین همکاری امن خود در پروژه‌لینکس هستید؟
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenPostProject}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  ثبت رایگان پروژه
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  مشاهده بسته‌های شاپ
                </button>
              </div>
            </div>
          </div>

          {/* Accordion List */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 px-1">
              <span>
                {audience === 'all'
                  ? 'پرسش‌های کلیدی کارفرمایان و فریلنسرها'
                  : audience === 'client'
                    ? 'راهنمای ویژه کارفرمایان و صاحبان پروژه'
                    : 'راهنمای ویژه فریلنسرها و فروشندگان شاپ'}
              </span>
              <span className="tabular-nums">{formatNumber(visibleItems.length)} پرسش</span>
            </div>

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white overflow-hidden">
              {visibleItems.map((item, idx) => {
                const isOpen = openId === item.id;
                const panelId = `faq-panel-${item.id}`;
                const buttonId = `faq-trigger-${item.id}`;

                return (
                  <div key={item.id}>
                    <h3>
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenId(isOpen ? '' : item.id)}
                        className="w-full text-right px-5 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-4 hover:bg-slate-50/80 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 cursor-pointer"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="tabular-nums font-medium">
                              {formatNumber(idx + 1).padStart(2, '۰')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.audience === 'client'
                                  ? 'text-blue-700 font-medium'
                                  : 'text-emerald-700 font-medium'
                              }
                            >
                              {item.audience === 'client' ? 'کارفرمایان' : 'فریلنسرها'}
                            </span>
                          </div>
                          <span className="block text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
                            {item.question}
                          </span>
                        </div>

                        <ChevronDown
                          aria-hidden="true"
                          className={`w-5 h-5 text-slate-400 shrink-0 mt-1 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-blue-700' : ''
                          }`}
                        />
                      </button>
                    </h3>

                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        className="px-5 sm:px-6 pb-5 pt-0.5 text-sm text-slate-600 leading-7"
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
