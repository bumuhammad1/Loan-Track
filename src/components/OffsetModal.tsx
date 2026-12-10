import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowLeftRight, ArrowRight } from 'lucide-react';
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
import { DateTimePicker } from './DateTimePicker';
import { useI18n, type Language } from '../locales';
import {
  BLUEPRINT_LIMITS,
  type CurrencyCode,
  type CurrencyDefinition,
  type Person,
} from '../types/ledger';
import { computeProjectedBalance, type OffsetAccountsInput } from '../services/ledgerService';
import { formatAmount, getCurrencySymbol, roundMoney } from '../utils/formatters';

interface OffsetModalProps {
  isOpen: boolean;
  onClose: () => void;
  people: Person[];
  initialPersonId?: string | null;
  catalog: CurrencyDefinition[];
  hideAmounts: boolean;
  onConfirmOffset: (input: OffsetAccountsInput) => Promise<void>;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function pickInitialOffsetPair(
  eligiblePeople: Person[],
  initialPersonId?: string | null,
): { fromId: string; toId: string; suggestedAmount: string } {
  if (eligiblePeople.length < 2) {
    return { fromId: '', toId: '', suggestedAmount: '' };
  }

  const byCurrency = new Map<CurrencyCode, Person[]>();
  for (const p of eligiblePeople) {
    const arr = byCurrency.get(p.currency) ?? [];
    arr.push(p);
    byCurrency.set(p.currency, arr);
  }

  const initialPerson = initialPersonId
    ? eligiblePeople.find((p) => p.id === initialPersonId)
    : undefined;

  let fromPerson: Person | undefined;
  let toPerson: Person | undefined;

  if (initialPerson) {
    const peers = (byCurrency.get(initialPerson.currency) ?? []).filter(
      (p) => p.id !== initialPerson.id,
    );
    if (peers.length > 0) {
      if (initialPerson.netBalance < 0) {
        toPerson = initialPerson;
        fromPerson =
          peers.slice().sort((a, b) => b.netBalance - a.netBalance)[0] ?? peers[0];
      } else {
        fromPerson = initialPerson;
        toPerson =
          peers.slice().sort((a, b) => a.netBalance - b.netBalance)[0] ?? peers[0];
      }
    }
  }

  if (!fromPerson || !toPerson) {
    for (const group of byCurrency.values()) {
      const debtors = group.filter((p) => p.netBalance > 0).sort((a, b) => b.netBalance - a.netBalance);
      const creditors = group.filter((p) => p.netBalance < 0).sort((a, b) => a.netBalance - b.netBalance);
      if (debtors.length > 0 && creditors.length > 0) {
        fromPerson = debtors[0];
        toPerson = creditors[0];
        break;
      }
    }
  }

  if (!fromPerson || !toPerson) {
    const firstGroup = Array.from(byCurrency.values()).find((g) => g.length >= 2) ?? eligiblePeople;
    fromPerson = firstGroup[0];
    toPerson = firstGroup[1];
  }

  const mutual =
    fromPerson.netBalance > 0 && toPerson.netBalance < 0
      ? roundMoney(Math.min(fromPerson.netBalance, Math.abs(toPerson.netBalance)))
      : 0;

  return {
    fromId: fromPerson.id,
    toId: toPerson.id,
    suggestedAmount: mutual > 0 ? String(mutual) : '',
  };
}

export function OffsetModal({
  isOpen,
  onClose,
  people,
  initialPersonId,
  catalog,
  hideAmounts,
  onConfirmOffset,
}: OffsetModalProps) {
  const { t, lang, dir } = useI18n();

  const eligiblePeople = useMemo(() => {
    const counts = new Map<CurrencyCode, number>();
    const active = people.filter((p) => !p.isArchived);
    for (const p of active) {
      counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1);
    }
    return active.filter((p) => (counts.get(p.currency) ?? 0) >= 2);
  }, [people]);

  const initialPair = useMemo(
    () => pickInitialOffsetPair(eligiblePeople, initialPersonId),
    [eligiblePeople, initialPersonId],
  );

