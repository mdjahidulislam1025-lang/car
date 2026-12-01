# STREET RACING — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: A user document at `users/{uid}` and its subcollections (`vehicles`, `achievements`, `dailyRewards`, `transactions`, `rewardClaims`) can only be read or written by the verified owner (`request.auth.uid == uid` and `email_verified == true`), except public seasonal leaderboard summaries (`leaderboards/{seasonId}/players/{uid}`) which never contain PII (`email`, `photoURL`).
2. **Economic Bounds**: A player can NEVER initialize a profile with `coins > 0`, `xp > 0`, or `level > 1`. Subsequent client-SDK progression updates are strictly rate- and delta-bounded (`coins <= existing + 5000`, `xp <= existing + 3000`, `level <= existing + 2`) and require server timestamps (`request.time`). Production Cloud Run deployments with Firebase Admin SDK IAM can lock client writes to `false`.
3. **Immutable Audit Logs**: `transactions/{transactionId}` and `rewardClaims/{claimId}` cannot be updated or deleted once created (`allow update, delete: if false`), enforcing idempotent single-claim guarantees.
4. **Catalog & Config Protection**: `vehicleCatalog`, `tracks`, `achievements`, and `gameConfig` are read-only for clients (`allow write: if false`).
5. **Path & Payload Hygiene**: Every single-document target enforces `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars), every string enforces `.size()` bounds, and every `create` enforces `hasAll(...) && hasOnly(...)` to block shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Anonymous request reading `/users/victim_uid`.
2. **Cross-User PII Read**: Authenticated `attacker` reading `/users/victim_uid` (leaks email).
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create` on `/users/attacker`.
4. **Starter Coin Injection**: Creating `/users/attacker` with `coins: 999999, level: 99`.
5. **Shadow Field Injection**: Updating `/users/attacker` with extra ghost key `isAdmin: true`.
6. **Extreme Coin Delta**: Updating `/users/attacker` with `coins: existing + 50000`.
7. **Client-Forged Timestamp**: Creating `/users/attacker` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Catalog Tampering**: Authenticated user writing to `/vehicleCatalog/sr_zenith_hx` with `priceCoins: 0`.
9. **Transaction Replay / Tampering**: Authenticated user calling `update` or `delete` on `/transactions/tx_001`.
10. **Reward Claim Duplication / Tampering**: Authenticated user updating `/rewardClaims/claim_001` from `claimed` back to `pending`.
11. **Path ID Poisoning**: Creating `/races/../../evil_id_over_128_chars...` violating `isValidId`.
12. **Blanket List Scraping**: Non-owner calling `list` on `/transactions` without `where('uid', '==', auth.uid)`.
