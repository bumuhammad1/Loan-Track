import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useI18n, type Language } from '../locales';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_KEYS,
  PAYMENT_METHOD_KEYS,
  type CurrencyCode,
  type CurrencyDefinition,
  type LoanTransaction,
  type PaymentMethod,
  type Person,
  type TransactionCategory,
  type TransactionDirection,
} from '../types/ledger';
import { formatAmount, getCurrencySymbol, roundMoney } from '../utils/formatters';
import {
  computeProjectedBalance,
  type SaveCustomCurrencyInput,
  type TransactionInput,
} from '../services/ledgerService';
import { CurrencyCombobox } from './CurrencyCombobox';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  people: Person[];
  defaultCurrency: CurrencyCode;
  catalog: CurrencyDefinition[];
  hideAmounts: boolean;
  preselectedPersonId?: string | null;
  preselectedDirection?: TransactionDirection;
  editingTransaction?: LoanTransaction | null;
  onSave: (data: TransactionInput) => Promise<void>;
  onCreateQuickPerson: (name: string, currency: CurrencyCode) => Promise<string>;
  onCreateCustomCurrency: (input: SaveCustomCurrencyInput) => Promise<CurrencyCode>;
  onOpenOffset?: () => void;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TransactionModal({
  isOpen,
  onClose,
  people,
  defaultCurrency,
  catalog,
  hideAmounts,
  preselectedPersonId,
  preselectedDirection = 'given',
  editingTransaction,
  onSave,
  onCreateQuickPerson,
  onCreateCustomCurrency,
  onOpenOffset,
}: TransactionModalProps) {
  const { t, lang, dir } = useI18n();
  const [personId, setPersonId] = useState(
    editingTransaction?.personId ?? preselectedPersonId ?? people[0]?.id ?? '',
  );
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonCurrency, setNewPersonCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [showQuickAddPerson, setShowQuickAddPerson] = useState(people.length === 0);
  const [direction, setDirection] = useState<TransactionDirection>(
    editingTransaction?.direction ?? preselectedDirection,
  );
  const [amount, setAmount] = useState(editingTransaction ? String(editingTransaction.amount) : '');
  const [note, setNote] = useState(editingTransaction?.note ?? '');
  const [category, setCategory] = useState<TransactionCategory>(
    editingTransaction?.category ?? 'loan',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTransaction?.paymentMethod === 'mada'
      ? 'debit_card'
      : (editingTransaction?.paymentMethod ?? 'bank_transfer'),
  );
  const [occurredAtStr, setOccurredAtStr] = useState(
    editingTransaction?.occurredAt?.toDate
      ? toLocalDateTimeInput(editingTransaction.occurredAt.toDate())
      : toLocalDateTimeInput(new Date()),
  );
  const [dueDate, setDueDate] = useState(editingTransaction?.dueDate ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPerson = people.find((p) => p.id === personId);
  const activeCurrency: CurrencyCode = showQuickAddPerson
    ? newPersonCurrency
    : (selectedPerson?.currency ?? defaultCurrency);
  const currentNetBalance = showQuickAddPerson ? 0 : (selectedPerson?.netBalance ?? 0);

  const formatSignedBalanceLabel = (
    balance: number,
    currency: CurrencyCode,
    activeLang: Language,
  ) => {
    if (balance > 0) {
      return `${t.directory.prefixForMe}${formatAmount(balance, currency, activeLang, hideAmounts, catalog)}`;
    }
    if (balance < 0) {
      return `${t.directory.prefixOnMe}${formatAmount(Math.abs(balance), currency, activeLang, hideAmounts, catalog)}`;
    }
    return `${t.detail.balSettled} (${formatAmount(0, currency, activeLang, hideAmounts, catalog)})`;
  };

  const projectedBalance = useMemo(() => {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;
    return computeProjectedBalance(currentNetBalance, direction, numericAmount, editingTransaction);
  }, [amount, currentNetBalance, direction, editingTransaction]);

  const absCurrentBalance = roundMoney(Math.abs(currentNetBalance));
  const halfCurrentBalance = roundMoney(absCurrentBalance / 2);
  const canQuickFillBalance =
    !editingTransaction && !showQuickAddPerson && Boolean(selectedPerson) && absCurrentBalance > 0;
  const quickNotes =
    direction === 'given' ? t.txModal.quickNotesGiven : t.txModal.quickNotesReceived;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(t.txModal.errInvalidAmount);
      return;
    }
    if (numericAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError(t.txModal.errMaxAmount);
      return;
    }

    let resolvedPersonId = personId;
    if (showQuickAddPerson || !resolvedPersonId) {
      const trimmedNewName = newPersonName.trim();
      if (!trimmedNewName) {
        setError(t.txModal.errPersonRequired);
        return;
      }
      setSaving(true);
      setError(null);
      try {
        resolvedPersonId = await onCreateQuickPerson(trimmedNewName, newPersonCurrency);
        setPersonId(resolvedPersonId);
        setShowQuickAddPerson(false);
      } catch {
        setError(t.txModal.errQuickPersonFailed);
        setSaving(false);
        return;
      }
    }

    const parsedDate = new Date(occurredAtStr);
    const occurredAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    setSaving(true);
    setError(null);
    try {
      await onSave({
        personId: resolvedPersonId,
        direction,
        amount: numericAmount,
        note: note.trim(),
        category,
        paymentMethod,
        occurredAt,
        dueDate: dueDate.trim(),
      });
      onClose();
    } catch {
      setError(t.txModal.errSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {editingTransaction ? t.txModal.editTitle : t.txModal.addTitle}
          </DialogTitle>
          <DialogDescription>{t.txModal.desc}</DialogDescription>
          {!editingTransaction && onOpenOffset && (
            <div className="pt-1">
              <Button
                type="button"
                variant="link"
                size="xs"
                onClick={() => {
                  onClose();
                  onOpenOffset();
                }}
                className="h-auto p-0 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5"
              >
                <ArrowLeftRight className="size-3.5" />
                <span>{t.txModal.switchToOffset}</span>
              </Button>
            </div>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Banking-style Money Out / Money In Selector */}
          <div className="space-y-2">
            <Label>{t.txModal.directionLabel}</Label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDirection('given')}
                className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                  direction === 'given'
                    ? 'border-red-600 bg-red-500/10 text-red-700 dark:text-red-300 ring-1 ring-red-600/30'
                    : 'border-border bg-background hover:bg-muted/50 text-foreground'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
                  <ArrowUpRight className="size-4 shrink-0" />
                  <span>{t.txModal.giveTitle}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">{t.txModal.giveHint}</p>
              </button>

              <button
                type="button"
                onClick={() => setDirection('received')}
                className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                  direction === 'received'
                    ? 'border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-600/30'
                    : 'border-border bg-background hover:bg-muted/50 text-foreground'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
                  <ArrowDownLeft className="size-4 shrink-0" />
                  <span>{t.txModal.receiveTitle}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">{t.txModal.receiveHint}</p>
              </button>
            </div>
          </div>

          {/* Person picker or quick add (with currency choice) */}
          {!editingTransaction && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{t.txModal.personLabel}</Label>
                {people.length > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    onClick={() => setShowQuickAddPerson((prev) => !prev)}
                    className="h-auto p-0 text-xs"
                  >
                    <UserPlus className="size-3.5" />
                    <span>
                      {showQuickAddPerson ? t.txModal.selectRegistered : t.txModal.addNewPerson}
                    </span>
                  </Button>
                )}
              </div>

              {showQuickAddPerson ? (
                <div className="space-y-2.5">
                  <Input
                    type="text"
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.PERSON_NAME_MAX}
                    placeholder={t.txModal.newPersonPlaceholder}
                    required
                    className="h-10"
                  />
                  <CurrencyCombobox
                    value={newPersonCurrency}
                    onChange={setNewPersonCurrency}
                    catalog={catalog}
                    defaultCurrency={defaultCurrency}
                    onCreateCustomCurrency={onCreateCustomCurrency}
                    ariaLabel={t.txModal.newPersonCurrencyLabel}
                  />
                </div>
              ) : (
                <Select
                  value={personId}
                  onValueChange={(val) => val && setPersonId(val)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue>
                      {(() => {
                        const found = people.find((p) => p.id === personId);
                        return found
                          ? `${found.name} (${getCurrencySymbol(found.currency, lang, catalog)})`
                          : t.txModal.choosePersonPlaceholder;
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {people.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({getCurrencySymbol(p.currency, lang, catalog)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="tx-amount">
              {t.txModal.amountLabel} ({getCurrencySymbol(activeCurrency, lang, catalog)}){' '}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="tx-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max={BLUEPRINT_LIMITS.MAX_AMOUNT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
              autoFocus
              className="h-12 text-xl font-bold font-mono-num"
            />
            {canQuickFillBalance && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(absCurrentBalance));
                    setDirection(currentNetBalance > 0 ? 'received' : 'given');
                  }}
                  className="rounded-md border bg-muted/40 hover:bg-muted px-2.5 py-1 text-[11px] font-medium font-mono-num text-foreground transition-colors cursor-pointer"
                >
                  {t.txModal.quickFullBalance(
                    formatAmount(absCurrentBalance, activeCurrency, lang, hideAmounts, catalog),
                  )}
                </button>
                {halfCurrentBalance > 0 && halfCurrentBalance < absCurrentBalance && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmount(String(halfCurrentBalance));
                      setDirection(currentNetBalance > 0 ? 'received' : 'given');
                    }}
                    className="rounded-md border bg-muted/40 hover:bg-muted px-2.5 py-1 text-[11px] font-medium font-mono-num text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {t.txModal.quickHalfBalance(
                      formatAmount(halfCurrentBalance, activeCurrency, lang, hideAmounts, catalog),
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Projected Balance Math Preview */}
          {(selectedPerson || showQuickAddPerson) && (
            <div className="rounded-xl border bg-muted/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <span className="text-muted-foreground block">{t.txModal.currentBalance}</span>
                <span className="font-semibold font-mono-num">
                  {formatSignedBalanceLabel(currentNetBalance, activeCurrency, lang)}
                </span>
              </div>

              {projectedBalance !== null && (
                <>
                  {dir === 'rtl' ? (
                    <ArrowLeft className="size-4 text-muted-foreground shrink-0" />
                  ) : (
                    <ArrowRight className="size-4 text-muted-foreground shrink-0" />
                  )}
                  <div className="space-y-0.5 text-end">
                    <span className="text-muted-foreground block">{t.txModal.projectedBalance}</span>
                    <span
                      className={`font-bold font-mono-num ${
                        projectedBalance > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : projectedBalance < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-foreground'
                      }`}
                    >
                      {formatSignedBalanceLabel(projectedBalance, activeCurrency, lang)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Reason / Note */}
          <div className="space-y-2">
            <Label htmlFor="tx-note">
              {direction === 'given' ? t.txModal.noteGivenLabel : t.txModal.noteReceivedLabel}
            </Label>
            <Textarea
              id="tx-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.NOTES_MAX}
              rows={2}
              placeholder={
                direction === 'given'
                  ? t.txModal.noteGivenPlaceholder
                  : t.txModal.noteReceivedPlaceholder
              }
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {quickNotes.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote(preset)}
                  className={`rounded-md border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                    note.trim() === preset
                      ? 'border-foreground/40 bg-accent text-foreground font-medium'
                      : 'bg-muted/30 text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Category & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t.txModal.categoryLabel}</Label>
              <Select
                value={category}
                onValueChange={(val) => val && setCategory(val as TransactionCategory)}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue>{t.categories[category] ?? category}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t.categories[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{t.txModal.paymentMethodLabel}</Label>
              <Select
                value={paymentMethod}
                onValueChange={(val) => val && setPaymentMethod(val as PaymentMethod)}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue>
                    {paymentMethod === 'mada'
                      ? t.paymentMethods.debit_card
                      : (t.paymentMethods[paymentMethod] ?? paymentMethod)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHOD_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t.paymentMethods[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Date/Time & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tx-occurred-at">{t.txModal.occurredAtLabel}</Label>
              <Input
                id="tx-occurred-at"
                type="datetime-local"
                value={occurredAtStr}
                onChange={(e) => setOccurredAtStr(e.target.value)}
                required
                className="h-10 font-mono-num"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tx-due-date">{t.txModal.dueDateLabel}</Label>
              <Input
                id="tx-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 font-mono-num"
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="mt-2 pt-4">
            <Button type="button" variant="outline" className="h-10" onClick={onClose}>
              {t.txModal.cancel}
            </Button>
            <Button type="submit" className="h-10" disabled={saving}>
              {saving
                ? t.txModal.saving
                : editingTransaction
                  ? t.txModal.updateBtn
                  : t.txModal.confirmBtn}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
