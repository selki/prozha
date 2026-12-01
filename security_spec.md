# Security Specification & Payload-First TDD (`prozhalinx.ir`)

## 1. Core Data Invariants
1. **PII Isolation**: `/users/{userId}` holds private `email` and `walletBalance`. No non-owner user may read or list `/users/{userId}`. Public freelancer info lives strictly in `/publicProfiles/{userId}` with zero PII.
2. **Master Gate Relational Sync**: Every proposal at `/projects/{projectId}/proposals/{proposalId}` MUST verify via `get()` that the parent project exists, `clientId` matches the parent project's `clientId`, and the parent project is `open`.
3. **Identity Integrity**: On `create`, `clientId`, `freelancerId`, `sellerId`, `buyerId`, `payerId`, and `userId` MUST strictly match `request.auth.uid` (except verified admin seeding curated showcase records).
4. **Terminal State Locking**: Once a `Project` reaches `completed` or `cancelled`, a `ShopOrder` reaches `completed`, or an `EscrowContract` reaches `released`/`refunded`, non-admin updates are permanently blocked.
5. **Immutable Financial Ledger**: `/walletTransactions/{txId}` is append-only (`allow update, delete: if false;`) and enforces server timestamp `request.time`.
6. **Temporal & Volumetric Integrity**: Every `createdAt` on create and `updatedAt` on write MUST equal `request.time`. Every string has strict `.size()` bounds; every array has `.size() <= 10` and element type guard.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return `PERMISSION_DENIED`)
1. **PII Leak Attempt**: Authenticated non-owner reads `/users/otherUserUid` -> DENIED.
2. **Shadow Field Injection**: Client updates `/projects/{id}` with extra field `{ "isVerified": true }` -> DENIED by `affectedKeys().hasOnly(...)` and `isValidProject()`.
3. **Identity Spoofing on Create**: User creates `/shopPackages/{id}` with `sellerId: "victimUid"` -> DENIED.
4. **Orphan Proposal Creation**: Freelancer submits proposal under non-existent `/projects/fakeId/proposals/p1` -> DENIED by Master Gate `exists()`/`get()`.
5. **Self-Bidding Fraud**: Client attempts to submit a proposal on their own project -> DENIED.
6. **State Shortcutting on Escrow**: Freelancer tries to change `escrowContracts/{id}.status` directly from `funded` to `released` -> DENIED (only `payerId` can release, and only from `delivered` or `funded`).
7. **Terminal State Tampering**: User attempts to revert a `completed` project back to `open` -> DENIED.
8. **ID Poisoning**: Attacker writes document with 200-char malicious ID `/projects/aaa...aaa` -> DENIED by `isValidId()`.
9. **Timestamp Forgery**: User submits backdated `createdAt` instead of `serverTimestamp()` -> DENIED by `incoming().createdAt == request.time`.
10. **Ledger Tampering**: User tries to `update` or `delete` a `/walletTransactions/{txId}` entry -> DENIED.
11. **Unbounded Array / Resource Exhaustion**: User creates project with 50 skills or 50KB description -> DENIED by `.size()` guards.
12. **Unverified Admin Email Spoofing**: Token with `email == "selki.ir@gmail.com"` and `email_verified == false` attempts admin action -> DENIED by `request.auth.token.email_verified == true`.
