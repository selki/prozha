import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber } from '../lib/format';
import type { AppView } from '../types';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAuthModal: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'projects', label: 'پروژه‌ها' },
  { id: 'shop', label: 'پروژه‌لینکس شاپ' },
  { id: 'articles', label: 'مجله و آموزش' },
  { id: 'escrow', label: 'پرداخت امن و کیف پول' },
  { id: 'workspace', label: 'میز کار من' },
];

export function TopNav({ activeView, onNavigate, onOpenAuthModal }: TopNavProps) {
  const { user, profile, signingIn, unreadNotificationsCount } = useMarketplace();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 print:hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-xl font-extrabold tracking-tight text-slate-900 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          پروژه‌لینکس
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="ناوبری اصلی"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
                {item.id === 'workspace' && unreadNotificationsCount > 0 && (
                  <span className="mr-1.5 text-[11px] font-bold text-blue-700 tabular-nums">
                    ({formatNumber(unreadNotificationsCount)})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('workspace')}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate cursor-pointer"
            >
              {profile?.displayName || user.displayName || 'حساب کاربری'}
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={onOpenAuthModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'در حال ورود...' : 'ورود / ثبت‌نام'}
            </button>
          )}

          <button
            type="button"
            aria-label="منوی ناوبری"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-slate-700 hover:text-slate-900 rounded-lg border border-slate-200 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-6 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-right px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
                {item.id === 'workspace' && unreadNotificationsCount > 0 && (
                  <span className="mr-1.5 text-xs font-bold text-blue-700 tabular-nums">
                    ({formatNumber(unreadNotificationsCount)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
