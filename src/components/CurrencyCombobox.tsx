import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronsUpDown, Plus, Search, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '../locales';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_CURRENCY,
  type CurrencyCode,
  type CurrencyDefinition,
} from '../types/ledger';
import type { SaveCustomCurrencyInput } from '../services/ledgerService';
import { findCurrencyMatches, normalizeCurrencyCode, resolveCurrencyInput } from '../utils/currencies';
import { getCurrencyLabel, getCurrencySymbol } from '../utils/formatters';

interface CurrencyComboboxProps {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  catalog: CurrencyDefinition[];
  onCreateCustomCurrency: (input: SaveCustomCurrencyInput) => Promise<CurrencyCode>;
  defaultCurrency?: CurrencyCode;
  ariaLabel?: string;
}

export function CurrencyCombobox({
  value,
  onChange,
  catalog,
  onCreateCustomCurrency,
  defaultCurrency = DEFAULT_CURRENCY,
  ariaLabel,
}: CurrencyComboboxProps) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customCode, setCustomCode] = useState('');
  const [customNameAr, setCustomNameAr] = useState('');
  const [customNameEn, setCustomNameEn] = useState('');
  const [customSymbol, setCustomSymbol] = useState('');
  const [savingCustom, setSavingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const filtered = useMemo(
    () => findCurrencyMatches(search, catalog, defaultCurrency),
    [search, catalog, defaultCurrency],
  );
  const autoMatch = useMemo(() => {
    if (!search.trim()) return null;
    return resolveCurrencyInput(search, catalog);
  }, [search, catalog]);

  const currentLabel = getCurrencyLabel(value, lang, catalog);
  const currentSymbol = getCurrencySymbol(value, lang, catalog);

  const handleSelect = (code: CurrencyCode) => {
    onChange(code);
    setOpen(false);
    setSearch('');
    setShowCustomForm(false);
  };

  const openCustomAdder = () => {
    const trimmed = search.trim();
    const resolved = trimmed ? resolveCurrencyInput(trimmed, catalog) : null;
    if (resolved) {
      setCustomCode(resolved.code);
      setCustomNameAr(resolved.labelAr);
      setCustomNameEn(resolved.labelEn);
      setCustomSymbol(lang === 'en' ? resolved.symbolEn : resolved.symbolAr);
    } else if (/^[a-zA-Z0-9]{2,10}$/.test(trimmed)) {
      const upper = normalizeCurrencyCode(trimmed);
      setCustomCode(upper);
      setCustomNameAr('');
      setCustomNameEn('');
      setCustomSymbol(upper);
    } else {
      setCustomCode('');
      setCustomNameAr(trimmed);
      setCustomNameEn('');
      setCustomSymbol('');
    }
    setCustomError(null);
    setShowCustomForm(true);
  };

  const handleCodeChange = (raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    setCustomCode(cleaned);
    setCustomError(null);
    if (cleaned.length >= 2) {
      const matched = resolveCurrencyInput(cleaned, catalog);
      if (matched) {
        setCustomNameAr(matched.labelAr);
        setCustomNameEn(matched.labelEn);
        setCustomSymbol(lang === 'en' ? matched.symbolEn : matched.symbolAr);
      }
    }
  };

  const handleNameArChange = (raw: string) => {
    setCustomNameAr(raw);
    setCustomError(null);
    if (raw.trim().length >= 2) {
      const matched = resolveCurrencyInput(raw, catalog);
      if (matched) {
        setCustomCode(matched.code);
        setCustomNameEn(matched.labelEn);
        setCustomSymbol(lang === 'en' ? matched.symbolEn : matched.symbolAr);
      }
    }
  };

  const handleNameEnChange = (raw: string) => {
    setCustomNameEn(raw);
    setCustomError(null);
    if (raw.trim().length >= 2) {
      const matched = resolveCurrencyInput(raw, catalog);
      if (matched) {
        setCustomCode(matched.code);
        setCustomNameAr(matched.labelAr);
        setCustomSymbol(lang === 'en' ? matched.symbolEn : matched.symbolAr);
      }
    }
  };

  const handleSaveCustom = async () => {
    const cleanCode = customCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!BLUEPRINT_LIMITS.CURRENCY_REGEX.test(cleanCode)) {
      setCustomError(t.currency.currencyErrInvalid);
      return;
    }

    const labelAr = customNameAr.trim() || customNameEn.trim() || cleanCode;
    const labelEn = customNameEn.trim() || customNameAr.trim() || cleanCode;
    const symbol = customSymbol.trim() || cleanCode;

    setSavingCustom(true);
    setCustomError(null);
    try {
      const savedCode = await onCreateCustomCurrency({
        code: cleanCode,
        labelAr,
        labelEn,
        symbol,
      });
      toast.success(t.currency.currencyAddedToast(savedCode, lang === 'en' ? labelEn : labelAr));
      handleSelect(savedCode);
    } catch {
      setCustomError(t.currency.currencyErrInvalid);
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full h-10 justify-between font-normal px-3"
      >
        <span className="truncate flex items-center gap-1.5">
          <span className="font-mono-num font-semibold text-xs">{value}</span>
          <span className="text-muted-foreground">·</span>
          <span className="truncate">
            {currentLabel} ({currentSymbol})
          </span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground shrink-0" />
      </Button>

      {open && (
        <div className="rounded-xl border bg-background p-2.5 space-y-2.5 shadow-sm">
          {!showCustomForm ? (
            <>
              <div className="relative">
                <Search className="size-3.5 text-muted-foreground absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (autoMatch) {
                        handleSelect(autoMatch.code);
                      } else if (filtered.length === 1) {
                        handleSelect(filtered[0].code);
                      }
                    }
                  }}
                  placeholder={t.currency.searchOrAddPlaceholder}
                  className="h-9 ps-8 text-xs"
                  autoFocus
                />
              </div>

              {autoMatch && (
                <button
                  type="button"
                  onClick={() => handleSelect(autoMatch.code)}
                  className="w-full flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-xs text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer text-start"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium truncate">
                    <Sparkles className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {t.currency.autoMatchedHint(
                        autoMatch.code,
                        lang === 'en' ? autoMatch.labelEn : autoMatch.labelAr,
                      )}
                    </span>
                  </span>
                  <span className="font-mono-num font-bold shrink-0">
                    {lang === 'en' ? autoMatch.symbolEn : autoMatch.symbolAr}
                  </span>
                </button>
              )}

              <div className="max-h-48 overflow-y-auto divide-y rounded-lg border">
                {filtered.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground text-center">
                    {t.currency.noMatchFound}
                  </p>
                ) : (
                  filtered.map((item) => {
                    const isSelected = item.code.toUpperCase() === value.toUpperCase();
                    const label = lang === 'en' ? item.labelEn : item.labelAr;
                    const symbol = lang === 'en' ? item.symbolEn : item.symbolAr;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => handleSelect(item.code)}
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-xs text-start transition-colors cursor-pointer ${
                          isSelected ? 'bg-accent font-semibold text-foreground' : 'hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-num font-bold w-10 shrink-0 text-foreground">
                            {item.code}
                          </span>
                          <span className="truncate">{label}</span>
                          {item.code.toUpperCase() === defaultCurrency.toUpperCase() && (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                              · {t.currency.pinnedDefaultTag}
                            </span>
                          )}
                          {item.isCustom && (
                            <span className="text-[10px] text-muted-foreground shrink-0">
                              · {t.currency.customTag}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num text-muted-foreground">{symbol}</span>
                          {isSelected && <Check className="size-3.5 text-foreground" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openCustomAdder}
                className="w-full h-9 text-xs"
              >
                <Plus className="size-3.5" />
                <span>{t.currency.addCustomBtn}</span>
              </Button>
            </>
          ) : (
            <div className="space-y-3 p-1">
              <p className="text-xs font-semibold">{t.currency.customFormTitle}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">{t.currency.customCodeLabel}</Label>
                  <Input
                    type="text"
                    dir="ltr"
                    value={customCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveCustom();
                      }
                    }}
                    placeholder={t.currency.customCodePlaceholder}
                    maxLength={10}
                    className="h-9 text-xs font-mono-num uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">{t.currency.customSymbolLabel}</Label>
                  <Input
                    type="text"
                    value={customSymbol}
                    onChange={(e) => setCustomSymbol(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveCustom();
                      }
                    }}
                    placeholder={t.currency.customSymbolPlaceholder}
                    maxLength={12}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">{t.currency.customNameArLabel}</Label>
                  <Input
                    type="text"
                    value={customNameAr}
                    onChange={(e) => handleNameArChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveCustom();
                      }
                    }}
                    placeholder={t.currency.customNameArPlaceholder}
                    maxLength={60}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">{t.currency.customNameEnLabel}</Label>
                  <Input
                    type="text"
                    dir="ltr"
                    value={customNameEn}
                    onChange={(e) => handleNameEnChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveCustom();
                      }
                    }}
                    placeholder={t.currency.customNameEnPlaceholder}
                    maxLength={60}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {customError && <p className="text-xs text-destructive">{customError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setShowCustomForm(false)}
                >
                  {t.currency.cancelCurrencyBtn}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={savingCustom}
                  onClick={handleSaveCustom}
                >
                  {t.currency.saveCurrencyBtn}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
