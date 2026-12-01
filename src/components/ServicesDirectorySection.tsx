import { useState } from 'react';
import {
  Briefcase,
  Code2,
  Compass,
  FileText,
  PenTool,
  Sparkles,
  Target,
} from 'lucide-react';
import { SERVICE_DIRECTORY_TABS, type ServiceDirectoryTab } from '../data/homeShowcase';

interface ServicesDirectorySectionProps {
  onOpenPostProject: () => void;
  onOpenConsultation: () => void;
  onQuickSearch: (term: string, target: 'projects' | 'shop') => void;
}

const TAB_ICONS: Record<ServiceDirectoryTab['id'], typeof Code2> = {
  top: Sparkles,
  'web-dev': Code2,
  content: FileText,
  design: PenTool,
  marketing: Target,
  engineering: Compass,
  admin: Briefcase,
};

export function ServicesDirectorySection({
  onOpenPostProject,
  onOpenConsultation,
  onQuickSearch,
}: ServicesDirectorySectionProps) {
  const [activeTabId, setActiveTabId] = useState<ServiceDirectoryTab['id']>('top');

  const activeTab =
    SERVICE_DIRECTORY_TABS.find((t) => t.id === activeTabId) || SERVICE_DIRECTORY_TABS[0];

  return (
    <section className="border-t border-slate-200 bg-white py-14">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-10">
        {/* High-Conversion Order Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-10 border-b border-slate-200">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              همین الان پروژه‌ی خود را سفارش دهید
            </h2>
            <p className="text-sm text-slate-600">
              در کمتر از دو دقیقه پروژه خود را ثبت کنید یا برای انتخاب بهترین متخصص مشاوره رایگان بگیرید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenConsultation}
              className="px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              درخواست مشاوره رایگان
            </button>
            <button
              type="button"
              onClick={onOpenPostProject}
              className="px-7 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              ثبت پروژه
            </button>
          </div>
        </div>

        {/* Interactive Service Directory Tabs */}
        <div className="space-y-6">
          <div
            role="tablist"
            aria-label="فهرست سرویس‌های پرطرفدار پروژه‌لینکس"
            className="flex flex-wrap items-center gap-2"
          >
            {SERVICE_DIRECTORY_TABS.map((tab) => {
              const Icon = TAB_ICONS[tab.id];
              const isActive = activeTabId === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* 4-Column Clickable Services Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3.5 pt-2">
            {activeTab.items.map((item) => (
              <button
                key={`${activeTab.id}-${item.label}`}
                type="button"
                onClick={() => onQuickSearch(item.query, item.target)}
                className="text-right text-sm text-slate-700 hover:text-emerald-700 transition-colors py-1 cursor-pointer truncate"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
