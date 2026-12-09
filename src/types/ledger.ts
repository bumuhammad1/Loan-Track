import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = string;

export type TransactionDirection = 'given' | 'received';

export type TransactionCategory =
  | 'loan'
  | 'urgent'
  | 'bill'
  | 'errand'
  | 'business'
  | 'settlement'
  | 'other';

export type PaymentMethod =
  | 'bank_transfer'
  | 'cash'
  | 'debit_card'
  | 'digital_wallet'
  | 'mada'
  | 'other';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  EMAIL_MAX: 200,
  DISPLAY_NAME_MAX: 120,
  PERSON_NAME_MAX: 100,
  PHONE_MAX: 32,
  RELATION_MAX: 60,
  NOTES_MAX: 500,
  DUE_DATE_MAX: 20,
  CURRENCY_MAX: 10,
  CURRENCY_REGEX: /^[A-Z0-9]{2,10}$/,
  CURRENCY_LABEL_MAX: 60,
  CURRENCY_SYMBOL_MAX: 12,
  MAX_AMOUNT: 100000000,
} as const;

export const DEFAULT_CURRENCY: CurrencyCode = 'USD';

const REGION_TO_CURRENCY: Record<string, CurrencyCode> = {
  US: 'USD',
  PR: 'USD',
  EC: 'USD',
  GB: 'GBP',
  UK: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  CH: 'CHF',
  JP: 'JPY',
  CN: 'CNY',
  KR: 'KRW',
  IN: 'INR',
  PK: 'PKR',
  BD: 'BDT',
  PH: 'PHP',
  ID: 'IDR',
  LK: 'LKR',
  NP: 'NPR',
  MY: 'MYR',
  SG: 'SGD',
  TR: 'TRY',
  RU: 'RUB',
  ZA: 'ZAR',
  NG: 'NGN',
  ET: 'ETB',
  KE: 'KES',
  BR: 'BRL',
  MX: 'MXN',
  SA: 'SAR',
  AE: 'AED',
  QA: 'QAR',
  KW: 'KWD',
  BH: 'BHD',
  OM: 'OMR',
  EG: 'EGP',
  JO: 'JOD',
  MA: 'MAD',
  DZ: 'DZD',
  TN: 'TND',
  IQ: 'IQD',
  SY: 'SYP',
  LB: 'LBP',
  SD: 'SDG',
  YE: 'YER',
  LY: 'LYD',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  PT: 'EUR',
  IE: 'EUR',
  FI: 'EUR',
  GR: 'EUR',
};

const TIMEZONE_TO_CURRENCY: Record<string, CurrencyCode> = {
  'Asia/Qatar': 'QAR',
  'Asia/Riyadh': 'SAR',
  'Asia/Dubai': 'AED',
  'Asia/Kuwait': 'KWD',
  'Asia/Bahrain': 'BHD',
  'Asia/Muscat': 'OMR',
  'Africa/Cairo': 'EGP',
  'Asia/Amman': 'JOD',
  'Asia/Karachi': 'PKR',
  'Asia/Kolkata': 'INR',
  'Asia/Calcutta': 'INR',
  'Asia/Dhaka': 'BDT',
  'Asia/Manila': 'PHP',
  'Asia/Jakarta': 'IDR',
  'Asia/Kuala_Lumpur': 'MYR',
  'Asia/Tokyo': 'JPY',
  'Asia/Seoul': 'KRW',
  'Asia/Shanghai': 'CNY',
  'Asia/Singapore': 'SGD',
  'Europe/London': 'GBP',
  'Europe/Zurich': 'CHF',
  'Europe/Istanbul': 'TRY',
  'Asia/Istanbul': 'TRY',
  'Europe/Paris': 'EUR',
  'Europe/Berlin': 'EUR',
  'Europe/Madrid': 'EUR',
  'Europe/Rome': 'EUR',
  'Europe/Amsterdam': 'EUR',
  'America/Toronto': 'CAD',
  'America/Vancouver': 'CAD',
  'Australia/Sydney': 'AUD',
  'Australia/Melbourne': 'AUD',
};

export function detectDefaultCurrency(): CurrencyCode {
  if (typeof navigator === 'undefined') return DEFAULT_CURRENCY;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_CURRENCY[tz]) {
      return TIMEZONE_TO_CURRENCY[tz];
    }
    const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const loc of candidates) {
      if (!loc) continue;
      const parts = loc.split(/[-_]/);
      const region = parts.find((p) => p.length === 2 && /^[A-Za-z]{2}$/.test(p) && p === p.toUpperCase())
        ?? (parts.length > 1 && parts[1].length === 2 ? parts[1].toUpperCase() : '');
      if (region && REGION_TO_CURRENCY[region]) {
        return REGION_TO_CURRENCY[region];
      }
    }
  } catch {
    // Fallback below
  }
  return DEFAULT_CURRENCY;
}

