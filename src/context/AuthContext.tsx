import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { SEED_ARTICLES, SEED_PROJECTS, SEED_SHOP_PACKAGES } from '../data/seedCatalog';
import { SEED_AD_CAMPAIGNS, SEED_MONDAY_DEALS } from '../data/phase2Catalog';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  ensureUserProfile,
  seedInitialCatalogIfAdmin,
} from '../services/marketplace';
import { subscribeUserThreads } from '../services/messaging';
import {
  subscribeAllArticlesForAdmin,
  subscribePublishedArticles,
} from '../services/articles';
import {
  removeSavedBookmark,
  savePackageBookmark,
  saveProjectBookmark,
  subscribeUserSavedItems,
} from '../services/bookmarks';
import {
  subscribeFreelancerReviews,
  subscribeUserAuthoredReviews,
} from '../services/reviews';
import { subscribeUserIdentityVerifications } from '../services/identity';
import {
  subscribeActiveAdCampaigns,
  subscribeMyAdCampaigns,
  subscribePublishedMondayDeals,
  subscribeUserInterviewRooms,
  subscribeUserPersonality,
  subscribeUserResume,
} from '../services/phase2';
import {
  subscribeActiveAnnouncements,
  subscribeAllAnnouncementsForAdmin,
  subscribeUserNotifications,
} from '../services/notifications';
import {
  ADMIN_EMAIL,
  type AdCampaignItem,
  type AdminAnnouncementItem,
  type AppView,
  type ArticleItem,
  type EscrowContractItem,
  type IdentityVerificationItem,
  type InterviewRoomItem,
  type MondayDealItem,
  type NotificationCategory,
  type PersonalityResultItem,
  type ProjectItem,
  type ProjectThreadItem,
  type ResumeItem,
  type ReviewItem,
  type SavedItem,
  type ShopOrderItem,
  type ShopPackageItem,
  type UserNotificationItem,
  type UserProfile,
  type WalletTransactionItem,
} from '../types';

export interface LiveNotificationAlert {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  senderName?: string;
  refId?: string;
  targetView?: AppView;
  targetTab?: string;
}

