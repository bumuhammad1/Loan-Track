import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Download,
  FileJson,
  Globe,
  HardDrive,
  Search,
  Upload,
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
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useI18n } from '../locales';
import {
  CATEGORY_KEYS,
  type CurrencyCode,
  type CurrencyDefinition,
  type CustomCurrencyRecord,
  type LoanTransaction,
  type Person,
  type TransactionDirection,
} from '../types/ledger';
import type { SaveCustomCurrencyInput } from '../services/ledgerService';
import {
  buildJsonBackupPayload,
  downloadCsvExport,
  downloadJsonBackup,
  formatAmount,
  formatDateOnly,
  formatDateTime,
  fromCents,
  getCategoryLabel,
  getCurrencyLabel,
  getPaymentMethodLabel,
  isDateOverdue,
  parseJsonBackup,
  toCents,
  type LedgerBackupPayload,
} from '../utils/formatters';
import { CurrencyCombobox } from './CurrencyCombobox';
import { OverviewSummary, type OverviewStats } from './OverviewSummary';
import { PWAInstallButton } from './PWAInstallButton';

interface ReportsViewProps {
  userEmail: string;
  isLocalMode: boolean;
  defaultCurrency: CurrencyCode;
  catalog: CurrencyDefinition[];
  customCurrencies: CustomCurrencyRecord[];
  hideAmounts: boolean;
  overviewStats: OverviewStats;
  people: Person[];
  transactions: LoanTransaction[];
  onChangeDefaultCurrency: (currency: CurrencyCode) => Promise<void>;
  onCreateCustomCurrency: (input: SaveCustomCurrencyInput) => Promise<CurrencyCode>;
  onImportJsonBackup: (payload: LedgerBackupPayload) => Promise<{ peopleCount: number; txCount: number }>;
  onSelectPerson: (personId: string) => void;
}