export interface CurrencyDefinition {
  code: CurrencyCode;
  labelAr: string;
  labelEn: string;
  symbolAr: string;
  symbolEn: string;
  aliases?: string[];
  isCustom?: boolean;
}

export const BUILTIN_CURRENCIES: CurrencyDefinition[] = [
  {
    code: 'USD',
    labelAr: 'دولار أمريكي',
    labelEn: 'US Dollar',
    symbolAr: '$',
    symbolEn: '$',
    aliases: ['دولار', 'امريكي', 'dollar'],
  },
  {
    code: 'EUR',
    labelAr: 'يورو',
    labelEn: 'Euro',
    symbolAr: '€',
    symbolEn: '€',
    aliases: ['يورو', 'euro'],
  },
  {
    code: 'GBP',
    labelAr: 'جنيه إسترليني',
    labelEn: 'British Pound',
    symbolAr: '£',
    symbolEn: '£',
    aliases: ['باوند', 'استرليني', 'بريطاني', 'pound', 'sterling'],
  },
  {
    code: 'SAR',
    labelAr: 'ريال سعودي',
    labelEn: 'Saudi Riyal',
    symbolAr: 'ر.س',
    symbolEn: 'SAR',
    aliases: ['ريال سعودي', 'سعودي', 'saudi'],
  },
  {
    code: 'AED',
    labelAr: 'درهم إماراتي',
    labelEn: 'UAE Dirham',
    symbolAr: 'د.إ',
    symbolEn: 'AED',
    aliases: ['درهم', 'اماراتي', 'emirati', 'dirham'],
  },
  {
    code: 'QAR',
    labelAr: 'ريال قطري',
    labelEn: 'Qatari Riyal',
    symbolAr: 'ر.ق',
    symbolEn: 'QAR',
    aliases: ['قطر', 'قطري', 'ريال قطري', 'qatari'],
  },
  {
    code: 'KWD',
    labelAr: 'دينار كويتي',
    labelEn: 'Kuwaiti Dinar',
    symbolAr: 'د.ك',
    symbolEn: 'KWD',
    aliases: ['كويتي', 'kuwaiti'],
  },
  {
    code: 'BHD',
    labelAr: 'دينار بحريني',
    labelEn: 'Bahraini Dinar',
    symbolAr: 'د.ب',
    symbolEn: 'BHD',
    aliases: ['بحريني', 'bahraini'],
  },
  {
    code: 'OMR',
    labelAr: 'ريال عماني',
    labelEn: 'Omani Rial',
    symbolAr: 'ر.ع',
    symbolEn: 'OMR',
    aliases: ['عماني', 'omani'],
  },
  {
    code: 'PKR',
    labelAr: 'الروبية الباكستانية',
    labelEn: 'Pakistani Rupee',
    symbolAr: '₨',
    symbolEn: 'PKR',
    aliases: ['روبية باكستانية', 'الروبية الباكستانية', 'روبيه باكستانيه', 'باكستان', 'باكستاني', 'pakistani rupee', 'rupee'],
  },
  {
    code: 'INR',
    labelAr: 'الروبية الهندية',
    labelEn: 'Indian Rupee',
    symbolAr: '₹',
    symbolEn: '₹',
    aliases: ['روبية هندية', 'هندي', 'هندية', 'indian rupee'],
  },
  {
    code: 'BDT',
    labelAr: 'تاكا بنغلاديشي',
    labelEn: 'Bangladeshi Taka',
    symbolAr: '৳',
    symbolEn: 'BDT',
    aliases: ['تاكا', 'بنغلاديش', 'بنغالي', 'taka', 'bangladeshi'],
  },
  {
    code: 'PHP',
    labelAr: 'بيزو فلبيني',
    labelEn: 'Philippine Peso',
    symbolAr: '₱',
    symbolEn: 'PHP',
    aliases: ['بيزو فلبيني', 'فلبيني', 'philippine peso'],
  },
  {
    code: 'IDR',
    labelAr: 'روبية إندونيسية',
    labelEn: 'Indonesian Rupiah',
    symbolAr: 'Rp',
    symbolEn: 'IDR',
    aliases: ['اندونيسية', 'إندونيسي', 'rupiah'],
  },
  {
    code: 'LKR',
    labelAr: 'روبية سريلانكية',
    labelEn: 'Sri Lankan Rupee',
    symbolAr: 'Rs',
    symbolEn: 'LKR',
    aliases: ['سريلانكية', 'سريلانكا', 'sri lankan'],
  },
  {
    code: 'NPR',
    labelAr: 'روبية نيبالية',
    labelEn: 'Nepalese Rupee',
    symbolAr: 'रू',
    symbolEn: 'NPR',
    aliases: ['نيبالية', 'نيبال', 'nepalese'],
  },
  {
    code: 'EGP',
    labelAr: 'جنيه مصري',
    labelEn: 'Egyptian Pound',
    symbolAr: 'ج.م',
    symbolEn: 'EGP',
    aliases: ['جنيه مصري', 'مصري', 'egyptian'],
  },
  {
    code: 'JOD',
    labelAr: 'دينار أردني',
    labelEn: 'Jordanian Dinar',
    symbolAr: 'د.أ',
    symbolEn: 'JOD',
    aliases: ['اردني', 'أردني', 'jordanian'],
  },
  {
    code: 'TRY',
    labelAr: 'ليرة تركية',
    labelEn: 'Turkish Lira',
    symbolAr: '₺',
    symbolEn: '₺',
    aliases: ['ليرة تركية', 'تركي', 'turkish lira'],
  },
  {
    code: 'MAD',
    labelAr: 'درهم مغربي',
    labelEn: 'Moroccan Dirham',
    symbolAr: 'د.م',
    symbolEn: 'MAD',
    aliases: ['مغربي', 'moroccan'],
  },
  {
    code: 'DZD',
    labelAr: 'دينار جزائري',
    labelEn: 'Algerian Dinar',
    symbolAr: 'د.ج',
    symbolEn: 'DZD',
    aliases: ['جزائري', 'algerian'],
  },
  {
    code: 'TND',
    labelAr: 'دينار تونسي',
    labelEn: 'Tunisian Dinar',
    symbolAr: 'د.ت',
    symbolEn: 'TND',
    aliases: ['تونسي', 'tunisian'],
  },
  {
    code: 'IQD',
    labelAr: 'دينار عراقي',
    labelEn: 'Iraqi Dinar',
    symbolAr: 'د.ع',
    symbolEn: 'IQD',
    aliases: ['عراقي', 'iraqi'],
  },
  {
    code: 'SYP',
    labelAr: 'ليرة سورية',
    labelEn: 'Syrian Pound',
    symbolAr: 'ل.س',
    symbolEn: 'SYP',
    aliases: ['سورية', 'سوري', 'syrian'],
  },
  {
    code: 'LBP',
    labelAr: 'ليرة لبنانية',
    labelEn: 'Lebanese Pound',
    symbolAr: 'ل.ل',
    symbolEn: 'LBP',
    aliases: ['لبنانية', 'لبناني', 'lebanese'],
  },
  {
    code: 'SDG',
    labelAr: 'جنيه سوداني',
    labelEn: 'Sudanese Pound',
    symbolAr: 'ج.س',
    symbolEn: 'SDG',
    aliases: ['سوداني', 'sudanese'],
  },
  {
    code: 'YER',
    labelAr: 'ريال يمني',
    labelEn: 'Yemeni Rial',
    symbolAr: 'ر.ي',
    symbolEn: 'YER',
    aliases: ['يمني', 'yemeni'],
  },
  {
    code: 'LYD',
    labelAr: 'دينار ليبي',
    labelEn: 'Libyan Dinar',
    symbolAr: 'د.ل',
    symbolEn: 'LYD',
    aliases: ['ليبي', 'libyan'],
  },
  {
    code: 'CAD',
    labelAr: 'دولار كندي',
    labelEn: 'Canadian Dollar',
    symbolAr: 'C$',
    symbolEn: 'C$',
    aliases: ['كندي', 'canadian'],
  },
  {
    code: 'AUD',
    labelAr: 'دولار أسترالي',
    labelEn: 'Australian Dollar',
    symbolAr: 'A$',
    symbolEn: 'A$',
    aliases: ['استرالي', 'أسترالي', 'australian'],
  },
  {
    code: 'CHF',
    labelAr: 'فرنك سويسري',
    labelEn: 'Swiss Franc',
    symbolAr: 'CHF',
    symbolEn: 'CHF',
    aliases: ['فرنك', 'سويسري', 'swiss'],
  },
  {
    code: 'JPY',
    labelAr: 'ين ياباني',
    labelEn: 'Japanese Yen',
    symbolAr: '¥',
    symbolEn: '¥',
    aliases: ['ين', 'ياباني', 'japanese yen'],
  },
  {
    code: 'CNY',
    labelAr: 'يوان صيني',
    labelEn: 'Chinese Yuan',
    symbolAr: '¥',
    symbolEn: 'CNY',
    aliases: ['يوان', 'صيني', 'chinese yuan'],
  },
  {
    code: 'MYR',
    labelAr: 'رينغيت ماليزي',
    labelEn: 'Malaysian Ringgit',
    symbolAr: 'RM',
    symbolEn: 'MYR',
    aliases: ['ماليزي', 'رينغيت', 'malaysian'],
  },
  {
    code: 'SGD',
    labelAr: 'دولار سنغافوري',
    labelEn: 'Singapore Dollar',
    symbolAr: 'S$',
    symbolEn: 'S$',
    aliases: ['سنغافوري', 'singapore'],
  },
  {
    code: 'BRL',
    labelAr: 'ريال برازيلي',
    labelEn: 'Brazilian Real',
    symbolAr: 'R$',
    symbolEn: 'R$',
    aliases: ['برازيلي', 'brazilian'],
  },
  {
    code: 'MXN',
    labelAr: 'بيزو مكسيكي',
    labelEn: 'Mexican Peso',
    symbolAr: 'MX$',
    symbolEn: 'MX$',
    aliases: ['مكسيكي', 'mexican'],
  },
  {
    code: 'RUB',
    labelAr: 'روبل روسي',
    labelEn: 'Russian Ruble',
    symbolAr: '₽',
    symbolEn: 'RUB',
    aliases: ['روبل', 'روسي', 'russian'],
  },
  {
    code: 'KRW',
    labelAr: 'وون كوري',
    labelEn: 'South Korean Won',
    symbolAr: '₩',
    symbolEn: 'KRW',
    aliases: ['وون', 'كوري', 'korean'],
  },
  {
    code: 'ZAR',
    labelAr: 'راند جنوب أفريقي',
    labelEn: 'South African Rand',
    symbolAr: 'R',
    symbolEn: 'ZAR',
    aliases: ['راند', 'جنوب افريقي', 'rand'],
  },
  {
    code: 'NGN',
    labelAr: 'نايرا نيجيرية',
    labelEn: 'Nigerian Naira',
    symbolAr: '₦',
    symbolEn: 'NGN',
    aliases: ['نايرا', 'نيجيري', 'naira'],
  },
  {
    code: 'ETB',
    labelAr: 'بير إثيوبي',
    labelEn: 'Ethiopian Birr',
    symbolAr: 'Br',
    symbolEn: 'ETB',
    aliases: ['اثيوبي', 'إثيوبي', 'birr'],
  },
  {
    code: 'KES',
    labelAr: 'شلن كيني',
    labelEn: 'Kenyan Shilling',
    symbolAr: 'KSh',
    symbolEn: 'KES',
    aliases: ['شلن', 'كيني', 'shilling'],
  },
];

