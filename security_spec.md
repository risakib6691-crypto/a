# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document in `/signInProfiles/{userId}` represents exactly one authenticated user where `userId == request.auth.uid` and `data.uid == request.auth.uid`.
2. On creation of `/signInProfiles/{userId}`, `signInCount` must start at `1`, `firstSignInAt == request.time`, and `lastSignInAt == request.time`.
3. On update of `/signInProfiles/{userId}`, `uid` and `firstSignInAt` are immutable, `signInCount` can only increment by `1` (`existing().signInCount + 1`), and `lastSignInAt == request.time`.
4. PII (`email`, `displayName`, `photoUrl`) in `/signInProfiles` and `/signInEvents` is readable only by the owning user (`uid == request.auth.uid`) or the verified site admin (`sakibtc85@gmail.com` with `email_verified == true`, or `/admins/{uid}` document).
5. `/signInEvents/{eventId}` is strictly append-only (`update` and `delete` are denied for all clients).
6. `/admins/{adminId}` cannot be created, updated, or deleted from the client (prevents self-assigned admin escalation).

## 2. The "Dirty Dozen" Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read/write**: `{ uid: "user1" }` with `auth = null`.
2. **Identity spoofing on profile create**: User `uidA` tries to create `/signInProfiles/uidB` with `uid: "uidB"`.
3. **Mismatched UID field**: User `uidA` tries to create `/signInProfiles/uidA` with `uid: "uidB"`.
4. **Shadow/Ghost field injection**: User `uidA` creates `/signInProfiles/uidA` with `{ ..., isAdmin: true }`.
5. **Client-forged timestamp on create**: User `uidA` creates `/signInProfiles/uidA` with `firstSignInAt: 2020-01-01T00:00:00Z` instead of `request.time`.
6. **Immutable field tampering on update**: User `uidA` updates `/signInProfiles/uidA` changing `firstSignInAt` or `uid`.
7. **Counter manipulation on update**: User `uidA` updates `/signInProfiles/uidA` setting `signInCount: 999` instead of `existing.signInCount + 1`.
8. **PII blanket list attack**: Non-admin user `uidA` runs `list` on `/signInProfiles` or `/signInEvents` without `where('uid', '==', 'uidA')`.
9. **Unverified email admin spoof**: User with `email: "sakibtc85@gmail.com"` and `email_verified: false` tries to list `/signInProfiles`.
10. **Oversized string / ID poisoning**: User sends 500-char `userId` or 2000-char `displayName`.
11. **Self-assigned admin escalation**: User `uidA` tries to write `/admins/uidA`.
12. **Audit log tampering**: User `uidA` tries to `update` or `delete` an existing `/signInEvents/{eventId}` document.