export function ReportsView({
  userEmail,
  isLocalMode,
  defaultCurrency,
  catalog,
  customCurrencies,
  hideAmounts,
  overviewStats,
  people,
  transactions,
  onChangeDefaultCurrency,
  onCreateCustomCurrency,
  onImportJsonBackup,
  onSelectPerson,
}: ReportsViewProps) {
  const { t, lang, dir } = useI18n();
  const [activitySearch, setActivitySearch] = useState('');
  const [selectedReportCurrency, setSelectedReportCurrency] = useState<CurrencyCode | null>(null);
  const [feedCurrency, setFeedCurrency] = useState<'all' | CurrencyCode>('all');
  const [feedDirection, setFeedDirection] = useState<'all' | TransactionDirection>('all');
  const [pendingBackup, setPendingBackup] = useState<LedgerBackupPayload | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const personMap = useMemo(() => {
    const map = new Map<string, Person>();
    for (const p of people) {
      map.set(p.id, p);
    }
    return map;
  }, [people]);

  const activePeople = useMemo(() => people.filter((p) => !p.isArchived), [people]);
  const archivedCount = people.length - activePeople.length;

  const activeCurrencies = useMemo(() => {
    const set = new Set<CurrencyCode>();
    for (const p of activePeople) {
      set.add(p.currency);
    }
    if (set.size === 0) set.add(defaultCurrency);
    return Array.from(set);
  }, [activePeople, defaultCurrency]);

  const reportCurrency =
    selectedReportCurrency && activeCurrencies.includes(selectedReportCurrency)
      ? selectedReportCurrency
      : activeCurrencies.includes(defaultCurrency)
        ? defaultCurrency
        : activeCurrencies[0];

  const activeCurrencyTransactions = useMemo(
    () =>
      transactions.filter((tx) => {
        const person = personMap.get(tx.personId);
        return person && !person.isArchived && person.currency === reportCurrency;
      }),
    [transactions, personMap, reportCurrency],
  );

  const currencyBreakdown = useMemo(() => {
    const map = new Map<
      CurrencyCode,
      {
        currency: CurrencyCode;
        owedToMeCents: number;
        owedToMeCount: number;
        iOweCents: number;
        iOweCount: number;
        settledCount: number;
      }
    >();

    for (const p of activePeople) {
      const entry = map.get(p.currency) ?? {
        currency: p.currency,
        owedToMeCents: 0,
        owedToMeCount: 0,
        iOweCents: 0,
        iOweCount: 0,
        settledCount: 0,
      };

      const netCents = toCents(p.netBalance);
      if (netCents > 0) {
        entry.owedToMeCents += netCents;
        entry.owedToMeCount += 1;
      } else if (netCents < 0) {
        entry.iOweCents += Math.abs(netCents);
        entry.iOweCount += 1;
      } else {
        entry.settledCount += 1;
      }
      map.set(p.currency, entry);
    }

    return Array.from(map.values()).map((entry) => ({
      currency: entry.currency,
      owedToMe: fromCents(entry.owedToMeCents),
      owedToMeCount: entry.owedToMeCount,
      iOwe: fromCents(entry.iOweCents),
      iOweCount: entry.iOweCount,
      settledCount: entry.settledCount,
      net: fromCents(entry.owedToMeCents - entry.iOweCents),
    }));
  }, [activePeople]);

  // Monthly cashflow chart (last 6 months, scoped to reportCurrency and active people)
  const monthlyCashflow = useMemo(() => {
    const now = new Date();
    const locale = lang === 'en' ? 'en-US' : 'ar-u-nu-latn';
    const months: {
      key: string;
      label: string;
      givenCents: number;
      receivedCents: number;
    }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat(locale, {
        calendar: 'gregory',
        month: 'short',
      }).format(d);
      months.push({ key, label, givenCents: 0, receivedCents: 0 });
    }
    const indexMap = new Map(months.map((m, idx) => [m.key, idx]));
    for (const tx of activeCurrencyTransactions) {
      const dt = tx.occurredAt?.toDate?.();
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const idx = indexMap.get(key);
      if (idx === undefined) continue;
      const cents = toCents(tx.amount);
      if (tx.direction === 'given') months[idx].givenCents += cents;
      else months[idx].receivedCents += cents;
    }
    const mapped = months.map((m) => ({
      key: m.key,
      label: m.label,
      given: fromCents(m.givenCents),
      received: fromCents(m.receivedCents),
    }));
    const maxVal = Math.max(1, ...mapped.map((m) => Math.max(m.given, m.received)));
    return { months: mapped, maxVal };
  }, [activeCurrencyTransactions, lang]);

  const categoryStats = useMemo(() => {
    const totals = new Map<
      string,
      { label: string; givenCents: number; receivedCents: number; count: number }
    >();
    for (const key of CATEGORY_KEYS) {
      totals.set(key, { label: getCategoryLabel(key, lang), givenCents: 0, receivedCents: 0, count: 0 });
    }
    for (const tx of activeCurrencyTransactions) {
      const item = totals.get(tx.category) ?? {
        label: getCategoryLabel(tx.category, lang),
        givenCents: 0,
        receivedCents: 0,
        count: 0,
      };
      const cents = toCents(tx.amount);
      if (tx.direction === 'given') item.givenCents += cents;
      else item.receivedCents += cents;
      item.count += 1;
      totals.set(tx.category, item);
    }
    const list = Array.from(totals.values())
      .filter((i) => i.count > 0)
      .map((i) => ({
        label: i.label,
        given: fromCents(i.givenCents),
        received: fromCents(i.receivedCents),
        count: i.count,
      }));
    const maxVolume = Math.max(1, ...list.map((i) => i.given + i.received));
    return { list, maxVolume };
  }, [activeCurrencyTransactions, lang]);

  const duePeople = useMemo(() => {
    return activePeople
      .filter((p) => p.dueDate && p.netBalance !== 0)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [activePeople]);

  const recentTransactions = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0))
      .filter((tx) => {
        const person = personMap.get(tx.personId);
        if (feedCurrency !== 'all' && (person?.currency ?? defaultCurrency) !== feedCurrency) {
          return false;
        }
        if (feedDirection !== 'all' && tx.direction !== feedDirection) {
          return false;
        }
        if (!q) return true;
        const pName = person?.name.toLowerCase() ?? '';
        const txCurrency = person?.currency ?? defaultCurrency;
        return (
          pName.includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          getCategoryLabel(tx.category, lang).toLowerCase().includes(q) ||
          getPaymentMethodLabel(tx.paymentMethod, lang).toLowerCase().includes(q) ||
          String(tx.amount).includes(q) ||
          formatAmount(tx.amount, txCurrency, lang, false, catalog).toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [
    transactions,
    activitySearch,
    feedCurrency,
    feedDirection,
    personMap,
    defaultCurrency,
    lang,
    catalog,
  ]);

  const handleBackupFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseJsonBackup(text);
      setPendingBackup(parsed);
    } catch {
      toast.error(t.reports.importJsonError);
    }
  };

  const handleConfirmImportBackup = async () => {
    if (!pendingBackup) return;
    setImportingBackup(true);
    try {
      const res = await onImportJsonBackup(pendingBackup);
      setPendingBackup(null);
      toast.success(t.reports.importJsonSuccess(res.peopleCount, res.txCount));
    } catch {
      toast.error(t.reports.importJsonError);
    } finally {
      setImportingBackup(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Full Financial Overview (Net Balance, Cashflow & Multi-Currency Breakdown) */}
      <OverviewSummary
        variant="reports"
        stats={overviewStats}
        hideAmounts={hideAmounts}
        catalog={catalog}
        activeCurrencyFilter={activeCurrencies.length > 1 ? selectedReportCurrency : null}
        onToggleCurrencyFilter={
          activeCurrencies.length > 1
            ? (currency) =>
                setSelectedReportCurrency((prev) => (prev === currency ? null : currency))
            : undefined
        }
        onClearCurrencyFilter={() => setSelectedReportCurrency(null)}
      />

      {/* Sync & Currency Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              {isLocalMode ? (
                <HardDrive className="size-4 text-muted-foreground shrink-0" />
              ) : (
                <Globe className="size-4 text-muted-foreground shrink-0" />
              )}
              <CardTitle>
                {isLocalMode ? t.reports.localSyncTitle : t.reports.syncTitle}
              </CardTitle>
            </div>
            <CardDescription className="leading-relaxed break-words">
              {isLocalMode ? (
                t.reports.localSyncDesc
              ) : (
                <>
                  {t.reports.syncDescPrefix}{' '}
                  <span dir="ltr" className="font-mono-num font-semibold text-foreground break-all">
                    {userEmail}
                  </span>
                  . {t.reports.syncDescSuffix}
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
            <Button
              type="button"
              variant={isLocalMode ? 'default' : 'outline'}
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => {
                downloadCsvExport(people, transactions, 'all-loans-backup', lang);
                toast.success(t.reports.exportAllCsvSuccess);
              }}
            >
              <Download className="size-3.5" />
              <span>{t.reports.exportAllCsv}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => {
                const payload = buildJsonBackupPayload(
                  defaultCurrency,
                  customCurrencies,
                  people,
                  transactions,
                );
                downloadJsonBackup(payload, 'loan-ledger-backup');
                toast.success(t.reports.exportJsonSuccess);
              }}
            >
              <FileJson className="size-3.5" />
              <span>{t.reports.exportJsonBtn}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-3.5" />
              <span>{t.reports.importJsonBtn}</span>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleBackupFileSelected(e)}
              className="hidden"
            />
            <PWAInstallButton />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <CardTitle>{t.reports.defaultCurrencyTitle}</CardTitle>
            <CardDescription>{t.reports.defaultCurrencyDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <CurrencyCombobox
              value={defaultCurrency}
              onChange={async (val) => {
                try {
                  await onChangeDefaultCurrency(val);
                  toast.success(t.reports.defaultCurrencyUpdated);
                } catch {
                  toast.error(t.reports.defaultCurrencyError);
                }
              }}
              catalog={catalog}
              defaultCurrency={defaultCurrency}
              onCreateCustomCurrency={onCreateCustomCurrency}
              ariaLabel={t.reports.defaultCurrencyTitle}
            />
          </CardContent>
        </Card>
      </section>

      {/* Cashflow Chart + Due Dates */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <CardTitle>{t.reports.cashflowTitle}</CardTitle>
              <CardDescription>{t.reports.cashflowDesc}</CardDescription>
            </div>

            {activeCurrencies.length > 1 && (
              <Select
                value={reportCurrency}
                onValueChange={(val) => val && setSelectedReportCurrency(val as CurrencyCode)}
              >
                <SelectTrigger className="w-28 h-8 text-xs shrink-0">
                  <SelectValue>{reportCurrency}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeCurrencies.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-6 gap-2 sm:gap-3 h-40 items-end pt-4">
              {monthlyCashflow.months.map((m) => {
                const givenHeight = Math.round((m.given / monthlyCashflow.maxVal) * 100);
                const receivedHeight = Math.round((m.received / monthlyCashflow.maxVal) * 100);
                return (
                  <div key={m.key} className="flex flex-col items-center gap-2 h-full justify-end">
                    <div className="flex items-end gap-1 sm:gap-1.5 h-28 w-full justify-center">
                      <div
                        title={`${t.reports.outLegend}: ${formatAmount(m.given, reportCurrency, lang, hideAmounts, catalog)}`}
                        className="w-2.5 sm:w-4 rounded-t-sm bg-red-500/80 transition-all"
                        style={{ height: `${hideAmounts ? 12 : Math.max(givenHeight, m.given > 0 ? 8 : 2)}%` }}
                      />
                      <div
                        title={`${t.reports.inLegend}: ${formatAmount(m.received, reportCurrency, lang, hideAmounts, catalog)}`}
                        className="w-2.5 sm:w-4 rounded-t-sm bg-emerald-500/85 transition-all"
                        style={{ height: `${hideAmounts ? 12 : Math.max(receivedHeight, m.received > 0 ? 8 : 2)}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-red-500/80 inline-block" />
                {t.reports.outLegend}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-emerald-500/85 inline-block" />
                {t.reports.inLegend}
              </span>
            </div>

            {categoryStats.list.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-sm font-semibold">{t.reports.categoryTitle(reportCurrency)}</p>
                  <div className="space-y-3">
                    {categoryStats.list.map((item) => {
                      const pct = Math.round(
                        ((item.given + item.received) / categoryStats.maxVolume) * 100,
                      );
                      return (
                        <div key={item.label} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                            <span className="font-medium">
                              {item.label} ({item.count})
                            </span>
                            <span className="font-mono-num text-muted-foreground">
                              {t.directory.cardOutPrefix}{' '}
                              {formatAmount(item.given, reportCurrency, lang, hideAmounts, catalog)} ·{' '}
                              {t.directory.cardInPrefix}{' '}
                              {formatAmount(item.received, reportCurrency, lang, hideAmounts, catalog)}
                            </span>
                          </div>
                          <Progress value={hideAmounts ? 0 : Math.max(pct, 4)} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Due Dates Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4 text-muted-foreground" />
                <CardTitle>{t.reports.dueTitle}</CardTitle>
              </div>
              <CardDescription>{t.reports.dueDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              {duePeople.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.reports.noDueDates}</p>
              ) : (
                <div className="divide-y">
                  {duePeople.map((p) => {
                    const overdue = isDateOverdue(p.dueDate, p.netBalance);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSelectPerson(p.id)}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-start hover:bg-muted/50 rounded-md px-2 -mx-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{p.name}</p>
                          <p
                            className={`text-xs ${
                              overdue
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {overdue ? t.reports.overdueLabel : t.reports.dueDateLabel}
                            {formatDateOnly(p.dueDate, lang)}
                          </p>
                        </div>
                        <span
                          className={`text-sm font-bold font-mono-num shrink-0 ${
                            p.netBalance > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {p.netBalance > 0 ? t.directory.prefixForMe : t.directory.prefixOnMe}
                          {formatAmount(Math.abs(p.netBalance), p.currency, lang, hideAmounts, catalog)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Currency Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>{t.reports.currencyBreakdownTitle}</CardTitle>
              {archivedCount > 0 && (
                <CardDescription>{t.reports.archivedExcludedNote(archivedCount)}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {currencyBreakdown.length === 0 ? (
                <p className="p-4 pt-0 text-sm text-muted-foreground">{t.reports.noDataYet}</p>
              ) : (
                <div className="divide-y">
                  {currencyBreakdown.map((row) => (
                    <div key={row.currency} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">
                          {row.currency} · {getCurrencyLabel(row.currency, lang, catalog)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t.reports.forMeCount} {row.owedToMeCount} · {t.reports.onMeCount}{' '}
                          {row.iOweCount}
                        </p>
                      </div>
                      <div className="text-end font-mono-num text-xs space-y-0.5">
                        <p className="text-emerald-600 dark:text-emerald-400">
                          {t.reports.forMeLabel}{' '}
                          {formatAmount(row.owedToMe, row.currency, lang, hideAmounts, catalog)}
                        </p>
                        <p className="text-red-600 dark:text-red-400">
                          {t.reports.onMeLabel}{' '}
                          {formatAmount(row.iOwe, row.currency, lang, hideAmounts, catalog)}
                        </p>
                        <p className="font-bold text-foreground">
                          {t.reports.netLabel}{' '}
                          {row.net > 0
                            ? t.directory.prefixForMe
                            : row.net < 0
                              ? t.directory.prefixOnMe
                              : ''}
                          {formatAmount(Math.abs(row.net), row.currency, lang, hideAmounts, catalog)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Global Banking Activity Feed */}
      <Card>
        <CardHeader className="border-b pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t.reports.globalFeedTitle}</CardTitle>
              <CardDescription>{t.reports.globalFeedDesc}</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="inline-flex items-center rounded-lg bg-muted/60 p-1 border shrink-0">
                {(
                  [
                    { id: 'all', label: t.reports.allDirectionsFilter },
                    { id: 'given', label: t.detail.filterOut },
                    { id: 'received', label: t.detail.filterIn },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFeedDirection(opt.id)}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      feedDirection === opt.id
                        ? 'bg-background text-foreground shadow-xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {activeCurrencies.length > 1 && (
                <Select
                  value={feedCurrency}
                  onValueChange={(val) => val && setFeedCurrency(val as 'all' | CurrencyCode)}
                >
                  <SelectTrigger className="w-full sm:w-32 h-9 text-xs shrink-0">
                    <SelectValue>
                      {feedCurrency === 'all' ? t.reports.allCurrenciesFilter : feedCurrency}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.reports.allCurrenciesFilter}</SelectItem>
                    {activeCurrencies.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <div className="relative w-full sm:w-56">
                <Search className="size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder={t.reports.globalSearchPlaceholder}
                  className="ps-9 pe-8 h-9 text-xs"
                />
                {activitySearch && (
                  <button
                    type="button"
                    aria-label={t.directory.clearSearchAria}
                    onClick={() => setActivitySearch('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {t.reports.noFeedMatches}
            </div>
          ) : (
            <>
              {/* Mobile List */}
              <div className="md:hidden divide-y">
                {recentTransactions.map((tx) => {
                  const person = personMap.get(tx.personId);
                  const isGiven = tx.direction === 'given';
                  const dt = tx.occurredAt?.toDate
                    ? formatDateTime(tx.occurredAt.toDate(), lang)
                    : '';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => person && onSelectPerson(person.id)}
                      className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-muted/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`size-9 rounded-full flex items-center justify-center shrink-0 ${
                            isGiven
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isGiven ? (
                            <ArrowUpRight className="size-4" />
                          ) : (
                            <ArrowDownLeft className="size-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {person?.name ?? t.reports.deletedPerson} ·{' '}
                            {isGiven ? t.detail.btnGive : t.detail.btnReceive}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {tx.note || getCategoryLabel(tx.category, lang)}
                          </p>
                          {dt && (
                            <p className="text-[11px] text-muted-foreground tabular-nums">{dt}</p>
                          )}
                        </div>
                      </div>

                      <span
                        className={`text-sm font-bold font-mono-num shrink-0 ${
                          isGiven
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {formatAmount(
                          tx.amount,
                          person?.currency ?? defaultCurrency,
                          lang,
                          hideAmounts,
                          catalog,
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.reports.colPerson}</TableHead>
                      <TableHead>{t.reports.colOp}</TableHead>
                      <TableHead>{t.reports.colNote}</TableHead>
                      <TableHead>{t.reports.colDetails}</TableHead>
                      <TableHead className="text-end">{t.reports.colAmount}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentTransactions.map((tx) => {
                      const person = personMap.get(tx.personId);
                      const isGiven = tx.direction === 'given';
                      const dt = tx.occurredAt?.toDate
                        ? formatDateTime(tx.occurredAt.toDate(), lang)
                        : '';
                      return (
                        <TableRow
                          key={tx.id}
                          onClick={() => person && onSelectPerson(person.id)}
                          className="cursor-pointer"
                        >
                          <TableCell className="font-semibold">
                            {person?.name ?? t.reports.deletedPerson}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                isGiven
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {isGiven ? (
                                <ArrowUpRight className="size-3.5" />
                              ) : (
                                <ArrowDownLeft className="size-3.5" />
                              )}
                              {isGiven ? t.detail.btnGive : t.detail.btnReceive}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-normal max-w-xs text-muted-foreground">
                            {tx.note || '—'}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {getCategoryLabel(tx.category, lang)} ·{' '}
                            {getPaymentMethodLabel(tx.paymentMethod, lang)}
                            {dt ? ` · ${dt}` : ''}
                          </TableCell>
                          <TableCell
                            className={`text-end font-mono-num font-bold ${
                              isGiven
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {formatAmount(
                              tx.amount,
                              person?.currency ?? defaultCurrency,
                              lang,
                              hideAmounts,
                              catalog,
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(pendingBackup)}
        onOpenChange={(open) => !open && !importingBackup && setPendingBackup(null)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.reports.importJsonConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingBackup
                ? t.reports.importJsonConfirmDesc(
                    pendingBackup.people.length,
                    pendingBackup.transactions.length,
                  )
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={importingBackup}>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={importingBackup} onClick={() => void handleConfirmImportBackup()}>
              {importingBackup ? t.reports.importingJsonBtn : t.reports.importJsonConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
