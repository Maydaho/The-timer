# OctaTimer Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every `/users/{userId}` document and `/users/{userId}/solves/{solveId}` document belongs exclusively to `userId`. Only the authenticated user with `request.auth.uid == userId` may read or delete their own documents, and writes require `request.auth.token.email_verified == true`.
2. **PII Isolation**: User `email` lives strictly inside `/users/{userId}`, readable only by `userId`. No blanket `isSignedIn()` read or list rules exist anywhere.
3. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` can never change on update. `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on update.
4. **Master Gate on Subcollections**: Creating or updating a solve under `/users/{userId}/solves/{solveId}` requires that the parent `/users/{userId}` document already exists and has `ownerId == request.auth.uid`.
5. **Strict Key & Size Enforcement**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`) on path variables and ID fields, and explicit numeric/string bounds on every field.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoof (Profile)**: User A creates `/users/userA` with `{ ownerId: "userB", ... }` → DENIED.
2. **Cross-User Read (PII Leak)**: User A reads `/users/userB` → DENIED.
3. **Cross-User List (Solves)**: User A queries `/users/userB/solves` → DENIED.
4. **Unverified Write**: User A with `email_verified: false` writes `/users/userA` → DENIED.
5. **Shadow Field Injection (Profile)**: User A creates `/users/userA` with extra key `isAdmin: true` → DENIED.
6. **Shadow Field Injection (Solve)**: User A creates a solve with extra key `verified: true` → DENIED.
7. **ID Poisoning**: User A creates `/users/userA/solves/` with a 500-char or symbol-filled ID (`a/b$c`) → DENIED.
8. **Orphaned Solve**: User A creates `/users/userA/solves/s1` before `/users/userA` exists → DENIED.
9. **Immutable Field Tamper**: User A updates solve `ownerId`, `id`, `event`, or `createdAt` → DENIED.
10. **Client Timestamp Forgery**: User A creates a solve with `createdAt` set to a past timestamp instead of `request.time` → DENIED.
11. **Value Poisoning (Solve)**: User A updates `rawMs` to `-500` or `penalty` to `"cheated"` or `scramble` to a 5,000-char string → DENIED.
12. **Unscoped List Query**: User A attempts a collection query on `/users/userA/solves` without matching `ownerId == request.auth.uid` → DENIED.
