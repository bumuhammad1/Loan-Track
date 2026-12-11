import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import { toast } from 'sonner';
import {
  Archive,
  ArrowLeftRight,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  History,
  Home,
  Info,
  Languages,
  LogOut,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
  Sun,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Toaster } from '@/components/ui/sonner';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { useI18n } from './locales';
import {
  addTransaction,
  archiveSettledPeople,
  clearActivityLogs,
  computeLedgerSummary,
  createPerson,
  deletePersonAndTransactions,
  deleteTransaction,
  deleteUserAccountAndAllData,
  emptyTrash,
  ensureUserProfile,
  importBackupToCloud,
  migrateLocalStoreToCloud,
  offsetTwoAccounts,
  permanentlyDeleteTrashItem,
  restoreTrashItem,
  saveCustomCurrency,
  settlePersonAccount,
  togglePersonArchive,
  updateDefaultCurrency,
  updatePersonDetails,
  updateTransaction,
  type CreatePersonInput,
  type OffsetAccountsInput,
  type SaveCustomCurrencyInput,
  type TransactionInput,
  type UpdatePersonInput,
} from './services/ledgerService';
import {
  clearLocalStore,
  loadLocalStore,
  localAddTransaction,
  localArchiveSettledPeople,
  localClearActivityLogs,
  localCreatePerson,
  localDeletePersonAndTransactions,
  localDeleteTransaction,
  localEmptyTrash,
  localImportBackup,
  localOffsetTwoAccounts,
  localPermanentlyDeleteTrashItem,
  localRestoreTrashItem,
  localSaveCustomCurrency,
  localSettlePersonAccount,
  localTogglePersonArchive,
  localUpdateDefaultCurrency,
  localUpdatePersonDetails,
  localUpdateTransaction,
  type LocalLedgerState,
} from './services/localLedgerService';
import {
  DEFAULT_CURRENCY,
  type ActivityLog,
  type CurrencyCode,
  type CustomCurrencyRecord,
  type LoanTransaction,
  type Person,
  type TransactionDirection,
  type TrashItem,
  type UserProfile,
} from './types/ledger';
import { buildCurrencyCatalog } from './utils/currencies';
import {
  formatAmount,
  fromCents,
  getNameInitials,
  getRelationLabel,
  isDateDueSoon,
  isDateOverdue,
  roundMoney,
  toCents,
  type LedgerBackupPayload,
} from './utils/formatters';
import {
  COLOR_THEMES,
  COLOR_THEME_STORAGE_KEY,
  getStoredColorTheme,
  getThemeMetaColor,
  type ColorThemeId,
} from './utils/themes';
import { AuthGate } from './components/AuthGate';
import {
  OverviewSummary,
  type CurrencyAggregate,
  type OverviewStats,
} from './components/OverviewSummary';
import { PersonModal } from './components/PersonModal';
import { TransactionModal } from './components/TransactionModal';
import { OffsetModal } from './components/OffsetModal';
import { PersonDetailView } from './components/PersonDetailView';
import { ReportsView } from './components/ReportsView';
import { ActivityTrashView } from './components/ActivityTrashView';
import { AccountModal } from './components/AccountModal';
import { AboutDialog } from './components/AboutDialog';
import { LegalDialog, StandaloneLegalPage } from './components/LegalDialog';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type ActiveTab = 'home' | 'activity' | 'reports';
type PersonFilter = 'all' | 'owed_to_me' | 'i_owe' | 'settled' | 'overdue' | 'archived';
type SortOption = 'recent' | 'highest_owed' | 'highest_debt' | 'name';

