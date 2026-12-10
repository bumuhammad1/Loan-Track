import { ArrowDownLeft, ArrowUpRight, Scale, Users, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useI18n } from '../locales';
import type { CurrencyCode, CurrencyDefinition } from '../types/ledger';
import { formatAmount, getCurrencyLabel } from '../utils/formatters';

export interface CurrencyAggregate {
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

export interface OverviewStats {
  currencyStats: CurrencyAggregate[];
  isMultiCurrency: boolean;
  peopleWhoOweMeAllCount: number;
  peopleIOweAllCount: number;
  settledCount: number;
  overdueCount: number;
  dueSoonCount: number;
  activeCount: number;
  totalActiveTxCount: number;
}

interface OverviewSummaryProps {
  stats: OverviewStats;
  hideAmounts: boolean;
  catalog: CurrencyDefinition[];
  variant?: 'home' | 'reports';
  activeCurrencyFilter?: CurrencyCode | null;
  onToggleCurrencyFilter?: (currency: CurrencyCode) => void;
  onClearCurrencyFilter?: () => void;
}

export function OverviewSummary({
  stats,
  hideAmounts,
  catalog,
  variant = 'home',
  activeCurrencyFilter = null,
  onToggleCurrencyFilter,
  onClearCurrencyFilter,
}: OverviewSummaryProps) {
  const { t, lang } = useI18n();
  const single = stats.currencyStats[0];
  const isHome = variant === 'home';

  if (!stats.isMultiCurrency) {
    return (
      <section aria-label={t.kpi.overviewTitle}>
        <Card className="py-0 gap-0 overflow-hidden">
          <div className={isHome ? 'grid grid-cols-2' : 'grid grid-cols-2 lg:grid-cols-4'}>
            <div
              className={`p-3.5 sm:p-4 border-e min-w-0 ${
                isHome ? '' : 'border-b lg:border-b-0'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                  {t.kpi.owedToMeTitle}
                </span>
                <ArrowUpRight className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <p className="text-lg sm:text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {formatAmount(single.owedToMe, single.currency, lang, hideAmounts, catalog)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                {t.kpi.countAt(single.owedToMeCount)}
              </p>
            </div>

            <div
              className={`p-3.5 sm:p-4 min-w-0 ${
                isHome ? '' : 'border-b lg:border-b-0 lg:border-e'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                  {t.kpi.iOweTitle}
                </span>
                <ArrowDownLeft className="size-3.5 text-red-600 dark:text-red-400 shrink-0" />
              </div>
              <p className="text-lg sm:text-2xl font-bold font-mono-num text-red-600 dark:text-red-400 mt-1 tabular-nums">
                {formatAmount(single.iOwe, single.currency, lang, hideAmounts, catalog)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                {t.kpi.countTo(single.iOweCount)}
              </p>
            </div>

            {!isHome && (
              <>
                <div className="p-3.5 sm:p-4 border-e min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                      {t.kpi.netBalanceTitle}
                    </span>
                    <Scale className="size-3.5 text-muted-foreground shrink-0" />
                  </div>
                  <p
                    className={`text-lg sm:text-2xl font-bold font-mono-num mt-1 tabular-nums ${
                      single.net > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : single.net < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-foreground'
                    }`}
                  >
                    {single.net > 0
                      ? t.directory.prefixForMe
                      : single.net < 0
                        ? t.directory.prefixOnMe
                        : ''}
                    {formatAmount(Math.abs(single.net), single.currency, lang, hideAmounts, catalog)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {single.net > 0
                      ? t.kpi.netForMe
                      : single.net < 0
                        ? t.kpi.netOnMe
                        : t.kpi.netBalanced}
                  </p>
                </div>

                <div className="p-3.5 sm:p-4 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                      {t.kpi.cashflowTitle} ({single.currency})
                    </span>
                    <Users className="size-3.5 text-muted-foreground shrink-0" />
                  </div>
                  <div className="mt-1 space-y-0.5 text-xs font-mono-num">
                    <p className="text-red-600 dark:text-red-400">
                      {t.directory.cardOutPrefix}:{' '}
                      {formatAmount(single.totalGiven, single.currency, lang, hideAmounts, catalog)}
                    </p>
                    <p className="text-emerald-600 dark:text-emerald-400">
                      {t.directory.cardInPrefix}:{' '}
                      {formatAmount(single.totalReceived, single.currency, lang, hideAmounts, catalog)}
                    </p>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums truncate">
                    {t.kpi.peopleCount(stats.activeCount)} · {t.kpi.txCount(stats.totalActiveTxCount)}
                  </p>
                </div>
              </>
            )}
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section aria-label={t.kpi.overviewTitle}>
      <Card className="py-0 gap-0 overflow-hidden">
        <div className="px-4 py-2.5 border-b bg-muted/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-foreground">{t.kpi.overviewTitle}</span>
            {onToggleCurrencyFilter && (
              <span className="text-[11px] text-muted-foreground hidden sm:inline">
                · {t.kpi.currencyClickHint}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            {activeCurrencyFilter && onClearCurrencyFilter && (
              <button
                type="button"
                onClick={onClearCurrencyFilter}
                className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground hover:bg-primary/15 transition-colors cursor-pointer"
              >
                <span>{t.kpi.clearCurrencyFilter}</span>
                <X className="size-3" />
              </button>
            )}
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {isHome
                ? t.kpi.multiCurrencyTag(stats.currencyStats.length)
                : `${t.kpi.peopleCount(stats.activeCount)} · ${t.kpi.txCount(stats.totalActiveTxCount)} · ${t.kpi.multiCurrencyTag(stats.currencyStats.length)}`}
            </span>
          </div>
        </div>

        <div className="divide-y">
          {stats.currencyStats.map((c) => {
            const isSelected = activeCurrencyFilter === c.currency;
            const rowClasses = `w-full text-start px-4 py-3 sm:py-3.5 transition-colors block ${
              onToggleCurrencyFilter ? 'cursor-pointer' : ''
            } ${
              isSelected
                ? 'bg-accent/65 ring-1 ring-inset ring-primary/35'
                : onToggleCurrencyFilter
                  ? 'hover:bg-muted/40'
                  : ''
            }`;

            if (isHome) {
              return (
                <button
                  key={c.currency}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleCurrencyFilter?.(c.currency)}
                  className={rowClasses}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-sm font-bold text-foreground shrink-0">
                        {c.currency}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        · {getCurrencyLabel(c.currency, lang, catalog)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:gap-8 sm:min-w-[340px]">
                      <div>
                        <p className="text-[11px] text-muted-foreground">
                          {t.kpi.owedShort} ({c.owedToMeCount})
                        </p>
                        <p className="text-sm sm:text-base font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                          {formatAmount(c.owedToMe, c.currency, lang, hideAmounts, catalog)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">
                          {t.kpi.oweShort} ({c.iOweCount})
                        </p>
                        <p className="text-sm sm:text-base font-bold font-mono-num text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
                          {formatAmount(c.iOwe, c.currency, lang, hideAmounts, catalog)}
                        </p>
                      </div>
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={c.currency}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggleCurrencyFilter?.(c.currency)}
                className={rowClasses}
              >
                {/* Mobile Compact Currency Row (Reports) */}
                <div className="md:hidden space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-foreground shrink-0">
                        {c.currency}
                      </span>
                      <span className="text-[11px] text-muted-foreground truncate">
                        · {getCurrencyLabel(c.currency, lang, catalog)}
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
                      {formatAmount(Math.abs(c.net), c.currency, lang, hideAmounts, catalog)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        {t.kpi.owedShort} ({c.owedToMeCount})
                      </p>
                      <p className="text-sm font-semibold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {formatAmount(c.owedToMe, c.currency, lang, hideAmounts, catalog)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        {t.kpi.oweShort} ({c.iOweCount})
                      </p>
                      <p className="text-sm font-semibold font-mono-num text-red-600 dark:text-red-400 mt-0.5">
                        {formatAmount(c.iOwe, c.currency, lang, hideAmounts, catalog)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-border/50 text-[11px] font-mono-num">
                    <span className="text-red-600/90 dark:text-red-400/90">
                      {t.directory.cardOutPrefix}{' '}
                      {formatAmount(c.totalGiven, c.currency, lang, hideAmounts, catalog)}
                    </span>
                    <span className="text-emerald-600/90 dark:text-emerald-400/90">
                      {t.directory.cardInPrefix}{' '}
                      {formatAmount(c.totalReceived, c.currency, lang, hideAmounts, catalog)}
                    </span>
                  </div>
                </div>

                {/* Desktop Horizontal Currency Row (Reports) */}
                <div className="hidden md:grid md:grid-cols-12 md:items-center md:gap-4">
                  <div className="col-span-3 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {c.currency} · {getCurrencyLabel(c.currency, lang, catalog)}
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
                      {formatAmount(c.owedToMe, c.currency, lang, hideAmounts, catalog)}
                    </p>
                  </div>

                  <div className="col-span-2">
                    <p className="text-[11px] text-muted-foreground">
                      {t.kpi.oweShort} ({c.iOweCount})
                    </p>
                    <p className="text-sm font-bold font-mono-num text-red-600 dark:text-red-400">
                      {formatAmount(c.iOwe, c.currency, lang, hideAmounts, catalog)}
                    </p>
                  </div>

                  <div className="col-span-2 text-xs font-mono-num space-y-0.5">
                    <p className="text-red-600/90 dark:text-red-400/90">
                      {t.directory.cardOutPrefix}{' '}
                      {formatAmount(c.totalGiven, c.currency, lang, hideAmounts, catalog)}
                    </p>
                    <p className="text-emerald-600/90 dark:text-emerald-400/90">
                      {t.directory.cardInPrefix}{' '}
                      {formatAmount(c.totalReceived, c.currency, lang, hideAmounts, catalog)}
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
                      {formatAmount(Math.abs(c.net), c.currency, lang, hideAmounts, catalog)}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
