import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Copy,
  Languages,
  LayoutGrid,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  Scale,
  Search,
  Sun,
  Table2,
  UserPlus,
  Users,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { useI18n } from './locales';
import {
  addTransaction,
  computeLedgerSummary,
  createPerson,
  deletePersonAndTransactions,
  deleteTransaction,
  ensureUserProfile,
  settlePersonAccount,
  updateDefaultCurrency,
  updatePersonDetails,
  updateTransaction,
  type CreatePersonInput,
  type TransactionInput,
  type UpdatePersonInput,
} from './services/ledgerService';
import type {
  CurrencyCode,
  LoanTransaction,
  Person,
  TransactionDirection,
  UserProfile,
} from './types/ledger';
import {
  formatAmount,
  formatDateOnly,
  formatDateTime,
  fromCents,
  getCurrencyLabel,
  getRelationLabel,
  isDateDueSoon,
  isDateOverdue,
  toCents,
} from './utils/formatters';
import { AuthGate } from './components/AuthGate';
import { PersonModal } from './components/PersonModal';
import { TransactionModal } from './components/TransactionModal';
import { PersonDetailView } from './components/PersonDetailView';
import { ReportsView } from './components/ReportsView';

type ActiveTab = 'ledger' | 'reports';
type PersonFilter = 'all' | 'owed_to_me' | 'i_owe' | 'settled' | 'overdue' | 'archived';
type SortOption = 'recent' | 'highest_owed' | 'highest_debt' | 'name';
type ViewMode = 'cards' | 'table';

interface CurrencyAggregate {
  currency: CurrencyCode;
  owedToMe: number;
  owedToMeCount: number;
  iOwe: number;
  iOweCount: number;
  net: number;
  totalGiven: number;
  totalReceived: number;
  txCount: number;
  peopleCount: number;
}

