# Security Specification & Threat Model for Basal Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`entries`, `hydration`, `customFoods`, `progressLogs`) belongs exclusively to `userId` (`request.auth.uid == userId`) with a verified email (`request.auth.token.email_verified == true`).
2. **No Cross-User Listing or PII Leakage**: Top-level `/users` listing is denied. Single-document `get` on `/users/{userId}` requires owner match.
3. **Master Gate on Subcollections**: Every subcollection write (`entries`, `hydration`, `customFoods`, `progressLogs`) checks that the parent `/users/{userId}` document exists.
4. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be altered after creation. `createdAt` and `updatedAt` must equal `request.time` via `serverTimestamp()`.
5. **Bounded Types & Strict Keys**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)`, numeric range bounds, and string `.size()` limits to prevent shadow fields and oversized payloads.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Write**: Creating `/users/u1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Read**: User `u2` calling `get(/users/u1)` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoof**: User `u1` with `email_verified: false` creating `/users/u1` -> `PERMISSION_DENIED`.
4. **UID Spoofing on Create**: User `u1` creating `/users/u1/entries/e1` with `uid: "u2"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User `u1` creating `/users/u1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Immutable `createdAt` Tampering**: User `u1` updating `/users/u1` changing `createdAt` -> `PERMISSION_DENIED`.
7. **Client-Forged Timestamp**: User `u1` creating `/users/u1/entries/e1` with past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Oversized Document ID**: Creating `/users/u1/entries/<200 chars>` -> `PERMISSION_DENIED`.
9. **Invalid Meal Enum**: Creating `/users/u1/entries/e1` with `meal: "midnight_feast"` -> `PERMISSION_DENIED`.
10. **Negative Energy Poisoning**: Creating `/users/u1/entries/e1` with `kj: -500` -> `PERMISSION_DENIED`.
11. **Oversized String Payload**: Creating `/users/u1/progressLogs/p1` with `note` > 300 chars -> `PERMISSION_DENIED`.
12. **Top-Level Collection Enumeration**: User `u1` calling `list(/users)` -> `PERMISSION_DENIED`.
