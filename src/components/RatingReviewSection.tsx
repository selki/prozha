import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate } from '../lib/format';
import {
  buildReviewId,
  computeReviewAggregate,
  submitVerifiedReview,
  subscribeEmployerReviews,
  subscribeFreelancerReviews,
  subscribePackageReviews,
  type ReviewAggregate,
} from '../services/reviews';
import {
  EMPLOYER_REVIEW_CRITERIA,
  REVIEW_CRITERIA,
  type ReviewItem,
  type ReviewRefType,
  type ReviewTargetRole,
} from '../types';

export interface EligibleEngagement {
  refType: ReviewRefType;
  refId: string;
  refTitle: string;
  packageId: string;
  freelancerId: string;
  freelancerName: string;
  targetRole: ReviewTargetRole;
}

interface RatingReviewSectionProps {
  mode: 'package' | 'freelancer' | 'employer';
  freelancerId: string;
  freelancerName: string;
  packageId?: string;
  allowSeedFallback?: boolean;
  preselectedRef?: { refType: ReviewRefType; refId: string } | null;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onAggregateChange?: (agg: ReviewAggregate) => void;
  title?: string;
}

interface StarRatingInputProps {
  id: string;
  label: string;
  description: string;
  value: number;
  onChange: (next: number) => void;
}

function StarRatingInput({ id, label, description, value, onChange }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeValue = hovered ?? value;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 border-b border-slate-100 last:border-b-0">
      <div className="space-y-0.5">
        <label htmlFor={id} className="block text-sm font-semibold text-slate-900">
          {label}
        </label>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <div
          id={id}
          role="radiogroup"
          aria-label={label}
          className="flex items-center gap-1"
          onMouseLeave={() => setHovered(null)}
        >
          {[1, 2, 3, 4, 5].map((score) => {
            const filled = score <= activeValue;
            return (
              <button
                key={score}
                type="button"
                role="radio"
                aria-checked={value === score}
                aria-label={`${formatNumber(score)} از ۵ ستاره برای ${label}`}
                onMouseEnter={() => setHovered(score)}
                onClick={() => onChange(score)}
                className="p-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-blue-700 transition-transform hover:scale-110 cursor-pointer"
              >
                <Star
                  className={`w-5 h-5 transition-colors ${
                    filled
                      ? 'fill-amber-400 text-amber-500'
                      : 'fill-transparent text-slate-300'
                  }`}
                />
              </button>
            );
          })}
        </div>
        <span className="text-xs font-bold text-slate-800 tabular-nums w-12 text-left">
          {formatNumber(value)} از ۵
        </span>
      </div>
    </div>
  );
}

function StaticStars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const rounded = Math.round(value);
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`امتیاز ${value.toFixed(1)} از ۵`}>
      {[1, 2, 3, 4, 5].map((idx) => (
        <Star
          key={idx}
          className={`${iconClass} ${
            idx <= rounded
              ? 'fill-amber-400 text-amber-500'
              : 'fill-transparent text-slate-200'
          }`}
        />
      ))}
    </span>
  );
}

