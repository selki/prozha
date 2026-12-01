import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  Star,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatToman } from '../lib/format';
import { fetchPublicPersonality, fetchPublicResume } from '../services/phase2';
import { fetchPublicProfile, type ReviewAggregate } from '../services/reviews';
import {
  ACCOUNT_ROLE_LABELS,
  AVAILABILITY_LABELS,
  CATEGORY_MAP,
  DISC_STYLE_LABELS,
  ENTITY_TYPE_LABELS,
  TEAM_SIZE_LABELS,
  WORK_STYLE_LABELS,
  type PersonalityResultItem,
  type PublicProfileItem,
  type ResumeItem,
  type ReviewRefType,
  type ReviewTargetRole,
  type ShopPackageItem,
} from '../types';
import { PersonalityProfileView } from './PersonalityProfileView';
import { RatingReviewSection } from './RatingReviewSection';

export interface FreelancerProfileTarget {
  uid: string;
  displayName: string;
  headline?: string;
  initialTab?: ReviewTargetRole;
  initialSection?: 'freelancer' | 'employer' | 'resume' | 'personality';
  preselectedRef?: { refType: ReviewRefType; refId: string } | null;
}

interface FreelancerProfileModalProps {
  target: FreelancerProfileTarget | null;
  onClose: () => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function FreelancerProfileModal({
  target,
  onClose,
  onOpenPackage,
  onNotify,
}: FreelancerProfileModalProps) {
  const { shopPackages, catalogSyncedToDb } = useMarketplace();

  const [publicProfile, setPublicProfile] = useState<PublicProfileItem | null>(null);
  const [publicResume, setPublicResume] = useState<ResumeItem | null>(null);
  const [publicPersonality, setPublicPersonality] = useState<PersonalityResultItem | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [activeTab, setActiveTab] = useState<'freelancer' | 'employer' | 'resume' | 'personality'>(
    'freelancer',
  );
  const [liveAgg, setLiveAgg] = useState<ReviewAggregate | null>(null);

  useEffect(() => {
    if (!target) {
      setPublicProfile(null);
      setPublicResume(null);
      setPublicPersonality(null);
      setLiveAgg(null);
      return;
    }
    setActiveTab(target.initialSection || target.initialTab || 'freelancer');
    let active = true;
    setLoadingProfile(true);
    Promise.all([
      fetchPublicProfile(target.uid, {
        displayName: target.displayName,
        headline: target.headline,
      }).catch(
        (): PublicProfileItem => ({
          uid: target.uid,
          displayName: target.displayName,
          headline: target.headline || 'عضو فعال در پروژه‌لینکس',
          skills: [],
          completedProjects: 0,
          rating: 0,
        }),
      ),
      fetchPublicResume(target.uid),
      fetchPublicPersonality(target.uid),
    ])
      .then(([prof, res, pers]) => {
        if (active) {
          setPublicProfile(prof);
          setPublicResume(res);
          setPublicPersonality(pers);
          if (!target.initialSection && !target.initialTab && prof?.accountRole === 'employer') {
            setActiveTab('employer');
          }
        }
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [target]);

  const sellerPackages = useMemo(() => {
    if (!target) return [];
    return shopPackages.filter((pkg) => pkg.sellerId === target.uid);
  }, [shopPackages, target]);

  if (!target) return null;

  const displayName = publicProfile?.displayName || target.displayName;
  const headline = publicProfile?.headline || target.headline || 'عضو فعال در پروژه‌لینکس';
  const displayedRating =
    liveAgg && liveAgg.count > 0
      ? liveAgg.overallAvg
      : publicProfile?.rating || 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`پروفایل ${displayName}`}
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="bg-slate-50 border border-slate-200 rounded-2xl max-w-4xl w-full my-6 overflow-hidden shadow-xl">
        {/* Top Profile Header */}
        <div className="bg-white border-b border-slate-200 p-6 sm:p-8 flex items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                {publicProfile?.accountRole
                  ? ACCOUNT_ROLE_LABELS[publicProfile.accountRole]
                  : activeTab === 'employer'
                    ? 'پروفایل کارفرما'
                    : 'پروفایل تخصصی فریلنسر'}
              </span>
              <span aria-hidden="true">·</span>
              {publicProfile?.identityStatus === 'verified' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>هویت تاییدشده با شاهکار</span>
                </span>
              ) : (
                <span className="font-medium text-slate-600">عضو فعال پروژه‌لینکس</span>
              )}
              {publicProfile?.city && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{publicProfile.city}</span>
                  </span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-bold text-slate-900">{displayName}</h2>
            <p className="text-sm text-slate-600">{headline}</p>

            {!loadingProfile && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  <span>
                    {displayedRating > 0 ? `${displayedRating.toFixed(1)} از ۵` : 'بدون امتیاز'}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatNumber(liveAgg?.count || 0)} دیدگاه تاییدشده</span>
                <span aria-hidden="true">·</span>
                <span>
                  {formatNumber(publicProfile?.completedProjects || 0)} همکاری تکمیل‌شده
                </span>
                {typeof publicProfile?.experienceYears === 'number' &&
                  publicProfile.experienceYears > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatNumber(publicProfile.experienceYears)} سال سابقه</span>
                    </>
                  )}
                {typeof publicProfile?.hourlyRate === 'number' &&
                  publicProfile.hourlyRate > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>نرخ ساعتی: {formatToman(publicProfile.hourlyRate)}</span>
                    </>
                  )}
                {publicProfile?.availability && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-medium">
                      {AVAILABILITY_LABELS[publicProfile.availability]}
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Employer Organization Metadata (if present) */}
            {(publicProfile?.companyName || publicProfile?.companyIndustry) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{publicProfile.companyName || 'کارفرما'}</span>
                </span>
                {publicProfile.entityType && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{ENTITY_TYPE_LABELS[publicProfile.entityType]}</span>
                  </>
                )}
                {publicProfile.companyIndustry && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>حوزه: {publicProfile.companyIndustry}</span>
                  </>
                )}
                {publicProfile.teamSize && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{TEAM_SIZE_LABELS[publicProfile.teamSize]}</span>
                  </>
                )}
              </div>
            )}

            {/* External Safe Links */}
            {(publicProfile?.portfolioUrl || publicProfile?.companyWebsite) && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                {publicProfile.portfolioUrl &&
                  /^https?:\/\//i.test(publicProfile.portfolioUrl) && (
                    <a
                      href={publicProfile.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                    >
                      <span>مشاهده نمونه‌کار بیرونی</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                {publicProfile.companyWebsite &&
                  /^https?:\/\//i.test(publicProfile.companyWebsite) && (
                    <a
                      href={publicProfile.companyWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                    >
                      <span>وب‌سایت شرکت</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
              </div>
            )}

            {publicProfile && publicProfile.skills.length > 0 && (
              <div className="text-xs text-slate-500 pt-1">
                <span className="font-semibold text-slate-700 ml-1.5">مهارت‌ها:</span>
                {publicProfile.skills.join(' · ')}
              </div>
            )}

            {publicPersonality && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5 text-xs text-slate-700">
                <span className="inline-flex items-center gap-1 font-bold text-blue-800">
                  <Compass className="w-3.5 h-3.5 text-blue-700" />
                  <span>
                    تیپ شخصیتی: <span dir="ltr">{publicPersonality.mbtiType}</span> (
                    {publicPersonality.mbtiTitle})
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-600">
                  سبک کار: {WORK_STYLE_LABELS[publicPersonality.workStyle]}
                </span>
                {publicPersonality.disc && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-semibold">
                      DISC: {DISC_STYLE_LABELS[publicPersonality.disc.primaryStyle]}
                    </span>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('personality')}
                  className="text-blue-700 font-semibold hover:underline cursor-pointer mr-1"
                >
                  مشاهده تحلیل کامل
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="بستن پروفایل"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Seller's Published Shop Packages */}
          {sellerPackages.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  بسته‌های خدماتی در پروژه‌لینکس شاپ
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {formatNumber(sellerPackages.length)} بسته فعال
                </span>
              </div>
              <div className="divide-y divide-slate-200">
                {sellerPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs text-slate-500">
                        {CATEGORY_MAP[pkg.category]?.shortLabel} · تحویل{' '}
                        {formatNumber(pkg.basicDays)} روزه
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{pkg.title}</div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        از {formatToman(pkg.basicPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPackage(pkg);
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        مشاهده بسته
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Two-Way Reputation & Public Resume Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('freelancer')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'freelancer'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              امتیاز به‌عنوان فریلنسر
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('employer')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'employer'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              امتیاز به‌عنوان کارفرما
            </button>
            {publicResume && (
              <button
                type="button"
                onClick={() => setActiveTab('resume')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'resume'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-blue-700" />
                <span>رزومه تخصصی</span>
              </button>
            )}
            {publicPersonality && (
              <button
                type="button"
                onClick={() => setActiveTab('personality')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'personality'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-emerald-700" />
                <span>تحلیل شخصیت‌شناسی</span>
              </button>
            )}
          </div>

          {activeTab === 'personality' && publicPersonality ? (
            <PersonalityProfileView result={publicPersonality} audience="public" />
          ) : activeTab === 'resume' && publicResume ? (
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-4 space-y-1">
                <h3 className="text-lg font-bold text-slate-900">{publicResume.fullName}</h3>
                <div className="text-sm font-medium text-blue-700">{publicResume.jobTitle}</div>
                {(publicResume.city || publicResume.contactNote) && (
                  <div className="text-xs text-slate-500">
                    {[publicResume.city, publicResume.contactNote].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>

              {publicResume.summary && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-900">درباره متخصص</div>
                  <p className="text-sm text-slate-700 leading-7 whitespace-pre-line">
                    {publicResume.summary}
                  </p>
                </div>
              )}

              {publicResume.experiences.length > 0 && (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Briefcase className="w-4 h-4 text-blue-700" />
                    <span>سوابق کاری و پروژه‌ها</span>
                  </div>
                  <div className="space-y-3.5 divide-y divide-slate-100">
                    {publicResume.experiences.map((exp, idx) => (
                      <div key={idx} className="pt-3 first:pt-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {exp.role} — {exp.company}
                          </span>
                          <span className="text-xs text-slate-500">{exp.period}</span>
                        </div>
                        {exp.summary && (
                          <p className="text-xs text-slate-600 leading-6">{exp.summary}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {publicResume.educations.length > 0 && (
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <GraduationCap className="w-4 h-4 text-blue-700" />
                    <span>سوابق تحصیلی</span>
                  </div>
                  <div className="space-y-2">
                    {publicResume.educations.map((ed, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700"
                      >
                        <span>
                          <strong>{ed.degree}</strong> {ed.field} — {ed.institution}
                        </span>
                        <span className="text-slate-500">{ed.year}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {publicResume.certifications.length > 0 && (
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Award className="w-4 h-4 text-emerald-700" />
                    <span>گواهینامه‌ها و افتخارات</span>
                  </div>
                  <div className="space-y-1.5">
                    {publicResume.certifications.map((cert, idx) => (
                      <div key={idx} className="text-xs text-slate-700">
                        <strong>{cert.title}</strong>
                        {cert.issuer ? ` · ${cert.issuer}` : ''}
                        {cert.year ? ` (${cert.year})` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {publicResume.skills.length > 0 && (
                <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
                  <span className="font-bold text-slate-900 ml-1.5">مهارت‌های رزومه:</span>
                  {publicResume.skills.join(' · ')}
                </div>
              )}
            </section>
          ) : (
            <RatingReviewSection
              key={`${target.uid}-${activeTab}`}
              mode={activeTab === 'employer' ? 'employer' : 'freelancer'}
              freelancerId={target.uid}
              freelancerName={displayName}
              allowSeedFallback={
                activeTab === 'freelancer' &&
                (!catalogSyncedToDb || target.uid.startsWith('showcase_'))
              }
              preselectedRef={target.preselectedRef}
              onNotify={onNotify}
              onAggregateChange={setLiveAgg}
            />
          )}
        </div>
      </div>
    </div>
  );
}
