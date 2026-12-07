import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'SAR'
  | 'AED'
  | 'KWD'
  | 'QAR'
  | 'BHD'
  | 'OMR'
  | 'EGP'
  | 'JOD'
  | 'TRY'
  | 'CAD'
  | 'AUD'
  | 'CHF';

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
  | 'mada'
  | 'digital_wallet'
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
  MAX_AMOUNT: 100000000,
} as const;

export const CURRENCIES: {
  code: CurrencyCode;
  labelAr: string;
  labelEn: string;
  symbolAr: string;
  symbolEn: string;
}[] = [
  { code: 'USD', labelAr: 'دولار أمريكي', labelEn: 'US Dollar', symbolAr: '$', symbolEn: '$' },
  { code: 'EUR', labelAr: 'يورو', labelEn: 'Euro', symbolAr: '€', symbolEn: '€' },
  { code: 'GBP', labelAr: 'جنيه إسترليني', labelEn: 'British Pound', symbolAr: '£', symbolEn: '£' },
  { code: 'AED', labelAr: 'درهم إماراتي', labelEn: 'UAE Dirham', symbolAr: 'د.إ', symbolEn: 'AED' },
  { code: 'SAR', labelAr: 'ريال سعودي', labelEn: 'Saudi Riyal', symbolAr: 'ر.س', symbolEn: 'SAR' },
  { code: 'KWD', labelAr: 'دينار كويتي', labelEn: 'Kuwaiti Dinar', symbolAr: 'د.ك', symbolEn: 'KWD' },
  { code: 'QAR', labelAr: 'ريال قطري', labelEn: 'Qatari Riyal', symbolAr: 'ر.ق', symbolEn: 'QAR' },
  { code: 'BHD', labelAr: 'دينار بحريني', labelEn: 'Bahraini Dinar', symbolAr: 'د.ب', symbolEn: 'BHD' },
  { code: 'OMR', labelAr: 'ريال عماني', labelEn: 'Omani Rial', symbolAr: 'ر.ع', symbolEn: 'OMR' },
  { code: 'EGP', labelAr: 'جنيه مصري', labelEn: 'Egyptian Pound', symbolAr: 'ج.م', symbolEn: 'EGP' },
  { code: 'JOD', labelAr: 'دينار أردني', labelEn: 'Jordanian Dinar', symbolAr: 'د.أ', symbolEn: 'JOD' },
  { code: 'TRY', labelAr: 'ليرة تركية', labelEn: 'Turkish Lira', symbolAr: '₺', symbolEn: '₺' },
  { code: 'CAD', labelAr: 'دولار كندي', labelEn: 'Canadian Dollar', symbolAr: 'C$', symbolEn: 'C$' },
  { code: 'AUD', labelAr: 'دولار أسترالي', labelEn: 'Australian Dollar', symbolAr: 'A$', symbolEn: 'A$' },
  { code: 'CHF', labelAr: 'فرنك سويسري', labelEn: 'Swiss Franc', symbolAr: 'CHF', symbolEn: 'CHF' },
];

export const CATEGORY_KEYS: TransactionCategory[] = [
  'loan',
  'urgent',
  'bill',
  'errand',
  'business',
  'settlement',
  'other',
];

export const PAYMENT_METHOD_KEYS: PaymentMethod[] = [
  'bank_transfer',
  'cash',
  'mada',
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
