import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Timestamp } from 'firebase/firestore';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatToman } from '../lib/format';
import { computeReviewAggregate } from '../services/reviews';
import type { AppView } from '../types';

interface WorkspaceAnalyticsWidgetProps {
  onNavigate: (view: AppView) => void;
}

type RangeMonths = 3 | 6 | 12;
type SeriesMode = 'monthly' | 'cumulative';

interface MonthlyBucket {
  key: string;
  label: string;
  monthlyEarnings: number;
  cumulativeEarnings: number;
  monthlyCompleted: number;
  cumulativeCompleted: number;
  periodReviewCount: number;
  cumulativeReviewCount: number;
  periodAvgRating: number | null;
  cumulativeAvgRating: number | null;
  qualityAvg: number | null;
  communicationAvg: number | null;
  professionalismAvg: number | null;
}

function timestampToDate(ts?: Timestamp | null): Date | null {
  if (!ts || typeof ts.toDate !== 'function') return null;
  try {
    return ts.toDate();
  } catch {
    return null;
  }
}

function monthKeyFromDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(d: Date): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      year: '2-digit',
    }).format(d);
  } catch {
    return `${d.getFullYear()}/${d.getMonth() + 1}`;
  }
}

function formatCompactTomanAxis(value: number): string {
  if (value === 0) return '۰';
  if (value >= 1_000_000_000) {
    const num = (value / 1_000_000_000).toFixed(value % 1_000_000_000 === 0 ? 0 : 1);
    return `${num} میلیارد`;
  }
  if (value >= 1_000_000) {
    const num = (value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1);
    return `${num}م`;
  }
  if (value >= 1_000) {
    const num = Math.round(value / 1_000);
    return `${formatNumber(num)}ه`;
  }
  return formatNumber(value);
}

interface CustomTooltipPayloadItem {
  dataKey?: string | number;
  value?: number | null;
  payload?: MonthlyBucket;
}

function EarningsProjectsTooltip({
  active,
  payload,
  seriesMode,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  seriesMode: SeriesMode;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) return null;
  const row = payload[0].payload;
  const earningsVal =
    seriesMode === 'cumulative' ? row.cumulativeEarnings : row.monthlyEarnings;
  const completedVal =
    seriesMode === 'cumulative' ? row.cumulativeCompleted : row.monthlyCompleted;

  return (
    <div
      dir="rtl"
      className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs space-y-1.5 min-w-[190px]"
    >
      <div className="font-bold text-slate-900 border-b border-slate-100 pb-1">
        {row.label} ({seriesMode === 'cumulative' ? 'تجمعی تا این ماه' : 'عملکرد همین ماه'})
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600">درآمد خالص:</span>
        <span className="font-bold text-blue-700 tabular-nums">{formatToman(earningsVal)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600">تکمیل‌شده:</span>
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatNumber(completedVal)} مورد
        </span>
      </div>
    </div>
  );
}

