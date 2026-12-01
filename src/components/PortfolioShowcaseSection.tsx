import { useState } from 'react';
import { ArrowUpLeft, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { PORTFOLIO_WORKS, type PortfolioWorkItem } from '../data/homeShowcase';
import { CATEGORY_MAP, type ShopPackageItem } from '../types';
import type { FreelancerProfileTarget } from './FreelancerProfileModal';
import { MediaFrame } from './MediaFrame';

interface PortfolioShowcaseSectionProps {
  onOpenFreelancerProfile: (target: FreelancerProfileTarget) => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onOpenPostProject: () => void;
}

export function PortfolioShowcaseSection({
  onOpenFreelancerProfile,
  onOpenPackage,
  onOpenPostProject,
}: PortfolioShowcaseSectionProps) {
  const { shopPackages } = useMarketplace();
  const [selectedWork, setSelectedWork] = useState<PortfolioWorkItem | null>(null);

  const handleOpenLinkedPackage = (work: PortfolioWorkItem) => {
    const matched = work.linkedPackageId
      ? shopPackages.find((p) => p.id === work.linkedPackageId)
      : shopPackages.find((p) => p.category === work.category);
    setSelectedWork(null);
    if (matched) {
      onOpenPackage(matched);
    } else {
      onOpenPostProject();
    }
  };

  return (
    <section className="border-t border-slate-200 bg-white py-14">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-10">
        {/* Clean Editorial Centered Header */}
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            برخی نمونه‌کارهای فریلنسرهای پروژه‌لینکس
          </h2>
          <div className="w-12 h-0.5 bg-emerald-700 mx-auto rounded-full" aria-hidden="true" />
          <p className="text-sm text-slate-600">
            خروجی‌های واقعی تحویل‌شده توسط متخصصان برتر در حوزه‌های طراحی، توسعه وب، سئو و معماری
          </p>
        </div>

        {/* Visual Portfolio Gallery */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {PORTFOLIO_WORKS.map((work) => (
            <button
              key={work.id}
              type="button"
              onClick={() => setSelectedWork(work)}
              className="group relative text-right bg-white border border-slate-200 rounded-2xl overflow-hidden hover:-translate-y-0.5 hover:border-slate-300 transition-all duration-200 cursor-pointer flex flex-col"
            >
              <div className="relative w-full">
                <MediaFrame
                  src={work.image}
                  alt={work.title}
                  aspectClass="aspect-[4/3]"
                  fallbackTitle={work.title}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-4 text-white">
                  <div className="text-[11px] text-emerald-300 font-medium">
                    {CATEGORY_MAP[work.category]?.shortLabel} · {work.freelancerName}
                  </div>
                  <div className="text-sm font-bold leading-snug mt-0.5 line-clamp-1">
                    {work.title}
                  </div>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-xs text-slate-500">
                <span className="truncate">{work.deliverableNote}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0">
                  <span>جزئیات</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Portfolio Detail Modal */}
      {selectedWork && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={selectedWork.title}
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <div className="text-xs text-emerald-700 font-semibold">
                  {CATEGORY_MAP[selectedWork.category]?.label}
                </div>
                <h3 className="text-base font-bold text-slate-900 truncate mt-0.5">
                  {selectedWork.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWork(null)}
                aria-label="بستن"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <MediaFrame
              src={selectedWork.image}
              alt={selectedWork.title}
              aspectClass="aspect-[16/10]"
              fallbackTitle={selectedWork.title}
            />

            <div className="p-6 space-y-5">
              <p className="text-sm text-slate-700 leading-7">{selectedWork.summary}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-y border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">اجراشده توسط: </span>
                  <button
                    type="button"
                    onClick={() => {
                      const target: FreelancerProfileTarget = {
                        uid: selectedWork.freelancerId,
                        displayName: selectedWork.freelancerName,
                        headline: selectedWork.freelancerHeadline,
                      };
                      setSelectedWork(null);
                      onOpenFreelancerProfile(target);
                    }}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {selectedWork.freelancerName}
                  </button>
                  <span className="text-slate-400"> · {selectedWork.freelancerHeadline}</span>
                </div>
                <span className="text-slate-500">{selectedWork.deliverableNote}</span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWork(null);
                    onOpenPostProject();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  ثبت پروژه مشابه
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenLinkedPackage(selectedWork)}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  مشاهده بسته خدماتی مرتبط
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
