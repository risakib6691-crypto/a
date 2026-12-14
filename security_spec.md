# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document in `/signInProfiles/{userId}` represents exactly one authenticated user where `userId == request.auth.uid` and `data.uid == request.auth.uid`.
2. On creation of `/signInProfiles/{userId}`, `signInCount` must start at `1`, `firstSignInAt == request.time`, and `lastSignInAt == request.time`.
3. On update of `/signInProfiles/{userId}`, `uid` and `firstSignInAt` are immutable, `signInCount` can only increment by `1` (`existing().signInCount + 1`), and `lastSignInAt == request.time`.
4. PII (`email`, `displayName`, `photoUrl`) in `/signInProfiles`, `/taskSubmissions`, `/withdrawRequests`, and `/wallets` is readable only by the owning user (`uid == request.auth.uid`) or the verified site admin (`sakibtc85@gmail.com` with `email_verified == true`, or `/admins/{uid}` document).
5. `/signInEvents/{eventId}` is strictly append-only (`update` and `delete` are denied for all clients).
6. `/admins/{adminId}` cannot be created, updated, or deleted from the client (prevents self-assigned admin escalation).
7. Every user workspace root `/users/{userId}` and subcollection document under `/users/{userId}/(mailLogs|customFolders|contacts|notes|preferences)` can only be read, queried, created, updated, or deleted by the verified user whose `request.auth.uid == userId` and `data.ownerUid == request.auth.uid`, with parent workspace existence verified on subcollection mutations/reads.
8. `/tasks/{taskId}` can only be created, updated, or deleted by verified admin (`isAdmin()`). Verified users can read/list only `status == 'active'` tasks (or any task if `isAdmin()`).
9. `/taskSubmissions/{submissionId}` must start with `status == 'pending'`, `uid == request.auth.uid`, `submittedAt == request.time`, `fee` matching the active referenced `/tasks/{taskId}` document (`exists()` + `get()`), and only `isAdmin()` can transition `pending -> approved | rejected` (terminal state lock once not `pending`).
10. `/wallets/{userId}` must initialize with `balance == 0`, `totalEarned == 0`, `pendingWithdraw == 0`, `totalWithdrawn == 0`. Non-admin owners can ONLY update `/wallets/{userId}` as an atomic withdrawal hold where `(existing().balance - incoming().balance) == (incoming().pendingWithdraw - existing().pendingWithdraw) > 0`, `incoming().balance >= 0`, `totalEarned` and `totalWithdrawn` remain immutable, and `existsAfter(/withdrawRequests/{lastWithdrawRequestId})` proves the hold matches a newly created pending withdrawal request. Referred users creating `/referrals/{request.auth.uid}` can atomically increment `wallets/{referrerUid}.balance` and `totalEarned` by exactly `1.5` (`lastReferralId == request.auth.uid`).
11. `/withdrawRequests/{requestId}` can only be created by the owner with `status == 'pending'`, `amount >= 50`, `requestedAt == request.time`, and `getAfter(/wallets/{uid})` proving atomic balance deduction + pendingWithdraw hold. Only `isAdmin()` can transition `pending -> paid | rejected`.
12. `/walletTransactions/{txId}` is strictly append-only (`update` and `delete` denied); users can create `withdraw_request` entries linked to an atomic `withdrawRequests` doc, or a one-time `referral_reward` entry (`amount == 1.5`, `referenceId == request.auth.uid`, `uid != request.auth.uid`) linked to an atomic `referrals/{request.auth.uid}` doc; `task_reward`, `withdraw_paid`, and `withdraw_refund` entries require `isAdmin()`.
13. `/referralCodes/{code}` contains no PII (`code`, `ownerUid`, `ownerName`, `referralCount`, `totalReferralEarned`, timestamps). Only the owner can create their initial zero-count code; counters can only increment (`+1` count, `+1.5` earned) atomically alongside `/referrals/{request.auth.uid}` creation (or by `isAdmin()`).
14. `/referralProfiles/{userId}` belongs strictly to `userId` (`get`/`list` owner or `isAdmin()`). `referredByUid` and `referredByCode` can be set at most once (`existing().referredByUid == ''`) and never equal `userId`.
15. `/referrals/{referredUid}` uses `referredUid` as the document ID so each user can redeem at most ONE referral code (`referrerUid != referredUid`, `rewardAmount == 1.5`), atomically crediting the referrer's code stats, wallet (`+1.5`), and ledger (`referral_reward`).

## 2. The "Dirty Dozen" Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read/write**: `{ uid: "user1" }` with `auth = null`.
2. **Identity spoofing on profile/wallet create**: User `uidA` tries to create `/wallets/uidB`, `/referralProfiles/uidB`, or `/taskSubmissions/sub1` with `uid: "uidB"`.
3. **Self-minting wallet funds**: User `uidA` creates `/wallets/uidA` with `balance: 500` or updates `balance` upward without admin, or submits a `referral_reward` where `uid == request.auth.uid`.
4. **Fake task or referral reward inflation**: User `uidA` creates `/taskSubmissions/s1` with `fee: 9999`, or creates `/referrals/uidA` with `rewardAmount: 50` instead of `1.5`.
5. **Client-forged timestamp on create**: User `uidA` creates `/withdrawRequests/w1` with `requestedAt: 2020-01-01T00:00:00Z` instead of `request.time`.
6. **Self-approving withdrawal or submission**: User `uidA` updates `/taskSubmissions/s1` or `/withdrawRequests/w1` to `status: "approved"` or `"paid"`.
7. **Below-minimum or unbacked withdrawal request**: User `uidA` creates `/withdrawRequests/w1` for `$10` (`< 50`) or without atomically deducting the full amount from `/wallets/uidA.balance`.
8. **PII blanket list attack**: Non-admin user `uidA` runs `list` on `/signInProfiles`, `/taskSubmissions`, `/withdrawRequests`, `/referralProfiles`, or `/walletTransactions` without `uid == request.auth.uid`.
9. **Unverified email spoof**: User with `email_verified: false` tries to submit a task, redeem a referral code, or request a withdrawal.
10. **Oversized string / ID poisoning**: User sends 500-char `taskId` or 5000-char `proofText`.
11. **Self-assigned admin escalation**: User `uidA` tries to write `/admins/uidA` or create `/tasks/t1`.
12. **Self-referral or duplicate referral redemption**: User `uidA` redeems their own referral code (`referrerUid == uidA`) or tries to overwrite/update `/referrals/uidA` or `/referralProfiles/uidA.referredByUid` a second time.
