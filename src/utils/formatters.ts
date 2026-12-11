import { arMessages, enMessages, type Language } from '../locales';
import {
  BLUEPRINT_LIMITS,
  BUILTIN_CURRENCIES,
  DEFAULT_CURRENCY,
  type CurrencyCode,
  type CurrencyDefinition,
  type CustomCurrencyRecord,
  type LoanTransaction,
  type PaymentMethod,
  type Person,
  type RelationKey,
  type TransactionCategory,
  type TransactionDirection,
  type TransactionWithRunningBalance,
} from '../types/ledger';
import { getIntlCurrencyDefinition, normalizeCurrencyCode } from './currencies';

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

export function getCurrencySymbol(
  code: CurrencyCode,
  lang: Language = 'ar',
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
): string {
  const upper = code.toUpperCase();
  const found =
    catalog.find((c) => c.code.toUpperCase() === upper) ??
    BUILTIN_CURRENCIES.find((c) => c.code.toUpperCase() === upper) ??
    getIntlCurrencyDefinition(upper);
  if (!found) return upper;
  return lang === 'en' ? found.symbolEn : found.symbolAr;
}

export function getCurrencyLabel(
  code: CurrencyCode,
  lang: Language = 'ar',
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
): string {
  const upper = code.toUpperCase();
  const found =
    catalog.find((c) => c.code.toUpperCase() === upper) ??
    BUILTIN_CURRENCIES.find((c) => c.code.toUpperCase() === upper) ??
    getIntlCurrencyDefinition(upper);
  if (!found) return upper;
  return lang === 'en' ? found.labelEn : found.labelAr;
}

const PREFIX_SYMBOLS = new Set(['$', '€', '£', 'C$', 'A$', 'S$', 'R$', 'MX$', '₺', '₹', '₱', '¥', '₽', '₩', '₦']);

export function formatAmount(
  amount: number,
  currency: CurrencyCode,
  lang: Language = 'ar',
  hideAmounts = false,
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
): string {
  const symbol = getCurrencySymbol(currency, lang, catalog);
  if (hideAmounts) {
    if (lang === 'en' && PREFIX_SYMBOLS.has(symbol)) {
      return `${symbol}*.**`;
    }
    return `*.** ${symbol}`;
  }

  const clean = roundMoney(Math.abs(amount));
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(clean) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean);

  if (lang === 'en' && PREFIX_SYMBOLS.has(symbol)) {
    return `${symbol}${formatted}`;
  }
  return `${formatted} ${symbol}`;
}

