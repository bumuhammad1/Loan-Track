# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every `/users/{userId}` document and subcollection (`/people/{personId}`, `/transactions/{transactionId}`, `/customCurrencies/{currencyId}`, `/trash/{trashId}`, `/activityLogs/{logId}`) can only be read or mutated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **PII Protection**: User profile records containing `email` and `displayName` cannot be listed (`allow list: if false`) and can only be fetched (`get`) by the owner.
3. **Referential & Ledger Atomicity**: A `LoanTransaction` cannot exist without an active `Person` document in `/users/{userId}/people/{personId}`. Creating, updating, or deleting a transaction must atomically update the parent `Person`'s `updatedAt` timestamp (`getAfter`) or delete the parent `Person` in the same batch.
4. **Strict Schema & Currency Integrity**: Every `create` and `update` must pass `isValidUserProfile`, `isValidCustomCurrency`, `isValidPerson`, `isValidLoanTransaction`, `isValidTrashItem`, or `isValidActivityLog` checking `hasAll`, `hasOnly`, data types, string lengths, uppercase currency format (`^[A-Z0-9]{2,10}$`), positive amounts, payment method enum (`cash`, `bank_transfer`, `debit_card`, `digital_wallet`, legacy `mada`, `other`), and server timestamps (`request.time`). Once a `Person` has transactions (`transactionCount > 0`), its `currency` becomes immutable.
5. **Immutability**: `uid`, `ownerId`, `personId` (on transactions), and `createdAt` cannot be modified after document creation; `trash` and `activityLogs` snapshots cannot be mutated (`allow update: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` on `/users/userA/people/p1` -> `PERMISSION_DENIED`.
2. **Blanket User Listing**: User A attempts `list` on `/users` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoof**: Request with `email_verified: false` attempts `create` on `/users/userA/people/p1` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Payload on `Person` creation includes extra field `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` rejection).
5. **OwnerId Spoofing**: User A creates `Person`, `TrashItem`, or `ActivityLog` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating a document with a 500-char or symbol-injected `personId: "../admin"` -> `PERMISSION_DENIED` (`isValidId` regex/length guard).
7. **Negative or Zero Amount**: Creating `LoanTransaction` with `amount: -100` or `amount: 0` -> `PERMISSION_DENIED`.
8. **Oversized Note Exhaustion**: Creating `LoanTransaction` or `TrashItem` with `note` > 500 chars -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `Person` or `TrashItem` with backdated timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `createdAt`, `ownerId`, or attempting `update` on `trash`/`activityLogs` -> `PERMISSION_DENIED`.
11. **Orphaned Transaction**: Creating `LoanTransaction` referencing a non-existent `personId` -> `PERMISSION_DENIED`.
12. **Unsynchronized Ledger Write**: Creating `LoanTransaction` without updating parent `Person.updatedAt` in the same atomic batch -> `PERMISSION_DENIED`.
