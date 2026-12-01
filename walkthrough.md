# Security Summary

This review audited the full `firestore.rules` policy across all 20 collections and subcollections of **Prozhalinx (`prozhalinx.ir`)**, together with the Express verification backend (`server.ts`) and package dependencies (`bun audit`). All verified security gaps were fixed in code, validated cleanly with `npx eslint firestore.rules`, and deployed live to Firestore.

## Issues Resolved

| Area | Issue Found | Fix Applied | Status |
| :--- | :--- | :--- | :--- |
| `/users/{userId}` creation | A newly signed-up user could write arbitrary starting `walletBalance`, `escrowBalance`, `completedProjects`, `rating`, or `identityStatus: 'verified'` on initial profile creation, or spoof another email address. | Locked non-admin `create` to zero starting balances (`walletBalance == 0`, `escrowBalance == 0`, `completedProjects == 0`), default `rating == 5`, `identityStatus == 'unverified'`, no pre-populated KYC metadata, and matching `request.auth.token.email`. | Fixed & Deployed |
| `/users/{userId}` updates | Owner profile edits and wallet/escrow balance updates shared a single allowlist, with no cap on balance increments or `completedProjects` jumps. | Split owner updates into isolated tiers: **Tier 1A** (non-financial profile fields only), **Tier 1B** (bounded wallet/escrow transitions with single-deposit cap ≤ 500M Toman and `completedProjects` monotonic `+1` check), and **Tier 2** (atomic Shahkar audit record verification). | Fixed & Deployed |
| `/publicProfiles/{userId}` creation & updates | `allow create` checked `incoming().uid == request.auth.uid` without verifying the document ID (`userId`) matched the caller, allowing a user to overwrite another user's uninitialized public profile slot. `completedProjects` was also unbounded on update. | Enforced `isOwner(userId)` plus zeroed initial counters (`completedProjects == 0`, `rating == 5`, `identityStatus == 'unverified'`) on non-admin `create`, and monotonic `+1` `completedProjects` bounds on owner `update`. | Fixed & Deployed |
| `/shopOrders/{orderId}` & `/shopPackages/{packageId}` | Sellers could purchase their own packages or inflate `ordersCount`; order creation did not verify that the package was published or that `amount` matched the selected tier price (`basicPrice` / `standardPrice` / `premiumPrice`). | Blocked self-purchase (`buyerId != sellerId`) and seller self-increment on `ordersCount`, enforced `isPublished == true`, and verified exact tier-to-price parity against `/shopPackages/{packageId}`. | Fixed & Deployed |
| `/escrowContracts/{escrowId}` creation | Escrow creation checked only `existsAfter` on the referenced project or shop order without verifying payer/payee alignment or order amount parity, and allowed `payerId == payeeId`. | Blocked self-escrow (`payerId != payeeId`) and enforced `getAfter` ownership and payee checks for both `project` (`clientId`, `selectedFreelancerId`) and `shop_order` (`buyerId`, `sellerId`, `amount`). | Fixed & Deployed |
| `/projects/{projectId}` assignment | A project owner could assign `selectedFreelancerId` to their own UID to self-complete projects. | Added `incoming().selectedFreelancerId != existing().clientId` on project award transitions. | Fixed & Deployed |
| `/adCampaigns/{adId}` & `/mondayDeals/{dealId}` | Campaign owners could inflate their own ad `clicksCount`; sellers could delete a Monday Market deal even after buyers had claimed slots; delete rules on Phase 2 collections checked `isSignedIn()` rather than `isVerifiedUser()`. | Blocked owners from incrementing their own ad clicks (`existing().ownerId != request.auth.uid`), prevented non-admin sellers from deleting claimed Monday deals (`claimedCount == 0`), and required `isVerifiedUser()` on all `delete` rules (`resumes`, `personalityResults`, `mondayDeals`, `adCampaigns`). | Fixed & Deployed |
| Stored URLs & timestamps | `portfolioUrl`, `companyWebsite`, `coverImage` (`shopPackages`, `articles`, `savedItems`), and `resumes.portfolioLinks` checked string length only, allowing unsafe URI schemes; `personalityResults.completedAt` could be backdated on update; `interviewRooms.notes` was not locked empty on create. | Added `isSafeOptionalWebUrl` (`https?://`), `isSafeOptionalImageUrl` (`https://` or relative `/...`), `https://` validation on `portfolioLinks`, timestamp guard (`completedAt == request.time || completedAt == existing().completedAt`), and `notes == ''` on interview room creation. | Fixed & Deployed |
| Admin console read parity | `allow list` on `/shopPackages/{packageId}` and `/reviews/{reviewId}` omitted `|| isAdmin()`, causing admin database inspection queries to fail if any unpublished package or non-public review existed. | Added `|| isAdmin()` to `allow list` on both `/shopPackages` and `/reviews`. | Fixed & Deployed |
| Server token verification (`server.ts`) | `verifyFirebaseIdToken` skipped `aud` and `iss` validation if `firebaseProjectId` failed to load at startup. | Changed `verifyFirebaseIdToken` to fail closed (`return null`) whenever `firebaseProjectId` is missing. | Fixed |
| Client-side financial & KYC trust boundary | Wallet deposits, escrow balance updates, and Shahkar status sync currently commit from the verified client because the Starter preview environment does not use Admin SDK service accounts. | Hardened client-side invariants and atomic cross-document checks for preview safety. **Production follow-up:** move wallet top-ups (payment gateway callbacks) and Shahkar KYC profile writes to a trusted backend using Admin SDK before handling real funds. | Needs Follow-Up (Before Commercial Launch) |

