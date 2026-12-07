import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  MessageCircle,
  MoreHorizontal,
  Printer,
  Search,
  Trash2,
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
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
import type { LoanTransaction, Person, TransactionDirection } from '../types/ledger';
import {
  buildRunningLedger,
  buildWhatsAppStatement,
  buildWhatsAppUrl,
  downloadCsvExport,
  formatAmount,
  formatDateOnly,
  formatDateTime,
  getCategoryLabel,
  getPaymentMethodLabel,
  getRelationLabel,
  isDateDueSoon,
  isDateOverdue,
} from '../utils/formatters';

interface PersonDetailViewProps {
  person: Person;
  transactions: LoanTransaction[];
  onBack: () => void;
  onAddTransaction: (direction: TransactionDirection) => void;
  onEditTransaction: (tx: LoanTransaction) => void;
  onDeleteTransaction: (tx: LoanTransaction) => Promise<void>;
  onEditPerson: () => void;
  onDeletePerson: () => Promise<void>;
  onSettlePerson: () => Promise<void>;
}

export function PersonDetailView({
  person,
  transactions,
  onBack,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onEditPerson,
  onDeletePerson,
  onSettlePerson,
}: PersonDetailViewProps) {
  const { t, lang, dir } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [settleDialogOpen, setSettleDialogOpen] = useState(false);
  const [deletePersonDialogOpen, setDeletePersonDialogOpen] = useState(false);
  const [txToDelete, setTxToDelete] = useState<LoanTransaction | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const runningLedger = useMemo(() => buildRunningLedger(transactions), [transactions]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return runningLedger;
    return runningLedger.filter(
      (tx) =>
        tx.note.toLowerCase().includes(q) ||
        getCategoryLabel(tx.category, lang).toLowerCase().includes(q) ||
        getPaymentMethodLabel(tx.paymentMethod, lang).toLowerCase().includes(q) ||
        String(tx.amount).includes(q) ||
        formatAmount(tx.amount, person.currency, lang).toLowerCase().includes(q),
    );
  }, [runningLedger, searchQuery, lang, person.currency]);

  const overdue = isDateOverdue(person.dueDate, person.netBalance);
  const dueSoon = isDateDueSoon(person.dueDate, person.netBalance);

  const whatsappText = useMemo(
    () => buildWhatsAppStatement(person, runningLedger, lang),
    [person, runningLedger, lang],
  );

  const whatsappUrl = buildWhatsAppUrl(person.phone, whatsappText);

  const handleCopyStatement = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      toast.success(t.detail.copySuccess);
    } catch {
      toast.error(t.detail.copyError);
    }
  };

  const handleConfirmSettle = async () => {
    setBusyAction(true);
    try {
      await onSettlePerson();
      setSettleDialogOpen(false);
      toast.success(t.detail.settleSuccess(person.name));
    } catch {
      toast.error(t.detail.settleError);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDeletePerson = async () => {
    setBusyAction(true);
    try {
      await onDeletePerson();
      setDeletePersonDialogOpen(false);
      toast.success(t.detail.deletePersonSuccess(person.name));
    } catch {
      toast.error(t.detail.deletePersonError);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDeleteTx = async () => {
    if (!txToDelete) return;
    setBusyAction(true);
    try {
      await onDeleteTransaction(txToDelete);
      setTxToDelete(null);
      toast.success(t.detail.deleteTxSuccess);
    } catch {
      toast.error(t.detail.deleteTxError);
    } finally {
      setBusyAction(false);
    }
  };

  const balanceStatusLabel =
    person.netBalance > 0
      ? t.detail.statusOwedToMe
      : person.netBalance < 0
        ? t.detail.statusIOwe
        : t.detail.statusSettled;

  const initials = person.name.trim().slice(0, 2);

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Top Toolbar */}
      <div className="no-print flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" className="h-9 px-2.5" onClick={onBack}>
          {dir === 'rtl' ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          <span>{t.detail.backToPeople}</span>
        </Button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            onClick={handleCopyStatement}
          >
            <Copy className="size-3.5" />
            <span className="hidden sm:inline">{t.detail.copyStatement}</span>
            <span className="sm:hidden">{t.detail.copyShort}</span>
          </Button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-muted transition-colors whitespace-nowrap"
          >
            <MessageCircle className="size-3.5" />
            <span>{t.detail.whatsapp}</span>
          </a>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="h-9 w-9"
                  aria-label={t.detail.moreOptionsAria}
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={onEditPerson}>
                <Edit3 className="size-4" />
                <span>{t.detail.editPerson}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadCsvExport([person], transactions, `statement-${person.name}`, lang)
                }
              >
                <Download className="size-4" />
                <span>{t.detail.exportCsv}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => window.print()}>
                <Printer className="size-4" />
                <span>{t.detail.printStatement}</span>
              </DropdownMenuItem>
              {person.netBalance !== 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setSettleDialogOpen(true)}>
                    <CheckCircle2 className="size-4" />
                    <span>{t.detail.settleAccount}</span>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDeletePersonDialogOpen(true)}
              >
                <Trash2 className="size-4" />
                <span>{t.detail.deletePerson}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bank Account Summary Card */}
      <Card>
        <CardHeader className="border-b pb-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <Avatar size="lg" className="mt-0.5 shrink-0">
                <AvatarFallback className="font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <CardTitle className="text-xl font-bold truncate">{person.name}</CardTitle>
                  <span className="text-[11px] font-mono-num px-1.5 py-0.5 rounded border bg-muted/50 text-muted-foreground shrink-0">
                    {person.currency}
                  </span>
                  {person.isArchived && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded border bg-muted text-muted-foreground shrink-0">
                      {t.detail.archivedTag}
                    </span>
                  )}
                </div>
                <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span>{getRelationLabel(person.relation, lang)}</span>
                  {person.phone && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-mono-num">
                        {person.phone}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{t.kpi.txCount(person.transactionCount)}</span>
                  {person.dueDate && person.netBalance !== 0 && (
                    <>
                      <span aria-hidden="true">·</span>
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
                    </>
                  )}
                </CardDescription>
                {person.notes && (
                  <p className="text-xs sm:text-sm text-muted-foreground pt-1 leading-relaxed">
                    {person.notes}
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-end space-y-0.5 pt-2 sm:pt-0 border-t sm:border-t-0 shrink-0">
              <p className="text-xs font-medium text-muted-foreground">
                {balanceStatusLabel}
              </p>
              <p
                className={`text-2xl sm:text-3xl font-bold font-mono-num ${
                  person.netBalance > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : person.netBalance < 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-muted-foreground'
                }`}
              >
                {formatAmount(Math.abs(person.netBalance), person.currency, lang)}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 space-y-5">
          {/* Money Out vs Money In + Banking Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-center">
            <div className="p-3 rounded-xl bg-muted/40 border">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <ArrowUpRight className="size-3.5 text-red-600 dark:text-red-400 shrink-0" />
                <span className="truncate">{t.detail.totalGivenLabel}</span>
              </p>
              <p className="text-base sm:text-lg font-bold font-mono-num text-red-600 dark:text-red-400 mt-1">
                {formatAmount(person.totalGiven, person.currency, lang)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-muted/40 border">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <ArrowDownLeft className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{t.detail.totalReceivedLabel}</span>
              </p>
              <p className="text-base sm:text-lg font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1">
                {formatAmount(person.totalReceived, person.currency, lang)}
              </p>
            </div>

            <div className="no-print col-span-2 grid grid-cols-2 gap-2.5 sm:flex sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onAddTransaction('given')}
                className="h-11 border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                <ArrowUpRight className="size-4" />
                <span>{t.detail.btnGive}</span>
              </Button>
              <Button
                type="button"
                onClick={() => onAddTransaction('received')}
                className="h-11 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <ArrowDownLeft className="size-4" />
                <span>{t.detail.btnReceive}</span>
              </Button>
            </div>
          </div>

          {person.netBalance !== 0 && (
            <>
              <Separator className="no-print" />
              <div className="no-print flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">{t.detail.settlePrompt}</span>
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={() => setSettleDialogOpen(true)}
                  className="h-auto p-0 font-semibold shrink-0"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>{t.detail.settleLink}</span>
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Isolated Person Statement (Mobile Feed + Desktop Table) */}
      <Card>
        <CardHeader className="border-b pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t.detail.ledgerTitle(person.name)}</CardTitle>
              <CardDescription>{t.detail.ledgerDesc}</CardDescription>
            </div>

            {runningLedger.length > 0 && (
              <div className="no-print relative w-full sm:w-64">
                <Search className="size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.detail.searchPlaceholder}
                  className="ps-9 h-9 text-xs"
                />
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {runningLedger.length === 0 ? (
            <div className="p-8 sm:p-10 text-center space-y-3">
              <p className="text-sm font-medium">{t.detail.emptyTitle(person.name)}</p>
              <p className="text-xs text-muted-foreground">{t.detail.emptyDesc}</p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAddTransaction('given')}
                  className="h-10 text-red-600 dark:text-red-400 border-red-500/30"
                >
                  <ArrowUpRight className="size-4" />
                  <span>{t.detail.btnGive}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onAddTransaction('received')}
                  className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <ArrowDownLeft className="size-4" />
                  <span>{t.detail.btnReceive}</span>
                </Button>
              </div>
            </div>
          ) : filteredLedger.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {t.detail.noSearchMatch(searchQuery)}
            </div>
          ) : (
            <>
              {/* Mobile Banking Statement List */}
              <div className="md:hidden divide-y">
                {filteredLedger.map((tx) => {
                  const dt = tx.occurredAt?.toDate
                    ? formatDateTime(tx.occurredAt.toDate(), lang)
                    : '';
                  const isGiven = tx.direction === 'given';
                  return (
                    <div key={tx.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`size-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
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
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold">
                              {isGiven ? t.detail.btnGive : t.detail.btnReceive}
                            </p>
                            {tx.note && (
                              <p className="text-xs text-foreground leading-relaxed">{tx.note}</p>
                            )}
                            <p className="text-[11px] text-muted-foreground">
                              {getCategoryLabel(tx.category, lang)} ·{' '}
                              {getPaymentMethodLabel(tx.paymentMethod, lang)}
                            </p>
                            {dt && (
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {dt}
                              </p>
                            )}
                            {tx.dueDate && (
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {t.directory.duePrefix}
                                {formatDateOnly(tx.dueDate, lang)}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-end shrink-0 space-y-0.5">
                          <p
                            className={`text-sm font-bold font-mono-num ${
                              isGiven
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {formatAmount(tx.amount, person.currency, lang)}
                          </p>
                          <p
                            className={`text-[11px] font-semibold font-mono-num ${
                              tx.runningBalance > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : tx.runningBalance < 0
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {tx.runningBalance > 0
                              ? `${t.detail.balForMe}: ${formatAmount(tx.runningBalance, person.currency, lang)}`
                              : tx.runningBalance < 0
                                ? `${t.detail.balOnMe}: ${formatAmount(Math.abs(tx.runningBalance), person.currency, lang)}`
                                : `${t.detail.balSettled}: ${formatAmount(0, person.currency, lang)}`}
                          </p>
                        </div>
                      </div>

                      <div className="no-print flex items-center justify-end gap-1 pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => onEditTransaction(tx)}
                        >
                          <Edit3 className="size-3.5" />
                          <span>{t.detail.editBtn}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setTxToDelete(tx)}
                        >
                          <Trash2 className="size-3.5" />
                          <span>{t.detail.deleteBtn}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Banking Statement Table (Separate Debit / Credit Columns) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[240px]">{t.detail.colOpAndReason}</TableHead>
                      <TableHead>{t.detail.colDateAndMethod}</TableHead>
                      <TableHead>{t.detail.colOut}</TableHead>
                      <TableHead>{t.detail.colIn}</TableHead>
                      <TableHead>{t.detail.colRemaining}</TableHead>
                      <TableHead className="no-print text-end">{t.detail.colActions}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLedger.map((tx) => {
                      const dt = tx.occurredAt?.toDate
                        ? formatDateTime(tx.occurredAt.toDate(), lang)
                        : '';
                      const isGiven = tx.direction === 'given';
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-normal max-w-sm">
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`size-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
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
                              <div className="space-y-0.5">
                                <p className="text-xs font-semibold">
                                  {isGiven ? t.detail.btnGive : t.detail.btnReceive}
                                </p>
                                <p className="text-sm text-foreground">
                                  {tx.note || (
                                    <span className="text-xs text-muted-foreground">
                                      {t.detail.noNote}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-normal">
                            {getCategoryLabel(tx.category, lang)} ·{' '}
                            {getPaymentMethodLabel(tx.paymentMethod, lang)}
                            {dt ? ` · ${dt}` : ''}
                            {tx.dueDate
                              ? ` · ${t.directory.duePrefix}${formatDateOnly(tx.dueDate, lang)}`
                              : ''}
                          </TableCell>
                          <TableCell className="font-bold font-mono-num text-red-600 dark:text-red-400">
                            {isGiven ? formatAmount(tx.amount, person.currency, lang) : '—'}
                          </TableCell>
                          <TableCell className="font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                            {!isGiven ? formatAmount(tx.amount, person.currency, lang) : '—'}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`font-bold font-mono-num text-xs ${
                                tx.runningBalance > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : tx.runningBalance < 0
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {tx.runningBalance > 0
                                ? `${t.detail.balForMe}: ${formatAmount(tx.runningBalance, person.currency, lang)}`
                                : tx.runningBalance < 0
                                  ? `${t.detail.balOnMe}: ${formatAmount(Math.abs(tx.runningBalance), person.currency, lang)}`
                                  : `${t.detail.balSettled} (${formatAmount(0, person.currency, lang)})`}
                            </span>
                          </TableCell>
                          <TableCell className="no-print text-end">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={t.detail.editBtn}
                                onClick={() => onEditTransaction(tx)}
                              >
                                <Edit3 className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={t.detail.deleteBtn}
                                className="text-destructive hover:text-destructive"
                                onClick={() => setTxToDelete(tx)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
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

      {/* AlertDialog: Settle Person */}
      <AlertDialog open={settleDialogOpen} onOpenChange={setSettleDialogOpen}>
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.detail.settleDialogTitle(person.name)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.detail.settleDialogDesc(
                formatAmount(Math.abs(person.netBalance), person.currency, lang),
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={busyAction} onClick={handleConfirmSettle}>
              {busyAction ? t.detail.settling : t.detail.confirmSettle}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog: Delete Person */}
      <AlertDialog
        open={deletePersonDialogOpen}
        onOpenChange={setDeletePersonDialogOpen}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.detail.deletePersonTitle(person.name)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.detail.deletePersonDesc(transactions.length)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busyAction}
              onClick={handleConfirmDeletePerson}
            >
              {busyAction ? t.detail.deleting : t.detail.deleteForever}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog: Delete Transaction */}
      <AlertDialog
        open={Boolean(txToDelete)}
        onOpenChange={(open) => !open && setTxToDelete(null)}
      >
        <AlertDialogContent dir={dir} className="w-[calc(100%-2rem)] sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.detail.deleteTxTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.detail.deleteTxDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.detail.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busyAction}
              onClick={handleConfirmDeleteTx}
            >
              {busyAction ? t.detail.deleting : t.detail.deleteTxBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
