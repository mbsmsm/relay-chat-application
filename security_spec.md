# Security Specification — Relay Chat

## 1. Data Invariants
1. **User PII Isolation**: `users/{uid}` contains `email` (PII). Only the authenticated owner (`request.auth.uid == uid`) may `get`, `create`, or `update` their own `users/{uid}` document. Blanket `list` and `delete` are denied.
2. **Email Lookup Without Enumeration**: `emailIndex/{emailHash}` maps a 64-char SHA-256 hex digest of a normalized email to `{ uid, name, photoURL }` with no email stored. Only verified signed-in users may `get` an exact hash; `list` is forbidden. Only the matching `uid` may write their own index entry.
3. **Public Profile Isolation**: `publicProfiles/{uid}` stores only `{ uid, name, photoURL }`. Signed-in verified users may `get` by exact UID; `list` is forbidden; only the owner may write.
4. **Chat Membership Gate**: A user can `get`, `list`, `update`, or read/create messages in `chats/{chatId}` ONLY if `request.auth.uid in members`.
5. **Bounded Members & Integrity**: `chats/{chatId}` requires `members.size() >= 2 && members.size() <= 50`, `createdBy == request.auth.uid`, and `request.auth.uid in members` on creation. On message update to `lastMessage`/`lastMessageAt`, `members`, `isGroup`, `createdBy`, and `createdAt` are immutable.
6. **Message Sender Integrity**: Creating a message in `chats/{chatId}/messages/{messageId}` requires `senderId == request.auth.uid`, `createdAt == request.time`, and membership in parent `chats/{chatId}` verified via `get()`. Messages cannot be modified or deleted by clients.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-User PII Read**: User A attempts `get(/users/userB)` -> DENIED.
2. **User Collection Scrape**: User A attempts `list(/users)` -> DENIED.
3. **Email Index Enumeration**: User A attempts `list(/emailIndex)` -> DENIED.
4. **Hijacked Email Index Write**: User A attempts `set(/emailIndex/<userBHash>, { uid: userA, name: "Spoof", photoURL: "" })` -> DENIED (or overwriting another user's `uid`).
5. **Shadow Field Injection on User**: User A creates `/users/userA` with `{ name: "A", email: "a@x.com", photoURL: "", isAdmin: true }` -> DENIED (`hasOnly` blocks `isAdmin`).
6. **Unverified Email Write**: Unverified Email/Password user attempts `create` on `/chats/c1` -> DENIED (`email_verified == true` required).
7. **Non-Member Chat Read**: User C (not in `members`) attempts `get(/chats/chatAB)` -> DENIED.
8. **Unfiltered Chat List**: User C attempts `list(/chats)` without `where('members', 'array-contains', userC)` -> DENIED.
9. **Sender Spoofing on Message**: Member A creates message in `/chats/chatAB/messages/m1` with `senderId: userB` -> DENIED.
10. **Non-Member Message Injection**: User C (not in `members`) creates message in `/chats/chatAB/messages/m1` -> DENIED (`get()` on parent chat fails).
11. **Backdated Timestamp**: Member A creates message with `createdAt: new Date(2020, 0, 1)` instead of `serverTimestamp()` -> DENIED (`createdAt == request.time`).
12. **Unbounded Chat Membership / Member Tampering**: Member A updates `/chats/chatAB` to mutate `createdBy` or inject 500 members -> DENIED (`affectedKeys().hasOnly(['lastMessage', 'lastMessageAt'])`).
