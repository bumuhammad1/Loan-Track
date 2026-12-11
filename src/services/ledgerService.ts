import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { deleteUser, reauthenticateWithPopup, type User } from 'firebase/auth';
import { db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_CURRENCY,
  detectDefaultCurrency,
  type ActivityAction,
  type ActivityLog,
  type CurrencyCode,
  type CustomCurrencyRecord,
  type LoanTransaction,
  type PaymentMethod,
  type Person,
  type TransactionCategory,
  type TransactionDirection,
  type TrashItem,
  type UserProfile,
} from '../types/ledger';
import { normalizeCurrencyCode } from '../utils/currencies';
import { fromCents, roundMoney, toCents, type LedgerBackupPayload } from '../utils/formatters';
import type { LocalLedgerState } from './localLedgerService';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function computeLedgerSummary(transactions: LoanTransaction[]): {
  netBalance: number;
  totalGiven: number;
  totalReceived: number;
  transactionCount: number;
  lastActivityAt: Timestamp;
} {
  let totalGivenCents = 0;
  let totalReceivedCents = 0;
  let latestMs = 0;

  for (const tx of transactions) {
    const cents = toCents(tx.amount);
    if (tx.direction === 'given') {
      totalGivenCents += cents;
    } else {
      totalReceivedCents += cents;
    }
    const ms = tx.occurredAt?.toMillis?.() ?? 0;
    if (ms > latestMs) {
      latestMs = ms;
    }
  }

  const netBalanceCents = totalGivenCents - totalReceivedCents;

  return {
    netBalance: fromCents(netBalanceCents),
    totalGiven: fromCents(totalGivenCents),
    totalReceived: fromCents(totalReceivedCents),
    transactionCount: transactions.length,
    lastActivityAt: latestMs > 0 ? Timestamp.fromMillis(latestMs) : Timestamp.now(),
  };
}

export function computeProjectedBalance(
  currentNetBalance: number,
  direction: TransactionDirection,
  amount: number,
  editingTx?: LoanTransaction | null,
): number {
  let cents = toCents(currentNetBalance);
  if (editingTx) {
    const oldCents = toCents(editingTx.amount);
    cents += editingTx.direction === 'given' ? -oldCents : oldCents;
  }
  const newCents = toCents(amount);
  cents += direction === 'given' ? newCents : -newCents;
  return fromCents(cents);
}

async function fetchFreshPersonTransactions(
  uid: string,
  personId: string,
  fallback: LoanTransaction[],
): Promise<LoanTransaction[]> {
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      where('personId', '==', personId),
      limit(5000),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<LoanTransaction, 'id'>),
      id: d.id,
    }));
  } catch {
    return fallback;
  }
}

async function resolvePersonMetadata(
  uid: string,
  personId: string,
  person: Person | undefined,
): Promise<Person | undefined> {
  if (person) return person;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'people', personId));
    if (!snap.exists()) return undefined;
    return {
      ...(snap.data() as Omit<Person, 'id'>),
      id: snap.id,
    };
  } catch {
    return undefined;
  }
}

function resolveLatestDueDate(transactions: LoanTransaction[]): string {
  const withDue = transactions
    .filter((tx) => tx.dueDate && tx.dueDate.trim().length > 0)
    .sort((a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0));
  return withDue[0]?.dueDate?.trim() ?? '';
}

