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
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type CurrencyCode,
  type LoanTransaction,
  type PaymentMethod,
  type Person,
  type TransactionCategory,
  type TransactionDirection,
  type UserProfile,
} from '../types/ledger';
import { fromCents, roundMoney, toCents } from '../utils/formatters';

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

function resolveLatestDueDate(transactions: LoanTransaction[]): string {
  const withDue = transactions
    .filter((tx) => tx.dueDate && tx.dueDate.trim().length > 0)
    .sort((a, b) => (b.occurredAt?.toMillis?.() ?? 0) - (a.occurredAt?.toMillis?.() ?? 0));
  return withDue[0]?.dueDate?.trim() ?? '';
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
      defaultCurrency: 'USD' as CurrencyCode,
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
      defaultCurrency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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

  const payload = {
    ownerId: uid,
    name: clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX),
    phone: clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    relation: clampString(input.relation, BLUEPRINT_LIMITS.RELATION_MAX),
    notes: clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
    currency: input.currency,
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
    await setDoc(personRef, payload);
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
  try {
    await updateDoc(doc(db, 'users', uid, 'people', personId), {
      name: clampString(input.name, BLUEPRINT_LIMITS.PERSON_NAME_MAX),
      phone: clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      relation: clampString(input.relation, BLUEPRINT_LIMITS.RELATION_MAX),
      notes: clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      currency: input.currency,
      dueDate: clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX),
      isArchived: Boolean(input.isArchived),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePersonAndTransactions(
  uid: string,
  personId: string,
  personTransactions: LoanTransaction[],
): Promise<void> {
  const path = `users/${uid}/people/${personId}`;
  const personRef = doc(db, 'users', uid, 'people', personId);
  const CHUNK_SIZE = 400;

  try {
    const freshTxs = await fetchFreshPersonTransactions(uid, personId, personTransactions);
    if (freshTxs.length === 0) {
      const batch = writeBatch(db);
      batch.delete(personRef);
      await batch.commit();
      return;
    }

    for (let i = 0; i < freshTxs.length; i += CHUNK_SIZE) {
      const chunk = freshTxs.slice(i, i + CHUNK_SIZE);
      const isLastChunk = i + CHUNK_SIZE >= freshTxs.length;
      const batch = writeBatch(db);

      for (const tx of chunk) {
        batch.delete(doc(db, 'users', uid, 'transactions', tx.id));
      }

      if (isLastChunk) {
        batch.delete(personRef);
      } else {
        batch.update(personRef, { updatedAt: serverTimestamp() });
      }
      await batch.commit();
    }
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
  existingPersonTransactions: LoanTransaction[],
): Promise<string> {
  const txCol = collection(db, 'users', uid, 'transactions');
  const txRef = doc(txCol);
  const path = `users/${uid}/transactions/${txRef.id}`;
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);

  try {
    const freshPersonTransactions = await fetchFreshPersonTransactions(
      uid,
      input.personId,
      existingPersonTransactions,
    );

    const now = serverTimestamp();
    const syntheticTx: LoanTransaction = {
      id: txRef.id,
      ownerId: uid,
      personId: input.personId,
      direction: input.direction,
      amount: cleanAmount,
      note: clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX),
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
      note: syntheticTx.note,
      category: input.category,
      paymentMethod: input.paymentMethod,
      occurredAt: occurredTimestamp,
      dueDate: cleanDueDate,
      createdAt: now,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid, 'people', input.personId), personUpdate);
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
  existingPersonTransactions: LoanTransaction[],
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  const cleanAmount = roundMoney(Math.min(Math.max(input.amount, 0.01), BLUEPRINT_LIMITS.MAX_AMOUNT));
  const occurredTimestamp = Timestamp.fromDate(input.occurredAt);
  const cleanDueDate = clampString(input.dueDate, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const cleanNote = clampString(input.note, BLUEPRINT_LIMITS.NOTES_MAX);

  try {
    const freshPersonTransactions = await fetchFreshPersonTransactions(
      uid,
      input.personId,
      existingPersonTransactions,
    );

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
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(
  uid: string,
  tx: LoanTransaction,
  existingPersonTransactions: LoanTransaction[],
): Promise<void> {
  const path = `users/${uid}/transactions/${tx.id}`;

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
    batch.delete(doc(db, 'users', uid, 'transactions', tx.id));
    batch.update(doc(db, 'users', uid, 'people', tx.personId), personUpdate);
    await batch.commit();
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
        : 'تصفية الحساب بالكامل (سداد كامل المبلغ المتبقي له)';

  await addTransaction(
    uid,
    {
      personId: person.id,
      direction,
      amount,
      note,
      category: 'settlement',
      paymentMethod: 'bank_transfer',
      occurredAt: new Date(),
      dueDate: '',
    },
    freshPersonTransactions,
  );
}
