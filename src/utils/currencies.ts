import {
  BUILTIN_CURRENCIES,
  DEFAULT_CURRENCY,
  type CurrencyCode,
  type CurrencyDefinition,
  type CustomCurrencyRecord,
} from '../types/ledger';

export function normalizeArabicSearch(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

function stripDefiniteArticle(normalizedAr: string): string {
  return normalizedAr
    .split(' ')
    .map((word) => (word.startsWith('ال') && word.length > 3 ? word.slice(2) : word))
    .join(' ');
}

function getIntlSupportedCurrencyCodes(): string[] {
  try {
    const intlWithSupported = Intl as unknown as {
      supportedValuesOf?: (key: 'currency') => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      return intlWithSupported.supportedValuesOf('currency');
    }
  } catch {
    // Fallback gracefully
  }
  return [];
}

let cachedIntlCurrencies: CurrencyDefinition[] | null = null;

export function getIntlCurrencyDefinition(code: string): CurrencyDefinition | null {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(upper)) return null;
  try {
    const arNames = new Intl.DisplayNames(['ar'], { type: 'currency' });
    const enNames = new Intl.DisplayNames(['en'], { type: 'currency' });
    const labelAr = arNames.of(upper) || upper;
    const labelEn = enNames.of(upper) || upper;
    if (labelAr === upper && labelEn === upper) return null;

    let symbolEn = upper;
    try {
      const parts = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: upper,
        currencyDisplay: 'narrowSymbol',
      }).formatToParts(0);
      symbolEn = parts.find((p) => p.type === 'currency')?.value || upper;
    } catch {
      symbolEn = upper;
    }

    return {
      code: upper,
      labelAr,
      labelEn,
      symbolAr: symbolEn === upper ? upper : symbolEn,
      symbolEn,
    };
  } catch {
    return null;
  }
}

function getWorldIntlCurrencies(): CurrencyDefinition[] {
  if (cachedIntlCurrencies) return cachedIntlCurrencies;
  const builtinSet = new Set(BUILTIN_CURRENCIES.map((c) => c.code.toUpperCase()));
  const codes = getIntlSupportedCurrencyCodes();
  const list: CurrencyDefinition[] = [];
  for (const code of codes) {
    if (builtinSet.has(code.toUpperCase())) continue;
    const def = getIntlCurrencyDefinition(code);
    if (def) list.push(def);
  }
  cachedIntlCurrencies = list;
  return list;
}

export function buildCurrencyCatalog(
  customCurrencies: CustomCurrencyRecord[] = [],
): CurrencyDefinition[] {
  const map = new Map<string, CurrencyDefinition>();
  for (const c of BUILTIN_CURRENCIES) {
    map.set(c.code.toUpperCase(), c);
  }
  for (const intlDef of getWorldIntlCurrencies()) {
    const upper = intlDef.code.toUpperCase();
    if (!map.has(upper)) {
      map.set(upper, intlDef);
    }
  }
  for (const custom of customCurrencies) {
    const code = custom.code.trim().toUpperCase();
    if (!code) continue;
    const existing = map.get(code);
    map.set(code, {
      code,
      labelAr: custom.labelAr || existing?.labelAr || code,
      labelEn: custom.labelEn || existing?.labelEn || code,
      symbolAr: custom.symbol || existing?.symbolAr || code,
      symbolEn: custom.symbol || existing?.symbolEn || code,
      aliases: existing?.aliases,
      isCustom: !existing,
    });
  }
  return Array.from(map.values());
}

export function findCurrencyMatches(
  query: string,
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
  preferredCurrency: CurrencyCode = DEFAULT_CURRENCY,
): CurrencyDefinition[] {
  const trimmed = query.trim();
  const preferredUpper = preferredCurrency.toUpperCase();
  if (!trimmed) {
    return [...catalog].sort((a, b) => {
      if (a.code.toUpperCase() === preferredUpper) return -1;
      if (b.code.toUpperCase() === preferredUpper) return 1;
      return 0;
    });
  }

  const upper = trimmed.toUpperCase();
  const norm = normalizeArabicSearch(trimmed);
  const normNoAl = stripDefiniteArticle(norm);

  const scored: { item: CurrencyDefinition; score: number }[] = [];

  for (const item of catalog) {
    const codeUpper = item.code.toUpperCase();
    const arNorm = normalizeArabicSearch(item.labelAr);
    const arNoAl = stripDefiniteArticle(arNorm);
    const enNorm = item.labelEn.toLowerCase();
    const symNorm = item.symbolAr.toLowerCase();
    const aliasesNorm = (item.aliases ?? []).map((a) => normalizeArabicSearch(a));

    let score = 0;

    if (codeUpper === upper) {
      score = 100;
    } else if (arNorm === norm || arNoAl === normNoAl || enNorm === norm) {
      score = 95;
    } else if (aliasesNorm.some((a) => a === norm || stripDefiniteArticle(a) === normNoAl)) {
      score = 90;
    } else if (codeUpper.startsWith(upper)) {
      score = 80;
    } else if (
      arNorm.includes(norm) ||
      arNoAl.includes(normNoAl) ||
      enNorm.includes(norm) ||
      symNorm === norm
    ) {
      score = 70;
    } else if (
      aliasesNorm.some(
        (a) =>
          a.includes(norm) ||
          stripDefiniteArticle(a).includes(normNoAl) ||
          (normNoAl.length >= 3 && normNoAl.includes(stripDefiniteArticle(a))),
      )
    ) {
      score = 60;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.code.toUpperCase() === preferredUpper) return -1;
    if (b.item.code.toUpperCase() === preferredUpper) return 1;
    return 0;
  });

  return scored.map((s) => s.item);
}

/**
 * Resolves either a code ("PKR") or currency name ("الروبية الباكستانية" / "Pakistani Rupee")
 * to its matched CurrencyDefinition (checking catalog + Intl world currencies), or null.
 */
export function resolveCurrencyInput(
  input: string,
  catalog: CurrencyDefinition[] = BUILTIN_CURRENCIES,
): CurrencyDefinition | null {
  const worldCatalog = catalog.length > BUILTIN_CURRENCIES.length ? catalog : buildCurrencyCatalog();
  const matches = findCurrencyMatches(input, worldCatalog);
  if (matches.length === 0) return null;

  const trimmed = input.trim();
  const upper = trimmed.toUpperCase();
  const norm = normalizeArabicSearch(trimmed);
  const normNoAl = stripDefiniteArticle(norm);

  const exact = matches.find((item) => {
    const arNorm = normalizeArabicSearch(item.labelAr);
    const arNoAl = stripDefiniteArticle(arNorm);
    const enNorm = item.labelEn.toLowerCase();
    const aliasesNorm = (item.aliases ?? []).map((a) => normalizeArabicSearch(a));
    return (
      item.code.toUpperCase() === upper ||
      arNorm === norm ||
      arNoAl === normNoAl ||
      enNorm === norm ||
      aliasesNorm.some((a) => a === norm || stripDefiniteArticle(a) === normNoAl)
    );
  });

  if (exact) return exact;
  if (matches.length === 1 && trimmed.length >= 2) return matches[0];
  return null;
}

export function normalizeCurrencyCode(raw: string): CurrencyCode {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  return cleaned.length >= 2 ? cleaned : DEFAULT_CURRENCY;
}