  const [fromPersonId, setFromPersonId] = useState(initialPair.fromId);
  const [toPersonId, setToPersonId] = useState(initialPair.toId);
  const [amount, setAmount] = useState(initialPair.suggestedAmount);
  const [note, setNote] = useState('');
  const [occurredAtStr, setOccurredAtStr] = useState(() => toLocalDateTimeInput(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromPerson = eligiblePeople.find((p) => p.id === fromPersonId);
  const sameCurrencyPeers = useMemo(() => {
    if (!fromPerson) return [];
    return eligiblePeople.filter(
      (p) => p.currency === fromPerson.currency && p.id !== fromPerson.id,
    );
  }, [eligiblePeople, fromPerson]);

  const toPerson = sameCurrencyPeers.find((p) => p.id === toPersonId) ?? sameCurrencyPeers[0];
  const activeCurrency = fromPerson?.currency ?? '';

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

  const handleFromPersonChange = (nextFromId: string) => {
    const nextFrom = eligiblePeople.find((p) => p.id === nextFromId);
    setFromPersonId(nextFromId);
    setError(null);
    if (!nextFrom) return;
    if (!toPerson || toPerson.currency !== nextFrom.currency || toPerson.id === nextFromId) {
      const peers = eligiblePeople.filter(
        (p) => p.currency === nextFrom.currency && p.id !== nextFromId,
      );
      const bestPeer =
        peers.slice().sort((a, b) => a.netBalance - b.netBalance)[0] ?? peers[0];
      if (bestPeer) {
        setToPersonId(bestPeer.id);
      }
    }
  };

  const handleSwap = () => {
    if (!fromPerson || !toPerson) return;
    setFromPersonId(toPerson.id);
    setToPersonId(fromPerson.id);
    setError(null);
  };

  const numericAmount = Number(amount);
  const validNumeric = Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : null;

  const projectedFrom = useMemo(() => {
    if (!fromPerson || validNumeric === null) return null;
    return computeProjectedBalance(fromPerson.netBalance, 'received', validNumeric);
  }, [fromPerson, validNumeric]);

  const projectedTo = useMemo(() => {
    if (!toPerson || validNumeric === null) return null;
    return computeProjectedBalance(toPerson.netBalance, 'given', validNumeric);
  }, [toPerson, validNumeric]);

  const idealMutualAmount =
    fromPerson && toPerson && fromPerson.netBalance > 0 && toPerson.netBalance < 0
      ? roundMoney(Math.min(fromPerson.netBalance, Math.abs(toPerson.netBalance)))
      : 0;
  const fromAbs = fromPerson ? roundMoney(Math.abs(fromPerson.netBalance)) : 0;
  const toAbs = toPerson ? roundMoney(Math.abs(toPerson.netBalance)) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fromPerson || !toPerson || fromPerson.id === toPerson.id) {
      setError(t.offsetModal.errSamePerson);
      return;
    }
    if (fromPerson.currency !== toPerson.currency) {
      setError(t.offsetModal.errCurrencyMismatch);
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(t.offsetModal.errInvalidAmount);
      return;
    }
    if (numericAmount > BLUEPRINT_LIMITS.MAX_AMOUNT) {
      setError(t.offsetModal.errMaxAmount);
      return;
    }

    const parsedDate = new Date(occurredAtStr);
    const occurredAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    setSaving(true);
    setError(null);
    try {
      await onConfirmOffset({
        fromPersonId: fromPerson.id,
        toPersonId: toPerson.id,
        amount: numericAmount,
        note: note.trim(),
        occurredAt,
      });
      toast.success(t.offsetModal.toastSuccess(fromPerson.name, toPerson.name));
      onClose();
    } catch {
      setError(t.offsetModal.errSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent
        dir={dir}
        className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <ArrowLeftRight className="size-4.5 shrink-0" />
            <span>{t.offsetModal.title}</span>
          </DialogTitle>
          <DialogDescription>{t.offsetModal.desc}</DialogDescription>
        </DialogHeader>

        {eligiblePeople.length < 2 || !fromPerson || !toPerson ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm font-semibold">{t.offsetModal.noEligibleTitle}</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.offsetModal.noEligibleDesc}
            </p>
            <div className="pt-3">
              <Button type="button" variant="outline" className="h-9" onClick={onClose}>
                {t.offsetModal.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Party Selectors + Swap */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t.offsetModal.fromPersonLabel}</Label>
                <Select
                  value={fromPerson.id}
                  onValueChange={(val) => val && handleFromPersonChange(val)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue>
                      {`${fromPerson.name} (${getCurrencySymbol(fromPerson.currency, lang, catalog)}) · ${formatSignedBalanceLabel(fromPerson.netBalance, fromPerson.currency, lang)}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {eligiblePeople.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({getCurrencySymbol(p.currency, lang, catalog)}) ·{' '}
                        {formatSignedBalanceLabel(p.netBalance, p.currency, lang)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">{t.offsetModal.fromPersonHint}</p>
              </div>

              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSwap}
                  className="h-8 text-xs gap-1.5"
                >
                  <ArrowLeftRight className="size-3.5" />
                  <span>{t.offsetModal.swapBtn}</span>
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label>{t.offsetModal.toPersonLabel}</Label>
                <Select
                  value={toPerson.id}
                  onValueChange={(val) => {
                    if (val) {
                      setToPersonId(val);
                      setError(null);
                    }
                  }}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue>
                      {`${toPerson.name} (${getCurrencySymbol(toPerson.currency, lang, catalog)}) · ${formatSignedBalanceLabel(toPerson.netBalance, toPerson.currency, lang)}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {sameCurrencyPeers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({getCurrencySymbol(p.currency, lang, catalog)}) ·{' '}
                        {formatSignedBalanceLabel(p.netBalance, p.currency, lang)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">{t.offsetModal.toPersonHint}</p>
              </div>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="offset-amount">
                {t.offsetModal.amountLabel} ({getCurrencySymbol(activeCurrency, lang, catalog)}){' '}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="offset-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={BLUEPRINT_LIMITS.MAX_AMOUNT}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
                className="h-12 text-xl font-bold font-mono-num"
              />

              {(idealMutualAmount > 0 || fromAbs > 0 || toAbs > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {idealMutualAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(idealMutualAmount))}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold font-mono-num text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                    >
                      {t.offsetModal.quickIdealChip(
                        formatAmount(idealMutualAmount, activeCurrency, lang, hideAmounts, catalog),
                      )}
                    </button>
                  )}
                  {fromAbs > 0 && fromAbs !== idealMutualAmount && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(fromAbs))}
                      className="rounded-md border bg-muted/40 hover:bg-muted px-2.5 py-1 text-[11px] font-medium font-mono-num text-foreground transition-colors cursor-pointer"
                    >
                      {t.offsetModal.quickFromChip(
                        fromPerson.name,
                        formatAmount(fromAbs, activeCurrency, lang, hideAmounts, catalog),
                      )}
                    </button>
                  )}
                  {toAbs > 0 && toAbs !== idealMutualAmount && toAbs !== fromAbs && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(toAbs))}
                      className="rounded-md border bg-muted/40 hover:bg-muted px-2.5 py-1 text-[11px] font-medium font-mono-num text-foreground transition-colors cursor-pointer"
                    >
                      {t.offsetModal.quickToChip(
                        toPerson.name,
                        formatAmount(toAbs, activeCurrency, lang, hideAmounts, catalog),
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Dual Before -> After Preview */}
            <div className="rounded-xl border bg-muted/40 p-3 space-y-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {t.offsetModal.previewTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { person: fromPerson, projected: projectedFrom },
                  { person: toPerson, projected: projectedTo },
                ].map(({ person: p, projected }) => (
                  <div
                    key={p.id}
                    className="rounded-lg border bg-background px-3 py-2 space-y-1 min-w-0"
                  >
                    <p className="text-xs font-bold truncate">{p.name}</p>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-muted-foreground">{t.offsetModal.beforeLabel}</span>
                      <span className="font-mono-num font-medium truncate">
                        {formatSignedBalanceLabel(p.netBalance, p.currency, lang)}
                      </span>
                    </div>
                    {projected !== null && (
                      <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5 border-t border-border/50">
                        <span className="text-muted-foreground inline-flex items-center gap-1">
                          {dir === 'rtl' ? (
                            <ArrowLeft className="size-3 shrink-0" />
                          ) : (
                            <ArrowRight className="size-3 shrink-0" />
                          )}
                          <span>{t.offsetModal.afterLabel}</span>
                        </span>
                        <span
                          className={`font-bold font-mono-num truncate ${
                            projected > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : projected < 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-foreground'
                          }`}
                        >
                          {formatSignedBalanceLabel(projected, p.currency, lang)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <Label htmlFor="offset-note">{t.offsetModal.noteLabel}</Label>
              <Textarea
                id="offset-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={250}
                rows={2}
                placeholder={t.offsetModal.notePlaceholder}
              />
            </div>

            {/* Date & Time */}
            <div className="space-y-1.5">
              <Label htmlFor="offset-occurred-at">{t.offsetModal.occurredAtLabel}</Label>
              <DateTimePicker
                id="offset-occurred-at"
                mode="datetime"
                value={occurredAtStr}
                onChange={setOccurredAtStr}
                ariaLabel={t.offsetModal.occurredAtLabel}
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <DialogFooter className="mt-2 pt-3">
              <Button type="button" variant="outline" className="h-10" disabled={saving} onClick={onClose}>
                {t.offsetModal.cancel}
              </Button>
              <Button type="submit" className="h-10" disabled={saving}>
                {saving ? t.offsetModal.saving : t.offsetModal.confirmBtn}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