export default function App() {
  const { t, lang, dir, toggleLang } = useI18n();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [transactions, setTransactions] = useState<LoanTransaction[]>([]);
  const [peopleLoaded, setPeopleLoaded] = useState(false);
  const [txLoaded, setTxLoaded] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const loadingData = Boolean(user) && (!peopleLoaded || !txLoaded);

  if (fatalError) {
    throw fatalError;
  }

  const [activeTab, setActiveTab] = useState<ActiveTab>('ledger');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PersonFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalPersonId, setTxModalPersonId] = useState<string | null>(null);
  const [txModalDirection, setTxModalDirection] = useState<TransactionDirection>('given');
  const [editingTx, setEditingTx] = useState<LoanTransaction | null>(null);

  // Dark / Light theme
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('loan-ledger-theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('loan-ledger-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('loan-ledger-theme', 'light');
    }
  }, [darkMode]);

  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      userRef.current = firebaseUser;
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setPeople([]);
        setTransactions([]);
        setUserProfile(null);
        setSelectedPersonId(null);
        setPeopleLoaded(false);
        setTxLoaded(false);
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

    const reportFatalError = (error: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(error, op, path);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    };

    void ensureUserProfile(currentUser)
      .then((profile) => {
        setUserProfile(profile);
      })
      .catch((err) => {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        reportFatalError(error, OperationType.GET, `users/${uid}`);
      },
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
        setPeople(list);
        setPeopleLoaded(true);
      },
      (error) => {
        reportFatalError(error, OperationType.LIST, peoplePath);
      },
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
        setTransactions(list);
        setTxLoaded(true);
      },
      (error) => {
        reportFatalError(error, OperationType.LIST, txPath);
      },
    );

    return () => {
      unsubProfile();
      unsubPeople();
      unsubTx();
    };
  }, [authReady, uid]);

  const defaultCurrency: CurrencyCode = userProfile?.defaultCurrency ?? 'USD';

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

  // Single Source of Truth: reconcile every person card directly with their transactions
  const effectivePeople = useMemo(() => {
    if (!txLoaded) return people;
    return people.map((p) => {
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
  }, [people, transactionsByPerson, txLoaded]);

  // Global Multi-Currency Banking Totals (shows single currency cleanly or every active currency separately)
  const dashboardStats = useMemo(() => {
    let peopleWhoOweMeAllCount = 0;
    let peopleIOweAllCount = 0;
    let settledCount = 0;
    let overdueCount = 0;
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
      activeCount: activePeople.length,
      totalActiveTxCount,
    };
  }, [effectivePeople, defaultCurrency]);

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return effectivePeople
      .filter((p) => {
        if (filter === 'archived') return p.isArchived;
        if (p.isArchived) return false;
        if (filter === 'owed_to_me') return p.netBalance > 0;
        if (filter === 'i_owe') return p.netBalance < 0;
        if (filter === 'settled') return p.netBalance === 0;
        if (filter === 'overdue') return isDateOverdue(p.dueDate, p.netBalance);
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
  }, [effectivePeople, filter, sortBy, searchQuery, transactionsByPerson, lang]);

  const selectedPerson = useMemo(
    () => effectivePeople.find((p) => p.id === selectedPersonId) ?? null,
    [effectivePeople, selectedPersonId],
  );

  // Handlers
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

  const handleSavePerson = async (data: CreatePersonInput | UpdatePersonInput) => {
    if (!uid) return;
    if (editingPerson) {
      await updatePersonDetails(uid, editingPerson.id, data as UpdatePersonInput);
      toast.success(t.personModal.toastUpdated);
    } else {
      const newId = await createPerson(uid, data as CreatePersonInput);
      setSelectedPersonId(newId);
      setActiveTab('ledger');
      toast.success(t.personModal.toastCreated);
    }
  };

  const handleSaveTransaction = async (data: TransactionInput) => {
    if (!uid) return;
    const personTxs = transactionsByPerson.get(data.personId) ?? [];
    if (editingTx) {
      await updateTransaction(uid, editingTx.id, data, personTxs);
      toast.success(t.txModal.toastUpdated);
    } else {
      await addTransaction(uid, data, personTxs);
      toast.success(t.txModal.toastAdded);
    }
  };

  const handleQuickCreatePerson = async (
    name: string,
    currency: CurrencyCode,
  ): Promise<string> => {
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

  const handleCopyMobileLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success(t.app.copyMobileLinkSuccess);
    } catch {
      toast.error(t.app.copyMobileLinkError);
    }
  };

  if (!authReady) {
    return (
      <div
        dir={dir}
        className="min-h-screen bg-background text-muted-foreground flex items-center justify-center text-sm"
      >
        {t.app.checkingAuth}
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />
        <Toaster theme={darkMode ? 'dark' : 'light'} position="top-center" dir={dir} />
      </>
    );
  }

  const userInitials = (user.displayName || user.email || 'U').slice(0, 2).toUpperCase();
  const singleCurrencyStats = dashboardStats.currencyStats[0];

  return (
    <div
      dir={dir}
      className="min-h-screen w-full overflow-x-clip bg-background text-foreground flex flex-col"
    >
      {/* Top Bar */}
      <header className="no-print md:sticky md:top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPersonId(null);
              setActiveTab('ledger');
            }}
            className="text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.app.title}
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setActiveTab('ledger');
                setSelectedPersonId(null);
              }}
              className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'ledger'
                  ? 'border-foreground text-foreground font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.app.navPeople}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('reports');
                setSelectedPersonId(null);
              }}
              className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'reports'
                  ? 'border-foreground text-foreground font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.app.navReports}
            </button>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => openNewTransactionModal(selectedPerson?.id ?? null, 'given')}
            >
              <Plus className="size-4" />
              <span>{t.app.newOperation}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 px-2.5 text-xs font-medium"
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
              className="size-9"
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
                    className="size-9 rounded-full"
                    aria-label={t.app.accountMenu}
                  />
                }
              >
                <Avatar size="sm">
                  {user.photoURL && <AvatarImage src={user.photoURL} alt={user.displayName || ''} />}
                  <AvatarFallback>{userInitials}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal py-2">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {user.displayName || t.app.personalAccount}
                      </p>
                      <p dir="ltr" className="text-xs text-muted-foreground font-mono-num truncate">
                        {user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleCopyMobileLink}>
                  <Copy className="size-4" />
                  <span>{t.app.copyMobileLink}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSelectedPersonId(null);
                    setActiveTab('reports');
                  }}
                >
                  <Scale className="size-4" />
                  <span>{t.app.reportsAndSettings}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => void signOut(auth)}>
                  <LogOut className="size-4" />
                  <span>{t.app.signOut}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 pb-20 md:py-7 space-y-4 sm:space-y-5 min-w-0">
        {/* Unified Financial Overview Strip */}
        {!selectedPerson && (
          <section aria-label={t.kpi.overviewTitle}>
            {dashboardStats.isMultiCurrency ? (
              <Card className="py-0 gap-0 overflow-hidden">
                <div className="px-4 py-2.5 border-b bg-muted/30 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {t.kpi.overviewTitle}
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {t.kpi.peopleCount(dashboardStats.activeCount)} ·{' '}
                    {t.kpi.txCount(dashboardStats.totalActiveTxCount)} ·{' '}
                    {t.kpi.multiCurrencyTag(dashboardStats.currencyStats.length)}
                  </span>
                </div>

                <div className="divide-y">
                  {dashboardStats.currencyStats.map((c) => (
                    <div key={c.currency} className="px-4 py-3 sm:py-3.5">
                      {/* Mobile Compact Currency Row */}
                      <div className="md:hidden space-y-2">
                        <div className="flex items-baseline justify-between gap-3">
                          <div className="flex items-baseline gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-foreground shrink-0">
                              {c.currency}
                            </span>
                            <span className="text-[11px] text-muted-foreground truncate">
                              · {getCurrencyLabel(c.currency, lang)}
                            </span>
                          </div>
                          <span
                            className={`text-base font-bold font-mono-num shrink-0 ${
                              c.net > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : c.net < 0
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {c.net > 0
                              ? t.directory.prefixForMe
                              : c.net < 0
                                ? t.directory.prefixOnMe
                                : ''}
                            {formatAmount(Math.abs(c.net), c.currency, lang)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-[11px] text-muted-foreground">
                              {t.kpi.owedShort} ({c.owedToMeCount})
                            </p>
                            <p className="text-sm font-semibold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {formatAmount(c.owedToMe, c.currency, lang)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-muted-foreground">
                              {t.kpi.oweShort} ({c.iOweCount})
                            </p>
                            <p className="text-sm font-semibold font-mono-num text-red-600 dark:text-red-400 mt-0.5">
                              {formatAmount(c.iOwe, c.currency, lang)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-border/50 text-[11px] font-mono-num">
                          <span className="text-red-600/90 dark:text-red-400/90">
                            {t.directory.cardOutPrefix} {formatAmount(c.totalGiven, c.currency, lang)}
                          </span>
                          <span className="text-emerald-600/90 dark:text-emerald-400/90">
                            {t.directory.cardInPrefix}{' '}
                            {formatAmount(c.totalReceived, c.currency, lang)}
                          </span>
                        </div>
                      </div>

                      {/* Desktop Horizontal Currency Row */}
                      <div className="hidden md:grid md:grid-cols-12 md:items-center md:gap-4">
                        <div className="col-span-3 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {c.currency} · {getCurrencyLabel(c.currency, lang)}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {t.kpi.peopleCount(c.peopleCount)} · {t.kpi.txCount(c.txCount)}
                          </p>
                        </div>

                        <div className="col-span-2">
                          <p className="text-[11px] text-muted-foreground">
                            {t.kpi.owedShort} ({c.owedToMeCount})
                          </p>
                          <p className="text-sm font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                            {formatAmount(c.owedToMe, c.currency, lang)}
                          </p>
                        </div>

                        <div className="col-span-2">
                          <p className="text-[11px] text-muted-foreground">
                            {t.kpi.oweShort} ({c.iOweCount})
                          </p>
                          <p className="text-sm font-bold font-mono-num text-red-600 dark:text-red-400">
                            {formatAmount(c.iOwe, c.currency, lang)}
                          </p>
                        </div>

                        <div className="col-span-2 text-xs font-mono-num space-y-0.5">
                          <p className="text-red-600/90 dark:text-red-400/90">
                            {t.directory.cardOutPrefix} {formatAmount(c.totalGiven, c.currency, lang)}
                          </p>
                          <p className="text-emerald-600/90 dark:text-emerald-400/90">
                            {t.directory.cardInPrefix}{' '}
                            {formatAmount(c.totalReceived, c.currency, lang)}
                          </p>
                        </div>

                        <div className="col-span-3 text-end">
                          <p className="text-[11px] text-muted-foreground">{t.kpi.netShort}</p>
                          <p
                            className={`text-base font-bold font-mono-num ${
                              c.net > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : c.net < 0
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {c.net > 0
                              ? t.directory.prefixForMe
                              : c.net < 0
                                ? t.directory.prefixOnMe
                                : ''}
                            {formatAmount(Math.abs(c.net), c.currency, lang)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <Card className="py-0 gap-0 overflow-hidden">
                <div className="grid grid-cols-2 lg:grid-cols-4">
                  <div className="p-3.5 sm:p-4 border-e border-b lg:border-b-0 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                        {t.kpi.owedToMeTitle}
                      </span>
                      <ArrowUpRight className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>
                    <p className="text-lg sm:text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                      {formatAmount(
                        singleCurrencyStats.owedToMe,
                        singleCurrencyStats.currency,
                        lang,
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                      {t.kpi.countAt(singleCurrencyStats.owedToMeCount)}
                    </p>
                  </div>

                  <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                        {t.kpi.iOweTitle}
                      </span>
                      <ArrowDownLeft className="size-3.5 text-red-600 dark:text-red-400 shrink-0" />
                    </div>
                    <p className="text-lg sm:text-2xl font-bold font-mono-num text-red-600 dark:text-red-400 mt-1 tabular-nums">
                      {formatAmount(
                        singleCurrencyStats.iOwe,
                        singleCurrencyStats.currency,
                        lang,
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                      {t.kpi.countTo(singleCurrencyStats.iOweCount)}
                    </p>
                  </div>

                  <div className="p-3.5 sm:p-4 border-e min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                        {t.kpi.netBalanceTitle}
                      </span>
                      <Scale className="size-3.5 text-muted-foreground shrink-0" />
                    </div>
                    <p
                      className={`text-lg sm:text-2xl font-bold font-mono-num mt-1 tabular-nums ${
                        singleCurrencyStats.net > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : singleCurrencyStats.net < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-foreground'
                      }`}
                    >
                      {singleCurrencyStats.net > 0
                        ? t.directory.prefixForMe
                        : singleCurrencyStats.net < 0
                          ? t.directory.prefixOnMe
                          : ''}
                      {formatAmount(
                        Math.abs(singleCurrencyStats.net),
                        singleCurrencyStats.currency,
                        lang,
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {singleCurrencyStats.net > 0
                        ? t.kpi.netForMe
                        : singleCurrencyStats.net < 0
                          ? t.kpi.netOnMe
                          : t.kpi.netBalanced}
                    </p>
                  </div>

                  <div className="p-3.5 sm:p-4 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                        {t.kpi.cashflowTitle} ({singleCurrencyStats.currency})
                      </span>
                      <Users className="size-3.5 text-muted-foreground shrink-0" />
                    </div>
                    <div className="mt-1 space-y-0.5 text-xs font-mono-num">
                      <p className="text-red-600 dark:text-red-400">
                        {t.directory.cardOutPrefix}:{' '}
                        {formatAmount(
                          singleCurrencyStats.totalGiven,
                          singleCurrencyStats.currency,
                          lang,
                        )}
                      </p>
                      <p className="text-emerald-600 dark:text-emerald-400">
                        {t.directory.cardInPrefix}:{' '}
                        {formatAmount(
                          singleCurrencyStats.totalReceived,
                          singleCurrencyStats.currency,
                          lang,
                        )}
                      </p>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums truncate">
                      {t.kpi.peopleCount(dashboardStats.activeCount)} ·{' '}
                      {t.kpi.txCount(dashboardStats.totalActiveTxCount)}
                    </p>
                  </div>
                </div>
              </Card>
            )}
          </section>
        )}

        {/* Active View */}
        {selectedPerson ? (
          <PersonDetailView
            person={selectedPerson}
            transactions={transactionsByPerson.get(selectedPerson.id) ?? []}
            onBack={() => setSelectedPersonId(null)}
            onAddTransaction={(dirMode) => openNewTransactionModal(selectedPerson.id, dirMode)}
            onEditTransaction={openEditTransactionModal}
            onDeleteTransaction={async (tx) => {
              if (!uid) return;
              const pTxs = transactionsByPerson.get(tx.personId) ?? [];
              await deleteTransaction(uid, tx, pTxs);
            }}
            onEditPerson={() => openEditPersonModal(selectedPerson)}
            onDeletePerson={async () => {
              if (!uid) return;
              const pTxs = transactionsByPerson.get(selectedPerson.id) ?? [];
              await deletePersonAndTransactions(uid, selectedPerson.id, pTxs);
              setSelectedPersonId(null);
            }}
            onSettlePerson={async () => {
              if (!uid) return;
              const pTxs = transactionsByPerson.get(selectedPerson.id) ?? [];
              await settlePersonAccount(uid, selectedPerson, pTxs, lang);
            }}
          />
        ) : activeTab === 'reports' ? (
          <ReportsView
            userEmail={user.email || ''}
            defaultCurrency={defaultCurrency}
            people={effectivePeople}
            transactions={transactions}
            onChangeDefaultCurrency={async (c) => {
              if (!uid) return;
              await updateDefaultCurrency(uid, c);
            }}
            onSelectPerson={(personId) => {
              setSelectedPersonId(personId);
              setActiveTab('ledger');
            }}
          />
        ) : (
          /* People Directory */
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
                    className="ps-9 h-10"
                  />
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

                <div className="hidden md:inline-flex items-center rounded-lg border bg-muted p-0.5 h-10 shrink-0">
                  <Button
                    type="button"
                    variant={viewMode === 'cards' ? 'outline' : 'ghost'}
                    size="icon-sm"
                    onClick={() => setViewMode('cards')}
                    aria-label={t.directory.cardsViewAria}
                    className={viewMode === 'cards' ? 'bg-background shadow-xs border-0' : ''}
                  >
                    <LayoutGrid className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant={viewMode === 'table' ? 'outline' : 'ghost'}
                    size="icon-sm"
                    onClick={() => setViewMode('table')}
                    aria-label={t.directory.tableViewAria}
                    className={viewMode === 'table' ? 'bg-background shadow-xs border-0' : ''}
                  >
                    <Table2 className="size-4" />
                  </Button>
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

              {/* Single-Line Segmented Filter Bar (+ compact Sort on mobile) */}
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-muted/60 p-1 border">
                  {(
                    [
                      { id: 'all', label: t.directory.filterAll },
                      {
                        id: 'owed_to_me',
                        label: `${t.directory.filterOwedToMe} (${dashboardStats.peopleWhoOweMeAllCount})`,
                      },
                      {
                        id: 'i_owe',
                        label: `${t.directory.filterIOwe} (${dashboardStats.peopleIOweAllCount})`,
                      },
                      {
                        id: 'settled',
                        label: `${t.directory.filterSettled} (${dashboardStats.settledCount})`,
                      },
                      {
                        id: 'overdue',
                        label: `${t.directory.filterOverdue} (${dashboardStats.overdueCount})`,
                      },
                      { id: 'archived', label: t.directory.filterArchived },
                    ] as { id: PersonFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`whitespace-nowrap shrink-0 h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        filter === tab.id
                          ? 'bg-background text-foreground shadow-xs font-semibold'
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
            </div>

            {/* Loading / Empty / Data */}
            {loadingData ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <Card key={n} className="h-44 animate-pulse bg-muted/40" />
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
            ) : viewMode === 'table' ? (
              /* Desktop Data Table View */
              <>
                <Card className="hidden md:block">
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t.directory.colPerson}</TableHead>
                          <TableHead>{t.directory.colStatus}</TableHead>
                          <TableHead>{t.directory.colOut}</TableHead>
                          <TableHead>{t.directory.colIn}</TableHead>
                          <TableHead>{t.directory.colNet}</TableHead>
                          <TableHead>{t.directory.colLastActivity}</TableHead>
                          <TableHead className="text-end">{t.directory.colActions}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPeople.map((person) => {
                          const overdue = isDateOverdue(person.dueDate, person.netBalance);
                          const lastDate = person.lastActivityAt?.toDate
                            ? formatDateTime(person.lastActivityAt.toDate(), lang)
                            : '';
                          return (
                            <TableRow
                              key={person.id}
                              onClick={() => setSelectedPersonId(person.id)}
                              className="cursor-pointer"
                            >
                              <TableCell>
                                <div className="flex items-center gap-2.5">
                                  <Avatar size="sm">
                                    <AvatarFallback>
                                      {person.name.trim().slice(0, 2)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div>
                                    <p className="font-semibold">{person.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {getRelationLabel(person.relation, lang)} ·{' '}
                                      {t.kpi.txCount(person.transactionCount)} · {person.currency}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-xs">
                                {overdue ? (
                                  <span className="text-red-600 dark:text-red-400 font-semibold">
                                    {t.directory.statusOverdue}
                                  </span>
                                ) : person.netBalance > 0 ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                    {t.directory.statusOwedToMe}
                                  </span>
                                ) : person.netBalance < 0 ? (
                                  <span className="text-red-600 dark:text-red-400 font-medium">
                                    {t.directory.statusIOwe}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">
                                    {t.directory.statusSettled}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="font-mono-num text-red-600 dark:text-red-400">
                                {formatAmount(person.totalGiven, person.currency, lang)}
                              </TableCell>
                              <TableCell className="font-mono-num text-emerald-600 dark:text-emerald-400">
                                {formatAmount(person.totalReceived, person.currency, lang)}
                              </TableCell>
                              <TableCell
                                className={`font-bold font-mono-num ${
                                  person.netBalance > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : person.netBalance < 0
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-muted-foreground'
                                }`}
                              >
                                {person.netBalance > 0
                                  ? t.directory.prefixForMe
                                  : person.netBalance < 0
                                    ? t.directory.prefixOnMe
                                    : ''}
                                {formatAmount(Math.abs(person.netBalance), person.currency, lang)}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground tabular-nums">
                                {lastDate}
                              </TableCell>
                              <TableCell
                                className="text-end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    render={
                                      <Button
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={t.directory.cardOptionsAria}
                                      />
                                    }
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onClick={() => setSelectedPersonId(person.id)}
                                    >
                                      {t.directory.openCard}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => openNewTransactionModal(person.id, 'given')}
                                    >
                                      {t.directory.actionGive}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => openNewTransactionModal(person.id, 'received')}
                                    >
                                      {t.directory.actionReceive}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() => openEditPersonModal(person)}
                                    >
                                      {t.directory.editCard}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {/* Mobile fallback cards */}
                <div className="md:hidden grid grid-cols-1 gap-3">
                  {filteredPeople.map((person) => (
                    <Card
                      key={person.id}
                      onClick={() => setSelectedPersonId(person.id)}
                      className="p-4 flex flex-row items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar>
                          <AvatarFallback>{person.name.trim().slice(0, 2)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{person.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {t.kpi.txCount(person.transactionCount)} · {person.currency}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-bold font-mono-num text-sm shrink-0 ${
                          person.netBalance > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : person.netBalance < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {person.netBalance > 0
                          ? t.directory.prefixForMe
                          : person.netBalance < 0
                            ? t.directory.prefixOnMe
                            : ''}
                        {formatAmount(Math.abs(person.netBalance), person.currency, lang)}
                      </span>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              /* Cards Grid View */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {filteredPeople.map((person) => {
                  const pTxs = transactionsByPerson.get(person.id) ?? [];
                  const latestTx = [...pTxs].sort(
                    (a, b) =>
                      (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0),
                  )[0];
                  const overdue = isDateOverdue(person.dueDate, person.netBalance);
                  const dueSoon = isDateDueSoon(person.dueDate, person.netBalance);
                  const lastDate = person.lastActivityAt?.toDate
                    ? formatDateTime(person.lastActivityAt.toDate(), lang)
                    : '';

                  return (
                    <Card
                      key={person.id}
                      onClick={() => setSelectedPersonId(person.id)}
                      className="group hover:border-foreground/30 transition-colors cursor-pointer justify-between min-w-0"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar className="shrink-0">
                              <AvatarFallback className="font-semibold">
                                {person.name.trim().slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <CardTitle className="truncate">{person.name}</CardTitle>
                              <CardDescription className="text-xs truncate">
                                {getRelationLabel(person.relation, lang)} ·{' '}
                                {t.kpi.txCount(person.transactionCount)} · {person.currency}
                              </CardDescription>
                            </div>
                          </div>

                          <div
                            className="shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t.directory.cardOptionsAria}
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => openNewTransactionModal(person.id, 'given')}
                                >
                                  <ArrowUpRight className="size-4 text-red-600" />
                                  <span>{t.directory.actionGive}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openNewTransactionModal(person.id, 'received')}
                                >
                                  <ArrowDownLeft className="size-4 text-emerald-600" />
                                  <span>{t.directory.actionReceive}</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => openEditPersonModal(person)}>
                                  {t.directory.editCard}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-3 pb-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs text-muted-foreground">
                            {person.netBalance > 0
                              ? t.directory.cardOwedToMe
                              : person.netBalance < 0
                                ? t.directory.cardIOwe
                                : t.directory.cardSettled}
                          </span>
                          <span
                            className={`text-xl font-bold font-mono-num ${
                              person.netBalance > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : person.netBalance < 0
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {formatAmount(Math.abs(person.netBalance), person.currency, lang)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono-num text-muted-foreground">
                          <span className="text-red-600 dark:text-red-400">
                            {t.directory.cardOutPrefix}:{' '}
                            {formatAmount(person.totalGiven, person.currency, lang)}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {t.directory.cardInPrefix}:{' '}
                            {formatAmount(person.totalReceived, person.currency, lang)}
                          </span>
                        </div>

                        {latestTx ? (
                          <p className="text-xs text-muted-foreground truncate pt-2 border-t">
                            <span className="font-medium text-foreground">
                              {t.directory.lastOpPrefix}
                            </span>{' '}
                            {latestTx.direction === 'given'
                              ? t.directory.cardOutPrefix
                              : t.directory.cardInPrefix}{' '}
                            {formatAmount(latestTx.amount, person.currency, lang)}
                            {latestTx.note ? ` — ${latestTx.note}` : ''}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground pt-2 border-t">
                            {t.directory.noOpsYet}
                          </p>
                        )}
                      </CardContent>

                      <CardFooter className="justify-between py-2.5 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {person.dueDate && person.netBalance !== 0 ? (
                            <span
                              className={
                                overdue
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : dueSoon
                                    ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                    : ''
                              }
                            >
                              {overdue ? t.directory.overduePrefix : t.directory.duePrefix}
                              {formatDateOnly(person.dueDate, lang)}
                            </span>
                          ) : (
                            lastDate
                          )}
                        </span>

                        <span className="inline-flex items-center gap-1 font-medium text-foreground shrink-0">
                          <span>{t.directory.viewStatement}</span>
                          {dir === 'rtl' ? (
                            <ArrowLeft className="size-3.5" />
                          ) : (
                            <ArrowRight className="size-3.5" />
                          )}
                        </span>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar */}
      <nav
        aria-label={t.app.navPeople}
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/85 grid grid-cols-3 items-center px-2"
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('ledger');
            setSelectedPersonId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-11 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'ledger' && !selectedPerson
              ? 'text-foreground font-semibold'
              : 'text-muted-foreground'
          }`}
        >
          <Users className="size-4.5" />
          <span className="text-[11px] whitespace-nowrap">{t.detail.backToPeople}</span>
        </button>

        <div className="flex items-center justify-center">
          <Button
            type="button"
            size="sm"
            onClick={() => openNewTransactionModal(selectedPerson?.id ?? null, 'given')}
            className="h-9 px-4 rounded-lg font-semibold whitespace-nowrap"
          >
            <Plus className="size-4" />
            <span>{t.app.shortOperation}</span>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('reports');
            setSelectedPersonId(null);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-11 rounded-lg transition-colors cursor-pointer ${
            activeTab === 'reports' && !selectedPerson
              ? 'text-foreground font-semibold'
              : 'text-muted-foreground'
          }`}
        >
          <BarChart3 className="size-4.5" />
          <span className="text-[11px] whitespace-nowrap">{t.app.navReports}</span>
        </button>
      </nav>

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
          editingPerson={editingPerson}
          onSave={handleSavePerson}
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
          defaultCurrency={defaultCurrency}
          preselectedPersonId={txModalPersonId}
          preselectedDirection={txModalDirection}
          editingTransaction={editingTx}
          onSave={handleSaveTransaction}
          onCreateQuickPerson={handleQuickCreatePerson}
        />
      )}

      <Toaster theme={darkMode ? 'dark' : 'light'} position="top-center" dir={dir} />
    </div>
  );
}
