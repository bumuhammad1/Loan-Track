import { arMessages, enMessages, type Language } from '../locales';
import {
  CURRENCIES,
  type CurrencyCode,
  type LoanTransaction,
  type PaymentMethod,
  type Person,
  type RelationKey,
  type TransactionCategory,
  type TransactionWithRunningBalance,
} from '../types/ledger';

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  if (!Number.isFinite(cents) || cents === 0) return 0;
  return cents / 100;
}

export function roundMoney(value: number): number {
  return fromCents(toCents(value));
}

export function getCurrencySymbol(code: CurrencyCode, lang: Language = 'ar'): string {
  const found = CURRENCIES.find((c) => c.code === code);
  if (!found) return code;
  return lang === 'en' ? found.symbolEn : found.symbolAr;
}

export function getCurrencyLabel(code: CurrencyCode, lang: Language = 'ar'): string {
  const found = CURRENCIES.find((c) => c.code === code);
  if (!found) return code;
  return lang === 'en' ? found.labelEn : found.labelAr;
}

export function formatAmount(
  amount: number,
  currency: CurrencyCode,
  lang: Language = 'ar',
): string {
  const clean = roundMoney(Math.abs(amount));
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(clean) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean);
  const symbol = getCurrencySymbol(currency, lang);
  if (lang === 'en' && ['$', '€', '£', 'C$', 'A$', '₺'].includes(symbol)) {
    return `${symbol}${formatted}`;
  }
  return `${formatted} ${symbol}`;
}

export function formatPlainNumber(amount: number): string {
  const clean = roundMoney(amount);
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(clean) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean);
}

