import { useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Check,
  Code2,
  Compass,
  FileText,
  PenTool,
  Star,
  Target,
} from 'lucide-react';
import { TOP_FREELANCERS } from '../data/homeShowcase';
import { formatNumber } from '../lib/format';
import type { CategoryId } from '../types';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';

interface TopFreelancersSectionProps {
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
}

const FREELANCER_TABS: {
  id: CategoryId;
  label: string;
  Icon: typeof Code2;
}[] = [
  { id: 'design', label: 'طراحی و خلاقیت', Icon: PenTool },
  { id: 'web-dev', label: 'توسعه نرم‌افزار و آی‌تی', Icon: Code2 },
  { id: 'content', label: 'تولید محتوا و ترجمه', Icon: FileText },
  { id: 'marketing', label: 'بازاریابی و فروش', Icon: Target },
  { id: 'admin', label: 'مالی و کسب‌وکار', Icon: Briefcase },
  { id: 'engineering', label: 'مهندسی و معماری', Icon: Compass },
];

export function TopFreelancersSection({
  onOpenFreelancerProfile,
}: TopFreelancersSectionProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('design');

  const visibleFreelancers = TOP_FREELANCERS.filter((f) => f.category === activeCategory);

  return (
    <section className="border-t border-slate-200 bg-white py-14">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-slate-900">برترین فریلنسرها</h2>
            <p className="text-sm text-slate-600">
              متخصصان احرازهویت‌شده با بالاترین امتیاز کیفیت، خوش‌قولی و رضایت کارفرمایان در پروژه‌لینکس
            </p>
          </div>
        </div>

        {/* Underline Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="دسته‌بندی برترین فریلنسرها"
          className="flex items-center gap-2 sm:gap-6 overflow-x-auto border-b border-slate-200 pb-0"
        >
          {FREELANCER_TABS.map(({ id, label, Icon }) => {
            const isActive = activeCategory === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveCategory(id)}
                className={`inline-flex items-center gap-2 px-3 py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-emerald-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* 3-Column Verified Freelancer Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visibleFreelancers.map((freelancer) => (
            <article
              key={freelancer.uid}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center text-center justify-between gap-5 hover:border-slate-300 transition-colors"
            >
              <div className="w-full flex flex-col items-center space-y-3">
                {/* Circular Avatar */}
                <div
                  className={`w-20 h-20 rounded-full flex items-center justify-center text-xl font-bold tracking-tight ${freelancer.avatarTone}`}
                  aria-hidden="true"
                >
                  {freelancer.initials}
                </div>

                {/* Display Name + Verified Check */}
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 justify-center">
                    <h3 className="text-base font-bold text-slate-900">
                      {freelancer.displayName}
                    </h3>
                    <BadgeCheck
                      className="w-4 h-4 text-sky-500 shrink-0"
                      aria-label="هویت تاییدشده"
                    />
                  </div>
                  <div className="text-xs font-semibold text-amber-600">
                    فریلنسر برتر · <span dir="ltr" className="font-mono text-slate-400 font-normal">@{freelancer.handle}</span>
                  </div>
                </div>

                {/* Clean Inline Stats Row (Zero Pills) */}
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums pt-1">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {freelancer.rating.toFixed(1)}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>{formatNumber(freelancer.reviewsCount)} نظر کارفرما</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    {formatNumber(freelancer.completedProjects)} پروژه انجام‌شده
                  </span>
                </div>

                {/* Bio Excerpt */}
                <p className="text-xs text-slate-600 leading-6 line-clamp-2 max-w-sm pt-1">
                  {freelancer.bio}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenFreelancerProfile({
                    uid: freelancer.uid,
                    displayName: freelancer.displayName,
                    headline: freelancer.headline,
                  })
                }
                className="w-full py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:border-emerald-700 hover:text-emerald-800 rounded-lg transition-colors cursor-pointer"
              >
                مشاهده پروفایل
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