export default function App() {
  const { t, lang, dir, toggleLang } = useI18n();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [localModeActive, setLocalModeActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('loan-ledger-mode') === 'local';
  });

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine;
  });
  const [cloudDisconnected, setCloudDisconnected] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);

  // Cloud Firestore State
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [cloudPeople, setCloudPeople] = useState<Person[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<LoanTransaction[]>([]);
  const [cloudCustomCurrencies, setCloudCustomCurrencies] = useState<CustomCurrencyRecord[]>([]);
  const [cloudTrash, setCloudTrash] = useState<TrashItem[]>([]);
  const [cloudActivityLogs, setCloudActivityLogs] = useState<ActivityLog[]>([]);
  const [peopleLoaded, setPeopleLoaded] = useState(false);
  const [txLoaded, setTxLoaded] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Local Device Storage State
  const [localState, setLocalState] = useState<LocalLedgerState>(() => loadLocalStore());
  const localStateRef = useRef(localState);
  localStateRef.current = localState;

  const commitLocalState = useCallback((next: LocalLedgerState) => {
    localStateRef.current = next;
    setLocalState(next);
  }, []);

  const [migratingLocal, setMigratingLocal] = useState(false);
  const [migrationDismissed, setMigrationDismissed] = useState(false);

  if (fatalError) {
    throw fatalError;
  }

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PersonFilter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [searchQuery, setSearchQuery] = useState('');

  // Privacy mask toggle (*.**)
  const [hideAmounts, setHideAmounts] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('loan-ledger-hide-amounts') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('loan-ledger-hide-amounts', String(hideAmounts));
  }, [hideAmounts]);

  // Modals
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalPersonId, setTxModalPersonId] = useState<string | null>(null);
  const [txModalDirection, setTxModalDirection] = useState<TransactionDirection>('given');
  const [editingTx, setEditingTx] = useState<LoanTransaction | null>(null);
  const [offsetModalOpen, setOffsetModalOpen] = useState(false);
  const [offsetInitialPersonId, setOffsetInitialPersonId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [archiveSettledDialogOpen, setArchiveSettledDialogOpen] = useState(false);
  const [archivingSettled, setArchivingSettled] = useState(false);
  const [legalPage, setLegalPage] = useState<'privacy' | 'delete-account' | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const page = params.get('page');
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (page === 'privacy' || hash === 'privacy') return 'privacy';
    if (page === 'delete-account' || hash === 'delete-account') return 'delete-account';
    return null;
  });

  const navigateLegalPage = useCallback((nextPage: 'privacy' | 'delete-account' | null) => {
    setLegalPage(nextPage);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (nextPage) {
      url.searchParams.set('page', nextPage);
      url.hash = '';
    } else {
      url.searchParams.delete('page');
      if (url.hash === '#privacy' || url.hash === '#delete-account') {
        url.hash = '';
      }
    }
    window.history.replaceState(window.history.state, '', url.toString());
  }, []);

  // Hardware back navigation handler for mobile browsers & installed PWA:
  // 1) Close open modal -> 2) Return to Home -> 3) On Home: warn once, exit natively on next press
  const lastBackPressRef = useRef<number>(0);
  const rearmTimerRef = useRef<number | null>(null);
  const navStateRef = useRef({
    selectedPersonId,
    activeTab,
    personModalOpen,
    txModalOpen,
    offsetModalOpen,
    accountModalOpen,
    aboutOpen,
    privacyOpen,
    archiveSettledDialogOpen,
    lang,
  });
  navStateRef.current = {
    selectedPersonId,
    activeTab,
    personModalOpen,
    txModalOpen,
    offsetModalOpen,
    accountModalOpen,
    aboutOpen,
    privacyOpen,
    archiveSettledDialogOpen,
    lang,
  };

  const armBackGuard = useCallback((requireActivation = false) => {
    if (rearmTimerRef.current !== null) {
      window.clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }

    const hasTransientActivation =
      typeof navigator !== 'undefined' && 'userActivation' in navigator
        ? Boolean(navigator.userActivation?.isActive)
        : true;

    if (requireActivation && !hasTransientActivation) {
      return;
    }

    const historyState = window.history.state as {
      pwaGuard?: boolean;
      pwaActivated?: boolean;
    } | null;

    const alreadyArmed =
      Boolean(historyState?.pwaGuard) &&
      (!hasTransientActivation || Boolean(historyState?.pwaActivated));

    if (!alreadyArmed) {
      window.history.pushState(
        { pwaGuard: true, pwaActivated: hasTransientActivation },
        '',
        window.location.href,
      );
    }
  }, []);

  useEffect(() => {
    if (
      selectedPersonId ||
      activeTab !== 'home' ||
      personModalOpen ||
      txModalOpen ||
      offsetModalOpen ||
      accountModalOpen ||
      aboutOpen ||
      privacyOpen ||
      archiveSettledDialogOpen
    ) {
      lastBackPressRef.current = 0;
      armBackGuard(true);
    }
  }, [
    selectedPersonId,
    activeTab,
    personModalOpen,
    txModalOpen,
    offsetModalOpen,
    accountModalOpen,
    aboutOpen,
    privacyOpen,
    archiveSettledDialogOpen,
    armBackGuard,
  ]);

  useEffect(() => {
    const initialState = window.history.state as { pwaGuard?: boolean; pwaBase?: boolean } | null;
    if (!initialState?.pwaGuard && !initialState?.pwaBase) {
      window.history.replaceState(
        { ...(initialState || {}), pwaBase: true },
        '',
        window.location.href,
      );
    }

    const handleUserActivation = () => {
      lastBackPressRef.current = 0;
      armBackGuard(true);
    };

    const handlePopState = () => {
      const state = navStateRef.current;

      // 1. Close any open modal first
      if (state.personModalOpen) {
        setPersonModalOpen(false);
        setEditingPerson(null);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.txModalOpen) {
        setTxModalOpen(false);
        setEditingTx(null);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.offsetModalOpen) {
        setOffsetModalOpen(false);
        setOffsetInitialPersonId(null);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.archiveSettledDialogOpen) {
        setArchiveSettledDialogOpen(false);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.accountModalOpen) {
        setAccountModalOpen(false);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.aboutOpen) {
        setAboutOpen(false);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }
      if (state.privacyOpen) {
        setPrivacyOpen(false);
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }

      // 2. Return from person details or sub-tabs directly to Home
      if (state.selectedPersonId || state.activeTab !== 'home') {
        setSelectedPersonId(null);
        setActiveTab('home');
        lastBackPressRef.current = 0;
        armBackGuard(false);
        return;
      }

      // 3. On Home screen: first press warns and leaves history unarmed for 2.5s
      // so the next press exits the PWA/tab natively; re-arms if user stays.
      lastBackPressRef.current = Date.now();
      toast(state.lang === 'ar' ? 'اضغط مرة أخرى للخروج' : 'Press back again to exit', {
        duration: 2500,
      });

      if (rearmTimerRef.current !== null) {
        window.clearTimeout(rearmTimerRef.current);
      }
      rearmTimerRef.current = window.setTimeout(() => {
        rearmTimerRef.current = null;
        lastBackPressRef.current = 0;
        armBackGuard(false);
      }, 2600);
    };

    window.addEventListener('pointerup', handleUserActivation, { capture: true, passive: true });
    window.addEventListener('touchend', handleUserActivation, { capture: true, passive: true });
    window.addEventListener('click', handleUserActivation, { capture: true, passive: true });
    window.addEventListener('keydown', handleUserActivation, { capture: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      if (rearmTimerRef.current !== null) {
        window.clearTimeout(rearmTimerRef.current);
        rearmTimerRef.current = null;
      }
      window.removeEventListener('pointerup', handleUserActivation, true);
      window.removeEventListener('touchend', handleUserActivation, true);
      window.removeEventListener('click', handleUserActivation, true);
      window.removeEventListener('keydown', handleUserActivation, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [armBackGuard]);

  // Dark / Light theme & App Color Theme
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('loan-ledger-theme') === 'dark';
  });
  const [colorTheme, setColorTheme] = useState<ColorThemeId>(() => getStoredColorTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('loan-ledger-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('loan-ledger-theme', 'light');
    }
    root.dataset.colorTheme = colorTheme;
    localStorage.setItem(COLOR_THEME_STORAGE_KEY, colorTheme);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', getThemeMetaColor(colorTheme, darkMode));
    }
  }, [darkMode, colorTheme]);

  // Network online/offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setCloudDisconnected(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Firebase Auth listener + TWA redirect completion check
  useEffect(() => {
    void getRedirectResult(auth).catch(() => {
      // Redirect cancellation or errors are surfaced via AuthGate when user initiates sign-in
    });
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      userRef.current = firebaseUser;
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setLocalModeActive(false);
        localStorage.setItem('loan-ledger-mode', 'cloud');
      } else {
        setCloudPeople([]);
        setCloudTransactions([]);
        setCloudCustomCurrencies([]);
        setCloudTrash([]);
        setCloudActivityLogs([]);
        setUserProfile(null);
        setSelectedPersonId(null);
        setPeopleLoaded(false);
        setTxLoaded(false);
        setCloudDisconnected(false);
      }
    });
    return unsub;
  }, []);

  // Ensure user profile + live Firestore listeners (primitive deps only)
  const uid = user?.uid;
  useEffect(() => {
    const currentUser = userRef.current;
    if (!authReady || !uid || !currentUser) return;
    setPeopleLoaded(false);
    setTxLoaded(false);

    const reportError = (error: unknown, op: OperationType, path: string) => {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code).toLowerCase()
          : '';
      if (
        code.includes('unavailable') ||
        msg.includes('client is offline') ||
        msg.includes('network') ||
        !navigator.onLine
      ) {
        setCloudDisconnected(true);
        return;
      }
      try {
        handleFirestoreError(error, op, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    };

    void ensureUserProfile(currentUser)
      .then((profile) => {
        setUserProfile(profile);
        setCloudDisconnected(false);
      })
      .catch((err) => {
        reportError(err, OperationType.WRITE, `users/${uid}`);
      });

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (error) => reportError(error, OperationType.GET, `users/${uid}`),
    );

    const peoplePath = `users/${uid}/people`;
    const peopleQuery = query(
      collection(db, 'users', uid, 'people'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubPeople = onSnapshot(
      peopleQuery,
      (snap) => {
        const list: Person[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<Person, 'id'>),
          id: d.id,
        }));
        setCloudPeople(list);
        setPeopleLoaded(true);
      },
      (error) => reportError(error, OperationType.LIST, peoplePath),
    );

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(5000),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list: LoanTransaction[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<LoanTransaction, 'id'>),
          id: d.id,
        }));
        setCloudTransactions(list);
        setTxLoaded(true);
      },
      (error) => reportError(error, OperationType.LIST, txPath),
    );

    const currenciesPath = `users/${uid}/customCurrencies`;
    const currenciesQuery = query(
      collection(db, 'users', uid, 'customCurrencies'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubCurrencies = onSnapshot(
      currenciesQuery,
      (snap) => {
        setCloudCustomCurrencies(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<CustomCurrencyRecord, 'id'>),
            id: d.id,
          })),
        );
      },
      (error) => reportError(error, OperationType.LIST, currenciesPath),
    );

    const trashPath = `users/${uid}/trash`;
    const trashQuery = query(
      collection(db, 'users', uid, 'trash'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubTrash = onSnapshot(
      trashQuery,
      (snap) => {
        setCloudTrash(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<TrashItem, 'id'>),
            id: d.id,
          })),
        );
      },
      (error) => reportError(error, OperationType.LIST, trashPath),
    );

    const logsPath = `users/${uid}/activityLogs`;
    const logsQuery = query(
      collection(db, 'users', uid, 'activityLogs'),
      where('ownerId', '==', uid),
      limit(300),
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setCloudActivityLogs(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<ActivityLog, 'id'>),
            id: d.id,
          })),
        );
      },
      (error) => reportError(error, OperationType.LIST, logsPath),
    );

    return () => {
      unsubProfile();
      unsubPeople();
      unsubTx();
      unsubCurrencies();
      unsubTrash();
      unsubLogs();
    };
  }, [authReady, uid]);

  const storageMode: 'none' | 'cloud' | 'local' = user
    ? 'cloud'
    : localModeActive
      ? 'local'
      : 'none';

  const isLocalMode = storageMode === 'local';
  const isCloudUnavailable = storageMode === 'cloud' && (!isOnline || cloudDisconnected);
  const loadingData = storageMode === 'cloud' && !isCloudUnavailable && (!peopleLoaded || !txLoaded);

  const rawPeople = isLocalMode ? localState.people : cloudPeople;
  const transactions = isLocalMode ? localState.transactions : cloudTransactions;
  const customCurrencies = isLocalMode ? localState.customCurrencies : cloudCustomCurrencies;
  const trashItems = isLocalMode ? localState.trash : cloudTrash;
  const activityLogs = isLocalMode ? localState.activityLogs : cloudActivityLogs;
  const defaultCurrency: CurrencyCode = isLocalMode
    ? localState.defaultCurrency || DEFAULT_CURRENCY
    : userProfile?.defaultCurrency || DEFAULT_CURRENCY;

  const currencyCatalog = useMemo(
    () => buildCurrencyCatalog(customCurrencies),
    [customCurrencies],
  );

  // Map transactions per person
  const transactionsByPerson = useMemo(() => {
    const map = new Map<string, LoanTransaction[]>();
    for (const tx of transactions) {
      const arr = map.get(tx.personId) ?? [];
      arr.push(tx);
      map.set(tx.personId, arr);
    }
    return map;
  }, [transactions]);

  // Reconcile every person card directly with their transactions
  const effectivePeople = useMemo(() => {
    if (storageMode === 'cloud' && !txLoaded) return rawPeople;
    return rawPeople.map((p) => {
      const pTxs = transactionsByPerson.get(p.id) ?? [];
      const summary = computeLedgerSummary(pTxs);
      const latestTxDue =
        pTxs
          .filter((tx) => tx.dueDate && tx.dueDate.trim().length > 0)
          .sort((a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0))[0]
          ?.dueDate?.trim() ?? '';
      const resolvedDueDate =
        summary.netBalance === 0 ? '' : p.dueDate?.trim() || latestTxDue;

      return {
        ...p,
        netBalance: summary.netBalance,
        totalGiven: summary.totalGiven,
        totalReceived: summary.totalReceived,
        transactionCount: summary.transactionCount,
        lastActivityAt: pTxs.length > 0 ? summary.lastActivityAt : p.lastActivityAt,
        dueDate: resolvedDueDate,
      };
    });
  }, [rawPeople, transactionsByPerson, txLoaded, storageMode]);

  const dashboardStats: OverviewStats = useMemo(() => {
    let peopleWhoOweMeAllCount = 0;
    let peopleIOweAllCount = 0;
    let settledCount = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;
    let totalActiveTxCount = 0;

    const currencyMap = new Map<
      CurrencyCode,
      {
        currency: CurrencyCode;
        owedToMeCents: number;
        owedToMeCount: number;
        iOweCents: number;
        iOweCount: number;
        totalGivenCents: number;
        totalReceivedCents: number;
        txCount: number;
        peopleCount: number;
      }
    >();

    const activePeople = effectivePeople.filter((p) => !p.isArchived);
    for (const p of activePeople) {
      const netCents = toCents(p.netBalance);
      const givenCents = toCents(p.totalGiven);
      const receivedCents = toCents(p.totalReceived);
      totalActiveTxCount += p.transactionCount;

      const entry = currencyMap.get(p.currency) ?? {
        currency: p.currency,
        owedToMeCents: 0,
        owedToMeCount: 0,
        iOweCents: 0,
        iOweCount: 0,
        totalGivenCents: 0,
        totalReceivedCents: 0,
        txCount: 0,
        peopleCount: 0,
      };

      entry.totalGivenCents += givenCents;
      entry.totalReceivedCents += receivedCents;
      entry.txCount += p.transactionCount;
      entry.peopleCount += 1;

      if (netCents > 0) {
        entry.owedToMeCents += netCents;
        entry.owedToMeCount += 1;
        peopleWhoOweMeAllCount += 1;
      } else if (netCents < 0) {
        entry.iOweCents += Math.abs(netCents);
        entry.iOweCount += 1;
        peopleIOweAllCount += 1;
      } else {
        settledCount += 1;
      }

      currencyMap.set(p.currency, entry);

      if (isDateOverdue(p.dueDate, p.netBalance)) {
        overdueCount += 1;
      } else if (isDateDueSoon(p.dueDate, p.netBalance)) {
        dueSoonCount += 1;
      }
    }

    let currencyStats: CurrencyAggregate[] = Array.from(currencyMap.values()).map((c) => ({
      currency: c.currency,
      owedToMe: fromCents(c.owedToMeCents),
      owedToMeCount: c.owedToMeCount,
      iOwe: fromCents(c.iOweCents),
      iOweCount: c.iOweCount,
      net: fromCents(c.owedToMeCents - c.iOweCents),
      totalGiven: fromCents(c.totalGivenCents),
      totalReceived: fromCents(c.totalReceivedCents),
      txCount: c.txCount,
      peopleCount: c.peopleCount,
    }));

    if (currencyStats.length === 0) {
      currencyStats = [
        {
          currency: defaultCurrency,
          owedToMe: 0,
          owedToMeCount: 0,
          iOwe: 0,
          iOweCount: 0,
          net: 0,
          totalGiven: 0,
          totalReceived: 0,
          txCount: 0,
          peopleCount: 0,
        },
      ];
    } else {
      currencyStats.sort((a, b) => {
        if (a.currency === defaultCurrency && b.currency !== defaultCurrency) return -1;
        if (b.currency === defaultCurrency && a.currency !== defaultCurrency) return 1;
        return b.totalGiven + b.totalReceived - (a.totalGiven + a.totalReceived);
      });
    }

    return {
      currencyStats,
      isMultiCurrency: currencyStats.length > 1,
      peopleWhoOweMeAllCount,
      peopleIOweAllCount,
      settledCount,
      overdueCount,
      dueSoonCount,
      activeCount: activePeople.length,
      totalActiveTxCount,
    };
  }, [effectivePeople, defaultCurrency]);

  const activeCurrencyFilter =
    currencyFilter && dashboardStats.currencyStats.some((c) => c.currency === currencyFilter)
      ? currencyFilter
      : null;

  const archivedCount = useMemo(
    () => effectivePeople.filter((p) => p.isArchived).length,
    [effectivePeople],
  );

  const visibleFilterTabs = useMemo(() => {
    const tabs: { id: PersonFilter; label: string }[] = [
      { id: 'all', label: t.directory.filterAll },
    ];
    if (dashboardStats.peopleWhoOweMeAllCount > 0) {
      tabs.push({
        id: 'owed_to_me',
        label: `${t.directory.filterOwedToMe} (${dashboardStats.peopleWhoOweMeAllCount})`,
      });
    }
    if (dashboardStats.peopleIOweAllCount > 0) {
      tabs.push({
        id: 'i_owe',
        label: `${t.directory.filterIOwe} (${dashboardStats.peopleIOweAllCount})`,
      });
    }
    if (dashboardStats.settledCount > 0) {
      tabs.push({
        id: 'settled',
        label: `${t.directory.filterSettled} (${dashboardStats.settledCount})`,
      });
    }
    if (dashboardStats.overdueCount > 0) {
      tabs.push({
        id: 'overdue',
        label: `${t.directory.filterOverdue} (${dashboardStats.overdueCount})`,
      });
    }
    if (archivedCount > 0) {
      tabs.push({
        id: 'archived',
        label: `${t.directory.filterArchived} (${archivedCount})`,
      });
    }
    return tabs;
  }, [
    t.directory.filterAll,
    t.directory.filterOwedToMe,
    t.directory.filterIOwe,
    t.directory.filterSettled,
    t.directory.filterOverdue,
    t.directory.filterArchived,
    dashboardStats.peopleWhoOweMeAllCount,
    dashboardStats.peopleIOweAllCount,
    dashboardStats.settledCount,
    dashboardStats.overdueCount,
    archivedCount,
  ]);

  const activeFilter: PersonFilter = visibleFilterTabs.some((tab) => tab.id === filter)
    ? filter
    : 'all';

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return effectivePeople
      .filter((p) => {
        if (activeCurrencyFilter && p.currency !== activeCurrencyFilter) return false;
        if (activeFilter === 'archived') return p.isArchived;
        if (p.isArchived) return false;
        if (activeFilter === 'owed_to_me') return p.netBalance > 0;
        if (activeFilter === 'i_owe') return p.netBalance < 0;
        if (activeFilter === 'settled') return p.netBalance === 0;
        if (activeFilter === 'overdue') return isDateOverdue(p.dueDate, p.netBalance);
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const pTxs = transactionsByPerson.get(p.id) ?? [];
        const matchesNote = pTxs.some((tItem) => tItem.note.toLowerCase().includes(q));
        return (
          p.name.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.notes.toLowerCase().includes(q) ||
          p.currency.toLowerCase().includes(q) ||
          getRelationLabel(p.relation, lang).toLowerCase().includes(q) ||
          matchesNote
        );
      })
      .sort((a, b) => {
        if (sortBy === 'highest_owed') return b.netBalance - a.netBalance;
        if (sortBy === 'highest_debt') return a.netBalance - b.netBalance;
        if (sortBy === 'name') return a.name.localeCompare(b.name, lang);
        const aMs = a.lastActivityAt?.toMillis?.() ?? 0;
        const bMs = b.lastActivityAt?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
  }, [
    effectivePeople,
    activeCurrencyFilter,
    activeFilter,
    sortBy,
    searchQuery,
    transactionsByPerson,
    lang,
  ]);

  const selectedPerson = useMemo(
    () => effectivePeople.find((p) => p.id === selectedPersonId) ?? null,
    [effectivePeople, selectedPersonId],
  );

  const activeCurrencyCounts = useMemo(() => {
    const counts = new Map<CurrencyCode, number>();
    for (const p of effectivePeople) {
      if (!p.isArchived) {
        counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1);
      }
    }
    return counts;
  }, [effectivePeople]);

  const canOffsetAny = useMemo(
    () => Array.from(activeCurrencyCounts.values()).some((count) => count >= 2),
    [activeCurrencyCounts],
  );

  const canOffsetSelectedPerson = Boolean(
    selectedPerson &&
      !selectedPerson.isArchived &&
      (activeCurrencyCounts.get(selectedPerson.currency) ?? 0) >= 2,
  );

  // Refs for stable Undo toast callbacks
  const trashRef = useRef(trashItems);
  trashRef.current = trashItems;
  const peopleRef = useRef(effectivePeople);
  peopleRef.current = effectivePeople;
  const txMapRef = useRef(transactionsByPerson);
  txMapRef.current = transactionsByPerson;

  // Dual-mode Action Handlers
  const handleEnterLocalMode = () => {
    localStorage.setItem('loan-ledger-mode', 'local');
    commitLocalState(loadLocalStore());
    setLocalModeActive(true);
    setSelectedPersonId(null);
    setActiveTab('home');
  };

  const handleLeaveLocalMode = () => {
    localStorage.removeItem('loan-ledger-mode');
    setLocalModeActive(false);
    setSelectedPersonId(null);
  };

  const handleConnectGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
      if (
        isTopLevelWindow &&
        (msg.includes('popup-blocked') || msg.includes('operation-not-supported-in-this-environment'))
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          toast.error(t.auth.errGeneric);
          return;
        }
      }
      toast.error(t.auth.errGeneric);
    }
  };

  const handleClearLocalData = useCallback(() => {
    commitLocalState(clearLocalStore());
    setSelectedPersonId(null);
    setActiveTab('home');
    toast.success(t.legal.clearLocalSuccess);
  }, [commitLocalState, t.legal.clearLocalSuccess]);

  const handleDeleteCloudAccount = useCallback(async () => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    await deleteUserAccountAndAllData(currentUser);
    commitLocalState(clearLocalStore());
    localStorage.removeItem('loan-ledger-mode');
    setLocalModeActive(false);
    setSelectedPersonId(null);
    setActiveTab('home');
    toast.success(t.legal.deleteCloudSuccess);
  }, [commitLocalState, t.legal.deleteCloudSuccess]);

  const handleRetryCloudConnection = async () => {
    if (!uid) return;
    setCheckingConnection(true);
    try {
      await getDocFromServer(doc(db, 'users', uid));
      setIsOnline(navigator.onLine);
      setCloudDisconnected(false);
    } catch {
      setCloudDisconnected(true);
    } finally {
      setCheckingConnection(false);
    }
  };

  const handleMigrateLocalToCloud = async () => {
    if (!uid) return;
    setMigratingLocal(true);
    try {
      const res = await migrateLocalStoreToCloud(
        uid,
        localStateRef.current,
        cloudCustomCurrencies,
        cloudPeople.length === 0,
      );
      commitLocalState(clearLocalStore());
      setMigrationDismissed(false);
      toast.success(t.migration.successToast(res.peopleCount, res.txCount));
    } catch {
      toast.error(t.migration.errorToast);
    } finally {
      setMigratingLocal(false);
    }
  };

  const handleImportJsonBackup = async (
    payload: LedgerBackupPayload,
  ): Promise<{ peopleCount: number; txCount: number }> => {
    if (isLocalMode) {
      const imported = localImportBackup(localStateRef.current, payload);
      commitLocalState(imported.next);
      return { peopleCount: imported.peopleCount, txCount: imported.txCount };
    }
    if (!uid) throw new Error('Not authenticated');
    return importBackupToCloud(uid, payload);
  };

  const handleCreateCustomCurrency = async (
    input: SaveCustomCurrencyInput,
  ): Promise<CurrencyCode> => {
    if (isLocalMode) {
      const res = localSaveCustomCurrency(localStateRef.current, input);
      commitLocalState(res.next);
      return res.code;
    }
    if (!uid) throw new Error('Not authenticated');
    return saveCustomCurrency(uid, input);
  };

  const handleChangeDefaultCurrency = async (currency: CurrencyCode) => {
    if (isLocalMode) {
      commitLocalState(localUpdateDefaultCurrency(localStateRef.current, currency));
      return;
    }
    if (!uid) return;
    await updateDefaultCurrency(uid, currency);
  };

  const handleConfirmArchiveSettled = async () => {
    setArchivingSettled(true);
    try {
      let archivedTotal = 0;
      if (isLocalMode) {
        const res = localArchiveSettledPeople(localStateRef.current);
        commitLocalState(res.next);
        archivedTotal = res.count;
      } else if (uid) {
        archivedTotal = await archiveSettledPeople(uid, effectivePeople);
      }
      setArchiveSettledDialogOpen(false);
      if (filter === 'settled') {
        setFilter('all');
      }
      if (archivedTotal > 0) {
        toast.success(t.directory.archiveSettledSuccess(archivedTotal));
      }
    } catch {
      toast.error(t.directory.archiveSettledError);
    } finally {
      setArchivingSettled(false);
    }
  };

  const openNewPersonModal = () => {
    setEditingPerson(null);
    setPersonModalOpen(true);
  };

  const openEditPersonModal = (person: Person) => {
    setEditingPerson(person);
    setPersonModalOpen(true);
  };

  const openNewTransactionModal = (
    personId: string | null = null,
    direction: TransactionDirection = 'given',
  ) => {
    setEditingTx(null);
    setTxModalPersonId(personId);
    setTxModalDirection(direction);
    setTxModalOpen(true);
  };

  const openEditTransactionModal = (tx: LoanTransaction) => {
    setEditingTx(tx);
    setTxModalPersonId(tx.personId);
    setTxModalDirection(tx.direction);
    setTxModalOpen(true);
  };

  const openOffsetModal = (personId: string | null = null) => {
    setOffsetInitialPersonId(personId);
    setOffsetModalOpen(true);
  };

  const handleConfirmOffset = async (input: OffsetAccountsInput) => {
    if (isLocalMode) {
      commitLocalState(localOffsetTwoAccounts(localStateRef.current, input, lang));
      return;
    }
    if (!uid) throw new Error('Not authenticated');
    const fromPerson = effectivePeople.find((p) => p.id === input.fromPersonId);
    const toPerson = effectivePeople.find((p) => p.id === input.toPersonId);
    if (!fromPerson || !toPerson) {
      throw new Error('Selected account not found');
    }
    const fromTxs = transactionsByPerson.get(fromPerson.id) ?? [];
    const toTxs = transactionsByPerson.get(toPerson.id) ?? [];
    await offsetTwoAccounts(uid, input, fromPerson, fromTxs, toPerson, toTxs, lang);
  };

  const handleSavePerson = async (data: CreatePersonInput | UpdatePersonInput) => {
    if (isLocalMode) {
      if (editingPerson) {
        commitLocalState(
          localUpdatePersonDetails(localStateRef.current, editingPerson.id, data as UpdatePersonInput),
        );
        toast.success(t.personModal.toastUpdated);
      } else {
        const res = localCreatePerson(localStateRef.current, data as CreatePersonInput);
        commitLocalState(res.next);
        setSelectedPersonId(res.personId);
        setActiveTab('home');
        toast.success(t.personModal.toastCreated);
      }
      return;
    }
    if (!uid) return;
    if (editingPerson) {
      await updatePersonDetails(uid, editingPerson.id, data as UpdatePersonInput);
      toast.success(t.personModal.toastUpdated);
    } else {
      const newId = await createPerson(uid, data as CreatePersonInput);
      setSelectedPersonId(newId);
      setActiveTab('home');
      toast.success(t.personModal.toastCreated);
    }
  };

  const handleSaveTransaction = async (data: TransactionInput) => {
    if (isLocalMode) {
      if (editingTx) {
        commitLocalState(localUpdateTransaction(localStateRef.current, editingTx.id, data));
        toast.success(t.txModal.toastUpdated);
      } else {
        commitLocalState(localAddTransaction(localStateRef.current, data));
        toast.success(t.txModal.toastAdded);
      }
      return;
    }
    if (!uid) return;
    const person = effectivePeople.find((p) => p.id === data.personId);
    const personTxs = transactionsByPerson.get(data.personId) ?? [];
    if (editingTx) {
      await updateTransaction(uid, editingTx.id, data, person, personTxs);
      toast.success(t.txModal.toastUpdated);
    } else {
      await addTransaction(uid, data, person, personTxs);
      toast.success(t.txModal.toastAdded);
    }
  };

  const handleQuickCreatePerson = async (
    name: string,
    currency: CurrencyCode,
  ): Promise<string> => {
    if (isLocalMode) {
      const res = localCreatePerson(localStateRef.current, {
        name,
        phone: '',
        relation: 'friend',
        notes: '',
        currency,
        dueDate: '',
      });
      commitLocalState(res.next);
      return res.personId;
    }
    if (!uid) throw new Error('Not authenticated');
    return createPerson(uid, {
      name,
      phone: '',
      relation: 'friend',
      notes: '',
      currency,
      dueDate: '',
    });
  };

  const handleEnsurePersonActive = async (person: Person) => {
    if (!person.isArchived) return;
    if (isLocalMode) {
      commitLocalState(localTogglePersonArchive(localStateRef.current, person, false));
      return;
    }
    if (!uid) throw new Error('Not authenticated');
    await togglePersonArchive(uid, person, false);
  };

  const handleSelectExistingPersonFromModal = async (person: Person) => {
    if (person.isArchived) {
      await handleEnsurePersonActive(person);
      toast.success(t.detail.unarchiveSuccess);
    }
    setPersonModalOpen(false);
    setEditingPerson(null);
    setSelectedPersonId(person.id);
    setActiveTab('home');
  };

  const handleRestoreTrashItem = useCallback(
    async (item: TrashItem) => {
      if (isLocalMode) {
        commitLocalState(localRestoreTrashItem(localStateRef.current, item));
        return;
      }
      if (!uid) return;
      await restoreTrashItem(
        uid,
        item,
        trashRef.current,
        peopleRef.current,
        txMapRef.current,
      );
    },
    [commitLocalState, isLocalMode, uid],
  );

  const handleUndoBySnapshot = useCallback(
    async (fallbackSnapshot: TrashItem) => {
      const liveItem =
        trashRef.current.find((tItem) => tItem.id === fallbackSnapshot.id) ?? fallbackSnapshot;
      try {
        await handleRestoreTrashItem(liveItem);
        toast.success(t.activity.restoreSuccess);
      } catch {
        toast.error(t.activity.restoreError);
      }
    },
    [handleRestoreTrashItem, t.activity.restoreError, t.activity.restoreSuccess],
  );

  const handleDeleteTransactionWithUndo = async (tx: LoanTransaction, person: Person) => {
    const pTxs = transactionsByPerson.get(tx.personId) ?? [];
    let trashId = '';

    if (isLocalMode) {
      const res = localDeleteTransaction(localStateRef.current, tx);
      trashId = res.trashId;
      commitLocalState(res.next);
    } else if (uid) {
      trashId = await deleteTransaction(uid, tx, person, pTxs);
    } else {
      return;
    }

    const fallbackSnapshot: TrashItem = {
      id: trashId,
      ownerId: isLocalMode ? 'local-device' : (uid ?? ''),
      itemType: 'transaction',
      originalId: tx.id,
      batchGroupId: trashId,
      personId: tx.personId,
      personName: person.name,
      currency: person.currency,
      direction: tx.direction,
      amount: roundMoney(tx.amount),
      note: tx.note,
      category: tx.category,
      paymentMethod: tx.paymentMethod,
      occurredAt: tx.occurredAt,
      dueDate: tx.dueDate,
      phone: '',
      relation: '',
      personNotes: '',
      isArchived: false,
      deletedAt: Timestamp.now(),
    };

    toast.success(t.detail.deleteTxSuccess, {
      action: {
        label: t.activity.toastUndoAction,
        onClick: () => void handleUndoBySnapshot(fallbackSnapshot),
      },
    });
  };

  const handleDeletePersonWithUndo = async (person: Person) => {
    const pTxs = transactionsByPerson.get(person.id) ?? [];
    let trashId = '';

    if (isLocalMode) {
      const res = localDeletePersonAndTransactions(localStateRef.current, person);
      trashId = res.trashId;
      commitLocalState(res.next);
    } else if (uid) {
      trashId = await deletePersonAndTransactions(uid, person, pTxs);
    } else {
      return;
    }

    setSelectedPersonId(null);

    const fallbackSnapshot: TrashItem = {
      id: trashId,
      ownerId: isLocalMode ? 'local-device' : (uid ?? ''),
      itemType: 'person',
      originalId: person.id,
      batchGroupId: trashId,
      personId: person.id,
      personName: person.name,
      currency: person.currency,
      direction: 'given',
      amount: roundMoney(Math.abs(person.netBalance)),
      note: '',
      category: 'other',
      paymentMethod: 'other',
      occurredAt: person.lastActivityAt,
      dueDate: person.dueDate,
      phone: person.phone,
      relation: person.relation,
      personNotes: person.notes,
      isArchived: person.isArchived,
      deletedAt: Timestamp.now(),
    };

    toast.success(t.detail.deletePersonSuccess(person.name), {
      action: {
        label: t.activity.toastUndoAction,
        onClick: () => void handleUndoBySnapshot(fallbackSnapshot),
      },
    });
  };

  if (!authReady) {
    return (
      <div
        dir={dir}
        className="min-h-dvh bg-background text-muted-foreground flex items-center justify-center text-sm"
      >
        {t.app.checkingAuth}
      </div>
    );
  }

  if (legalPage) {
    return (
      <>
        <StandaloneLegalPage
          mode={legalPage}
          user={user}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          onBackToApp={() => navigateLegalPage(null)}
          onSwitchMode={(next) => navigateLegalPage(next)}
          onConnectGoogle={handleConnectGoogle}
          onDeleteCloudAccount={handleDeleteCloudAccount}
          onClearLocalData={handleClearLocalData}
        />
        <Toaster theme={darkMode ? 'dark' : 'light'} position="top-center" dir={dir} />
      </>
    );
  }

  if (storageMode === 'none') {
    return (
      <>
        <AuthGate
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          colorTheme={colorTheme}
          onChangeColorTheme={setColorTheme}
          onEnterLocalMode={handleEnterLocalMode}
          onOpenLegalPage={(page) => navigateLegalPage(page)}
        />
        <Toaster theme={darkMode ? 'dark' : 'light'} position="top-center" dir={dir} />
      </>
    );
  }

  const userInitials = isLocalMode
    ? 'L'
    : getNameInitials(user?.displayName || user?.email || 'U', 'U');

  return (
    <div
      dir={dir}
      className="min-h-dvh w-full overflow-x-clip bg-background text-foreground flex flex-col"
    >
      {/* Top Bar */}
      <header className="no-print md:sticky md:top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/70 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPersonId(null);
              setActiveTab('home');
            }}
            className="text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.app.title}
          </button>

          {/* Desktop Navigation */}
          {!isCloudUnavailable && (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('home');
                  setSelectedPersonId(null);
                }}
                className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'home' && !selectedPerson
                    ? 'border-primary text-accent-foreground font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.app.navHome}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('activity');
                  setSelectedPersonId(null);
                }}
                className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'activity' && !selectedPerson
                    ? 'border-primary text-accent-foreground font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.app.navActivity}
                {trashItems.length > 0 ? ` (${trashItems.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reports');
                  setSelectedPersonId(null);
                }}
                className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'reports' && !selectedPerson
                    ? 'border-primary text-accent-foreground font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.app.navReports}
              </button>
            </nav>
          )}

          {/* Actions */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {!isCloudUnavailable && (
              <Button
                type="button"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => openNewTransactionModal(selectedPerson?.id ?? null, 'given')}
              >
                <Plus className="size-4" />
                <span>{t.app.newOperation}</span>
              </Button>
            )}

            {/* Privacy Mask Toggle (*.**) */}
            <PWAInstallButton compact />

            <Button
              type="button"
              variant={hideAmounts ? 'secondary' : 'ghost'}
              size="icon"
              className="size-8 sm:size-9"
              onClick={() => setHideAmounts((prev) => !prev)}
              aria-pressed={hideAmounts}
              aria-label={hideAmounts ? t.app.showNumbersAria : t.app.hideNumbersAria}
              title={hideAmounts ? t.app.showNumbersAria : t.app.hideNumbersAria}
            >
              {hideAmounts ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 sm:h-9 px-1.5 sm:px-2 text-xs font-medium"
              onClick={toggleLang}
              aria-label={t.switchLangAria}
            >
              <Languages className="size-4" />
              <span>{t.switchLangLabel}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 sm:size-9"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? t.app.toggleLight : t.app.toggleDark}
            >
              {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 sm:size-9 rounded-full"
                    aria-label={t.app.accountMenu}
                  />
                }
              >
                <Avatar size="sm">
                  {!isLocalMode && user?.photoURL && (
                    <AvatarImage src={user.photoURL} alt={user.displayName || ''} />
                  )}
                  <AvatarFallback className="text-[10px] font-semibold whitespace-nowrap">
                    {isLocalMode ? <HardDrive className="size-3.5" /> : userInitials}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-68">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 text-start">
                      <Avatar className="size-9 shrink-0">
                        {!isLocalMode && user?.photoURL && (
                          <AvatarImage src={user.photoURL} alt={user.displayName || ''} />
                        )}
                        <AvatarFallback className="text-xs font-semibold whitespace-nowrap bg-accent text-accent-foreground">
                          {isLocalMode ? <HardDrive className="size-4" /> : userInitials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-0.5 text-start">
                        <p className="text-sm font-semibold leading-tight truncate">
                          {isLocalMode
                            ? t.app.localModeLabel
                            : user?.displayName || t.app.personalAccount}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono-num truncate text-start">
                          {isLocalMode ? (
                            t.app.localAccountSubtitle
                          ) : (
                            <span dir="ltr" className="inline-block max-w-full truncate">
                              {user?.email}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Palette className="size-3.5 text-accent-foreground" />
                      <span>{t.app.colorThemeQuickLabel}</span>
                    </span>
                    <span className="text-foreground font-semibold">
                      {t.app.colorThemeNames[colorTheme]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    {COLOR_THEMES.map((themeOption) => {
                      const selected = colorTheme === themeOption.id;
                      const swatch = darkMode ? themeOption.swatchDark : themeOption.swatchLight;
                      return (
                        <button
                          key={themeOption.id}
                          type="button"
                          onClick={() => setColorTheme(themeOption.id)}
                          aria-label={t.app.colorThemeNames[themeOption.id]}
                          title={t.app.colorThemeNames[themeOption.id]}
                          aria-pressed={selected}
                          className={`size-7 rounded-full flex items-center justify-center transition-transform cursor-pointer border border-black/15 dark:border-white/20 shadow-xs ${
                            selected
                              ? 'ring-2 ring-primary ring-offset-2 ring-offset-popover scale-110'
                              : 'hover:scale-110 opacity-90 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: swatch }}
                        >
                          {selected && (
                            <Check
                              className={`size-3 stroke-[3] ${
                                (darkMode ? themeOption.darkInkOnDark : themeOption.darkInkOnLight)
                                  ? 'text-neutral-950'
                                  : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <DropdownMenuSeparator />
                {isLocalMode ? (
                  <>
                    <DropdownMenuItem onClick={() => setAccountModalOpen(true)}>
                      <SlidersHorizontal className="size-4" />
                      <span>{t.app.accountAndBackups}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleConnectGoogle}>
                      <Cloud className="size-4" />
                      <span>{t.app.switchToGoogle}</span>
                    </DropdownMenuItem>
                    {canOffsetAny && (
                      <DropdownMenuItem onClick={() => openOffsetModal(selectedPerson?.id ?? null)}>
                        <ArrowLeftRight className="size-4" />
                        <span>{t.app.offsetAccounts}</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => {
                        setSelectedPersonId(null);
                        setActiveTab('reports');
                      }}
                    >
                      <Scale className="size-4" />
                      <span>{t.app.reportsAndSettings}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setAboutOpen(true)}>
                      <Info className="size-4" />
                      <span>{t.app.aboutApp}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLeaveLocalMode}>
                      <LogOut className="size-4" />
                      <span>{t.app.leaveLocalMode}</span>
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    {!isCloudUnavailable && (
                      <DropdownMenuItem onClick={() => setAccountModalOpen(true)}>
                        <SlidersHorizontal className="size-4" />
                        <span>{t.app.accountAndBackups}</span>
                      </DropdownMenuItem>
                    )}
                    {!isCloudUnavailable && canOffsetAny && (
                      <DropdownMenuItem onClick={() => openOffsetModal(selectedPerson?.id ?? null)}>
                        <ArrowLeftRight className="size-4" />
                        <span>{t.app.offsetAccounts}</span>
                      </DropdownMenuItem>
                    )}
                    {!isCloudUnavailable && (
                      <DropdownMenuItem
                        onClick={() => {
                          setSelectedPersonId(null);
                          setActiveTab('reports');
                        }}
                      >
                        <Scale className="size-4" />
                        <span>{t.app.reportsAndSettings}</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => setAboutOpen(true)}>
                      <Info className="size-4" />
                      <span>{t.app.aboutApp}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => void signOut(auth)}>
                      <LogOut className="size-4" />
                      <span>{t.app.signOut}</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] md:py-7 space-y-4 sm:space-y-5 min-w-0">
        {isCloudUnavailable ? (
          /* Strict Disconnected Guard: Zero Data Shown When Unconnected */
          <Card className="p-8 sm:p-12 text-center max-w-xl mx-auto my-8">
            <div className="space-y-4">
              <div className="size-12 mx-auto rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
                <WifiOff className="size-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold">{t.app.offlineTitle}</h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t.app.offlineDesc}
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <Button
                  type="button"
                  disabled={checkingConnection}
                  onClick={handleRetryCloudConnection}
                  className="h-10"
                >
                  <RefreshCw className={`size-4 ${checkingConnection ? 'animate-spin' : ''}`} />
                  <span>
                    {checkingConnection ? t.app.checkingConnection : t.app.retryConnection}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void signOut(auth);
                    handleEnterLocalMode();
                  }}
                  className="h-10"
                >
                  <HardDrive className="size-4" />
                  <span>{t.app.useLocalInstead}</span>
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <>
            {/* Local-to-Cloud Data Migration Prompt */}
            {storageMode === 'cloud' &&
              !migrationDismissed &&
              (localState.people.length > 0 || localState.transactions.length > 0) && (
                <Card className="no-print border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <Cloud className="size-4.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-semibold">{t.migration.title}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {t.migration.desc(localState.people.length, localState.transactions.length)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={migratingLocal}
                        onClick={() => setMigrationDismissed(true)}
                        className="h-9 text-xs"
                      >
                        {t.migration.skipBtn}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={migratingLocal}
                        onClick={() => void handleMigrateLocalToCloud()}
                        className="h-9 text-xs"
                      >
                        <Cloud className="size-3.5" />
                        <span>
                          {migratingLocal ? t.migration.importingBtn : t.migration.importBtn}
                        </span>
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

            {/* Home Essential Balances (Owed to Me + I Owe Others Only) */}
            {!selectedPerson && activeTab === 'home' && (
              <OverviewSummary
                variant="home"
                stats={dashboardStats}
                hideAmounts={hideAmounts}
                catalog={currencyCatalog}
                activeCurrencyFilter={activeCurrencyFilter}
                onToggleCurrencyFilter={(currency) =>
                  setCurrencyFilter((prev) => (prev === currency ? null : currency))
                }
                onClearCurrencyFilter={() => setCurrencyFilter(null)}
              />
            )}

            {/* Active View */}
            {selectedPerson ? (
              <PersonDetailView
                person={selectedPerson}
                transactions={transactionsByPerson.get(selectedPerson.id) ?? []}
                hideAmounts={hideAmounts}
                catalog={currencyCatalog}
                canOffsetWithOthers={canOffsetSelectedPerson}
                onBack={() => setSelectedPersonId(null)}
                onAddTransaction={(dirMode) => openNewTransactionModal(selectedPerson.id, dirMode)}
                onEditTransaction={openEditTransactionModal}
                onDeleteTransaction={(tx) =>
                  handleDeleteTransactionWithUndo(tx, selectedPerson)
                }
                onEditPerson={() => openEditPersonModal(selectedPerson)}
                onToggleArchive={async () => {
                  if (isLocalMode) {
                    commitLocalState(
                      localTogglePersonArchive(
                        localStateRef.current,
                        selectedPerson,
                        !selectedPerson.isArchived,
                      ),
                    );
                    return;
                  }
                  if (!uid) return;
                  await togglePersonArchive(uid, selectedPerson, !selectedPerson.isArchived);
                }}
                onDeletePerson={() => handleDeletePersonWithUndo(selectedPerson)}
                onSettlePerson={async () => {
                  if (isLocalMode) {
                    commitLocalState(
                      localSettlePersonAccount(localStateRef.current, selectedPerson, lang),
                    );
                    return;
                  }
                  if (!uid) return;
                  const pTxs = transactionsByPerson.get(selectedPerson.id) ?? [];
                  await settlePersonAccount(uid, selectedPerson, pTxs, lang);
                }}
                onOffsetWithOthers={() => openOffsetModal(selectedPerson.id)}
              />
            ) : activeTab === 'activity' ? (
              <ActivityTrashView
                trash={trashItems}
                activityLogs={activityLogs}
                activePeople={effectivePeople}
                hideAmounts={hideAmounts}
                catalog={currencyCatalog}
                onRestoreTrashItem={handleRestoreTrashItem}
                onDeleteTrashItemPermanently={async (trashId) => {
                  if (isLocalMode) {
                    commitLocalState(
                      localPermanentlyDeleteTrashItem(localStateRef.current, trashId),
                    );
                    return;
                  }
                  if (!uid) return;
                  await permanentlyDeleteTrashItem(uid, trashId);
                }}
                onEmptyTrash={async () => {
                  if (isLocalMode) {
                    commitLocalState(localEmptyTrash(localStateRef.current));
                    return;
                  }
                  if (!uid) return;
                  await emptyTrash(uid, trashItems);
                }}
                onClearActivityLogs={async () => {
                  if (isLocalMode) {
                    commitLocalState(localClearActivityLogs(localStateRef.current));
                    return;
                  }
                  if (!uid) return;
                  await clearActivityLogs(uid, activityLogs);
                }}
                onSelectPerson={(personId) => {
                  setSelectedPersonId(personId);
                  setActiveTab('home');
                }}
              />
            ) : activeTab === 'reports' ? (
              <ReportsView
                defaultCurrency={defaultCurrency}
                catalog={currencyCatalog}
                hideAmounts={hideAmounts}
                overviewStats={dashboardStats}
                people={effectivePeople}
                transactions={transactions}
                onSelectPerson={(personId) => {
                  setSelectedPersonId(personId);
                  setActiveTab('home');
                }}
              />
            ) : (
              /* Home Directory (Minimalist Name-Only Cards) */
              <section className="space-y-3.5 min-w-0">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Search className="size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.directory.searchPlaceholder}
                        className="ps-9 pe-9 h-10"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          aria-label={t.directory.clearSearchAria}
                          onClick={() => setSearchQuery('')}
                          className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </div>

                    <div className="hidden md:block shrink-0">
                      <Select
                        value={sortBy}
                        onValueChange={(val) => val && setSortBy(val as SortOption)}
                      >
                        <SelectTrigger className="w-44 h-10 text-xs">
                          <SelectValue>
                            {sortBy === 'recent'
                              ? t.directory.sortRecent
                              : sortBy === 'highest_owed'
                                ? t.directory.sortHighestOwed
                                : sortBy === 'highest_debt'
                                  ? t.directory.sortHighestDebt
                                  : t.directory.sortName}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="recent">{t.directory.sortRecent}</SelectItem>
                          <SelectItem value="highest_owed">{t.directory.sortHighestOwed}</SelectItem>
                          <SelectItem value="highest_debt">{t.directory.sortHighestDebt}</SelectItem>
                          <SelectItem value="name">{t.directory.sortName}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 px-3 sm:px-3.5 shrink-0"
                      onClick={openNewPersonModal}
                    >
                      <UserPlus className="size-4" />
                      <span className="hidden sm:inline">{t.directory.addPerson}</span>
                      <span className="sm:hidden">{t.directory.shortAddPerson}</span>
                    </Button>
                  </div>

                  {/* Single-Line Segmented Filter Bar (+ compact Sort on mobile + Archive Settled) */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                    <div className="flex-1 min-w-0 flex items-center gap-2">
                      <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-muted/60 p-1 border">
                        {visibleFilterTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFilter(tab.id)}
                            className={`whitespace-nowrap shrink-0 h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              activeFilter === tab.id
                                ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="md:hidden shrink-0">
                        <Select
                          value={sortBy}
                          onValueChange={(val) => val && setSortBy(val as SortOption)}
                        >
                          <SelectTrigger className="w-[108px] h-10 text-xs">
                            <SelectValue>
                              {sortBy === 'recent'
                                ? t.directory.sortRecent
                                : sortBy === 'highest_owed'
                                  ? t.directory.sortHighestOwed
                                  : sortBy === 'highest_debt'
                                    ? t.directory.sortHighestDebt
                                    : t.directory.sortName}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="recent">{t.directory.sortRecent}</SelectItem>
                            <SelectItem value="highest_owed">{t.directory.sortHighestOwed}</SelectItem>
                            <SelectItem value="highest_debt">{t.directory.sortHighestDebt}</SelectItem>
                            <SelectItem value="name">{t.directory.sortName}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {dashboardStats.settledCount > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setArchiveSettledDialogOpen(true)}
                        className="h-9 sm:h-10 px-3 text-xs shrink-0 self-start sm:self-auto"
                      >
                        <Archive className="size-3.5" />
                        <span>{t.directory.archiveSettledBtn(dashboardStats.settledCount)}</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Loading / Empty / Minimal Name-Only Cards */}
                {loadingData ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[1, 2, 3].map((n) => (
                      <Card key={n} className="h-16 animate-pulse bg-muted/40" />
                    ))}
                  </div>
                ) : effectivePeople.length === 0 ? (
                  <Card className="p-8 sm:p-12 text-center">
                    <div className="max-w-md mx-auto space-y-4">
                      <div className="size-12 mx-auto rounded-xl bg-muted text-foreground flex items-center justify-center">
                        <Users className="size-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-bold">{t.directory.emptyTitle}</h2>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {t.directory.emptyDesc}
                        </p>
                      </div>
                      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                        <Button type="button" className="h-10" onClick={openNewPersonModal}>
                          <UserPlus className="size-4" />
                          <span>{t.directory.addFirstPerson}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10"
                          onClick={() => openNewTransactionModal(null, 'given')}
                        >
                          <Plus className="size-4" />
                          <span>{t.directory.recordDirectOp}</span>
                        </Button>
                      </div>
                    </div>
                  </Card>
                ) : filteredPeople.length === 0 ? (
                  <Card className="p-10 text-center text-sm text-muted-foreground">
                    {t.directory.noMatches}
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredPeople.map((person) => {
                      const isOwedToMe = person.netBalance > 0;
                      const isIOwe = person.netBalance < 0;
                      const netAbs = Math.abs(person.netBalance);
                      const statusColor = isOwedToMe
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isIOwe
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-muted-foreground';
                      const statusLabel = isOwedToMe
                        ? t.directory.cardOwedToMe
                        : isIOwe
                          ? t.directory.cardIOwe
                          : t.directory.cardSettled;

                      const avatarTint = isOwedToMe
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : isIOwe
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : 'bg-muted text-muted-foreground';

                      return (
                        <button
                          key={person.id}
                          type="button"
                          aria-label={t.directory.openDetailsAria(person.name)}
                          onClick={() => setSelectedPersonId(person.id)}
                          className="text-start rounded-xl border bg-card text-card-foreground shadow-xs hover:border-primary/40 hover:bg-primary/[0.025] active:scale-[0.99] transition-all cursor-pointer p-3.5 sm:p-4 flex items-center justify-between gap-3 min-w-0"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar className="size-9 shrink-0">
                              <AvatarFallback className={`text-xs font-semibold whitespace-nowrap ${avatarTint}`}>
                                {getNameInitials(person.name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-[15px] font-semibold leading-snug truncate">
                              {person.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-end leading-tight space-y-0.5">
                              <p className={`text-[11px] font-medium ${statusColor}`}>
                                {statusLabel}
                              </p>
                              <p className={`text-[15px] font-bold font-mono-num tabular-nums ${statusColor}`}>
                                {formatAmount(netAbs, person.currency, lang, hideAmounts, currencyCatalog)}
                              </p>
                            </div>
                            {dir === 'rtl' ? (
                              <ChevronLeft className="size-4 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar */}
      {!isCloudUnavailable && (
        <nav
          aria-label={t.app.navHome}
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/85 grid grid-cols-4 items-center px-1.5"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setSelectedPersonId(null);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-11 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'home' && !selectedPerson
                ? 'text-accent-foreground font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <Home className="size-4.5" />
            <span className="text-[11px] whitespace-nowrap">{t.app.navHome}</span>
          </button>

          <div className="flex items-center justify-center">
            <Button
              type="button"
              size="sm"
              onClick={() => openNewTransactionModal(selectedPerson?.id ?? null, 'given')}
              className="h-9 px-3 rounded-lg font-semibold whitespace-nowrap text-xs"
            >
              <Plus className="size-3.5" />
              <span>{t.app.shortOperation}</span>
            </Button>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('activity');
              setSelectedPersonId(null);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-11 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'activity' && !selectedPerson
                ? 'text-accent-foreground font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <History className="size-4.5" />
            <span className="text-[11px] whitespace-nowrap">
              {t.app.navActivityShort}
              {trashItems.length > 0 ? ` (${trashItems.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('reports');
              setSelectedPersonId(null);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-11 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'reports' && !selectedPerson
                ? 'text-accent-foreground font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <BarChart3 className="size-4.5" />
            <span className="text-[11px] whitespace-nowrap">{t.app.navReports}</span>
          </button>
        </nav>
      )}

      {/* Modals */}
      {personModalOpen && (
        <PersonModal
          key={editingPerson?.id ?? 'new-person'}
          isOpen={personModalOpen}
          onClose={() => {
            setPersonModalOpen(false);
            setEditingPerson(null);
          }}
          defaultCurrency={defaultCurrency}
          catalog={currencyCatalog}
          editingPerson={editingPerson}
          existingPeople={effectivePeople}
          hideAmounts={hideAmounts}
          onSelectExistingPerson={handleSelectExistingPersonFromModal}
          onSave={handleSavePerson}
          onCreateCustomCurrency={handleCreateCustomCurrency}
        />
      )}

      {txModalOpen && (
        <TransactionModal
          key={editingTx?.id ?? `${txModalPersonId ?? 'none'}-${txModalDirection}`}
          isOpen={txModalOpen}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
          }}
          people={effectivePeople.filter((p) => !p.isArchived || p.id === txModalPersonId)}
          allPeople={effectivePeople}
          defaultCurrency={defaultCurrency}
          catalog={currencyCatalog}
          hideAmounts={hideAmounts}
          preselectedPersonId={txModalPersonId}
          preselectedDirection={txModalDirection}
          editingTransaction={editingTx}
          onSave={handleSaveTransaction}
          onCreateQuickPerson={handleQuickCreatePerson}
          onEnsurePersonActive={handleEnsurePersonActive}
          onCreateCustomCurrency={handleCreateCustomCurrency}
          onOpenOffset={canOffsetAny ? () => openOffsetModal(txModalPersonId) : undefined}
        />
      )}

      {offsetModalOpen && (
        <OffsetModal
          key={offsetInitialPersonId ?? 'offset'}
          isOpen={offsetModalOpen}
          onClose={() => {
            setOffsetModalOpen(false);
            setOffsetInitialPersonId(null);
          }}
          people={effectivePeople}
          initialPersonId={offsetInitialPersonId}
          catalog={currencyCatalog}
          hideAmounts={hideAmounts}
          onConfirmOffset={handleConfirmOffset}
        />
      )}

      <AlertDialog
        open={archiveSettledDialogOpen}
        onOpenChange={(open) => !archivingSettled && setArchiveSettledDialogOpen(open)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t.directory.archiveSettledDialogTitle(dashboardStats.settledCount)}
            </AlertDialogTitle>
            <AlertDialogDescription>{t.directory.archiveSettledDialogDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archivingSettled}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={archivingSettled} onClick={handleConfirmArchiveSettled}>
              {archivingSettled
                ? t.directory.archivingSettledBtn
                : t.directory.archiveSettledConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AccountModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        userName={user?.displayName || ''}
        userEmail={user?.email || ''}
        userPhotoUrl={user?.photoURL || ''}
        isLocalMode={isLocalMode}
        darkMode={darkMode}
        colorTheme={colorTheme}
        onChangeColorTheme={setColorTheme}
        defaultCurrency={defaultCurrency}
        catalog={currencyCatalog}
        customCurrencies={customCurrencies}
        people={effectivePeople}
        transactions={transactions}
        onChangeDefaultCurrency={handleChangeDefaultCurrency}
        onCreateCustomCurrency={handleCreateCustomCurrency}
        onImportJsonBackup={handleImportJsonBackup}
        onConnectGoogle={handleConnectGoogle}
        onSignOutOrLeave={() => {
          if (isLocalMode) {
            handleLeaveLocalMode();
          } else {
            void signOut(auth);
          }
        }}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onDeleteAccountOrLocal={async () => {
          if (isLocalMode) {
            handleClearLocalData();
            handleLeaveLocalMode();
          } else {
            await handleDeleteCloudAccount();
          }
        }}
      />

      <AboutDialog
        open={aboutOpen}
        onOpenChange={setAboutOpen}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />
      <LegalDialog
        open={privacyOpen}
        onOpenChange={setPrivacyOpen}
        onOpenDeletePage={() => navigateLegalPage('delete-account')}
      />
      <OfflineIndicator isLocalMode={isLocalMode} />
      <Toaster theme={darkMode ? 'dark' : 'light'} position="top-center" dir={dir} />
    </div>
  );
}