export function formatDateTime(date: Date, lang: Language = 'ar'): string {
  const locale = lang === 'en' ? 'en-US' : 'ar-u-nu-latn';
  return new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(dateStr: string, lang: Language = 'ar'): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const locale = lang === 'en' ? 'en-US' : 'ar-u-nu-latn';
  return new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function getCategoryLabel(cat: TransactionCategory, lang: Language = 'ar'): string {
  const messages = lang === 'en' ? enMessages : arMessages;
  return messages.categories[cat] ?? messages.categories.other;
}

export function getPaymentMethodLabel(method: PaymentMethod, lang: Language = 'ar'): string {
  const messages = lang === 'en' ? enMessages : arMessages;
  return messages.paymentMethods[method] ?? messages.paymentMethods.other;
}

const LEGACY_RELATION_TO_KEY: Record<string, RelationKey> = {
  صديق: 'friend',
  'قريب / عائلة': 'family',
  'زميل عمل': 'colleague',
  شريك: 'partner',
  'عميل / مورد': 'client',
  أخرى: 'other',
};

export function normalizeRelationKey(raw: string): RelationKey | null {
  const trimmed = raw.trim();
  if (trimmed in arMessages.relations) {
    return trimmed as RelationKey;
  }
  return LEGACY_RELATION_TO_KEY[trimmed] ?? null;
}

export function getRelationLabel(raw: string, lang: Language = 'ar'): string {
  const messages = lang === 'en' ? enMessages : arMessages;
  const key = normalizeRelationKey(raw);
  if (key) {
    return messages.relations[key];
  }
  return raw.trim() || messages.directory.personFallback;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const rawDigits = phone.replace(/[^\d]/g, '');
  const internationalDigits = rawDigits.startsWith('00') ? rawDigits.slice(2) : rawDigits;
  if (internationalDigits) {
    return `https://wa.me/${internationalDigits}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function isDateOverdue(dueDate: string, netBalance: number): boolean {
  if (!dueDate || roundMoney(netBalance) === 0) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return dueDate < todayStr;
}

export function isDateDueSoon(dueDate: string, netBalance: number): boolean {
  if (!dueDate || roundMoney(netBalance) === 0) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const in7Days = new Date(today.getTime() + 7 * 86400000);
  const in7Str = `${in7Days.getFullYear()}-${String(in7Days.getMonth() + 1).padStart(2, '0')}-${String(in7Days.getDate()).padStart(2, '0')}`;
  return dueDate >= todayStr && dueDate <= in7Str;
}

export function buildRunningLedger(
  transactions: LoanTransaction[],
): TransactionWithRunningBalance[] {
  const chronological = [...transactions].sort((a, b) => {
    const aMs = a.occurredAt?.toMillis?.() ?? 0;
    const bMs = b.occurredAt?.toMillis?.() ?? 0;
    if (aMs !== bMs) return aMs - bMs;
    const aCreated = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
    const bCreated = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
    if (aCreated !== bCreated) return aCreated - bCreated;
    return a.id.localeCompare(b.id);
  });

  let balanceCents = 0;
  const withBalance = chronological.map((tx) => {
    const amountCents = toCents(tx.amount);
    balanceCents += tx.direction === 'given' ? amountCents : -amountCents;
    return {
      ...tx,
      runningBalance: fromCents(balanceCents),
    };
  });

  return withBalance.reverse();
}

export function buildWhatsAppStatement(
  person: Person,
  transactions: TransactionWithRunningBalance[],
  lang: Language = 'ar',
): string {
  const m = lang === 'en' ? enMessages : arMessages;
  const header = m.whatsapp.greeting(person.name);
  const statusLine =
    person.netBalance > 0
      ? m.whatsapp.owedToMe(formatAmount(person.netBalance, person.currency, lang))
      : person.netBalance < 0
        ? m.whatsapp.iOwe(formatAmount(Math.abs(person.netBalance), person.currency, lang))
        : m.whatsapp.settled(formatAmount(0, person.currency, lang));

  const totalsLine = m.whatsapp.totals(
    formatAmount(person.totalGiven, person.currency, lang),
    formatAmount(person.totalReceived, person.currency, lang),
  );

  const recentLines = transactions.slice(0, 10).map((tx) => {
    const dt = tx.occurredAt?.toDate ? formatDateTime(tx.occurredAt.toDate(), lang) : '';
    const action = tx.direction === 'given' ? m.whatsapp.gaveYou : m.whatsapp.receivedFromYou;
    const balLabel =
      tx.runningBalance > 0
        ? m.whatsapp.balForMe(formatAmount(tx.runningBalance, person.currency, lang))
        : tx.runningBalance < 0
          ? m.whatsapp.balOnMe(formatAmount(Math.abs(tx.runningBalance), person.currency, lang))
          : m.whatsapp.balSettled;
    const notePart = tx.note ? ` — ${tx.note}` : '';
    return `• ${dt} | ${action} ${formatAmount(tx.amount, person.currency, lang)}${notePart} (${balLabel})`;
  });

  const dueLine =
    person.dueDate && person.netBalance !== 0
      ? m.whatsapp.dueDate(formatDateOnly(person.dueDate, lang))
      : '';

  const sections = [header, statusLine, totalsLine];
  if (dueLine) sections.push(dueLine);
  if (recentLines.length > 0) {
    sections.push('', m.whatsapp.recentHeading, ...recentLines);
  }

  return sections.join('\n');
}

export function downloadCsvExport(
  people: Person[],
  transactions: LoanTransaction[],
  filenamePrefix = 'loan-ledger',
  lang: Language = 'ar',
): void {
  const m = lang === 'en' ? enMessages : arMessages;
  const personMap = new Map<string, Person>();
  for (const p of people) {
    personMap.set(p.id, p);
  }

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const sorted = [...transactions].sort(
    (a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0),
  );

  const rows = sorted.map((tx) => {
    const person = personMap.get(tx.personId);
    const dt = tx.occurredAt?.toDate ? tx.occurredAt.toDate().toISOString() : '';
    return [
      escapeCsv(person?.name ?? m.csv.unknownPerson),
      escapeCsv(person?.phone ?? ''),
      escapeCsv(tx.direction === 'given' ? m.csv.dirGiven : m.csv.dirReceived),
      String(roundMoney(tx.amount)),
      escapeCsv(person?.currency ?? 'USD'),
      escapeCsv(tx.note || ''),
      escapeCsv(getCategoryLabel(tx.category, lang)),
      escapeCsv(getPaymentMethodLabel(tx.paymentMethod, lang)),
      escapeCsv(dt),
      escapeCsv(tx.dueDate || ''),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [m.csv.headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${dateTag}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