export const CURRENCIES = BUILTIN_CURRENCIES;

export const CATEGORY_KEYS: TransactionCategory[] = [
  'loan',
  'urgent',
  'bill',
  'errand',
  'business',
  'settlement',
  'other',
];

export const PAYMENT_METHOD_KEYS: Exclude<PaymentMethod, 'mada'>[] = [
  'bank_transfer',
  'cash',
  'debit_card',
  'digital_wallet',
  'other',
];

export const RELATION_KEYS = [
  'friend',
  'family',
  'colleague',
  'partner',
  'client',
  'other',
] as const;

export type RelationKey = (typeof RELATION_KEYS)[number];

export interface CustomCurrencyRecord {
  id: string;
  ownerId: string;
  code: CurrencyCode;
  labelAr: string;
  labelEn: string;
  symbol: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  defaultCurrency: CurrencyCode;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Person {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  relation: string;
  notes: string;
  currency: CurrencyCode;
  dueDate: string;
  netBalance: number;
  totalGiven: number;
  totalReceived: number;
  transactionCount: number;
  isArchived: boolean;
  lastActivityAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface LoanTransaction {
  id: string;
  ownerId: string;
  personId: string;
  direction: TransactionDirection;
  amount: number;
  note: string;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  occurredAt: Timestamp;
  dueDate: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TransactionWithRunningBalance extends LoanTransaction {
  runningBalance: number;
}

export type TrashItemType = 'transaction' | 'person';

export interface TrashItem {
  id: string;
  ownerId: string;
  itemType: TrashItemType;
  originalId: string;
  batchGroupId: string;
  personId: string;
  personName: string;
  currency: CurrencyCode;
  direction: TransactionDirection;
  amount: number;
  note: string;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  occurredAt: Timestamp;
  dueDate: string;
  phone: string;
  relation: string;
  personNotes: string;
  isArchived: boolean;
  deletedAt: Timestamp;
}

export type ActivityAction =
  | 'person_created'
  | 'person_updated'
  | 'person_archived'
  | 'person_unarchived'
  | 'person_deleted'
  | 'person_restored'
  | 'tx_created'
  | 'tx_updated'
  | 'tx_deleted'
  | 'tx_restored'
  | 'account_settled'
  | 'account_offset';

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: ActivityAction;
  personId: string;
  personName: string;
  summary: string;
  amount: number;
  currency: CurrencyCode;
  direction: TransactionDirection | 'none';
  createdAt: Timestamp;
}
