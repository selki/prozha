import { useMemo, useState } from 'react';
import { ArrowUpLeft, Bookmark, BookmarkX, Search } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate, formatToman } from '../lib/format';
import {
  CATEGORY_MAP,
  PROJECT_STATUS_LABELS,
  type AppView,
  type ProjectItem,
  type SavedItem,
  type ShopPackageItem,
} from '../types';
import { MediaFrame } from './MediaFrame';

interface SavedItemsPanelProps {
  onNavigate: (view: AppView) => void;
  onOpenProject: (project: ProjectItem) => void;
  onOpenPackage: (pkg: ShopPackageItem) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function SavedItemsPanel({
  onNavigate,
  onOpenProject,
  onOpenPackage,
  onNotify,
}: SavedItemsPanelProps) {
  const { savedItems, projects, shopPackages, removeBookmark } = useMarketplace();
  const [filterType, setFilterType] = useState<'all' | 'project' | 'shop_package'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, ProjectItem>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const packageMap = useMemo(() => {
    const map = new Map<string, ShopPackageItem>();
    for (const pkg of shopPackages) map.set(pkg.id, pkg);
    return map;
  }, [shopPackages]);

  const savedProjects = useMemo(
    () => savedItems.filter((item) => item.itemType === 'project'),
    [savedItems],
  );

  const savedPackages = useMemo(
    () => savedItems.filter((item) => item.itemType === 'shop_package'),
    [savedItems],
  );

  const matchesSearch = (item: SavedItem) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.ownerName.toLowerCase().includes(q) ||
      (CATEGORY_MAP[item.category]?.label || '').toLowerCase().includes(q)
    );
  };

  const visibleProjects = useMemo(() => {
    if (filterType === 'shop_package') return [];
    return savedProjects.filter(matchesSearch);
  }, [savedProjects, filterType, searchTerm]);

  const visiblePackages = useMemo(() => {
    if (filterType === 'project') return [];
    return savedPackages.filter(matchesSearch);
  }, [savedPackages, filterType, searchTerm]);

  const handleRemove = async (item: SavedItem) => {
    setRemovingId(item.id);
    try {
      await removeBookmark(item);
      onNotify(
        item.itemType === 'project'
          ? 'پروژه از فهرست نشان‌شده‌ها حذف شد.'
          : 'بسته خدماتی از فهرست نشان‌شده‌ها حذف شد.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف مورد نشان‌شده.', 'error');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Segmented Filter + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {[
            { id: 'all', label: `همه نشان‌شده‌ها (${formatNumber(savedItems.length)})` },
            { id: 'project', label: `پروژه‌های ذخیره‌شده (${formatNumber(savedProjects.length)})` },
            { id: 'shop_package', label: `بسته‌های شاپ (${formatNumber(savedPackages.length)})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as typeof filterType)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filterType === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جستجو در موارد ذخیره‌شده..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>
      </div>

      {/* Global Empty State */}
      {savedItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="w-11 h-11 mx-auto rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-base font-bold text-slate-900">
              هنوز پروژه یا بسته خدماتی را نشان نکرده‌اید
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              هنگام مرور پروژه‌ها یا بسته‌های پروژه‌لینکس شاپ روی دکمه «ذخیره» کلیک کنید تا برای مقایسه و اقدام سریع در این بخش نگه داشته شوند.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              مرور بازار پروژه‌ها
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              مرور پروژه‌لینکس شاپ
            </button>
          </div>
        </div>
      ) : visibleProjects.length === 0 && visiblePackages.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            موردی مطابق فیلتر یا جستجوی شما در نشان‌شده‌ها یافت نشد.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setFilterType('all');
            }}
            className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
          >
            نمایش همه موارد ذخیره‌شده
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Saved Projects Section */}
          {filterType !== 'shop_package' && visibleProjects.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  پروژه‌های ذخیره‌شده ({formatNumber(visibleProjects.length)})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  مشاهده بازار پروژه‌ها
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white">
                {visibleProjects.map((item) => {
                  const liveProject = projectMap.get(item.itemId) || null;
                  const title = liveProject?.title || item.title;
                  const ownerName = liveProject?.clientName || item.ownerName;
                  const priceMin = liveProject?.budgetMin ?? item.priceMin;
                  const priceMax = liveProject?.budgetMax ?? item.priceMax;
                  const isRemoving = removingId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{CATEGORY_MAP[item.category]?.shortLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>کارفرما: {ownerName}</span>
                          {liveProject ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-blue-700">
                                {PROJECT_STATUS_LABELS[liveProject.status]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatNumber(liveProject.proposalsCount)} پیشنهاد
                              </span>
                            </>
                          ) : (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700">آرشیوشده</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>ذخیره‌شده {formatRelativeDate(item.createdAt)}</span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{title}</h3>

                        <div className="text-xs font-semibold text-slate-700 tabular-nums">
                          بودجه: {formatToman(priceMin)} تا {formatToman(priceMax)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {liveProject && (
                          <button
                            type="button"
                            onClick={() => onOpenProject(liveProject)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <span>مشاهده پروژه</span>
                            <ArrowUpLeft className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => void handleRemove(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 hover:text-red-700 hover:border-red-200 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <BookmarkX className="w-3.5 h-3.5" />
                          <span>{isRemoving ? 'در حال حذف...' : 'حذف نشان'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Saved Shop Packages Section */}
          {filterType !== 'project' && visiblePackages.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  بسته‌های ذخیره‌شده در پروژه‌لینکس شاپ ({formatNumber(visiblePackages.length)})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  مشاهده فروشگاه شاپ
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visiblePackages.map((item) => {
                  const livePkg = packageMap.get(item.itemId) || null;
                  const title = livePkg?.title || item.title;
                  const ownerName = livePkg?.sellerName || item.ownerName;
                  const basicPrice = livePkg?.basicPrice ?? item.priceMin;
                  const coverImage = livePkg?.coverImage || item.coverImage;
                  const isRemoving = removingId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div
                        onClick={() => {
                          if (livePkg) onOpenPackage(livePkg);
                        }}
                        className={livePkg ? 'cursor-pointer' : ''}
                      >
                        <MediaFrame
                          src={coverImage}
                          alt={title}
                          aspectClass="aspect-[4/3]"
                          fallbackTitle={title}
                        />
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-1.5">
                          <div className="text-xs text-slate-500">
                            <span>{CATEGORY_MAP[item.category]?.shortLabel}</span>
                            {' · '}
                            <span>{ownerName}</span>
                            {livePkg && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  تحویل {formatNumber(livePkg.basicDays)} روزه
                                </span>
                              </>
                            )}
                          </div>

                          <h3
                            onClick={() => {
                              if (livePkg) onOpenPackage(livePkg);
                            }}
                            className={`text-sm font-bold text-slate-900 leading-snug line-clamp-2 ${
                              livePkg ? 'hover:text-blue-700 cursor-pointer' : ''
                            }`}
                          >
                            {title}
                          </h3>

                          <div className="text-sm font-bold text-slate-900 tabular-nums pt-0.5">
                            شروع از {formatToman(basicPrice)}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          {livePkg ? (
                            <button
                              type="button"
                              onClick={() => onOpenPackage(livePkg)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <span>مشاهده و سفارش</span>
                              <ArrowUpLeft className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-xs text-amber-700">بسته در دسترس نیست</span>
                          )}

                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => void handleRemove(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <BookmarkX className="w-3.5 h-3.5" />
                            <span>{isRemoving ? 'حذف...' : 'حذف'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