interface MarketplaceContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  projects: ProjectItem[];
  shopPackages: ShopPackageItem[];
  articles: ArticleItem[];
  adminArticles: ArticleItem[];
  mondayDeals: MondayDealItem[];
  activeAds: AdCampaignItem[];
  myAdCampaigns: AdCampaignItem[];
  myResume: ResumeItem | null;
  myPersonality: PersonalityResultItem | null;
  myInterviewRooms: InterviewRoomItem[];
  myBuyerOrders: ShopOrderItem[];
  mySellerOrders: ShopOrderItem[];
  escrowsAsPayer: EscrowContractItem[];
  escrowsAsPayee: EscrowContractItem[];
  walletTransactions: WalletTransactionItem[];
  projectThreads: ProjectThreadItem[];
  myAuthoredReviews: ReviewItem[];
  myReceivedReviews: ReviewItem[];
  myIdentityVerifications: IdentityVerificationItem[];
  savedItems: SavedItem[];
  savedProjectIds: Set<string>;
  savedPackageIds: Set<string>;
  notifications: UserNotificationItem[];
  announcements: AdminAnnouncementItem[];
  adminAnnouncements: AdminAnnouncementItem[];
  seenAnnouncementIds: Set<string>;
  markAnnouncementSeen: (announcementId: string) => void;
  markAllAnnouncementsSeen: () => void;
  unreadNotificationsCount: number;
  latestLiveAlert: LiveNotificationAlert | null;
  dismissLiveAlert: () => void;
  toggleProjectBookmark: (project: ProjectItem) => Promise<'saved' | 'removed'>;
  togglePackageBookmark: (pkg: ShopPackageItem) => Promise<'saved' | 'removed'>;
  removeBookmark: (item: SavedItem) => Promise<void>;
  loadingCatalog: boolean;
  catalogSyncedToDb: boolean;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [dbProjects, setDbProjects] = useState<ProjectItem[]>([]);
  const [dbShopPackages, setDbShopPackages] = useState<ShopPackageItem[]>([]);
  const [dbArticles, setDbArticles] = useState<ArticleItem[]>([]);
  const [adminArticles, setAdminArticles] = useState<ArticleItem[]>([]);
  const [dbMondayDeals, setDbMondayDeals] = useState<MondayDealItem[]>([]);
  const [dbActiveAds, setDbActiveAds] = useState<AdCampaignItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [myBuyerOrders, setMyBuyerOrders] = useState<ShopOrderItem[]>([]);
  const [mySellerOrders, setMySellerOrders] = useState<ShopOrderItem[]>([]);
  const [escrowsAsPayer, setEscrowsAsPayer] = useState<EscrowContractItem[]>([]);
  const [escrowsAsPayee, setEscrowsAsPayee] = useState<EscrowContractItem[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransactionItem[]>([]);
  const [projectThreads, setProjectThreads] = useState<ProjectThreadItem[]>([]);
  const [myAuthoredReviews, setMyAuthoredReviews] = useState<ReviewItem[]>([]);
  const [myReceivedReviews, setMyReceivedReviews] = useState<ReviewItem[]>([]);
  const [myIdentityVerifications, setMyIdentityVerifications] = useState<IdentityVerificationItem[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [myResume, setMyResume] = useState<ResumeItem | null>(null);
  const [myPersonality, setMyPersonality] = useState<PersonalityResultItem | null>(null);
  const [myAdCampaigns, setMyAdCampaigns] = useState<AdCampaignItem[]>([]);
  const [myInterviewRooms, setMyInterviewRooms] = useState<InterviewRoomItem[]>([]);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [activeAnnouncementsRaw, setActiveAnnouncementsRaw] = useState<AdminAnnouncementItem[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<AdminAnnouncementItem[]>([]);
  const [seenAnnouncementIds, setSeenAnnouncementIds] = useState<Set<string>>(() => new Set());
  const [latestLiveAlert, setLatestLiveAlert] = useState<LiveNotificationAlert | null>(null);

  const notifHydratedRef = useRef(false);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());
  const annHydratedRef = useRef(false);
  const knownAnnIdsRef = useRef<Set<string>>(new Set());
  const currentUidRef = useRef<string | null>(null);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      (profile?.role === 'admin' || user.email === ADMIN_EMAIL),
  );

  // Public catalog listeners (strictly rule-enforced queries)
  useEffect(() => {
    const qProjects = query(collection(db, 'projects'), where('isPublic', '==', true));
    const qPackages = query(collection(db, 'shopPackages'), where('isPublished', '==', true));

    let projectsLoaded = false;
    let packagesLoaded = false;
    const checkDone = () => {
      if (projectsLoaded && packagesLoaded) {
        setLoadingCatalog(false);
      }
    };

    const unsubProjects = onSnapshot(
      qProjects,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProjectItem, 'id'>),
        }));
        setDbProjects(sortByCreatedDesc(rows));
        projectsLoaded = true;
        checkDone();
      },
      (err) => {
        projectsLoaded = true;
        checkDone();
        handleFirestoreError(err, OperationType.LIST, 'projects');
      },
    );

    const unsubPackages = onSnapshot(
      qPackages,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ShopPackageItem, 'id'>),
        }));
        setDbShopPackages(sortByCreatedDesc(rows));
        packagesLoaded = true;
        checkDone();
      },
      (err) => {
        packagesLoaded = true;
        checkDone();
        handleFirestoreError(err, OperationType.LIST, 'shopPackages');
      },
    );

    const unsubArticles = subscribePublishedArticles((rows) => {
      setDbArticles(rows);
    });

    const unsubMondayDeals = subscribePublishedMondayDeals((rows) => {
      setDbMondayDeals(rows);
    });

    const unsubActiveAds = subscribeActiveAdCampaigns((rows) => {
      setDbActiveAds(rows);
    });

    const unsubAnnouncements = subscribeActiveAnnouncements((rows) => {
      setActiveAnnouncementsRaw(rows);
      if (!annHydratedRef.current) {
        for (const a of rows) {
          knownAnnIdsRef.current.add(a.id);
        }
        annHydratedRef.current = true;
      } else {
        const fresh = rows.find(
          (a) =>
            !knownAnnIdsRef.current.has(a.id) &&
            a.authorId !== currentUidRef.current,
        );
        for (const a of rows) {
          knownAnnIdsRef.current.add(a.id);
        }
        if (fresh) {
          setLatestLiveAlert({
            id: `ann_${fresh.id}`,
            title: fresh.title,
            body: fresh.body,
            category: 'admin_announcement',
            senderName: fresh.authorName || 'مدیریت پروژه‌لینکس',
            refId: fresh.id,
            targetView: 'workspace',
            targetTab: 'notifications',
          });
        }
      }
    });

    return () => {
      unsubProjects();
      unsubPackages();
      unsubArticles();
      unsubMondayDeals();
      unsubActiveAds();
      unsubAnnouncements();
    };
  }, []);

  // Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          await ensureUserProfile(fbUser);
          await seedInitialCatalogIfAdmin(fbUser);
        } catch (err) {
          console.error('Failed to initialize profile:', err);
        }
      } else {
        setProfile(null);
        setMyBuyerOrders([]);
        setMySellerOrders([]);
        setEscrowsAsPayer([]);
        setEscrowsAsPayee([]);
        setWalletTransactions([]);
        setProjectThreads([]);
        setMyAuthoredReviews([]);
        setMyReceivedReviews([]);
        setMyIdentityVerifications([]);
        setAdminArticles([]);
        setSavedItems([]);
        setMyResume(null);
        setMyPersonality(null);
        setMyAdCampaigns([]);
        setMyInterviewRooms([]);
        setNotifications([]);
        setAdminAnnouncements([]);
        setSeenAnnouncementIds(new Set());
        setLatestLiveAlert(null);
        notifHydratedRef.current = false;
        knownNotifIdsRef.current = new Set();
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    currentUidRef.current = user?.uid || null;
    if (!user) return;
    try {
      const raw = window.localStorage.getItem(`prozhalinx_seen_ann_${user.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSeenAnnouncementIds(new Set(parsed.filter((v): v is string => typeof v === 'string')));
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setSeenAnnouncementIds(new Set());
  }, [user]);

  // Admin-only full articles & announcements listeners
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminArticles([]);
      setAdminAnnouncements([]);
      return;
    }
    const unsubAdminArticles = subscribeAllArticlesForAdmin((rows) => {
      setAdminArticles(rows);
    });
    const unsubAdminAnnouncements = subscribeAllAnnouncementsForAdmin((rows) => {
      setAdminAnnouncements(rows);
    });
    return () => {
      unsubAdminArticles();
      unsubAdminAnnouncements();
    };
  }, [authReady, isAdmin]);

  // Authenticated user listeners (strictly attached only when authReady && user)
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const unsubBuyerOrders = onSnapshot(
      query(collection(db, 'shopOrders'), where('buyerId', '==', uid)),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ShopOrderItem, 'id'>),
        }));
        setMyBuyerOrders(sortByCreatedDesc(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shopOrders'),
    );

    const unsubSellerOrders = onSnapshot(
      query(collection(db, 'shopOrders'), where('sellerId', '==', uid)),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ShopOrderItem, 'id'>),
        }));
        setMySellerOrders(sortByCreatedDesc(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shopOrders'),
    );

    const unsubPayerEscrow = onSnapshot(
      query(collection(db, 'escrowContracts'), where('payerId', '==', uid)),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EscrowContractItem, 'id'>),
        }));
        setEscrowsAsPayer(sortByCreatedDesc(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'escrowContracts'),
    );

    const unsubPayeeEscrow = onSnapshot(
      query(collection(db, 'escrowContracts'), where('payeeId', '==', uid)),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EscrowContractItem, 'id'>),
        }));
        setEscrowsAsPayee(sortByCreatedDesc(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'escrowContracts'),
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'walletTransactions'), where('userId', '==', uid)),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WalletTransactionItem, 'id'>),
        }));
        setWalletTransactions(sortByCreatedDesc(rows));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'walletTransactions'),
    );

    const unsubThreads = subscribeUserThreads(user, (rows) => {
      setProjectThreads(rows);
    });

    const unsubMyReviews = subscribeUserAuthoredReviews(uid, (rows) => {
      setMyAuthoredReviews(rows);
    });

    const unsubReceivedReviews = subscribeFreelancerReviews(uid, false, (rows) => {
      setMyReceivedReviews(rows);
    });

    const unsubSavedItems = subscribeUserSavedItems(uid, (rows) => {
      setSavedItems(rows);
    });

    const unsubIdentity = subscribeUserIdentityVerifications(uid, (rows) => {
      setMyIdentityVerifications(rows);
    });

    const unsubResume = subscribeUserResume(uid, (res) => {
      setMyResume(res);
    });

    const unsubPersonality = subscribeUserPersonality(uid, (res) => {
      setMyPersonality(res);
    });

    const unsubMyAds = subscribeMyAdCampaigns(uid, (rows) => {
      setMyAdCampaigns(rows);
    });

    const unsubInterviews = subscribeUserInterviewRooms(uid, (rows) => {
      setMyInterviewRooms(rows);
    });

    notifHydratedRef.current = false;
    knownNotifIdsRef.current = new Set();

    const unsubNotifications = subscribeUserNotifications(uid, (rows) => {
      setNotifications(rows);
      if (!notifHydratedRef.current) {
        for (const item of rows) {
          knownNotifIdsRef.current.add(item.id);
        }
        notifHydratedRef.current = true;
      } else {
        const newlyArrived = rows.find(
          (item) => !item.isRead && !knownNotifIdsRef.current.has(item.id),
        );
        for (const item of rows) {
          knownNotifIdsRef.current.add(item.id);
        }
        if (newlyArrived) {
          setLatestLiveAlert({
            id: newlyArrived.id,
            title: newlyArrived.title,
            body: newlyArrived.body,
            category: newlyArrived.category,
            senderName: newlyArrived.senderName,
            refId: newlyArrived.refId,
            targetView: newlyArrived.targetView || 'workspace',
            targetTab: newlyArrived.targetTab || 'notifications',
          });
        }
      }
    });

    return () => {
      unsubUser();
      unsubBuyerOrders();
      unsubSellerOrders();
      unsubPayerEscrow();
      unsubPayeeEscrow();
      unsubTx();
      unsubThreads();
      unsubMyReviews();
      unsubReceivedReviews();
      unsubSavedItems();
      unsubIdentity();
      unsubResume();
      unsubPersonality();
      unsubMyAds();
      unsubInterviews();
      unsubNotifications();
    };
  }, [authReady, user]);

  const projects = useMemo<ProjectItem[]>(() => {
    if (dbProjects.length > 0) return dbProjects;
    return SEED_PROJECTS.map((item) => ({ ...item, createdAt: null, updatedAt: null }));
  }, [dbProjects]);

  const shopPackages = useMemo<ShopPackageItem[]>(() => {
    if (dbShopPackages.length > 0) return dbShopPackages;
    return SEED_SHOP_PACKAGES.map((item) => ({ ...item, createdAt: null, updatedAt: null }));
  }, [dbShopPackages]);

  const articles = useMemo<ArticleItem[]>(() => {
    if (dbArticles.length > 0) return dbArticles;
    return SEED_ARTICLES.map((item) => ({ ...item, createdAt: null, updatedAt: null }));
  }, [dbArticles]);

  const mondayDeals = useMemo<MondayDealItem[]>(() => {
    if (dbMondayDeals.length > 0) return dbMondayDeals;
    return SEED_MONDAY_DEALS.map((item) => ({ ...item, createdAt: null, updatedAt: null }));
  }, [dbMondayDeals]);

  const activeAds = useMemo<AdCampaignItem[]>(() => {
    if (dbActiveAds.length > 0) return dbActiveAds;
    return SEED_AD_CAMPAIGNS.map((item) => ({ ...item, createdAt: null, updatedAt: null }));
  }, [dbActiveAds]);

  const catalogSyncedToDb = dbProjects.length > 0 || dbShopPackages.length > 0;

  const savedProjectIds = useMemo(
    () => new Set(savedItems.filter((i) => i.itemType === 'project').map((i) => i.itemId)),
    [savedItems],
  );

  const savedPackageIds = useMemo(
    () => new Set(savedItems.filter((i) => i.itemType === 'shop_package').map((i) => i.itemId)),
    [savedItems],
  );

  const announcements = useMemo<AdminAnnouncementItem[]>(() => {
    const role = profile?.accountRole;
    return activeAnnouncementsRaw.filter((a) => {
      if (a.targetAudience === 'all' || isAdmin) return true;
      if (!role || role === 'both') return true;
      if (a.targetAudience === 'freelancers') return role === 'freelancer';
      if (a.targetAudience === 'employers') return role === 'employer';
      return true;
    });
  }, [activeAnnouncementsRaw, profile?.accountRole, isAdmin]);

  const markAnnouncementSeen = useCallback(
    (announcementId: string) => {
      setSeenAnnouncementIds((prev) => {
        if (prev.has(announcementId)) return prev;
        const next = new Set(prev);
        next.add(announcementId);
        if (user) {
          try {
            window.localStorage.setItem(
              `prozhalinx_seen_ann_${user.uid}`,
              JSON.stringify(Array.from(next).slice(-200)),
            );
          } catch {
            // ignore storage errors
          }
        }
        return next;
      });
    },
    [user],
  );

  const markAllAnnouncementsSeen = useCallback(() => {
    setSeenAnnouncementIds((prev) => {
      const next = new Set(prev);
      for (const a of announcements) {
        next.add(a.id);
      }
      if (user) {
        try {
          window.localStorage.setItem(
            `prozhalinx_seen_ann_${user.uid}`,
            JSON.stringify(Array.from(next).slice(-200)),
          );
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  }, [announcements, user]);

  const dismissLiveAlert = useCallback(() => {
    setLatestLiveAlert(null);
  }, []);

  const unreadNotificationsCount = useMemo(() => {
    if (!user) return 0;
    const unreadPersonal = notifications.filter((n) => !n.isRead).length;
    const unseenAnnouncements = announcements.filter((a) => !seenAnnouncementIds.has(a.id)).length;
    return unreadPersonal + unseenAnnouncements;
  }, [user, notifications, announcements, seenAnnouncementIds]);

  const toggleProjectBookmark = async (project: ProjectItem): Promise<'saved' | 'removed'> => {
    if (!user) {
      throw new Error('برای نشان کردن پروژه‌ها ابتدا با حساب گوگل وارد شوید.');
    }
    if (savedProjectIds.has(project.id)) {
      await removeSavedBookmark(user, 'project', project.id);
      return 'removed';
    }
    await saveProjectBookmark(user, project);
    return 'saved';
  };

  const togglePackageBookmark = async (pkg: ShopPackageItem): Promise<'saved' | 'removed'> => {
    if (!user) {
      throw new Error('برای نشان کردن بسته‌های شاپ ابتدا با حساب گوگل وارد شوید.');
    }
    if (savedPackageIds.has(pkg.id)) {
      await removeSavedBookmark(user, 'shop_package', pkg.id);
      return 'removed';
    }
    await savePackageBookmark(user, pkg);
    return 'saved';
  };

  const removeBookmark = async (item: SavedItem): Promise<void> => {
    if (!user) {
      throw new Error('برای حذف نشان ابتدا وارد حساب کاربری شوید.');
    }
    await removeSavedBookmark(user, item.itemType, item.itemId);
  };

  const signInWithGoogle = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <MarketplaceContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        signingIn,
        signInWithGoogle,
        logout,
        projects,
        shopPackages,
        articles,
        adminArticles,
        mondayDeals,
        activeAds,
        myAdCampaigns,
        myResume,
        myPersonality,
        myInterviewRooms,
        myBuyerOrders,
        mySellerOrders,
        escrowsAsPayer,
        escrowsAsPayee,
        walletTransactions,
        projectThreads,
        myAuthoredReviews,
        myReceivedReviews,
        myIdentityVerifications,
        savedItems,
        savedProjectIds,
        savedPackageIds,
        notifications,
        announcements,
        adminAnnouncements,
        seenAnnouncementIds,
        markAnnouncementSeen,
        markAllAnnouncementsSeen,
        unreadNotificationsCount,
        latestLiveAlert,
        dismissLiveAlert,
        toggleProjectBookmark,
        togglePackageBookmark,
        removeBookmark,
        loadingCatalog,
        catalogSyncedToDb,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
}