function RatingTrendTooltip({
  active,
  payload,
  seriesMode,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  seriesMode: SeriesMode;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) return null;
  const row = payload[0].payload;
  const ratingVal =
    seriesMode === 'cumulative' ? row.cumulativeAvgRating : row.periodAvgRating;
  const countVal =
    seriesMode === 'cumulative' ? row.cumulativeReviewCount : row.periodReviewCount;

  return (
    <div
      dir="rtl"
      className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs space-y-1.5 min-w-[200px]"
    >
      <div className="font-bold text-slate-900 border-b border-slate-100 pb-1">
        {row.label} ({seriesMode === 'cumulative' ? 'میانگین تجمعی' : 'امتیاز همین ماه'})
      </div>
      {ratingVal === null ? (
        <div className="text-slate-500">امتیازی در این بازه ثبت نشده است</div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600">میانگین امتیاز:</span>
            <span className="font-bold text-amber-700 tabular-nums">
              {ratingVal.toFixed(1)} از ۵ ({formatNumber(countVal)} دیدگاه)
            </span>
          </div>
          {row.qualityAvg !== null &&
            row.communicationAvg !== null &&
            row.professionalismAvg !== null && (
              <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-500 space-y-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>کیفیت انجام کار</span>
                  <span className="font-semibold text-slate-800">{row.qualityAvg.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ارتباط و پاسخ‌گویی</span>
                  <span className="font-semibold text-slate-800">
                    {row.communicationAvg.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>حرفه‌ای‌گری و تعهد</span>
                  <span className="font-semibold text-slate-800">
                    {row.professionalismAvg.toFixed(1)}
                  </span>
                </div>
              </div>
            )}
        </>
      )}
    </div>
  );
}

export function WorkspaceAnalyticsWidget({ onNavigate }: WorkspaceAnalyticsWidgetProps) {
  const {
    user,
    profile,
    projects,
    myBuyerOrders,
    mySellerOrders,
    escrowsAsPayee,
    myReceivedReviews,
  } = useMarketplace();

  const [rangeMonths, setRangeMonths] = useState<RangeMonths>(6);
  const [seriesMode, setSeriesMode] = useState<SeriesMode>('monthly');

  const analytics = useMemo(() => {
    const uid = user?.uid || '';
    const now = new Date();

    // Generate continuous monthly buckets ending at current month
    const bucketDefs: { key: string; label: string; startMs: number }[] = [];
    for (let offset = rangeMonths - 1; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      bucketDefs.push({
        key: monthKeyFromDate(d),
        label: formatMonthLabel(d),
        startMs: d.getTime(),
      });
    }
    const windowStartKey = bucketDefs[0].key;

    // 1. Released net earnings (from Firestore escrowContracts where payeeId === uid)
    const releasedPayeeEscrows = escrowsAsPayee.filter((e) => e.status === 'released');
    const pendingPayeeEscrowAmount = escrowsAsPayee
      .filter((e) => e.status === 'funded' || e.status === 'delivered')
      .reduce((sum, e) => sum + Math.max(0, e.amount - e.platformFee), 0);

    let totalNetEarnings = 0;
    let priorEarnings = 0;
    const monthlyEarningsMap = new Map<string, number>();

    for (const esc of releasedPayeeEscrows) {
      const net = Math.max(0, esc.amount - esc.platformFee);
      totalNetEarnings += net;
      const dt = timestampToDate(esc.updatedAt) || timestampToDate(esc.createdAt) || now;
      const key = monthKeyFromDate(dt);
      if (key < windowStartKey) {
        priorEarnings += net;
      } else {
        monthlyEarningsMap.set(key, (monthlyEarningsMap.get(key) || 0) + net);
      }
    }

    // 2. Completed engagements (deduplicated completed projects + completed shop orders)
    const completedRecords = new Map<
      string,
      { type: 'project' | 'shop_order'; date: Date }
    >();

    for (const proj of projects) {
      if (
        !proj.isLocalPreview &&
        proj.status === 'completed' &&
        (proj.selectedFreelancerId === uid || proj.clientId === uid)
      ) {
        completedRecords.set(`project:${proj.id}`, {
          type: 'project',
          date: timestampToDate(proj.updatedAt) || timestampToDate(proj.createdAt) || now,
        });
      }
    }

    for (const ord of [...mySellerOrders, ...myBuyerOrders]) {
      if (ord.status === 'completed') {
        completedRecords.set(`shop_order:${ord.id}`, {
          type: 'shop_order',
          date: timestampToDate(ord.updatedAt) || timestampToDate(ord.createdAt) || now,
        });
      }
    }

    let completedProjectsCount = 0;
    let completedOrdersCount = 0;
    let priorCompleted = 0;
    const monthlyCompletedMap = new Map<string, number>();

    for (const rec of completedRecords.values()) {
      if (rec.type === 'project') completedProjectsCount += 1;
      else completedOrdersCount += 1;
      const key = monthKeyFromDate(rec.date);
      if (key < windowStartKey) {
        priorCompleted += 1;
      } else {
        monthlyCompletedMap.set(key, (monthlyCompletedMap.get(key) || 0) + 1);
      }
    }

    const totalCompletedCount = Math.max(
      completedRecords.size,
      profile?.completedProjects || 0,
    );

    // 3. Verified reviews received over time
    const reviewAgg = computeReviewAggregate(myReceivedReviews);
    let priorReviewsCount = 0;
    let priorOverallSum = 0;
    let priorQualitySum = 0;
    let priorCommSum = 0;
    let priorProfSum = 0;

    const monthlyReviewsMap = new Map<
      string,
      { count: number; overallSum: number; qSum: number; cSum: number; pSum: number }
    >();

    for (const rev of myReceivedReviews) {
      const dt = timestampToDate(rev.createdAt) || now;
      const key = monthKeyFromDate(dt);
      if (key < windowStartKey) {
        priorReviewsCount += 1;
        priorOverallSum += rev.overallRating;
        priorQualitySum += rev.qualityRating;
        priorCommSum += rev.communicationRating;
        priorProfSum += rev.professionalismRating;
      } else {
        const entry = monthlyReviewsMap.get(key) || {
          count: 0,
          overallSum: 0,
          qSum: 0,
          cSum: 0,
          pSum: 0,
        };
        entry.count += 1;
        entry.overallSum += rev.overallRating;
        entry.qSum += rev.qualityRating;
        entry.cSum += rev.communicationRating;
        entry.pSum += rev.professionalismRating;
        monthlyReviewsMap.set(key, entry);
      }
    }

    // Build final series
    let runningEarnings = priorEarnings;
    let runningCompleted = priorCompleted;
    let runningReviews = priorReviewsCount;
    let runningOverallSum = priorOverallSum;
    let runningQualitySum = priorQualitySum;
    let runningCommSum = priorCommSum;
    let runningProfSum = priorProfSum;

    const series: MonthlyBucket[] = bucketDefs.map((b) => {
      const mEarnings = monthlyEarningsMap.get(b.key) || 0;
      const mCompleted = monthlyCompletedMap.get(b.key) || 0;
      const mRev = monthlyReviewsMap.get(b.key);

      runningEarnings += mEarnings;
      runningCompleted += mCompleted;

      if (mRev) {
        runningReviews += mRev.count;
        runningOverallSum += mRev.overallSum;
        runningQualitySum += mRev.qSum;
        runningCommSum += mRev.cSum;
        runningProfSum += mRev.pSum;
      }

      return {
        key: b.key,
        label: b.label,
        monthlyEarnings: mEarnings,
        cumulativeEarnings: runningEarnings,
        monthlyCompleted: mCompleted,
        cumulativeCompleted: runningCompleted,
        periodReviewCount: mRev ? mRev.count : 0,
        cumulativeReviewCount: runningReviews,
        periodAvgRating: mRev ? Math.round((mRev.overallSum / mRev.count) * 10) / 10 : null,
        cumulativeAvgRating:
          runningReviews > 0
            ? Math.round((runningOverallSum / runningReviews) * 10) / 10
            : null,
        qualityAvg:
          runningReviews > 0
            ? Math.round((runningQualitySum / runningReviews) * 10) / 10
            : null,
        communicationAvg:
          runningReviews > 0
            ? Math.round((runningCommSum / runningReviews) * 10) / 10
            : null,
        professionalismAvg:
          runningReviews > 0
            ? Math.round((runningProfSum / runningReviews) * 10) / 10
            : null,
      };
    });

    const hasAnyActivity =
      totalNetEarnings > 0 || completedRecords.size > 0 || myReceivedReviews.length > 0;

    return {
      series,
      totalNetEarnings,
      releasedCount: releasedPayeeEscrows.length,
      pendingPayeeEscrowAmount,
      totalCompletedCount,
      completedProjectsCount,
      completedOrdersCount,
      reviewAgg,
      hasAnyActivity,
    };
  }, [
    user,
    profile,
    projects,
    myBuyerOrders,
    mySellerOrders,
    escrowsAsPayee,
    myReceivedReviews,
    rangeMonths,
  ]);

  const earningsDataKey =
    seriesMode === 'cumulative' ? 'cumulativeEarnings' : 'monthlyEarnings';
  const completedDataKey =
    seriesMode === 'cumulative' ? 'cumulativeCompleted' : 'monthlyCompleted';
  const ratingDataKey =
    seriesMode === 'cumulative' ? 'cumulativeAvgRating' : 'periodAvgRating';

  return (
    <section
      aria-label="داشبورد عملکرد، درآمد و امتیازات"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Widget Header & Interactive Controls */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-slate-900">
            تحلیل عملکرد، درآمد و روند امتیازات
          </h2>
          <p className="text-xs text-slate-500">
            گزارش زنده از پرداخت‌های امن آزادشده، پروژه‌ها و سفارش‌های تکمیل‌شده و میانگین رضایت کارفرمایان
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Monthly vs Cumulative Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'monthly' as const, label: 'ماهیانه' },
              { id: 'cumulative' as const, label: 'تجمعی' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSeriesMode(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  seriesMode === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Time Horizon Selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([3, 6, 12] as RangeMonths[]).map((months) => (
              <button
                key={months}
                type="button"
                onClick={() => setRangeMonths(months)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  rangeMonths === months
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {formatNumber(months)} ماه اخیر
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3-Column Tabular KPI Strip (Single Elevation, Hairline Dividers) */}
      <div className="grid grid-cols-1 md:grid-cols-3 border-b border-slate-200 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200">
        <div className="px-6 py-5 space-y-1">
          <div className="text-xs text-slate-500">مجموع درآمد خالص آزادشده</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatToman(analytics.totalNetEarnings)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {formatNumber(analytics.releasedCount)} تسویه موفق
            {analytics.pendingPayeeEscrowAmount > 0
              ? ` · ${formatToman(analytics.pendingPayeeEscrowAmount)} در پرداخت امن فعال`
              : ''}
          </div>
        </div>

        <div className="px-6 py-5 space-y-1">
          <div className="text-xs text-slate-500">پروژه‌ها و خدمات تکمیل‌شده</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatNumber(analytics.totalCompletedCount)} مورد
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {formatNumber(analytics.completedProjectsCount)} پروژه برون‌سپاری ·{' '}
            {formatNumber(analytics.completedOrdersCount)} سفارش شاپ
          </div>
        </div>

        <div className="px-6 py-5 space-y-1">
          <div className="text-xs text-slate-500">میانگین امتیاز کل کارفرمایان</div>
          <div className="text-2xl font-extrabold text-amber-600 tabular-nums">
            {analytics.reviewAgg.count > 0
              ? `${analytics.reviewAgg.overallAvg.toFixed(1)} از ۵`
              : '—'}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {analytics.reviewAgg.count > 0
              ? `بر اساس ${formatNumber(analytics.reviewAgg.count)} دیدگاه تاییدشده`
              : 'پس از ثبت اولین دیدگاه کارفرما محاسبه می‌شود'}
          </div>
        </div>
      </div>

      {/* Charts Grid: Earnings + Completed Projects (7 cols) & Ratings Over Time (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200">
        {/* Primary Chart: Earnings & Completed Projects Over Time */}
        <div className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                درآمد خالص و پروژه‌های تکمیل‌شده ({seriesMode === 'cumulative' ? 'تجمعی' : 'ماهیانه'})
              </h3>
              <p className="text-xs text-slate-500">
                مقایسه روند درآمد آزادشده (تومان) در کنار تعداد همکاری‌های تکمیل‌شده
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" aria-hidden="true" />
                <span>درآمد خالص</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
                <span>پروژه تکمیل‌شده</span>
              </span>
            </div>
          </div>

          <div dir="ltr" className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={analytics.series}
                margin={{ top: 10, right: 8, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="prozhalinxEarningsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="earnings"
                  orientation="left"
                  tickFormatter={formatCompactTomanAxis}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <YAxis
                  yAxisId="projects"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#059669' }}
                  axisLine={false}
                  tickLine={false}
                  width={30}
                />
                <Tooltip
                  content={<EarningsProjectsTooltip seriesMode={seriesMode} />}
                />
                <Area
                  yAxisId="earnings"
                  type="monotone"
                  dataKey={earningsDataKey}
                  name="درآمد خالص"
                  stroke="#1d4ed8"
                  strokeWidth={2.25}
                  fill="url(#prozhalinxEarningsFill)"
                  activeDot={{ r: 5, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 2 }}
                />
                <Bar
                  yAxisId="projects"
                  dataKey={completedDataKey}
                  name="پروژه تکمیل‌شده"
                  fill="#059669"
                  barSize={18}
                  radius={[4, 4, 0, 0]}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Secondary Chart: Average Ratings Over Time */}
        <div className="lg:col-span-5 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                روند میانگین امتیازات ({seriesMode === 'cumulative' ? 'تجمعی' : 'ماهیانه'})
              </h3>
              <p className="text-xs text-slate-500">
                میانگین کیفیت، ارتباط و حرفه‌ای‌گری در بازه ۱ تا ۵ ستاره
              </p>
            </div>
            {analytics.reviewAgg.count > 0 && (
              <span className="text-xs font-bold text-amber-700 tabular-nums">
                {analytics.reviewAgg.overallAvg.toFixed(1)} / ۵
              </span>
            )}
          </div>

          <div dir="ltr" className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={analytics.series}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip content={<RatingTrendTooltip seriesMode={seriesMode} />} />
                <Line
                  type="monotone"
                  dataKey={ratingDataKey}
                  name="میانگین امتیاز"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 4, fill: '#ffffff', stroke: '#d97706', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#d97706', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Contextual Empty-State Guidance Strip When No Completed Activity Exists Yet */}
      {!analytics.hasAnyActivity && (
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            با تکمیل اولین پروژه یا سفارش پروژه‌لینکس شاپ و آزادسازی وجه پرداخت امن، نمودار درآمد خالص، تعداد پروژه‌ها و روند امتیازات شما به‌صورت خودکار به‌روزرسانی می‌شود.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              مشاهده پروژه‌ها
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              انتشار بسته در شاپ
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