export function RatingReviewSection({
  mode,
  freelancerId,
  freelancerName,
  packageId,
  allowSeedFallback = false,
  preselectedRef = null,
  onNotify,
  onAggregateChange,
  title,
}: RatingReviewSectionProps) {
  const { user, profile, projects, myBuyerOrders, myAuthoredReviews } = useMarketplace();

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedEngagementKey, setSelectedEngagementKey] = useState('');
  const [qualityRating, setQualityRating] = useState(5);
  const [communicationRating, setCommunicationRating] = useState(5);
  const [professionalismRating, setProfessionalismRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    let unsub: (() => void) | undefined;
    if (mode === 'package' && packageId) {
      unsub = subscribePackageReviews(packageId, allowSeedFallback, (rows) => {
        setReviews(rows);
        setLoading(false);
      });
    } else if (mode === 'employer' && freelancerId) {
      unsub = subscribeEmployerReviews(freelancerId, (rows) => {
        setReviews(rows);
        setLoading(false);
      });
    } else if (freelancerId) {
      unsub = subscribeFreelancerReviews(freelancerId, allowSeedFallback, (rows) => {
        setReviews(rows);
        setLoading(false);
      });
    } else {
      setReviews([]);
      setLoading(false);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [mode, packageId, freelancerId, allowSeedFallback]);

  const aggregate = useMemo(() => computeReviewAggregate(reviews), [reviews]);

  useEffect(() => {
    if (onAggregateChange) {
      onAggregateChange(aggregate);
    }
  }, [aggregate, onAggregateChange]);

  const reviewedIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const r of reviews) set.add(r.id);
    for (const r of myAuthoredReviews) set.add(r.id);
    return set;
  }, [reviews, myAuthoredReviews]);

  const { eligibleEngagements, completedCountForScope } = useMemo(() => {
    if (!user || user.uid === freelancerId) {
      return { eligibleEngagements: [] as EligibleEngagement[], completedCountForScope: 0 };
    }

    const completed: EligibleEngagement[] = [];

    if (mode === 'package' && packageId) {
      for (const ord of myBuyerOrders) {
        if (
          ord.status === 'completed' &&
          ord.buyerId === user.uid &&
          ord.packageId === packageId &&
          ord.sellerId === freelancerId
        ) {
          completed.push({
            refType: 'shop_order',
            refId: ord.id,
            refTitle: ord.packageTitle,
            packageId: ord.packageId,
            freelancerId: ord.sellerId,
            freelancerName: ord.sellerName,
            targetRole: 'freelancer',
          });
        }
      }
    } else if (mode === 'employer') {
      // Two-way direction: Assigned Freelancer rates Employer on completed project
      for (const proj of projects) {
        if (
          !proj.isLocalPreview &&
          proj.status === 'completed' &&
          proj.selectedFreelancerId === user.uid &&
          proj.clientId === freelancerId
        ) {
          completed.push({
            refType: 'project',
            refId: proj.id,
            refTitle: proj.title,
            packageId: '',
            freelancerId: proj.clientId,
            freelancerName: proj.clientName || freelancerName,
            targetRole: 'employer',
          });
        }
      }
    } else {
      for (const proj of projects) {
        if (
          !proj.isLocalPreview &&
          proj.status === 'completed' &&
          proj.clientId === user.uid &&
          proj.selectedFreelancerId === freelancerId
        ) {
          completed.push({
            refType: 'project',
            refId: proj.id,
            refTitle: proj.title,
            packageId: '',
            freelancerId: proj.selectedFreelancerId,
            freelancerName: proj.selectedFreelancerName || freelancerName,
            targetRole: 'freelancer',
          });
        }
      }
      for (const ord of myBuyerOrders) {
        if (
          ord.status === 'completed' &&
          ord.buyerId === user.uid &&
          ord.sellerId === freelancerId
        ) {
          completed.push({
            refType: 'shop_order',
            refId: ord.id,
            refTitle: ord.packageTitle,
            packageId: ord.packageId,
            freelancerId: ord.sellerId,
            freelancerName: ord.sellerName,
            targetRole: 'freelancer',
          });
        }
      }
    }

    const unreviewed = completed.filter(
      (eng) => !reviewedIdSet.has(buildReviewId(eng.refType, eng.refId, eng.targetRole)),
    );

    return {
      eligibleEngagements: unreviewed,
      completedCountForScope: completed.length,
    };
  }, [user, mode, packageId, freelancerId, freelancerName, projects, myBuyerOrders, reviewedIdSet]);

  useEffect(() => {
    if (eligibleEngagements.length === 0) {
      setSelectedEngagementKey('');
      return;
    }
    if (preselectedRef) {
      const wantedKey = `${preselectedRef.refType}:${preselectedRef.refId}`;
      if (eligibleEngagements.some((e) => `${e.refType}:${e.refId}` === wantedKey)) {
        setSelectedEngagementKey(wantedKey);
        return;
      }
    }
    if (!eligibleEngagements.some((e) => `${e.refType}:${e.refId}` === selectedEngagementKey)) {
      const first = eligibleEngagements[0];
      setSelectedEngagementKey(`${first.refType}:${first.refId}`);
    }
  }, [eligibleEngagements, preselectedRef, selectedEngagementKey]);

  const activeEngagement = useMemo(
    () =>
      eligibleEngagements.find((e) => `${e.refType}:${e.refId}` === selectedEngagementKey) || null,
    [eligibleEngagements, selectedEngagementKey],
  );

  const draftOverall =
    Math.round(((qualityRating + communicationRating + professionalismRating) / 3) * 10) / 10;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !activeEngagement) return;
    setSubmitting(true);
    try {
      await submitVerifiedReview(user, profile, {
        refType: activeEngagement.refType,
        refId: activeEngagement.refId,
        refTitle: activeEngagement.refTitle,
        packageId: activeEngagement.packageId,
        freelancerId: activeEngagement.freelancerId,
        freelancerName: activeEngagement.freelancerName,
        targetRole: activeEngagement.targetRole,
        qualityRating,
        communicationRating,
        professionalismRating,
        comment,
      });
      setComment('');
      setQualityRating(5);
      setCommunicationRating(5);
      setProfessionalismRating(5);
      onNotify(
        activeEngagement.targetRole === 'employer'
          ? 'امتیاز و دیدگاه شما برای این کارفرما با موفقیت ثبت شد.'
          : 'امتیاز و دیدگاه تاییدشده شما با موفقیت ثبت و منتشر شد.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت امتیاز و دیدگاه.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const activeCriteria = mode === 'employer' ? EMPLOYER_REVIEW_CRITERIA : REVIEW_CRITERIA;

  const heading =
    title ||
    (mode === 'package'
      ? 'امتیازها و دیدگاه‌های خریداران این بسته'
      : mode === 'employer'
        ? 'امتیازها و ارزیابی فریلنسرها از این کارفرما'
        : 'امتیازها و سوابق رضایت کارفرمایان');

  const isViewingSelf = Boolean(user && user.uid === freelancerId);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">{heading}</h2>
        <span className="text-xs text-slate-500 tabular-nums">
          {aggregate.count > 0
            ? `${formatNumber(aggregate.count)} دیدگاه تاییدشده`
            : 'هنوز دیدگاهی ثبت نشده است'}
        </span>
      </div>

      {/* Aggregate Score & 3-Criterion Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-5 border-y border-slate-100 items-center">
        <div className="md:col-span-4 space-y-1.5">
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900 tabular-nums">
              {aggregate.count > 0 ? aggregate.overallAvg.toFixed(1) : '—'}
            </span>
            <span className="text-xs text-slate-500">از ۵</span>
          </div>
          <StaticStars value={aggregate.overallAvg} size="md" />
          <p className="text-xs text-slate-500 pt-1">
            {aggregate.count > 0
              ? `میانگین کل بر اساس ${formatNumber(aggregate.count)} پروژه و سفارش تکمیل‌شده`
              : 'پس از تکمیل اولین همکاری و آزادسازی پرداخت امن نمایش داده می‌شود'}
          </p>
        </div>

        <div className="md:col-span-8 space-y-3">
          {activeCriteria.map((criterion) => {
            const avg =
              criterion.key === 'qualityRating'
                ? aggregate.qualityAvg
                : criterion.key === 'communicationRating'
                  ? aggregate.communicationAvg
                  : aggregate.professionalismAvg;
            const pct = aggregate.count > 0 ? Math.min(100, Math.max(0, (avg / 5) * 100)) : 0;

            return (
              <div key={criterion.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{criterion.label}</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {aggregate.count > 0 ? `${avg.toFixed(1)} از ۵` : '—'}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={criterion.label}
                  aria-valuenow={avg}
                  aria-valuemin={0}
                  aria-valuemax={5}
                  className="h-2 w-full bg-slate-100 rounded-full overflow-hidden"
                >
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Post-Completion Rating Form (Unlocked Only After Completed Project/Service) */}
      {activeEngagement ? (
        <form
          onSubmit={handleSubmitReview}
          className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ثبت امتیاز و دیدگاه برای همکاری تکمیل‌شده
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                تجربه خود از همکاری با {activeEngagement.freelancerName} را در سه معیار تخصصی ارزیابی کنید.
              </p>
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              میانگین امتیاز شما: {draftOverall.toFixed(1)} از ۵
            </div>
          </div>

          {eligibleEngagements.length > 1 ? (
            <div>
              <label
                htmlFor="review-engagement-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                انتخاب پروژه یا سفارش تکمیل‌شده
              </label>
              <select
                id="review-engagement-select"
                value={selectedEngagementKey}
                onChange={(e) => setSelectedEngagementKey(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              >
                {eligibleEngagements.map((eng) => (
                  <option key={`${eng.refType}:${eng.refId}`} value={`${eng.refType}:${eng.refId}`}>
                    {eng.refType === 'shop_order' ? 'سفارش شاپ: ' : 'پروژه: '}
                    {eng.refTitle}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-slate-600 py-1">
              <span className="font-semibold text-emerald-700">همکاری تاییدشده: </span>
              <span>
                {activeEngagement.refType === 'shop_order' ? 'سفارش شاپ' : 'پروژه'} —{' '}
                {activeEngagement.refTitle}
              </span>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg px-4 py-1">
            <StarRatingInput
              id={`rating-quality-${mode}`}
              label={activeCriteria[0].label}
              description={activeCriteria[0].description}
              value={qualityRating}
              onChange={setQualityRating}
            />
            <StarRatingInput
              id={`rating-communication-${mode}`}
              label={activeCriteria[1].label}
              description={activeCriteria[1].description}
              value={communicationRating}
              onChange={setCommunicationRating}
            />
            <StarRatingInput
              id={`rating-professionalism-${mode}`}
              label={activeCriteria[2].label}
              description={activeCriteria[2].description}
              value={professionalismRating}
              onChange={setProfessionalismRating}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor={`review-comment-input-${mode}`}
                className="text-xs font-semibold text-slate-700"
              >
                دیدگاه و تجربه همکاری شما
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {formatNumber(comment.trim().length)} / ۱۵۰۰ کاراکتر
              </span>
            </div>
            <textarea
              id={`review-comment-input-${mode}`}
              rows={3}
              required
              minLength={10}
              maxLength={1500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                mode === 'employer'
                  ? 'شفافیت شرح پروژه، تعامل، پاسخ‌گویی و خوش‌حسابی کارفرما در آزادسازی پرداخت امن را بنویسید...'
                  : 'نقاط قوت، کیفیت تحویل، دقت در زمان‌بندی و تجربه ارتباط با این متخصص را بنویسید...'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500">
              دیدگاه پس از ثبت با برچسب همکاری تکمیل‌شده به صورت عمومی نمایش داده می‌شود.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {submitting ? 'در حال ثبت دیدگاه...' : 'ثبت امتیاز و دیدگاه تاییدشده'}
            </button>
          </div>
        </form>
      ) : !isViewingSelf && user && completedCountForScope > 0 ? (
        <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-lg px-4 py-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>دیدگاه و امتیاز شما برای تمام همکاری‌های تکمیل‌شده در این بخش ثبت شده است.</span>
        </div>
      ) : !isViewingSelf ? (
        <p className="text-xs text-slate-500">
          {mode === 'employer'
            ? 'ثبت امتیاز برای کارفرما به‌صورت خودکار پس از تکمیل پروژه و تسویه پرداخت امن برای فریلنسر مجری فعال می‌شود.'
            : 'ثبت امتیاز و دیدگاه به صورت خودکار پس از تکمیل پروژه یا آزادسازی پرداخت امن سفارش شاپ برای خریدار فعال می‌شود.'}
        </p>
      ) : null}

      {/* Reviews List */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
        </div>
      ) : reviews.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
          هنوز دیدگاهی برای این{' '}
          {mode === 'package'
            ? 'بسته خدماتی'
            : mode === 'employer'
              ? 'کارفرما از سوی فریلنسرها'
              : 'پروفایل متخصص'}{' '}
          ثبت نشده است.
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {reviews.map((rev) => (
            <article key={rev.id} className="py-5 first:pt-1 last:pb-0 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-sm font-bold text-slate-900">{rev.reviewerName}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-emerald-700">
                      {mode === 'employer'
                        ? 'فریلنسر همکار در پروژه تکمیل‌شده'
                        : rev.refType === 'shop_order'
                          ? 'سفارش شاپ تکمیل‌شده'
                          : 'پروژه تکمیل‌شده'}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-500">{formatRelativeDate(rev.createdAt)}</span>
                  </div>
                  <div className="text-xs text-slate-500">{rev.refTitle}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StaticStars value={rev.overallRating} />
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {rev.overallRating.toFixed(1)}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-7 whitespace-pre-line">{rev.comment}</p>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                <span>
                  {activeCriteria[0].label}:{' '}
                  <strong className="text-slate-800">{formatNumber(rev.qualityRating)}/۵</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeCriteria[1].label}:{' '}
                  <strong className="text-slate-800">{formatNumber(rev.communicationRating)}/۵</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeCriteria[2].label}:{' '}
                  <strong className="text-slate-800">{formatNumber(rev.professionalismRating)}/۵</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
