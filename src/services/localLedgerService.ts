import { Timestamp } from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_CURRENCY,
  detectDefaultCurrency,
  type ActivityAction,
  type ActivityLog,
  type CurrencyCode,
  type CustomCurrencyRecord,
  type LoanTransaction,
  type Person,
  type TransactionDirection,
  type TrashItem,
} from '../types/ledger';
import { normalizeCurrencyCode } from '../utils/currencies';
import { roundMoney, type LedgerBackupPayload } from '../utils/formatters';
import {
  computeLedgerSummary,
  type CreatePersonInput,
  type OffsetAccountsInput,
  type SaveCustomCurrencyInput,
  type TransactionInput,
  type UpdatePersonInput,
} from './ledgerService';

const LOCAL_STORAGE_KEY = 'loan-ledger-local-store-v1';
const LOCAL_OWNER_ID = 'local-device';

interface SerializedPerson extends Omit<Person, 'lastActivityAt' | 'createdAt' | 'updatedAt'> {
  lastActivityAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface SerializedTransaction extends Omit<LoanTransaction, 'occurredAt' | 'createdAt' | 'updatedAt'> {
  occurredAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface SerializedTrashItem extends Omit<TrashItem, 'occurredAt' | 'deletedAt'> {
  occurredAtMs: number;
  deletedAtMs: number;
}

interface SerializedActivityLog extends Omit<ActivityLog, 'createdAt'> {
  createdAtMs: number;
}

interface SerializedCustomCurrency extends Omit<CustomCurrencyRecord, 'createdAt' | 'updatedAt'> {
  createdAtMs: number;
  updatedAtMs: number;
}

interface SerializedStore {
  defaultCurrency: CurrencyCode;
  people: SerializedPerson[];
  transactions: SerializedTransaction[];
  trash: SerializedTrashItem[];
  activityLogs: SerializedActivityLog[];
  customCurrencies: SerializedCustomCurrency[];
}

export interface LocalLedgerState {
  defaultCurrency: CurrencyCode;
  people: Person[];
  transactions: LoanTransaction[];
  trash: TrashItem[];
  activityLogs: ActivityLog[];
  customCurrencies: CustomCurrencyRecord[];
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `loc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function deserializeStore(raw: SerializedStore): LocalLedgerState {
  return {
    defaultCurrency: normalizeCurrencyCode(raw.defaultCurrency || DEFAULT_CURRENCY),
    people: (raw.people ?? []).map((p) => ({
      ...p,
      lastActivityAt: Timestamp.fromMillis(p.lastActivityAtMs || Date.now()),
      createdAt: Timestamp.fromMillis(p.createdAtMs || Date.now()),
      updatedAt: Timestamp.fromMillis(p.updatedAtMs || Date.now()),
    })),
    transactions: (raw.transactions ?? []).map((tx) => ({
      ...tx,
      occurredAt: Timestamp.fromMillis(tx.occurredAtMs || Date.now()),
      createdAt: Timestamp.fromMillis(tx.createdAtMs || Date.now()),
      updatedAt: Timestamp.fromMillis(tx.updatedAtMs || Date.now()),
    })),
    trash: (raw.trash ?? []).map((item) => ({
      ...item,
      occurredAt: Timestamp.fromMillis(item.occurredAtMs || Date.now()),
      deletedAt: Timestamp.fromMillis(item.deletedAtMs || Date.now()),
    })),
    activityLogs: (raw.activityLogs ?? []).map((log) => ({
      ...log,
      createdAt: Timestamp.fromMillis(log.createdAtMs || Date.now()),
    })),
    customCurrencies: (raw.customCurrencies ?? []).map((c) => ({
      ...c,
      createdAt: Timestamp.fromMillis(c.createdAtMs || Date.now()),
      updatedAt: Timestamp.fromMillis(c.updatedAtMs || Date.now()),
    })),
  };
}

function serializeStore(state: LocalLedgerState): SerializedStore {
  return {
    defaultCurrency: state.defaultCurrency,
    people: state.people.map(({ lastActivityAt, createdAt, updatedAt, ...rest }) => ({
      ...rest,
      lastActivityAtMs: lastActivityAt?.toMillis?.() ?? Date.now(),
      createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
      updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
    })),
    transactions: state.transactions.map(({ occurredAt, createdAt, updatedAt, ...rest }) => ({
      ...rest,
      occurredAtMs: occurredAt?.toMillis?.() ?? Date.now(),
      createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
      updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
    })),
    trash: state.trash.map(({ occurredAt, deletedAt, ...rest }) => ({
      ...rest,
      occurredAtMs: occurredAt?.toMillis?.() ?? Date.now(),
      deletedAtMs: deletedAt?.toMillis?.() ?? Date.now(),
    })),
    activityLogs: state.activityLogs.map(({ createdAt, ...rest }) => ({
      ...rest,
      createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
    })),
    customCurrencies: state.customCurrencies.map(({ createdAt, updatedAt, ...rest }) => ({
      ...rest,
      createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
      updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
    })),
  };
}

export function loadLocalStore(): LocalLedgerState {
  const fallback: LocalLedgerState = {
    defaultCurrency: detectDefaultCurrency(),
    people: [],
    transactions: [],
    trash: [],
    activityLogs: [],
    customCurrencies: [],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return fallback;
    return deserializeStore(JSON.parse(raw) as SerializedStore);
  } catch {
    return fallback;
  }
}

export function clearLocalStore(): LocalLedgerState {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  }
  return {
    defaultCurrency: detectDefaultCurrency(),
    people: [],
    transactions: [],
    trash: [],
    activityLogs: [],
    customCurrencies: [],
  };
}

function persistLocalStore(state: LocalLedgerState): LocalLedgerState {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(serializeStore(state)));
  }
  return state;
}

function pushActivityLog(
  logs: ActivityLog[],
  input: {
    action: ActivityAction;
    personId: string;
    personName: string;
    summary: string;
    amount: number;
    currency: CurrencyCode;
    direction: TransactionDirection | 'none';
  },
): ActivityLog[] {
  const newLog: ActivityLog = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    action: input.action,
    personId: input.personId,
    personName: clampString(input.personName || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
    summary: clampString(input.summary, 300),
    amount: roundMoney(Math.max(0, input.amount)),
    currency: normalizeCurrencyCode(input.currency),
    direction: input.direction,
    createdAt: Timestamp.now(),
  };
  return [newLog, ...logs].slice(0, 300);
}

function recomputePerson(person: Person, allTransactions: LoanTransaction[]): Person {
  const pTxs = allTransactions.filter((t) => t.personId === person.id);
  const summary = computeLedgerSummary(pTxs);
  const latestDue =
    pTxs
      .filter((tx) => tx.dueDate && tx.dueDate.trim().length > 0)
      .sort((a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0))[0]
      ?.dueDate?.trim() ?? '';

  return {
    ...person,
    netBalance: summary.netBalance,
    totalGiven: summary.totalGiven,
    totalReceived: summary.totalReceived,
    transactionCount: summary.transactionCount,
    lastActivityAt: pTxs.length > 0 ? summary.lastActivityAt : person.lastActivityAt,
    dueDate: summary.netBalance === 0 ? '' : person.dueDate || latestDue,
    updatedAt: Timestamp.now(),
  };
}

export function localUpdateDefaultCurrency(
  state: LocalLedgerState,
  currency: CurrencyCode,
): LocalLedgerState {
  return persistLocalStore({
    ...state,
    defaultCurrency: normalizeCurrencyCode(currency),
  });
}

export function localSaveCustomCurrency(
  state: LocalLedgerState,
  input: SaveCustomCurrencyInput,
): { next: LocalLedgerState; code: CurrencyCode } {
  const code = normalizeCurrencyCode(input.code);
  const now = Timestamp.now();
  const existing = state.customCurrencies.find((c) => c.code === code);
  const record: CustomCurrencyRecord = {
    id: code,
    ownerId: LOCAL_OWNER_ID,
    code,
    labelAr: clampString(input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
    labelEn: clampString(input.labelEn || input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
    symbol: clampString(input.symbol || code, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX) || code,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const customCurrencies = existing
    ? state.customCurrencies.map((c) => (c.code === code ? record : c))
    : [record, ...state.customCurrencies];
  return { next: persistLocalStore({ ...state, customCurrencies }), code };
}

export function localCreatePerson(
  state: LocalLedgerState,
  input: CreatePersonInput,
): { next: LocalLedgerState; personId: string } {
  const now = Timestamp.now();
  const id = generateLocalId();
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX);
  const cleanCurrency = normalizeCurrencyCode(input.currency);
  const newPerson: Person = {
    id,
    ownerId: LOCAL_OWNER_ID,
    name: cleanName,
    phone: clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    relation: clampString(input.relation, BLUEPRINT_LIMITS.RELATION_MAX),
    notes: clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
    currency: cleanCurrency,
    dueDate: clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
    netBalance: 0,
    totalGiven: 0,
    totalReceived: 0,
    transactionCount: 0,
    isArchived: false,
    lastActivityAt: now,
    createdAt: now,
    updatedAt: now,
  };
  const next = persistLocalStore({
    ...state,
    people: [newPerson, ...state.people],
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'person_created',
      personId: id,
      personName: cleanName,
      summary: cleanCurrency,
      amount: 0,
      currency: cleanCurrency,
      direction: 'none',
    }),
  });
  return { next, personId: id };
}

export function localUpdatePersonDetails(
  state: LocalLedgerState,
  personId: string,
  input: UpdatePersonInput,
): LocalLedgerState {
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX);
  const cleanCurrency = normalizeCurrencyCode(input.currency);
  const target = state.people.find((p) => p.id === personId);
  const resolvedCurrency =
    target && target.transactionCount > 0 ? target.currency : cleanCurrency;

  const people = state.people.map((p) =>
    p.id === personId
      ? {
          ...p,
          name: cleanName,
          phone: clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
          relation: clampString(input.relation, BLUEPRINT_LIMITS.RELATION_MAX),
          notes: clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
          currency: p.transactionCount > 0 ? p.currency : cleanCurrency,
          dueDate: clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
          isArchived: Boolean(input.isArchived),
          updatedAt: Timestamp.now(),
        }
      : p,
  );
  return persistLocalStore({
    ...state,
    people,
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'person_updated',
      personId,
      personName: cleanName,
      summary: resolvedCurrency,
      amount: 0,
      currency: resolvedCurrency,
      direction: 'none',
    }),
  });
}

export function localTogglePersonArchive(
  state: LocalLedgerState,
  person: Person,
  isArchived: boolean,
): LocalLedgerState {
  const people = state.people.map((p) =>
    p.id === person.id ? { ...p, isArchived, updatedAt: Timestamp.now() } : p,
  );
  return persistLocalStore({
    ...state,
    people,
    activityLogs: pushActivityLog(state.activityLogs, {
      action: isArchived ? 'person_archived' : 'person_unarchived',
      personId: person.id,
      personName: person.name,
      summary: '',
      amount: 0,
      currency: person.currency,
      direction: 'none',
    }),
  });
}

export function localArchiveSettledPeople(state: LocalLedgerState): {
  next: LocalLedgerState;
  count: number;
} {
  const now = Timestamp.now();
  const archivedPeople: Person[] = [];
  const people = state.people.map((p) => {
    if (p.isArchived) return p;
    const pTxs = state.transactions.filter((tx) => tx.personId === p.id);
    const summary = computeLedgerSummary(pTxs);
    if (summary.netBalance !== 0) return p;
    const updated: Person = {
      ...p,
      netBalance: 0,
      totalGiven: summary.totalGiven,
      totalReceived: summary.totalReceived,
      transactionCount: summary.transactionCount,
      dueDate: '',
      isArchived: true,
      updatedAt: now,
    };
    archivedPeople.push(updated);
    return updated;
  });

  if (archivedPeople.length === 0) {
    return { next: state, count: 0 };
  }

  let activityLogs = state.activityLogs;
  for (const person of archivedPeople) {
    activityLogs = pushActivityLog(activityLogs, {
      action: 'person_archived',
      personId: person.id,
      personName: person.name,
      summary: '',
      amount: 0,
      currency: person.currency,
      direction: 'none',
    });
  }

  return {
    next: persistLocalStore({
      ...state,
      people,
      activityLogs,
    }),
    count: archivedPeople.length,
  };
}

export function localAddTransaction(
  state: LocalLedgerState,
  input: TransactionInput,
): LocalLedgerState {
  const now = Timestamp.now();
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const person = state.people.find((p) => p.id === input.personId);

  const newTx: LoanTransaction = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    personId: input.personId,
    direction: input.direction,
    amount: cleanAmount,
    note: cleanNote,
    category: input.category,
    paymentMethod: input.paymentMethod,
    occurredAt: Timestamp.fromDate(input.occurredAt),
    dueDate: cleanDueDate,
    createdAt: now,
    updatedAt: now,
  };
  const transactions = [newTx, ...state.transactions];
  const people = state.people.map((p) => {
    if (p.id !== input.personId) return p;
    const updated = recomputePerson(p, transactions);
    if (updated.netBalance !== 0 && cleanDueDate) {
      updated.dueDate = cleanDueDate;
    }
    return updated;
  });

  return persistLocalStore({
    ...state,
    people,
    transactions,
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'tx_created',
      personId: input.personId,
      personName: person?.name ?? '—',
      summary: cleanNote,
      amount: cleanAmount,
      currency: person?.currency ?? state.defaultCurrency,
      direction: input.direction,
    }),
  });
}

export function localUpdateTransaction(
  state: LocalLedgerState,
  txId: string,
  input: TransactionInput,
): LocalLedgerState {
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const person = state.people.find((p) => p.id === input.personId);

  const transactions = state.transactions.map((tx) =>
    tx.id === txId
      ? {
          ...tx,
          direction: input.direction,
          amount: cleanAmount,
          note: cleanNote,
          category: input.category,
          paymentMethod: input.paymentMethod,
          occurredAt: Timestamp.fromDate(input.occurredAt),
          dueDate: cleanDueDate,
          updatedAt: Timestamp.now(),
        }
      : tx,
  );
  const people = state.people.map((p) => {
    if (p.id !== input.personId) return p;
    const updated = recomputePerson(p, transactions);
    if (updated.netBalance !== 0 && cleanDueDate) {
      updated.dueDate = cleanDueDate;
    }
    return updated;
  });

  return persistLocalStore({
    ...state,
    people,
    transactions,
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'tx_updated',
      personId: input.personId,
      personName: person?.name ?? '—',
      summary: cleanNote,
      amount: cleanAmount,
      currency: person?.currency ?? state.defaultCurrency,
      direction: input.direction,
    }),
  });
}

export function localDeleteTransaction(
  state: LocalLedgerState,
  tx: LoanTransaction,
): { next: LocalLedgerState; trashId: string } {
  const person = state.people.find((p) => p.id === tx.personId);
  const trashId = generateLocalId();
  const deletedAt = Timestamp.now();

  const trashItem: TrashItem = {
    id: trashId,
    ownerId: LOCAL_OWNER_ID,
    itemType: 'transaction',
    originalId: tx.id,
    batchGroupId: trashId,
    personId: tx.personId,
    personName: person?.name ?? '—',
    currency: person?.currency ?? state.defaultCurrency,
    direction: tx.direction,
    amount: roundMoney(tx.amount),
    note: tx.note,
    category: tx.category,
    paymentMethod: tx.paymentMethod,
    occurredAt: tx.occurredAt,
    dueDate: tx.dueDate,
    phone: '',
    relation: '',
    personNotes: '',
    isArchived: false,
    deletedAt,
  };

  const transactions = state.transactions.filter((item) => item.id !== tx.id);
  const people = state.people.map((p) => (p.id === tx.personId ? recomputePerson(p, transactions) : p));

  const next = persistLocalStore({
    ...state,
    people,
    transactions,
    trash: [trashItem, ...state.trash],
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'tx_deleted',
      personId: tx.personId,
      personName: person?.name ?? '—',
      summary: tx.note,
      amount: tx.amount,
      currency: person?.currency ?? state.defaultCurrency,
      direction: tx.direction,
    }),
  });
  return { next, trashId };
}

export function localDeletePersonAndTransactions(
  state: LocalLedgerState,
  person: Person,
): { next: LocalLedgerState; trashId: string } {
  const pTxs = state.transactions.filter((t) => t.personId === person.id);
  const batchGroupId = generateLocalId();
  const deletedAt = Timestamp.now();

  const personTrash: TrashItem = {
    id: batchGroupId,
    ownerId: LOCAL_OWNER_ID,
    itemType: 'person',
    originalId: person.id,
    batchGroupId,
    personId: person.id,
    personName: person.name,
    currency: person.currency,
    direction: 'given',
    amount: roundMoney(Math.abs(person.netBalance)),
    note: '',
    category: 'other',
    paymentMethod: 'other',
    occurredAt: person.lastActivityAt,
    dueDate: person.dueDate,
    phone: person.phone,
    relation: person.relation,
    personNotes: person.notes,
    isArchived: person.isArchived,
    deletedAt,
  };

  const txTrashes: TrashItem[] = pTxs.map((tx) => ({
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    itemType: 'transaction',
    originalId: tx.id,
    batchGroupId,
    personId: person.id,
    personName: person.name,
    currency: person.currency,
    direction: tx.direction,
    amount: roundMoney(tx.amount),
    note: tx.note,
    category: tx.category,
    paymentMethod: tx.paymentMethod,
    occurredAt: tx.occurredAt,
    dueDate: tx.dueDate,
    phone: '',
    relation: '',
    personNotes: '',
    isArchived: false,
    deletedAt,
  }));

  const transactions = state.transactions.filter((t) => t.personId !== person.id);
  const people = state.people.filter((p) => p.id !== person.id);

  const next = persistLocalStore({
    ...state,
    people,
    transactions,
    trash: [personTrash, ...txTrashes, ...state.trash],
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'person_deleted',
      personId: person.id,
      personName: person.name,
      summary: `${pTxs.length}`,
      amount: Math.abs(person.netBalance),
      currency: person.currency,
      direction: 'none',
    }),
  });
  return { next, trashId: batchGroupId };
}

export function localRestoreTrashItem(
  state: LocalLedgerState,
  item: TrashItem,
): LocalLedgerState {
  const now = Timestamp.now();

  if (item.itemType === 'person') {
    const linkedTxs = state.trash.filter(
      (tItem) =>
        tItem.itemType === 'transaction' &&
        (tItem.batchGroupId === item.batchGroupId || tItem.personId === item.personId),
    );
    const restoredTxs: LoanTransaction[] = linkedTxs.map((tItem) => ({
      id: generateLocalId(),
      ownerId: LOCAL_OWNER_ID,
      personId: item.personId,
      direction: tItem.direction,
      amount: roundMoney(Math.max(0.01, tItem.amount)),
      note: tItem.note,
      category: tItem.category,
      paymentMethod: tItem.paymentMethod,
      occurredAt: tItem.occurredAt,
      dueDate: tItem.dueDate,
      createdAt: now,
      updatedAt: now,
    }));

    const transactions = [...restoredTxs, ...state.transactions];
    const basePerson: Person = {
      id: item.personId,
      ownerId: LOCAL_OWNER_ID,
      name: item.personName,
      phone: item.phone,
      relation: item.relation,
      notes: item.personNotes,
      currency: item.currency,
      dueDate: item.dueDate,
      netBalance: 0,
      totalGiven: 0,
      totalReceived: 0,
      transactionCount: 0,
      isArchived: item.isArchived,
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    };
    const reconciled = recomputePerson(basePerson, transactions);
    const exists = state.people.some((p) => p.id === item.personId);
    const people = exists
      ? state.people.map((p) => (p.id === item.personId ? recomputePerson(p, transactions) : p))
      : [reconciled, ...state.people];

    const removedIds = new Set([item.id, ...linkedTxs.map((t) => t.id)]);
    return persistLocalStore({
      ...state,
      people,
      transactions,
      trash: state.trash.filter((t) => !removedIds.has(t.id)),
      activityLogs: pushActivityLog(state.activityLogs, {
        action: 'person_restored',
        personId: item.personId,
        personName: item.personName,
        summary: `${linkedTxs.length}`,
        amount: Math.abs(reconciled.netBalance),
        currency: item.currency,
        direction: 'none',
      }),
    });
  }

  // Restore single transaction
  const restoredTx: LoanTransaction = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    personId: item.personId,
    direction: item.direction,
    amount: roundMoney(Math.max(0.01, item.amount)),
    note: item.note,
    category: item.category,
    paymentMethod: item.paymentMethod,
    occurredAt: item.occurredAt,
    dueDate: item.dueDate,
    createdAt: now,
    updatedAt: now,
  };
  const transactions = [restoredTx, ...state.transactions];

  const existingPerson = state.people.find((p) => p.id === item.personId);
  const trashedParent = state.trash.find(
    (p) => p.itemType === 'person' && p.personId === item.personId,
  );

  let people: Person[];
  const removedIds = new Set([item.id]);
  if (existingPerson) {
    people = state.people.map((p) =>
      p.id === item.personId ? recomputePerson(p, transactions) : p,
    );
  } else {
    const basePerson: Person = {
      id: item.personId,
      ownerId: LOCAL_OWNER_ID,
      name: trashedParent?.personName ?? item.personName,
      phone: trashedParent?.phone ?? '',
      relation: trashedParent?.relation ?? 'other',
      notes: trashedParent?.personNotes ?? '',
      currency: trashedParent?.currency ?? item.currency,
      dueDate: item.dueDate || trashedParent?.dueDate || '',
      netBalance: 0,
      totalGiven: 0,
      totalReceived: 0,
      transactionCount: 0,
      isArchived: Boolean(trashedParent?.isArchived ?? false),
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    };
    people = [recomputePerson(basePerson, transactions), ...state.people];
    if (trashedParent) removedIds.add(trashedParent.id);
  }

  return persistLocalStore({
    ...state,
    people,
    transactions,
    trash: state.trash.filter((t) => !removedIds.has(t.id)),
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'tx_restored',
      personId: item.personId,
      personName: existingPerson?.name ?? item.personName,
      summary: item.note,
      amount: restoredTx.amount,
      currency: existingPerson?.currency ?? item.currency,
      direction: item.direction,
    }),
  });
}

export function localPermanentlyDeleteTrashItem(
  state: LocalLedgerState,
  trashId: string,
): LocalLedgerState {
  return persistLocalStore({
    ...state,
    trash: state.trash.filter((t) => t.id !== trashId),
  });
}

export function localEmptyTrash(state: LocalLedgerState): LocalLedgerState {
  return persistLocalStore({
    ...state,
    trash: [],
  });
}

export function localClearActivityLogs(state: LocalLedgerState): LocalLedgerState {
  return persistLocalStore({
    ...state,
    activityLogs: [],
  });
}

export function localSettlePersonAccount(
  state: LocalLedgerState,
  person: Person,
  lang: 'ar' | 'en' = 'ar',
): LocalLedgerState {
  const pTxs = state.transactions.filter((t) => t.personId === person.id);
  const summary = computeLedgerSummary(pTxs);
  if (summary.netBalance === 0) return state;

  const direction: TransactionDirection = summary.netBalance > 0 ? 'received' : 'given';
  const amount = roundMoney(Math.abs(summary.netBalance));
  const note =
    lang === 'en'
      ? summary.netBalance > 0
        ? 'Full account settlement (remaining amount received)'
        : 'Full account settlement (remaining amount paid)'
      : summary.netBalance > 0
        ? 'تصفية الحساب بالكامل (استلام كامل المبلغ المتبقي)'
        : 'تصفية الحساب بالكامل (سداد كامل المبلغ المتبقي)';

  const now = Timestamp.now();
  const settleTx: LoanTransaction = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    personId: person.id,
    direction,
    amount,
    note,
    category: 'settlement',
    paymentMethod: 'bank_transfer',
    occurredAt: now,
    dueDate: '',
    createdAt: now,
    updatedAt: now,
  };
  const transactions = [settleTx, ...state.transactions];
  const people = state.people.map((p) => (p.id === person.id ? recomputePerson(p, transactions) : p));

  return persistLocalStore({
    ...state,
    people,
    transactions,
    activityLogs: pushActivityLog(state.activityLogs, {
      action: 'account_settled',
      personId: person.id,
      personName: person.name,
      summary: note,
      amount,
      currency: person.currency,
      direction,
    }),
  });
}

export function localOffsetTwoAccounts(
  state: LocalLedgerState,
  input: OffsetAccountsInput,
  lang: 'ar' | 'en' = 'ar',
): LocalLedgerState {
  const fromPerson = state.people.find((p) => p.id === input.fromPersonId);
  const toPerson = state.people.find((p) => p.id === input.toPersonId);
  if (!fromPerson || !toPerson || fromPerson.id === toPerson.id) {
    throw new Error('Cannot offset invalid or identical accounts');
  }
  if (normalizeCurrencyCode(fromPerson.currency) !== normalizeCurrencyCode(toPerson.currency)) {
    throw new Error('Offset parties must share the same currency');
  }

  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const cleanUserNote = clampString(input.note, 250);
  const occurredAt = Timestamp.fromDate(input.occurredAt);
  const now = Timestamp.now();

  const fromNote = clampString(
    lang === 'en'
      ? cleanUserNote
        ? `Offset with ${toPerson.name} — ${cleanUserNote}`
        : `Offset with ${toPerson.name} (paid on your behalf)`
      : cleanUserNote
        ? `مقاصة مع ${toPerson.name} — ${cleanUserNote}`
        : `مقاصة مع ${toPerson.name} (سدّد نيابةً عنك)`,
    BLUEPRINT_LIMITS.NOTES_MAX,
  );

  const toNote = clampString(
    lang === 'en'
      ? cleanUserNote
        ? `Offset from ${fromPerson.name} — ${cleanUserNote}`
        : `Offset from ${fromPerson.name} (received amount)`
      : cleanUserNote
        ? `مقاصة من ${fromPerson.name} — ${cleanUserNote}`
        : `مقاصة من ${fromPerson.name} (استلم المبلغ)`,
    BLUEPRINT_LIMITS.NOTES_MAX,
  );

  const fromTx: LoanTransaction = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    personId: fromPerson.id,
    direction: 'received',
    amount: cleanAmount,
    note: fromNote,
    category: 'settlement',
    paymentMethod: 'other',
    occurredAt,
    dueDate: '',
    createdAt: now,
    updatedAt: now,
  };

  const toTx: LoanTransaction = {
    id: generateLocalId(),
    ownerId: LOCAL_OWNER_ID,
    personId: toPerson.id,
    direction: 'given',
    amount: cleanAmount,
    note: toNote,
    category: 'settlement',
    paymentMethod: 'other',
    occurredAt,
    dueDate: '',
    createdAt: now,
    updatedAt: now,
  };

  const transactions = [toTx, fromTx, ...state.transactions];
  const people = state.people.map((p) => {
    if (p.id === fromPerson.id || p.id === toPerson.id) {
      return recomputePerson(p, transactions);
    }
    return p;
  });

  let activityLogs = pushActivityLog(state.activityLogs, {
    action: 'account_offset',
    personId: fromPerson.id,
    personName: fromPerson.name,
    summary: fromNote,
    amount: cleanAmount,
    currency: fromPerson.currency,
    direction: 'received',
  });
  activityLogs = pushActivityLog(activityLogs, {
    action: 'account_offset',
    personId: toPerson.id,
    personName: toPerson.name,
    summary: toNote,
    amount: cleanAmount,
    currency: toPerson.currency,
    direction: 'given',
  });

  return persistLocalStore({
    ...state,
    people,
    transactions,
    activityLogs,
  });
}

export function localImportBackup(
  state: LocalLedgerState,
  backup: LedgerBackupPayload,
): { next: LocalLedgerState; peopleCount: number; txCount: number } {
  const now = Timestamp.now();

  let customCurrencies = [...state.customCurrencies];
  for (const c of backup.customCurrencies) {
    const code = normalizeCurrencyCode(c.code);
    const existingIdx = customCurrencies.findIndex((item) => item.code === code);
    const record: CustomCurrencyRecord = {
      id: code,
      ownerId: LOCAL_OWNER_ID,
      code,
      labelAr: clampString(c.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
      labelEn: clampString(c.labelEn || c.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
      symbol: clampString(c.symbol || code, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX) || code,
      createdAt: existingIdx >= 0 ? customCurrencies[existingIdx].createdAt : now,
      updatedAt: now,
    };
    if (existingIdx >= 0) {
      customCurrencies[existingIdx] = record;
    } else {
      customCurrencies = [record, ...customCurrencies];
    }
  }

  const oldToNewPersonId = new Map<string, string>();
  const importedPeople: Person[] = [];

  for (const p of backup.people) {
    const newId = generateLocalId();
    oldToNewPersonId.set(p.id, newId);
    importedPeople.push({
      id: newId,
      ownerId: LOCAL_OWNER_ID,
      name: clampString(p.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
      phone: clampString(p.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      relation: clampString(p.relation || 'other', BLUEPRINT_LIMITS.RELATION_MAX),
      notes: clampString(p.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      currency: normalizeCurrencyCode(p.currency),
      dueDate: clampString(p.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      netBalance: 0,
      totalGiven: 0,
      totalReceived: 0,
      transactionCount: 0,
      isArchived: Boolean(p.isArchived),
      lastActivityAt: Timestamp.fromMillis(p.lastActivityAtMs || Date.now()),
      createdAt: now,
      updatedAt: now,
    });
  }

  const importedTxs: LoanTransaction[] = [];
  for (const tx of backup.transactions) {
    const mappedPersonId = oldToNewPersonId.get(tx.personId);
    if (!mappedPersonId) continue;
    importedTxs.push({
      id: generateLocalId(),
      ownerId: LOCAL_OWNER_ID,
      personId: mappedPersonId,
      direction: tx.direction,
      amount: roundMoney(Math.min(Math.max(tx.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT)),
      note: clampString(tx.note, BLUEPRINT_LIMITS.NOTES_MAX),
      category: tx.category,
      paymentMethod: tx.paymentMethod === 'mada' ? 'debit_card' : tx.paymentMethod,
      occurredAt: Timestamp.fromMillis(tx.occurredAtMs || Date.now()),
      dueDate: clampString(tx.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      createdAt: now,
      updatedAt: now,
    });
  }

  const allTransactions = [...importedTxs, ...state.transactions];
  const reconciledImported = importedPeople.map((p) => recomputePerson(p, allTransactions));

  let activityLogs = [...state.activityLogs];
  for (const p of reconciledImported) {
    activityLogs = pushActivityLog(activityLogs, {
      action: 'person_created',
      personId: p.id,
      personName: p.name,
      summary: `${p.transactionCount} · ${p.currency}`,
      amount: Math.abs(p.netBalance),
      currency: p.currency,
      direction: 'none',
    });
  }

  const next = persistLocalStore({
    ...state,
    customCurrencies,
    people: [...reconciledImported, ...state.people],
    transactions: allTransactions,
    activityLogs,
  });

  return {
    next,
    peopleCount: reconciledImported.length,
    txCount: importedTxs.length,
  };
}