## Safeguards Verified

| Safeguard | Verified Protection |
| :--- | :--- |
| Global Default Deny | `match /{document=**} { allow read, write: if false; }` locks every unmatched path. |
| PII & Financial Data Isolation | `/users/{userId}`, `/users/{userId}/savedItems`, `/users/{userId}/identityVerifications`, `/walletTransactions`, `/escrowContracts`, `/shopOrders`, `/projectThreads`, `/interviewRooms`, and `/consultationRequests` restrict reads strictly to owners/participants and the verified admin (`selki.ir@gmail.com`). |
| Immutable Audit Ledgers | `walletTransactions`, `identityVerifications`, `projectThreads/*/messages`, and `reviews` block all client updates and deletes (`allow update: if false; allow delete: if false;`, except admin moderation delete on `reviews`). |
| Verified Two-Way Reviews | Deterministic review IDs (`rev_project_*`, `rev_employer_project_*`, `rev_shop_order_*`) enforce one review per completed transaction and verify completion + participant match on the parent project or shop order. |
| Backend Shahkar Proxy (`server.ts`) | Verifies RS256 Firebase ID tokens against Google public X.509 certificates with `aud`/`iss`/`exp`/`iat` checks, enforces per-UID rate limiting (15 requests / 10 min), masks mobile/national ID, hashes national ID with HMAC-SHA256, and blocks private/loopback URLs for external proxy requests. |
| Dependency Audit (`bun audit`) | Checked installed packages: 0 direct app package vulnerabilities; 1 transitive advisory in `@grpc/grpc-js@1.9.16` (pulled in by `firebase` SDK, used only for Node gRPC paths and not exposed by this browser/Express REST app). |

---

## PoC Verification

Each fix was traced end-to-end against the deployed `firestore.rules` predicates and `server.ts` logic:

1. **Initial Account Balance & KYC Spoofing (`/users/{uid}` `create`)**:
   - *Attempt*: A newly authenticated user calls `setDoc(doc(db, 'users', uid), { ..., walletBalance: 500000000, identityStatus: 'verified' })`.
   - *Result*: **Blocked** by `incoming().walletBalance == 0` and `incoming().identityStatus == 'unverified'` on `match /users/{userId} -> allow create`.
2. **Public Profile Slot Hijacking (`/publicProfiles/{victimUid}` `create`)**:
   - *Attempt*: User A attempts `setDoc(doc(db, 'publicProfiles', victimUid), { uid: userA.uid, ... })`.
   - *Result*: **Blocked** by `isOwner(userId)` requiring path parameter `userId == request.auth.uid` for non-admin creators.
3. **Shop Package Price Tampering & Self-Purchase (`/shopOrders/{orderId}` `create`)**:
   - *Attempt*: Buyer submits a `premium` tier order with `amount: 100000` when `pkg.premiumPrice == 15000000`, or Seller attempts to order their own package.
   - *Result*: **Blocked** by `incoming().buyerId != incoming().sellerId` and the exact tier-price check against `get(.../shopPackages/$(incoming().packageId)).data.premiumPrice`.
4. **Rogue Escrow Contract Creation (`/escrowContracts/{escrowId}` `create`)**:
   - *Attempt*: User creates an escrow document referencing another user's project or mismatched payee/amount.
   - *Result*: **Blocked** by `incoming().payerId != incoming().payeeId` and `getAfter` validation matching `clientId`/`selectedFreelancerId` (for projects) and `buyerId`/`sellerId`/`amount` (for shop orders).
5. **Unsafe Link Injection (`portfolioUrl`, `coverImage`, `resumes.portfolioLinks`)**:
   - *Attempt*: User writes `portfolioUrl: "javascript:alert(1)"` directly to Firestore bypassing client UI validation.
   - *Result*: **Blocked** by `isSafeOptionalWebUrl` (`^https?://.*`), `isSafeOptionalImageUrl` (`^https://.*` or `^/.*`), and `^https://.*` regex rules.
6. **Self-Inflation of Ad Clicks & Package Orders**:
   - *Attempt*: Ad owner runs a transaction incrementing `clicksCount` on their own active campaign, or seller increments `ordersCount` on their own package.
   - *Result*: **Blocked** by `existing().ownerId != request.auth.uid` (on `adCampaigns`) and `existing().sellerId != request.auth.uid` (on `shopPackages`).
7. **Admin Database Console Parity (`/shopPackages` & `/reviews` `list`)**:
   - *Attempt*: Admin (`selki.ir@gmail.com` with `email_verified == true`) runs `getDocs(collection(db, 'shopPackages'))` and `getDocs(collection(db, 'reviews'))` in `SuperAdminConsole`.
   - *Result*: **Allowed** cleanly by `|| isAdmin()` while anonymous/regular users remain restricted to `isPublished == true` / `isPublic == true`.
8. **Fail-Closed Token Verification (`server.ts`)**:
   - *Attempt*: Request sent to `/api/kyc/shahkar/verify` if `firebaseProjectId` is unset or token `aud`/`iss` does not match project ID.
   - *Result*: **Rejected** with HTTP `401 Unauthorized` because `verifyFirebaseIdToken` immediately returns `null` when `!firebaseProjectId`.
