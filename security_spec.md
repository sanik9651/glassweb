# GlassWeb Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` holds private account metadata (`email`, `photoURL`) and is strictly readable/writable ONLY by `request.auth.uid == userId`. Listing `/users` is strictly denied.
2. **Ownership Integrity**: Every document in `/projects/{projectId}`, `/userAssets/{assetId}`, and `/publishedGames/{gameId}` MUST store `ownerId == request.auth.uid` on creation, and `ownerId` + `createdAt` are strictly immutable on update.
3. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **No Shadow Fields & Strict Sizing**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update, plus `.size()` limits on all strings and arrays and `isValidId()` on single-document path IDs.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.
6. **Rule-Enforced Queries**: `allow list` on `/projects` and `/userAssets` requires `resource.data.ownerId == request.auth.uid`; `allow list` on `/publishedGames` requires `resource.data.published == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User PII Read**: Authenticated user B reads `/users/userA`.
2. **Users Collection Scrape**: Authenticated user lists `/users`.
3. **Shadow Field Injection on Profile**: User A creates `/users/userA` with extra ghost key `isAdmin: true`.
4. **Identity Spoofing on Project Create**: User A creates `/projects/proj1` with `ownerId: "userB"`.
5. **Owner Transfer on Project Update**: User A updates `/projects/proj1` changing `ownerId` to `"userB"`.
6. **Immortal Timestamp Tampering**: User A updates `/projects/proj1` changing `createdAt`.
7. **Client Forged Timestamp**: User A creates `/projects/proj1` with arbitrary `createdAt` instead of `serverTimestamp()`.
8. **ID Poisoning**: User A writes `/projects/../../bad$id` or a 200-character ID.
9. **Unverified Email Write**: User with `email_verified: false` tries to create `/userAssets/asset1`.
10. **Oversized Pixel Payload (Denial of Wallet)**: User A writes `/userAssets/asset1` with `pixels.size() > 40000` or `width: 500`.
11. **Like Inflation Attack**: User B updates `/publishedGames/game1` setting `likes` to `999999` (delta > 1) or modifying `title`.
12. **Cross-User Project Listing**: User B queries `/projects` without `where("ownerId", "==", userB.uid)`.
