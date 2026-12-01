/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Bell, ShieldCheck, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { ArticlesView } from './components/ArticlesView';
import { AuthRegistrationModal } from './components/AuthRegistrationModal';
import { ConsultationModal } from './components/ConsultationModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EscrowWalletView } from './components/EscrowWalletView';
import {
  FreelancerProfileModal,
  type FreelancerProfileTarget,
} from './components/FreelancerProfileModal';
import { HomeView } from './components/HomeView';
import { ProjectsView } from './components/ProjectsView';
import { ShopView } from './components/ShopView';
import { TopNav } from './components/TopNav';
import { WorkspaceView, type WorkspaceTab } from './components/WorkspaceView';
import { MarketplaceProvider, useMarketplace } from './context/AuthContext';
import {
  NOTIFICATION_CATEGORY_LABELS,
  type AppView,
  type ArticleItem,
  type CategoryId,
  type ProjectItem,
  type ShopPackageItem,
} from './types';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

function AppShell() {
  const { user, isAdmin, projects, latestLiveAlert, dismissLiveAlert } = useMarketplace();
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectCategory, setProjectCategory] = useState<CategoryId | 'all'>('all');
  const [shopSearch, setShopSearch] = useState('');
  const [shopCategory, setShopCategory] = useState<CategoryId | 'all'>('all');
  const [shopRequestedTab, setShopRequestedTab] = useState<{
    tab: 'packages' | 'monday';
    seq: number;
  } | null>(null);
  const [openCreateProjectSignal, setOpenCreateProjectSignal] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [workspaceRequestedTab, setWorkspaceRequestedTab] = useState<{
    tab: WorkspaceTab;
    seq: number;
  } | null>(null);
  const [consultationModalOpen, setConsultationModalOpen] = useState(false);
  const [activeFreelancerProfile, setActiveFreelancerProfile] =
    useState<FreelancerProfileTarget | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4200);
  }, []);

  useEffect(() => {
    if (!latestLiveAlert) return;
    const timer = window.setTimeout(() => {
      dismissLiveAlert();
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [latestLiveAlert, dismissLiveAlert]);

  const handleOpenLiveAlert = () => {
    if (!latestLiveAlert) return;
    const alert = latestLiveAlert;
    dismissLiveAlert();

    if (alert.targetView === 'projects' && alert.refId) {
      const matched = projects.find((p) => p.id === alert.refId);
      if (matched) {
        handleOpenProject(matched);
        return;
      }
    }

    if (alert.targetView === 'workspace') {
      const targetTab = (alert.targetTab as WorkspaceTab) || 'notifications';
      setWorkspaceRequestedTab((prev) => ({ tab: targetTab, seq: (prev?.seq || 0) + 1 }));
      setActiveView('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (alert.targetView) {
      handleNavigate(alert.targetView);
      return;
    }

    setWorkspaceRequestedTab((prev) => ({ tab: 'notifications', seq: (prev?.seq || 0) + 1 }));
    setActiveView('workspace');
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    if (view !== 'projects') setSelectedProjectId(null);
    if (view !== 'shop') setSelectedPackageId(null);
    if (view !== 'articles') setSelectedArticleId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProject = (project: ProjectItem) => {
    setSelectedProjectId(project.id);
    setActiveView('projects');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPackage = (pkg: ShopPackageItem) => {
    setSelectedPackageId(pkg.id);
    setActiveView('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenArticle = (article: ArticleItem) => {
    setSelectedArticleId(article.id);
    setActiveView('articles');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickSearch = (term: string, target: 'projects' | 'shop') => {
    if (target === 'shop') {
      setShopSearch(term);
      setShopCategory('all');
      setSelectedPackageId(null);
      setActiveView('shop');
    } else {
      setProjectSearch(term);
      setProjectCategory('all');
      setSelectedProjectId(null);
      setActiveView('projects');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterCategory = (cat: CategoryId, target: 'projects' | 'shop') => {
    if (target === 'shop') {
      setShopCategory(cat);
      setShopSearch('');
      setSelectedPackageId(null);
      setActiveView('shop');
    } else {
      setProjectCategory(cat);
      setProjectSearch('');
      setSelectedProjectId(null);
      setActiveView('projects');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPostProject = () => {
    setSelectedProjectId(null);
    setActiveView('projects');
    setOpenCreateProjectSignal((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMondayMarket = () => {
    setSelectedPackageId(null);
    setShopRequestedTab((prev) => ({ tab: 'monday', seq: (prev?.seq || 0) + 1 }));
    setActiveView('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdvertise = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setWorkspaceRequestedTab((prev) => ({ tab: 'ads', seq: (prev?.seq || 0) + 1 }));
    setActiveView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInterviewsTab = () => {
    setWorkspaceRequestedTab((prev) => ({ tab: 'interviews', seq: (prev?.seq || 0) + 1 }));
    setActiveView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminArticles = () => {
    setWorkspaceRequestedTab((prev) => ({ tab: 'articles', seq: (prev?.seq || 0) + 1 }));
    setActiveView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenProject={handleOpenProject}
            onOpenPackage={handleOpenPackage}
            onQuickSearch={handleQuickSearch}
            onOpenPostProject={handleOpenPostProject}
            onFilterCategory={handleFilterCategory}
            onOpenFreelancerProfile={setActiveFreelancerProfile}
            onOpenConsultation={() => setConsultationModalOpen(true)}
            onOpenMondayMarket={handleOpenMondayMarket}
            onOpenAdvertise={handleOpenAdvertise}
          />
        )}

        {activeView === 'projects' && (
          <ProjectsView
            initialSearch={projectSearch}
            initialCategory={projectCategory}
            selectedProjectId={selectedProjectId}
            onSelectProject={(proj) => setSelectedProjectId(proj ? proj.id : null)}
            openCreateModalSignal={openCreateProjectSignal}
            onNotify={notify}
            onGoToWallet={() => handleNavigate('escrow')}
            onOpenFreelancerProfile={setActiveFreelancerProfile}
            onOpenInterviewsTab={handleOpenInterviewsTab}
          />
        )}

        {activeView === 'shop' && (
          <ShopView
            initialSearch={shopSearch}
            initialCategory={shopCategory}
            selectedPackageId={selectedPackageId}
            onSelectPackage={(pkg) => setSelectedPackageId(pkg ? pkg.id : null)}
            requestedTab={shopRequestedTab}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenAdvertise={handleOpenAdvertise}
            onNotify={notify}
            onGoToWallet={() => handleNavigate('escrow')}
            onOrderSuccess={() => handleNavigate('escrow')}
            onOpenFreelancerProfile={setActiveFreelancerProfile}
          />
        )}

        {activeView === 'articles' && (
          <ArticlesView
            selectedArticleId={selectedArticleId}
            onSelectArticle={(art) => setSelectedArticleId(art ? art.id : null)}
            onNavigate={handleNavigate}
            onNotify={notify}
          />
        )}

        {activeView === 'escrow' && (
          <EscrowWalletView
            onNotify={notify}
            onOpenFreelancerProfile={setActiveFreelancerProfile}
          />
        )}

        {activeView === 'workspace' && (
          <WorkspaceView
            onNavigate={handleNavigate}
            onOpenProject={handleOpenProject}
            onOpenPackage={handleOpenPackage}
            onOpenArticle={handleOpenArticle}
            onOpenFreelancerProfile={setActiveFreelancerProfile}
            onOpenRegistrationModal={() => setAuthModalOpen(true)}
            requestedTab={workspaceRequestedTab}
            onNotify={notify}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboard
            onNavigate={handleNavigate}
            onOpenArticleManager={handleOpenAdminArticles}
            onNotify={notify}
          />
        )}
      </main>

      <AuthRegistrationModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onComplete={(openIdentityTab) => {
          setAuthModalOpen(false);
          setActiveView('workspace');
          if (openIdentityTab) {
            setWorkspaceRequestedTab((prev) => ({
              tab: 'identity',
              seq: (prev?.seq || 0) + 1,
            }));
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNotify={notify}
      />

      <FreelancerProfileModal
        target={activeFreelancerProfile}
        onClose={() => setActiveFreelancerProfile(null)}
        onOpenPackage={handleOpenPackage}
        onNotify={notify}
      />

      <ConsultationModal
        open={consultationModalOpen}
        onClose={() => setConsultationModalOpen(false)}
        onNotify={notify}
      />

      <footer className="border-t border-slate-200 bg-white mt-auto print:hidden">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="text-lg font-extrabold text-slate-900 hover:text-emerald-700 transition-colors cursor-pointer"
                >
                  پروژه‌لینکس
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-xs font-mono text-slate-500" dir="ltr">
                  prozhalinx.ir
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <button
                  type="button"
                  onClick={() => handleNavigate('projects')}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  بازار پروژه‌ها
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('shop')}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  پروژه‌لینکس شاپ
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('articles')}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  مجله و آموزش
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('escrow')}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  پرداخت امن
                </button>
                <button
                  type="button"
                  onClick={() => setConsultationModalOpen(true)}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  درخواست مشاوره
                </button>
                <button
                  type="button"
                  onClick={handleOpenMondayMarket}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  دوشنبه‌بازار کارها
                </button>
                <button
                  type="button"
                  onClick={handleOpenAdvertise}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  تبلیغات کسب‌وکارها
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('workspace')}
                  className="hover:text-slate-900 cursor-pointer"
                >
                  میز کار
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className="font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                  >
                    داشبورد مدیریت کل
                  </button>
                )}
              </div>
            </div>

            {/* Trust Verification Seal Box */}
            <div className="border border-slate-200 rounded-xl px-4 py-3 bg-slate-50/60 flex items-center gap-3 shrink-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-slate-900">تضمین پرداخت امن مرحله‌ای</div>
                <div className="text-slate-500">احراز هویت و امتیازهای تاییدشده پروژه‌لینکس</div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span>© تمام حقوق برای بازارکار فریلنسری پروژه‌لینکس (prozhalinx.ir) محفوظ است.</span>
            <span>پشتیبانی و داوری شفاف قراردادها · پرداخت امن Escrow</span>
          </div>
        </div>
      </footer>

      {latestLiveAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-6 right-6 z-50 w-[calc(100vw-3rem)] max-w-sm bg-white border border-blue-200 border-r-4 border-r-blue-700 rounded-xl shadow-xl p-4 space-y-2.5 print:hidden"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <Bell className="w-4 h-4 shrink-0" />
              <span>{NOTIFICATION_CATEGORY_LABELS[latestLiveAlert.category]}</span>
            </div>
            <button
              type="button"
              aria-label="بستن اعلان"
              onClick={dismissLiveAlert}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-900">{latestLiveAlert.title}</div>
            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
              {latestLiveAlert.body}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                dismissLiveAlert();
                setWorkspaceRequestedTab((prev) => ({
                  tab: 'notifications',
                  seq: (prev?.seq || 0) + 1,
                }));
                setActiveView('workspace');
              }}
              className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              مرکز اعلان‌ها
            </button>
            <button
              type="button"
              onClick={handleOpenLiveAlert}
              className="px-3 py-1.5 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              مشاهده فوری
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 left-6 z-50 max-w-md px-5 py-3.5 rounded-xl border text-xs font-semibold shadow-lg transition-all print:hidden ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceProvider>
        <AppShell />
      </MarketplaceProvider>
    </ErrorBoundary>
  );
}