function queueActivityLog(
  batch: WriteBatch,
  uid: string,
  input: {
    action: ActivityAction;
    personId: string;
    personName: string;
    summary: string;
    amount: number;
    currency: CurrencyCode;
    direction: TransactionDirection | 'none';
  },
): void {
  const logRef = doc(collection(db, 'users', uid, 'activityLogs'));
  batch.set(logRef, {
    ownerId: uid,
    action: input.action,
    personId: input.personId,
    personName: clampString(input.personName || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
    summary: clampString(input.summary, 300),
    amount: roundMoney(Math.max(0, input.amount)),
    currency: normalizeCurrencyCode(input.currency),
    direction: input.direction,
    createdAt: serverTimestamp(),
  });
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const now = serverTimestamp();
    const payload = {
      uid: user.uid,
      email: clampString(user.email || 'user@example.com', BLUEPRINT_LIMITS.EMAIL_MAX),
      displayName: clampString(user.displayName || 'User', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      defaultCurrency: detectDefaultCurrency(),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDefaultCurrency(uid: string, defaultCurrency: CurrencyCode): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultCurrency: normalizeCurrencyCode(defaultCurrency),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SaveCustomCurrencyInput {
  code: CurrencyCode;
  labelAr: string;
  labelEn: string;
  symbol: string;
}

export async function saveCustomCurrency(
  uid: string,
  input: SaveCustomCurrencyInput,
): Promise<CurrencyCode> {
  const code = normalizeCurrencyCode(input.code);
  const path = `users/${uid}/customCurrencies/${code}`;
  const ref = doc(db, 'users', uid, 'customCurrencies', code);
  try {
    const existing = await getDoc(ref);
    const now = serverTimestamp();
    if (existing.exists()) {
      await updateDoc(ref, {
        labelAr: clampString(input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        labelEn: clampString(input.labelEn || input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        symbol: clampString(input.symbol || code, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX) || code,
        updatedAt: now,
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        code,
        labelAr: clampString(input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        labelEn: clampString(input.labelEn || input.labelAr || code, BLUEPRINT_LIMITS.CURRENCY_LABEL_MAX) || code,
        symbol: clampString(input.symbol || code, BLUEPRINT_LIMITS.CURRENCY_SYMBOL_MAX) || code,
        createdAt: now,
        updatedAt: now,
      });
    }
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreatePersonInput {
  name: string;
  phone: string;
  relation: string;
  notes: string;
  currency: CurrencyCode;
  dueDate: string;
}

export async function createPerson(uid: string, input: CreatePersonInput): Promise<string> {
  const peopleCol = collection(db, 'users', uid, 'people');
  const personRef = doc(peopleCol);
  const path = `users/${uid}/people/${personRef.id}`;
  const now = serverTimestamp();
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX);
  const cleanCurrency = normalizeCurrencyCode(input.currency);

  const payload = {
    ownerId: uid,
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

  try {
    const batch = writeBatch(db);
    batch.set(personRef, payload);
    queueActivityLog(batch, uid, {
      action: 'person_created',
      personId: personRef.id,
      personName: cleanName,
      summary: cleanCurrency,
      amount: 0,
      currency: cleanCurrency,
      direction: 'none',
    });
    await batch.commit();
    return personRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface UpdatePersonInput {
  name: string;
  phone: string;
  relation: string;
  notes: string;
  currency: CurrencyCode;
  dueDate: string;
  isArchived: boolean;
}

export async function updatePersonDetails(
  uid: string,
  personId: string,
  input: UpdatePersonInput,
): Promise<void> {
  const path = `users/${uid}/people/${personId}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX);
  const cleanCurrency = normalizeCurrencyCode(input.currency);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'people', personId), {
      name: cleanName,
      phone: clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      relation: clampString(input.relation, BLUEPRINT_LIMITS.RELATION_MAX),
      notes: clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      currency: cleanCurrency,
      dueDate: clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      isArchived: Boolean(input.isArchived),
      updatedAt: serverTimestamp(),
    });
    queueActivityLog(batch, uid, {
      action: 'person_updated',
      personId,
      personName: cleanName,
      summary: cleanCurrency,
      amount: 0,
      currency: cleanCurrency,
      direction: 'none',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePersonArchive(
  uid: string,
  person: Person,
  isArchived: boolean,
): Promise<void> {
  const path = `users/${uid}/people/${person.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'people', person.id), {
      isArchived: Boolean(isArchived),
      updatedAt: serverTimestamp(),
    });
    queueActivityLog(batch, uid, {
      action: isArchived ? 'person_archived' : 'person_unarchived',
      personId: person.id,
      personName: person.name,
      summary: '',
      amount: 0,
      currency: person.currency,
      direction: 'none',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveSettledPeople(
  uid: string,
  peopleToArchive: Person[],
): Promise<number> {
  const targets = peopleToArchive.filter((p) => !p.isArchived && p.netBalance === 0);
  if (targets.length === 0) return 0;

  const path = `users/${uid}/people`;
  const CHUNK_SIZE = 200;

  try {
    const now = serverTimestamp();
    for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
      const chunk = targets.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const person of chunk) {
        batch.update(doc(db, 'users', uid, 'people', person.id), {
          isArchived: true,
          updatedAt: now,
        });
        queueActivityLog(batch, uid, {
          action: 'person_archived',
          personId: person.id,
          personName: person.name,
          summary: '',
          amount: 0,
          currency: person.currency,
          direction: 'none',
        });
      }
      await batch.commit();
    }
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePersonAndTransactions(
  uid: string,
  person: Person,
  personTransactions: LoanTransaction[],
): Promise<string> {
  const path = `users/${uid}/people/${person.id}`;
  const personRef = doc(db, 'users', uid, 'people', person.id);
  const trashCol = collection(db, 'users', uid, 'trash');
  const personTrashRef = doc(trashCol);
  const batchGroupId = personTrashRef.id;
  const CHUNK_SIZE = 150;

  try {
    const freshTxs = await fetchFreshPersonTransactions(uid, person.id, personTransactions);
    const now = serverTimestamp();

    if (freshTxs.length === 0) {
      const batch = writeBatch(db);
      batch.set(personTrashRef, {
        ownerId: uid,
        itemType: 'person',
        originalId: person.id,
        batchGroupId,
        personId: person.id,
        personName: clampString(person.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
        currency: normalizeCurrencyCode(person.currency),
        direction: 'given',
        amount: roundMoney(Math.abs(person.netBalance)),
        note: '',
        category: 'other',
        paymentMethod: 'other',
        occurredAt: person.lastActivityAt ?? Timestamp.now(),
        dueDate: clampString(person.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
        phone: clampString(person.phone, BLUEPRINT_LIMITS.PHONE_MAX),
        relation: clampString(person.relation, BLUEPRINT_LIMITS.RELATION_MAX),
        personNotes: clampString(person.notes, BLUEPRINT_LIMITS.NOTES_MAX),
        isArchived: Boolean(person.isArchived),
        deletedAt: now,
      });
      batch.delete(personRef);
      queueActivityLog(batch, uid, {
        action: 'person_deleted',
        personId: person.id,
        personName: person.name,
        summary: '',
        amount: Math.abs(person.netBalance),
        currency: person.currency,
        direction: 'none',
      });
      await batch.commit();
      return personTrashRef.id;
    }

    for (let i = 0; i < freshTxs.length; i += CHUNK_SIZE) {
      const chunk = freshTxs.slice(i, i + CHUNK_SIZE);
      const isFirstChunk = i === 0;
      const isLastChunk = i + CHUNK_SIZE >= freshTxs.length;
      const batch = writeBatch(db);

      if (isFirstChunk) {
        batch.set(personTrashRef, {
          ownerId: uid,
          itemType: 'person',
          originalId: person.id,
          batchGroupId,
          personId: person.id,
          personName: clampString(person.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
          currency: normalizeCurrencyCode(person.currency),
          direction: 'given',
          amount: roundMoney(Math.abs(person.netBalance)),
          note: '',
          category: 'other',
          paymentMethod: 'other',
          occurredAt: person.lastActivityAt ?? Timestamp.now(),
          dueDate: clampString(person.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
          phone: clampString(person.phone, BLUEPRINT_LIMITS.PHONE_MAX),
          relation: clampString(person.relation, BLUEPRINT_LIMITS.RELATION_MAX),
          personNotes: clampString(person.notes, BLUEPRINT_LIMITS.NOTES_MAX),
          isArchived: Boolean(person.isArchived),
          deletedAt: now,
        });
      }

      for (const tx of chunk) {
        const txTrashRef = doc(trashCol);
        batch.set(txTrashRef, {
          ownerId: uid,
          itemType: 'transaction',
          originalId: tx.id,
          batchGroupId,
          personId: person.id,
          personName: clampString(person.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
          currency: normalizeCurrencyCode(person.currency),
          direction: tx.direction,
          amount: roundMoney(Math.max(0.01, tx.amount)),
          note: clampString(tx.note, BLUEPRINT_LIMITS.NOTES_MAX),
          category: tx.category,
          paymentMethod: tx.paymentMethod,
          occurredAt: tx.occurredAt ?? Timestamp.now(),
          dueDate: clampString(tx.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
          phone: '',
          relation: '',
          personNotes: '',
          isArchived: false,
          deletedAt: now,
        });
        batch.delete(doc(db, 'users', uid, 'transactions', tx.id));
      }

      if (isLastChunk) {
        batch.delete(personRef);
        queueActivityLog(batch, uid, {
          action: 'person_deleted',
          personId: person.id,
          personName: person.name,
          summary: `${freshTxs.length}`,
          amount: Math.abs(person.netBalance),
          currency: person.currency,
          direction: 'none',
        });
      } else {
        batch.update(personRef, { updatedAt: now });
      }
      await batch.commit();
    }
    return personTrashRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface TransactionInput {
  personId: string;
  direction: TransactionDirection;
  amount: number;
  note: string;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  occurredAt: Date;
  dueDate: string;
}

export async function addTransaction(
  uid: string,
  input: TransactionInput,
  person: Person | undefined,
  existingPersonTransactions: LoanTransaction[],
): Promise<string> {
  const txCol = collection(db, 'users', uid, 'transactions');
  const txRef = doc(txCol);
  const path = `users/${uid}/transactions/${txRef.id}`;
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX);

  try {
    const [freshPersonTransactions, resolvedPerson] = await Promise.all([
      fetchFreshPersonTransactions(uid, input.personId, existingPersonTransactions),
      resolvePersonMetadata(uid, input.personId, person),
    ]);

    const now = serverTimestamp();
    const syntheticTx: LoanTransaction = {
      id: txRef.id,
      ownerId: uid,
      personId: input.personId,
      direction: input.direction,
      amount: cleanAmount,
      note: cleanNote,
      category: input.category,
      paymentMethod: input.paymentMethod,
      occurredAt: occurredTimestamp,
      dueDate: cleanDueDate,
      createdAt: occurredTimestamp,
      updatedAt: occurredTimestamp,
    };

    const summary = computeLedgerSummary([...freshPersonTransactions, syntheticTx]);
    const personUpdate: Record<string, unknown> = {
      netBalance: summary.netBalance,
      totalGiven: summary.totalGiven,
      totalReceived: summary.totalReceived,
      transactionCount: summary.transactionCount,
      lastActivityAt: summary.lastActivityAt,
      updatedAt: now,
    };
    if (summary.netBalance === 0) {
      personUpdate.dueDate = '';
    } else if (cleanDueDate) {
      personUpdate.dueDate = cleanDueDate;
    }

    const batch = writeBatch(db);
    batch.set(txRef, {
      ownerId: uid,
      personId: input.personId,
      direction: input.direction,
      amount: cleanAmount,
      note: cleanNote,
      category: input.category,
      paymentMethod: input.paymentMethod,
      occurredAt: occurredTimestamp,
      dueDate: cleanDueDate,
      createdAt: now,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', input.personId), personUpdate);
    queueActivityLog(batch, uid, {
      action: 'tx_created',
      personId: input.personId,
      personName: resolvedPerson?.name ?? '—',
      summary: cleanNote,
      amount: cleanAmount,
      currency: resolvedPerson?.currency ?? DEFAULT_CURRENCY,
      direction: input.direction,
    });
    await batch.commit();
    return txRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateTransaction(
  uid: string,
  txId: string,
  input: TransactionInput,
  person: Person | undefined,
  existingPersonTransactions: LoanTransaction[],
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX);

  try {
    const [freshPersonTransactions, resolvedPerson] = await Promise.all([
      fetchFreshPersonTransactions(uid, input.personId, existingPersonTransactions),
      resolvePersonMetadata(uid, input.personId, person),
    ]);

    const now = serverTimestamp();
    const updatedList = freshPersonTransactions.map((tx) =>
      tx.id === txId
        ? {
            ...tx,
            direction: input.direction,
            amount: cleanAmount,
            note: cleanNote,
            category: input.category,
            paymentMethod: input.paymentMethod,
            occurredAt: occurredTimestamp,
            dueDate: cleanDueDate,
          }
        : tx,
    );

    const oldTx = freshPersonTransactions.find((tx) => tx.id === txId);
    const summary = computeLedgerSummary(updatedList);
    const personUpdate: Record<string, unknown> = {
      netBalance: summary.netBalance,
      totalGiven: summary.totalGiven,
      totalReceived: summary.totalReceived,
      transactionCount: summary.transactionCount,
      lastActivityAt: summary.lastActivityAt,
      updatedAt: now,
    };
    if (summary.netBalance === 0) {
      personUpdate.dueDate = '';
    } else if (cleanDueDate) {
      personUpdate.dueDate = cleanDueDate;
    } else if (oldTx?.dueDate) {
      personUpdate.dueDate = resolveLatestDueDate(updatedList);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'transactions', txId), {
      direction: input.direction,
      amount: cleanAmount,
      note: cleanNote,
      category: input.category,
      paymentMethod: input.paymentMethod,
      occurredAt: occurredTimestamp,
      dueDate: cleanDueDate,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', input.personId), personUpdate);
    queueActivityLog(batch, uid, {
      action: 'tx_updated',
      personId: input.personId,
      personName: resolvedPerson?.name ?? '—',
      summary: cleanNote,
      amount: cleanAmount,
      currency: resolvedPerson?.currency ?? DEFAULT_CURRENCY,
      direction: input.direction,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(
  uid: string,
  tx: LoanTransaction,
  person: Person | undefined,
  existingPersonTransactions: LoanTransaction[],
): Promise<string> {
  const path = `users/${uid}/transactions/${tx.id}`;
  const trashRef = doc(collection(db, 'users', uid, 'trash'));

  try {
    const freshPersonTransactions = await fetchFreshPersonTransactions(
      uid,
      tx.personId,
      existingPersonTransactions,
    );
    const remaining = freshPersonTransactions.filter((item) => item.id !== tx.id);
    const summary = computeLedgerSummary(remaining);
    const now = serverTimestamp();

    const personUpdate: Record<string, unknown> = {
      netBalance: summary.netBalance,
      totalGiven: summary.totalGiven,
      totalReceived: summary.totalReceived,
      transactionCount: summary.transactionCount,
      lastActivityAt: summary.lastActivityAt,
      updatedAt: now,
    };
    if (summary.netBalance === 0) {
      personUpdate.dueDate = '';
    } else if (tx.dueDate) {
      const nextDueDate = resolveLatestDueDate(remaining);
      if (nextDueDate !== tx.dueDate) {
        personUpdate.dueDate = nextDueDate;
      }
    }

    const batch = writeBatch(db);
    batch.set(trashRef, {
      ownerId: uid,
      itemType: 'transaction',
      originalId: tx.id,
      batchGroupId: trashRef.id,
      personId: tx.personId,
      personName: clampString(person?.name || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
      currency: normalizeCurrencyCode(person?.currency ?? DEFAULT_CURRENCY),
      direction: tx.direction,
      amount: roundMoney(Math.max(0.01, tx.amount)),
      note: clampString(tx.note, BLUEPRINT_LIMITS.NOTES_MAX),
      category: tx.category,
      paymentMethod: tx.paymentMethod,
      occurredAt: tx.occurredAt ?? Timestamp.now(),
      dueDate: clampString(tx.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      phone: '',
      relation: '',
      personNotes: '',
      isArchived: false,
      deletedAt: now,
    });
    batch.delete(doc(db, 'users', uid, 'transactions', tx.id));
    batch.update(doc(db, 'users', uid, 'people', tx.personId), personUpdate);
    queueActivityLog(batch, uid, {
      action: 'tx_deleted',
      personId: tx.personId,
      personName: person?.name ?? '—',
      summary: tx.note,
      amount: tx.amount,
      currency: person?.currency ?? DEFAULT_CURRENCY,
      direction: tx.direction,
    });
    await batch.commit();
    return trashRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function restoreTrashItem(
  uid: string,
  item: TrashItem,
  allTrash: TrashItem[],
  activePeople: Person[],
  activeTransactionsByPerson: Map<string, LoanTransaction[]>,
): Promise<void> {
  const path = `users/${uid}/trash/${item.id}`;
  const now = serverTimestamp();

  try {
    if (item.itemType === 'person') {
      const linkedTxItems = allTrash.filter(
        (tItem) =>
          tItem.itemType === 'transaction' &&
          (tItem.batchGroupId === item.batchGroupId || tItem.personId === item.personId),
      );
      const existingPerson = activePeople.find((p) => p.id === item.personId);
      const personRef = existingPerson
        ? doc(db, 'users', uid, 'people', existingPerson.id)
        : doc(db, 'users', uid, 'people', item.personId);

      const syntheticTxs: LoanTransaction[] = linkedTxItems.map((tItem) => ({
        id: tItem.originalId,
        ownerId: uid,
        personId: item.personId,
        direction: tItem.direction,
        amount: roundMoney(Math.max(0.01, tItem.amount)),
        note: tItem.note,
        category: tItem.category,
        paymentMethod: tItem.paymentMethod,
        occurredAt: tItem.occurredAt,
        dueDate: tItem.dueDate,
        createdAt: tItem.occurredAt,
        updatedAt: tItem.occurredAt,
      }));
      const existingPersonTxs = activeTransactionsByPerson.get(item.personId) ?? [];
      const summary = computeLedgerSummary([...existingPersonTxs, ...syntheticTxs]);
      const CHUNK_SIZE = 150;

      if (linkedTxItems.length === 0) {
        const batch = writeBatch(db);
        if (existingPerson) {
          batch.update(personRef, { updatedAt: now });
        } else {
          batch.set(personRef, {
            ownerId: uid,
            name: clampString(item.personName || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
            phone: clampString(item.phone, BLUEPRINT_LIMITS.PHONE_MAX),
            relation: clampString(item.relation, BLUEPRINT_LIMITS.RELATION_MAX),
            notes: clampString(item.personNotes, BLUEPRINT_LIMITS.NOTES_MAX),
            currency: normalizeCurrencyCode(item.currency),
            dueDate: clampString(item.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
            netBalance: 0,
            totalGiven: 0,
            totalReceived: 0,
            transactionCount: 0,
            isArchived: Boolean(item.isArchived),
            lastActivityAt: now,
            createdAt: now,
            updatedAt: now,
          });
        }
        batch.delete(doc(db, 'users', uid, 'trash', item.id));
        queueActivityLog(batch, uid, {
          action: 'person_restored',
          personId: item.personId,
          personName: item.personName,
          summary: '',
          amount: 0,
          currency: item.currency,
          direction: 'none',
        });
        await batch.commit();
        return;
      }

      for (let i = 0; i < linkedTxItems.length; i += CHUNK_SIZE) {
        const chunk = linkedTxItems.slice(i, i + CHUNK_SIZE);
        const isFirst = i === 0;
        const isLast = i + CHUNK_SIZE >= linkedTxItems.length;
        const batch = writeBatch(db);

        if (isFirst) {
          if (existingPerson) {
            batch.update(personRef, {
              netBalance: summary.netBalance,
              totalGiven: summary.totalGiven,
              totalReceived: summary.totalReceived,
              transactionCount: summary.transactionCount,
              lastActivityAt: summary.lastActivityAt,
              dueDate:
                summary.netBalance === 0
                  ? ''
                  : existingPerson.dueDate || clampString(item.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
              updatedAt: now,
            });
          } else {
            batch.set(personRef, {
              ownerId: uid,
              name: clampString(item.personName || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
              phone: clampString(item.phone, BLUEPRINT_LIMITS.PHONE_MAX),
              relation: clampString(item.relation, BLUEPRINT_LIMITS.RELATION_MAX),
              notes: clampString(item.personNotes, BLUEPRINT_LIMITS.NOTES_MAX),
              currency: normalizeCurrencyCode(item.currency),
              dueDate:
                summary.netBalance === 0
                  ? ''
                  : clampString(item.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
              netBalance: summary.netBalance,
              totalGiven: summary.totalGiven,
              totalReceived: summary.totalReceived,
              transactionCount: summary.transactionCount,
              isArchived: Boolean(item.isArchived),
              lastActivityAt: summary.lastActivityAt,
              createdAt: now,
              updatedAt: now,
            });
          }
          batch.delete(doc(db, 'users', uid, 'trash', item.id));
        } else {
          batch.update(personRef, { updatedAt: now });
        }

        for (const tItem of chunk) {
          const restoredTxRef = doc(collection(db, 'users', uid, 'transactions'));
          batch.set(restoredTxRef, {
            ownerId: uid,
            personId: item.personId,
            direction: tItem.direction,
            amount: roundMoney(Math.max(0.01, tItem.amount)),
            note: clampString(tItem.note, BLUEPRINT_LIMITS.NOTES_MAX),
            category: tItem.category,
            paymentMethod: tItem.paymentMethod,
            occurredAt: tItem.occurredAt ?? Timestamp.now(),
            dueDate: clampString(tItem.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
            createdAt: now,
            updatedAt: now,
          });
          batch.delete(doc(db, 'users', uid, 'trash', tItem.id));
        }

        if (isLast) {
          queueActivityLog(batch, uid, {
            action: 'person_restored',
            personId: item.personId,
            personName: item.personName,
            summary: `${linkedTxItems.length}`,
            amount: Math.abs(summary.netBalance),
            currency: item.currency,
            direction: 'none',
          });
        }
        await batch.commit();
      }
      return;
    }

    // Restoring a single deleted transaction
    const existingPerson = activePeople.find((p) => p.id === item.personId);
    const trashedParent = allTrash.find(
      (p) => p.itemType === 'person' && p.personId === item.personId,
    );
    const existingPersonTxs = activeTransactionsByPerson.get(item.personId) ?? [];

    const restoredTxRef = doc(collection(db, 'users', uid, 'transactions'));
    const syntheticTx: LoanTransaction = {
      id: restoredTxRef.id,
      ownerId: uid,
      personId: item.personId,
      direction: item.direction,
      amount: roundMoney(Math.max(0.01, item.amount)),
      note: item.note,
      category: item.category,
      paymentMethod: item.paymentMethod,
      occurredAt: item.occurredAt ?? Timestamp.now(),
      dueDate: item.dueDate,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    const summary = computeLedgerSummary([...existingPersonTxs, syntheticTx]);
    const batch = writeBatch(db);
    const personRef = doc(db, 'users', uid, 'people', item.personId);

    if (existingPerson) {
      batch.update(personRef, {
        netBalance: summary.netBalance,
        totalGiven: summary.totalGiven,
        totalReceived: summary.totalReceived,
        transactionCount: summary.transactionCount,
        lastActivityAt: summary.lastActivityAt,
        dueDate:
          summary.netBalance === 0
            ? ''
            : item.dueDate || existingPerson.dueDate || '',
        updatedAt: now,
      });
    } else {
      batch.set(personRef, {
        ownerId: uid,
        name:
          clampString(
            (trashedParent?.personName ?? item.personName) || '—',
            BLUEPRINT_LIMITS.PERSON_NAME_MAX,
          ) || '—',
        phone: clampString(trashedParent?.phone ?? '', BLUEPRINT_LIMITS.PHONE_MAX),
        relation: clampString(trashedParent?.relation ?? 'other', BLUEPRINT_LIMITS.RELATION_MAX),
        notes: clampString(trashedParent?.personNotes ?? '', BLUEPRINT_LIMITS.NOTES_MAX),
        currency: normalizeCurrencyCode(trashedParent?.currency ?? item.currency),
        dueDate:
          summary.netBalance === 0
            ? ''
            : clampString(item.dueDate || trashedParent?.dueDate || '', BLUEPRINT_LIMITS.DUE_DATE_MAX),
        netBalance: summary.netBalance,
        totalGiven: summary.totalGiven,
        totalReceived: summary.totalReceived,
        transactionCount: summary.transactionCount,
        isArchived: Boolean(trashedParent?.isArchived ?? false),
        lastActivityAt: summary.lastActivityAt,
        createdAt: now,
        updatedAt: now,
      });
      if (trashedParent) {
        batch.delete(doc(db, 'users', uid, 'trash', trashedParent.id));
      }
    }

    batch.set(restoredTxRef, {
      ownerId: uid,
      personId: item.personId,
      direction: item.direction,
      amount: syntheticTx.amount,
      note: clampString(item.note, BLUEPRINT_LIMITS.NOTES_MAX),
      category: item.category,
      paymentMethod: item.paymentMethod,
      occurredAt: syntheticTx.occurredAt,
      dueDate: clampString(item.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      createdAt: now,
      updatedAt: now,
    });
    batch.delete(doc(db, 'users', uid, 'trash', item.id));
    queueActivityLog(batch, uid, {
      action: 'tx_restored',
      personId: item.personId,
      personName: existingPerson?.name ?? item.personName,
      summary: item.note,
      amount: syntheticTx.amount,
      currency: existingPerson?.currency ?? item.currency,
      direction: item.direction,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function permanentlyDeleteTrashItem(uid: string, trashId: string): Promise<void> {
  const path = `users/${uid}/trash/${trashId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'trash', trashId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function emptyTrash(uid: string, items: TrashItem[]): Promise<void> {
  const path = `users/${uid}/trash`;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      const chunk = items.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.delete(doc(db, 'users', uid, 'trash', item.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearActivityLogs(uid: string, logs: ActivityLog[]): Promise<void> {
  const path = `users/${uid}/activityLogs`;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < logs.length; i += CHUNK_SIZE) {
      const chunk = logs.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const log of chunk) {
        batch.delete(doc(db, 'users', uid, 'activityLogs', log.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function settlePersonAccount(
  uid: string,
  person: Person,
  existingPersonTransactions: LoanTransaction[],
  lang: 'ar' | 'en' = 'ar',
): Promise<void> {
  const freshPersonTransactions = await fetchFreshPersonTransactions(
    uid,
    person.id,
    existingPersonTransactions,
  );
  const summary = computeLedgerSummary(freshPersonTransactions);
  if (summary.netBalance === 0) return;

  const direction: TransactionDirection = summary.netBalance > 0 ? 'received' : 'given';
  const amount = Math.abs(summary.netBalance);
  const note =
    lang === 'en'
      ? summary.netBalance > 0
        ? 'Full account settlement (remaining amount received)'
        : 'Full account settlement (remaining amount paid)'
      : summary.netBalance > 0
        ? 'تصفية الحساب بالكامل (استلام كامل المبلغ المتبقي)'
        : 'تصفية الحساب بالكامل (سداد كامل المبلغ المتبقي)';

  const txCol = collection(db, 'users', uid, 'transactions');
  const txRef = doc(txCol);
  const now = serverTimestamp();
  const occurredTimestamp = Timestamp.fromDate(new Date());
  const cleanAmount = roundMoney(Math.min(Math.max(amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));

  const syntheticTx: LoanTransaction = {
    id: txRef.id,
    ownerId: uid,
    personId: person.id,
    direction,
    amount: cleanAmount,
    note,
    category: 'settlement',
    paymentMethod: 'bank_transfer',
    occurredAt: occurredTimestamp,
    dueDate: '',
    createdAt: occurredTimestamp,
    updatedAt: occurredTimestamp,
  };
  const nextSummary = computeLedgerSummary([...freshPersonTransactions, syntheticTx]);

  try {
    const batch = writeBatch(db);
    batch.set(txRef, {
      ownerId: uid,
      personId: person.id,
      direction,
      amount: cleanAmount,
      note,
      category: 'settlement',
      paymentMethod: 'bank_transfer',
      occurredAt: occurredTimestamp,
      dueDate: '',
      createdAt: now,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', person.id), {
      netBalance: nextSummary.netBalance,
      totalGiven: nextSummary.totalGiven,
      totalReceived: nextSummary.totalReceived,
      transactionCount: nextSummary.transactionCount,
      lastActivityAt: nextSummary.lastActivityAt,
      dueDate: '',
      updatedAt: now,
    });
    queueActivityLog(batch, uid, {
      action: 'account_settled',
      personId: person.id,
      personName: person.name,
      summary: note,
      amount: cleanAmount,
      currency: person.currency,
      direction,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/people/${person.id}`);
  }
}

export interface OffsetAccountsInput {
  fromPersonId: string;
  toPersonId: string;
  amount: number;
  note: string;
  occurredAt: Date;
}

export async function offsetTwoAccounts(
  uid: string,
  input: OffsetAccountsInput,
  fromPerson: Person,
  fromExistingTransactions: LoanTransaction[],
  toPerson: Person,
  toExistingTransactions: LoanTransaction[],
  lang: 'ar' | 'en' = 'ar',
): Promise<void> {
  if (fromPerson.id === toPerson.id) {
    throw new Error('Cannot offset a person with themselves');
  }
  if (normalizeCurrencyCode(fromPerson.currency) !== normalizeCurrencyCode(toPerson.currency)) {
    throw new Error('Offset parties must share the same currency');
  }

  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const cleanUserNote = clampString(input.note, 250);
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);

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

  try {
    const [freshFromTxs, freshToTxs] = await Promise.all([
      fetchFreshPersonTransactions(uid, fromPerson.id, fromExistingTransactions),
      fetchFreshPersonTransactions(uid, toPerson.id, toExistingTransactions),
    ]);

    const txFromRef = doc(collection(db, 'users', uid, 'transactions'));
    const txToRef = doc(collection(db, 'users', uid, 'transactions'));
    const now = serverTimestamp();

    const syntheticFromTx: LoanTransaction = {
      id: txFromRef.id,
      ownerId: uid,
      personId: fromPerson.id,
      direction: 'received',
      amount: cleanAmount,
      note: fromNote,
      category: 'settlement',
      paymentMethod: 'other',
      occurredAt: occurredTimestamp,
      dueDate: '',
      createdAt: occurredTimestamp,
      updatedAt: occurredTimestamp,
    };

    const syntheticToTx: LoanTransaction = {
      id: txToRef.id,
      ownerId: uid,
      personId: toPerson.id,
      direction: 'given',
      amount: cleanAmount,
      note: toNote,
      category: 'settlement',
      paymentMethod: 'other',
      occurredAt: occurredTimestamp,
      dueDate: '',
      createdAt: occurredTimestamp,
      updatedAt: occurredTimestamp,
    };

    const fromSummary = computeLedgerSummary([...freshFromTxs, syntheticFromTx]);
    const toSummary = computeLedgerSummary([...freshToTxs, syntheticToTx]);

    const fromPersonUpdate: Record<string, unknown> = {
      netBalance: fromSummary.netBalance,
      totalGiven: fromSummary.totalGiven,
      totalReceived: fromSummary.totalReceived,
      transactionCount: fromSummary.transactionCount,
      lastActivityAt: fromSummary.lastActivityAt,
      updatedAt: now,
    };
    if (fromSummary.netBalance === 0) {
      fromPersonUpdate.dueDate = '';
    }

    const toPersonUpdate: Record<string, unknown> = {
      netBalance: toSummary.netBalance,
      totalGiven: toSummary.totalGiven,
      totalReceived: toSummary.totalReceived,
      transactionCount: toSummary.transactionCount,
      lastActivityAt: toSummary.lastActivityAt,
      updatedAt: now,
    };
    if (toSummary.netBalance === 0) {
      toPersonUpdate.dueDate = '';
    }

    const batch = writeBatch(db);
    batch.set(txFromRef, {
      ownerId: uid,
      personId: fromPerson.id,
      direction: 'received',
      amount: cleanAmount,
      note: fromNote,
      category: 'settlement',
      paymentMethod: 'other',
      occurredAt: occurredTimestamp,
      dueDate: '',
      createdAt: now,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', fromPerson.id), fromPersonUpdate);

    batch.set(txToRef, {
      ownerId: uid,
      personId: toPerson.id,
      direction: 'given',
      amount: cleanAmount,
      note: toNote,
      category: 'settlement',
      paymentMethod: 'other',
      occurredAt: occurredTimestamp,
      dueDate: '',
      createdAt: now,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', toPerson.id), toPersonUpdate);

    queueActivityLog(batch, uid, {
      action: 'account_offset',
      personId: fromPerson.id,
      personName: fromPerson.name,
      summary: fromNote,
      amount: cleanAmount,
      currency: fromPerson.currency,
      direction: 'received',
    });
    queueActivityLog(batch, uid, {
      action: 'account_offset',
      personId: toPerson.id,
      personName: toPerson.name,
      summary: toNote,
      amount: cleanAmount,
      currency: toPerson.currency,
      direction: 'given',
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/people`);
  }
}

export async function importBackupToCloud(
  uid: string,
  backup: LedgerBackupPayload,
): Promise<{ peopleCount: number; txCount: number; personIdMap: Record<string, string> }> {
  const path = `users/${uid}/people`;
  const CHUNK_SIZE = 150;

  try {
    for (const c of backup.customCurrencies) {
      await saveCustomCurrency(uid, {
        code: c.code,
        labelAr: c.labelAr,
        labelEn: c.labelEn,
        symbol: c.symbol,
      });
    }

    const txByOldPerson = new Map<string, typeof backup.transactions>();
    for (const tx of backup.transactions) {
      const list = txByOldPerson.get(tx.personId) ?? [];
      list.push(tx);
      txByOldPerson.set(tx.personId, list);
    }

    let importedPeople = 0;
    let importedTxs = 0;
    const personIdMap: Record<string, string> = {};

    for (const p of backup.people) {
      const personRef = doc(collection(db, 'users', uid, 'people'));
      personIdMap[p.id] = personRef.id;
      const pTxs = txByOldPerson.get(p.id) ?? [];
      const cleanName = clampString(p.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—';
      const cleanCurrency = normalizeCurrencyCode(p.currency);

      const syntheticTxs: LoanTransaction[] = pTxs.map((tx, idx) => {
        const occ = Timestamp.fromMillis(tx.occurredAtMs || Date.now());
        return {
          id: `imp_${idx}`,
          ownerId: uid,
          personId: personRef.id,
          direction: tx.direction,
          amount: roundMoney(Math.min(Math.max(tx.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT)),
          note: clampString(tx.note, BLUEPRINT_LIMITS.NOTES_MAX),
          category: tx.category,
          paymentMethod: tx.paymentMethod === 'mada' ? 'debit_card' : tx.paymentMethod,
          occurredAt: occ,
          dueDate: clampString(tx.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
          createdAt: occ,
          updatedAt: occ,
        };
      });

      const summary = computeLedgerSummary(syntheticTxs);
      const lastActivity =
        pTxs.length > 0
          ? summary.lastActivityAt
          : Timestamp.fromMillis(p.lastActivityAtMs || Date.now());
      const resolvedDue =
        summary.netBalance === 0
          ? ''
          : clampString(p.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX) || resolveLatestDueDate(syntheticTxs);
      const now = serverTimestamp();

      if (syntheticTxs.length === 0) {
        const batch = writeBatch(db);
        batch.set(personRef, {
          ownerId: uid,
          name: cleanName,
          phone: clampString(p.phone, BLUEPRINT_LIMITS.PHONE_MAX),
          relation: clampString(p.relation || 'other', BLUEPRINT_LIMITS.RELATION_MAX),
          notes: clampString(p.notes, BLUEPRINT_LIMITS.NOTES_MAX),
          currency: cleanCurrency,
          dueDate: resolvedDue,
          netBalance: 0,
          totalGiven: 0,
          totalReceived: 0,
          transactionCount: 0,
          isArchived: Boolean(p.isArchived),
          lastActivityAt: lastActivity,
          createdAt: now,
          updatedAt: now,
        });
        queueActivityLog(batch, uid, {
          action: 'person_created',
          personId: personRef.id,
          personName: cleanName,
          summary: cleanCurrency,
          amount: 0,
          currency: cleanCurrency,
          direction: 'none',
        });
        await batch.commit();
        importedPeople += 1;
        continue;
      }

      for (let i = 0; i < syntheticTxs.length; i += CHUNK_SIZE) {
        const chunk = syntheticTxs.slice(i, i + CHUNK_SIZE);
        const isFirst = i === 0;
        const isLast = i + CHUNK_SIZE >= syntheticTxs.length;
        const batch = writeBatch(db);

        if (isFirst) {
          batch.set(personRef, {
            ownerId: uid,
            name: cleanName,
            phone: clampString(p.phone, BLUEPRINT_LIMITS.PHONE_MAX),
            relation: clampString(p.relation || 'other', BLUEPRINT_LIMITS.RELATION_MAX),
            notes: clampString(p.notes, BLUEPRINT_LIMITS.NOTES_MAX),
            currency: cleanCurrency,
            dueDate: resolvedDue,
            netBalance: summary.netBalance,
            totalGiven: summary.totalGiven,
            totalReceived: summary.totalReceived,
            transactionCount: summary.transactionCount,
            isArchived: Boolean(p.isArchived),
            lastActivityAt: lastActivity,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          batch.update(personRef, { updatedAt: now });
        }

        for (const tx of chunk) {
          const txRef = doc(collection(db, 'users', uid, 'transactions'));
          batch.set(txRef, {
            ownerId: uid,
            personId: personRef.id,
            direction: tx.direction,
            amount: tx.amount,
            note: tx.note,
            category: tx.category,
            paymentMethod: tx.paymentMethod,
            occurredAt: tx.occurredAt,
            dueDate: tx.dueDate,
            createdAt: now,
            updatedAt: now,
          });
          importedTxs += 1;
        }

        if (isLast) {
          queueActivityLog(batch, uid, {
            action: 'person_created',
            personId: personRef.id,
            personName: cleanName,
            summary: `${syntheticTxs.length} · ${cleanCurrency}`,
            amount: Math.abs(summary.netBalance),
            currency: cleanCurrency,
            direction: 'none',
          });
        }

        await batch.commit();
      }
      importedPeople += 1;
    }

    return { peopleCount: importedPeople, txCount: importedTxs, personIdMap };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function migrateLocalStoreToCloud(
  uid: string,
  localState: LocalLedgerState,
  existingCustomCurrencies: CustomCurrencyRecord[],
  shouldSetDefaultCurrency: boolean,
): Promise<{ peopleCount: number; txCount: number }> {
  const path = `users/${uid}`;
  try {
    if (
      shouldSetDefaultCurrency &&
      localState.defaultCurrency &&
      BLUEPRINT_LIMITS.CURRENCY_REGEX.test(normalizeCurrencyCode(localState.defaultCurrency))
    ) {
      await updateDefaultCurrency(uid, localState.defaultCurrency);
    }

    const existingCodes = new Set(existingCustomCurrencies.map((c) => c.code.toUpperCase()));
    const customToSave = localState.customCurrencies.filter(
      (c) => !existingCodes.has(c.code.toUpperCase()),
    );

    const payload: LedgerBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      defaultCurrency: localState.defaultCurrency,
      customCurrencies: customToSave.map((c) => ({
        code: c.code,
        labelAr: c.labelAr,
        labelEn: c.labelEn,
        symbol: c.symbol,
      })),
      people: localState.people.map((p) => ({
        id: p.id,
        name: p.name,
        phone: p.phone,
        relation: p.relation,
        notes: p.notes,
        currency: p.currency,
        dueDate: p.dueDate,
        isArchived: p.isArchived,
        lastActivityAtMs: p.lastActivityAt?.toMillis?.() ?? Date.now(),
      })),
      transactions: localState.transactions.map((tx) => ({
        personId: tx.personId,
        direction: tx.direction,
        amount: tx.amount,
        note: tx.note,
        category: tx.category,
        paymentMethod: tx.paymentMethod === 'mada' ? 'debit_card' : tx.paymentMethod,
        occurredAtMs: tx.occurredAt?.toMillis?.() ?? Date.now(),
        dueDate: tx.dueDate,
      })),
    };

    const result = await importBackupToCloud(uid, payload);

    // Also migrate any trash items cleanly in batches
    if (localState.trash.length > 0) {
      const CHUNK_SIZE = 200;
      const sanitizeId = (raw: string, fallback: string) => {
        const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, BLUEPRINT_LIMITS.ID_MAX);
        return cleaned || fallback;
      };
      const groupIdMap = new Map<string, string>();
      for (let i = 0; i < localState.trash.length; i += CHUNK_SIZE) {
        const chunk = localState.trash.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        const now = serverTimestamp();
        for (const item of chunk) {
          const tRef = doc(collection(db, 'users', uid, 'trash'));
          const mappedGroup =
            groupIdMap.get(item.batchGroupId) ??
            sanitizeId(item.batchGroupId, tRef.id);
          groupIdMap.set(item.batchGroupId, mappedGroup);
          const mappedPersonId =
            result.personIdMap[item.personId] ?? sanitizeId(item.personId, tRef.id);
          batch.set(tRef, {
            ownerId: uid,
            itemType: item.itemType,
            originalId: sanitizeId(item.originalId, tRef.id),
            batchGroupId: mappedGroup,
            personId: mappedPersonId,
            personName: clampString(item.personName || '—', BLUEPRINT_LIMITS.PERSON_NAME_MAX) || '—',
            currency: normalizeCurrencyCode(item.currency),
            direction: item.direction,
            amount: roundMoney(Math.max(0, Math.min(item.amount, BLUEPRINT_LIMITS.MAX_AMOUNT))),
            note: clampString(item.note, BLUEPRINT_LIMITS.NOTES_MAX),
            category: item.category,
            paymentMethod: item.paymentMethod === 'mada' ? 'debit_card' : item.paymentMethod,
            occurredAt: item.occurredAt ?? Timestamp.now(),
            dueDate: clampString(item.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
            phone: clampString(item.phone, BLUEPRINT_LIMITS.PHONE_MAX),
            relation: clampString(item.relation, BLUEPRINT_LIMITS.RELATION_MAX),
            personNotes: clampString(item.personNotes, BLUEPRINT_LIMITS.NOTES_MAX),
            isArchived: Boolean(item.isArchived),
            deletedAt: now,
          });
        }
        await batch.commit();
      }
    }

    return { peopleCount: result.peopleCount, txCount: result.txCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function deleteSubcollectionOwnedByUser(
  uid: string,
  subcollectionName: 'customCurrencies' | 'trash' | 'activityLogs' | 'people' | 'transactions',
): Promise<void> {
  const CHUNK_SIZE = 350;
  while (true) {
    const q = query(
      collection(db, 'users', uid, subcollectionName),
      where('ownerId', '==', uid),
      limit(CHUNK_SIZE),
    );
    const snap = await getDocs(q);
    if (snap.empty) break;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
    if (snap.size < CHUNK_SIZE) break;
  }
}

export async function deleteUserAccountAndAllData(user: User): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}`;

  // Firebase Auth requires a recent sign-in (~5 min) to delete an account.
  // Re-authenticate proactively if stale so cancelling the popup leaves cloud records intact.
  const lastSignInMs = user.metadata.lastSignInTime
    ? Date.parse(user.metadata.lastSignInTime)
    : 0;
  if (!lastSignInMs || Number.isNaN(lastSignInMs) || Date.now() - lastSignInMs > 4 * 60 * 1000) {
    await reauthenticateWithPopup(user, googleProvider);
  }

  try {
    await deleteSubcollectionOwnedByUser(uid, 'customCurrencies');
    await deleteSubcollectionOwnedByUser(uid, 'trash');
    await deleteSubcollectionOwnedByUser(uid, 'activityLogs');
    // Delete people BEFORE transactions so !existsAfter(.../people/{personId}) holds in rules.
    await deleteSubcollectionOwnedByUser(uid, 'people');
    await deleteSubcollectionOwnedByUser(uid, 'transactions');

    const profileRef = doc(db, 'users', uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      const batch = writeBatch(db);
      batch.delete(profileRef);
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  try {
    await deleteUser(user);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      await deleteUser(user);
      return;
    }
    throw err;
  }
}