export function formatMaskedPercent(pct: number, hideAmounts = false): string {
  if (hideAmounts) return '*.**%';
  return `${pct}%`;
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
  const normalizedMethod = method === 'mada' ? 'debit_card' : method;
  return messages.paymentMethods[normalizedMethod] ?? messages.paymentMethods.other;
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

export function normalizePersonName(name: string): string {
  return name
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function findDuplicatePeople(
  name: string,
  people: Person[],
  excludePersonId?: string,
): Person[] {
  const target = normalizePersonName(name);
  if (!target) return [];
  return people.filter(
    (p) => p.id !== excludePersonId && normalizePersonName(p.name) === target,
  );
}

export function getNameInitials(name: string, fallback = '?'): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean);

  if (parts.length === 0) {
    const firstRaw = Array.from(name.trim())[0];
    return firstRaw ? firstRaw.toUpperCase() : fallback;
  }

  const first = Array.from(parts[0])[0] ?? '';
  if (parts.length === 1) {
    return first.toUpperCase() || fallback;
  }

  const second = Array.from(parts[1])[0] ?? '';
  if (!second) {
    return first.toUpperCase() || fallback;
  }

  const hasArabic = /[\u0600-\u06FF]/.test(first + second);
  return hasArabic ? `${first} ${second}` : `${first}${second}`.toUpperCase();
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
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
): string {
  const m = lang === 'en' ? enMessages : arMessages;
  const header = m.whatsapp.greeting(person.name);
  const statusLine =
    person.netBalance > 0
      ? m.whatsapp.owedToMe(formatAmount(person.netBalance, person.currency, lang, false, catalog))
      : person.netBalance < 0
        ? m.whatsapp.iOwe(formatAmount(Math.abs(person.netBalance), person.currency, lang, false, catalog))
        : m.whatsapp.settled(formatAmount(0, person.currency, lang, false, catalog));

  const totalsLine = m.whatsapp.totals(
    formatAmount(person.totalGiven, person.currency, lang, false, catalog),
    formatAmount(person.totalReceived, person.currency, lang, false, catalog),
  );

  const recentLines = transactions.slice(0, 10).map((tx) => {
    const dt = tx.occurredAt?.toDate ? formatDateTime(tx.occurredAt.toDate(), lang) : '';
    const action = tx.direction === 'given' ? m.whatsapp.gaveYou : m.whatsapp.receivedFromYou;
    const balLabel =
      tx.runningBalance > 0
        ? m.whatsapp.balForMe(formatAmount(tx.runningBalance, person.currency, lang, false, catalog))
        : tx.runningBalance < 0
          ? m.whatsapp.balOnMe(
              formatAmount(Math.abs(tx.runningBalance), person.currency, lang, false, catalog),
            )
          : m.whatsapp.balSettled;
    const notePart = tx.note ? ` — ${tx.note}` : '';
    return `• ${dt} | ${action} ${formatAmount(tx.amount, person.currency, lang, false, catalog)}${notePart} (${balLabel})`;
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

  const escapeCsv = (val: string) => {
    const neutralized = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };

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
      escapeCsv(person?.currency ?? DEFAULT_CURRENCY),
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

export interface BackupPerson {
  id: string;
  name: string;
  phone: string;
  relation: string;
  notes: string;
  currency: CurrencyCode;
  dueDate: string;
  isArchived: boolean;
  lastActivityAtMs: number;
}

export interface BackupTransaction {
  personId: string;
  direction: TransactionDirection;
  amount: number;
  note: string;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  occurredAtMs: number;
  dueDate: string;
}

export interface BackupCustomCurrency {
  code: CurrencyCode;
  labelAr: string;
  labelEn: string;
  symbol: string;
}

export interface LedgerBackupPayload {
  version: 1;
  exportedAt: string;
  defaultCurrency: CurrencyCode;
  customCurrencies: BackupCustomCurrency[];
  people: BackupPerson[];
  transactions: BackupTransaction[];
}

export function buildJsonBackupPayload(
  defaultCurrency: CurrencyCode,
  customCurrencies: CustomCurrencyRecord[],
  people: Person[],
  transactions: LoanTransaction[],
): LedgerBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    defaultCurrency: normalizeCurrencyCode(defaultCurrency),
    customCurrencies: customCurrencies.map((c) => ({
      code: normalizeCurrencyCode(c.code),
      labelAr: c.labelAr.slice(0, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX),
      labelEn: c.labelEn.slice(0, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX),
      symbol: c.symbol.slice(0, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX),
    })),
    people: people.map((p) => ({
      id: p.id,
      name: p.name.slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX),
      phone: p.phone.slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
      relation: p.relation.slice(0, BLUEPRINT_LIMITS.RELATION_MAX),
      notes: p.notes.slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
      currency: normalizeCurrencyCode(p.currency),
      dueDate: p.dueDate.slice(0, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      isArchived: Boolean(p.isArchived),
      lastActivityAtMs: p.lastActivityAt?.toMillis?.() ?? Date.now(),
    })),
    transactions: transactions.map((tx) => ({
      personId: tx.personId,
      direction: tx.direction,
      amount: roundMoney(tx.amount),
      note: tx.note.slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
      category: tx.category,
      paymentMethod: tx.paymentMethod === 'mada' ? 'debit_card' : tx.paymentMethod,
      occurredAtMs: tx.occurredAt?.toMillis?.() ?? Date.now(),
      dueDate: tx.dueDate.slice(0, BLUEPRINT_LIMITS.DUE_DATE_MAX),
    })),
  };
}

export function downloadJsonBackup(
  payload: LedgerBackupPayload,
  filenamePrefix = 'loan-ledger-backup',
): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const VALID_CATEGORIES = new Set<TransactionCategory>([
  'loan',
  'urgent',
  'bill',
  'errand',
  'business',
  'settlement',
  'other',
]);

const VALID_PAYMENT_METHODS = new Set<PaymentMethod>([
  'bank_transfer',
  'cash',
  'debit_card',
  'digital_wallet',
  'mada',
  'other',
]);

const FORBIDDEN_BACKUP_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_BACKUP_PEOPLE = 5000;
const MAX_BACKUP_TRANSACTIONS = 25000;
const MAX_BACKUP_CURRENCIES = 200;

export function parseJsonBackup(rawText: string): LedgerBackupPayload {
  if (typeof rawText !== 'string' || rawText.length === 0 || rawText.length > MAX_BACKUP_BYTES) {
    throw new Error('Backup payload size out of bounds');
  }
  const parsed = JSON.parse(rawText) as Partial<LedgerBackupPayload> | null;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.people) || !Array.isArray(parsed.transactions)) {
    throw new Error('Invalid backup structure');
  }
  if (
    parsed.people.length > MAX_BACKUP_PEOPLE ||
    parsed.transactions.length > MAX_BACKUP_TRANSACTIONS ||
    (Array.isArray(parsed.customCurrencies) && parsed.customCurrencies.length > MAX_BACKUP_CURRENCIES)
  ) {
    throw new Error('Backup record count exceeds safe limits');
  }

  const cleanPeople: BackupPerson[] = [];
  const personIds = new Set<string>();
  for (const rawPerson of parsed.people) {
    if (!rawPerson || typeof rawPerson !== 'object') continue;
    const name = typeof rawPerson.name === 'string' ? rawPerson.name.trim().slice(0, BLUEPRINT_LIMITS.PERSON_NAME_MAX) : '';
    const id = typeof rawPerson.id === 'string' ? rawPerson.id.trim().slice(0, 128) : '';
    if (!name || !id || FORBIDDEN_BACKUP_KEYS.has(id)) continue;
    personIds.add(id);
    cleanPeople.push({
      id,
      name,
      phone: typeof rawPerson.phone === 'string' ? rawPerson.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX) : '',
      relation: typeof rawPerson.relation === 'string' ? rawPerson.relation.trim().slice(0, BLUEPRINT_LIMITS.RELATION_MAX) : 'other',
      notes: typeof rawPerson.notes === 'string' ? rawPerson.notes.trim().slice(0, BLUEPRINT_LIMITS.NOTES_MAX) : '',
      currency: normalizeCurrencyCode(typeof rawPerson.currency === 'string' ? rawPerson.currency : DEFAULT_CURRENCY),
      dueDate: typeof rawPerson.dueDate === 'string' ? rawPerson.dueDate.trim().slice(0, BLUEPRINT_LIMITS.DUE_DATE_MAX) : '',
      isArchived: Boolean(rawPerson.isArchived),
      lastActivityAtMs:
        typeof rawPerson.lastActivityAtMs === 'number' && Number.isFinite(rawPerson.lastActivityAtMs)
          ? rawPerson.lastActivityAtMs
          : Date.now(),
    });
  }

  const cleanTxs: BackupTransaction[] = [];
  for (const rawTx of parsed.transactions) {
    if (!rawTx || typeof rawTx !== 'object') continue;
    if (typeof rawTx.personId !== 'string' || !personIds.has(rawTx.personId)) continue;
    const direction: TransactionDirection = rawTx.direction === 'received' ? 'received' : 'given';
    const amountNum = Number(rawTx.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) continue;
    const cleanAmount = roundMoney(Math.min(Math.max(amountNum, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
    const cat = VALID_CATEGORIES.has(rawTx.category as TransactionCategory)
      ? (rawTx.category as TransactionCategory)
      : 'other';
    const rawMethod = rawTx.paymentMethod === 'mada' ? 'debit_card' : rawTx.paymentMethod;
    const paymentMethod = VALID_PAYMENT_METHODS.has(rawMethod as PaymentMethod)
      ? (rawMethod as PaymentMethod)
      : 'other';

    cleanTxs.push({
      personId: rawTx.personId,
      direction,
      amount: cleanAmount,
      note: typeof rawTx.note === 'string' ? rawTx.note.trim().slice(0, BLUEPRINT_LIMITS.NOTES_MAX) : '',
      category: cat,
      paymentMethod,
      occurredAtMs:
        typeof rawTx.occurredAtMs === 'number' && Number.isFinite(rawTx.occurredAtMs)
          ? rawTx.occurredAtMs
          : Date.now(),
      dueDate: typeof rawTx.dueDate === 'string' ? rawTx.dueDate.trim().slice(0, BLUEPRINT_LIMITS.DUE_DATE_MAX) : '',
    });
  }

  const cleanCurrencies: BackupCustomCurrency[] = [];
  if (Array.isArray(parsed.customCurrencies)) {
    for (const rawCur of parsed.customCurrencies) {
      if (!rawCur || typeof rawCur !== 'object') continue;
      const code = normalizeCurrencyCode(typeof rawCur.code === 'string' ? rawCur.code : '');
      if (!BLUEPRINT_LIMITS.CURRENCY_REGEX.test(code)) continue;
      cleanCurrencies.push({
        code,
        labelAr: (typeof rawCur.labelAr === 'string' ? rawCur.labelAr.trim() : code).slice(0, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        labelEn: (typeof rawCur.labelEn === 'string' ? rawCur.labelEn.trim() : code).slice(0, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        symbol: (typeof rawCur.symbol === 'string' ? rawCur.symbol.trim() : code).slice(0, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX) || code,
      });
    }
  }

  if (cleanPeople.length === 0 && cleanTxs.length === 0 && cleanCurrencies.length === 0) {
    throw new Error('Empty backup');
  }

  return {
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    defaultCurrency: normalizeCurrencyCode(
      typeof parsed.defaultCurrency === 'string' ? parsed.defaultCurrency : DEFAULT_CURRENCY,
    ),
    customCurrencies: cleanCurrencies,
    people: cleanPeople,
    transactions: cleanTxs,
  };
}
