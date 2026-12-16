# Security Specification — Catur Nusantara 3D

## 1. Data Invariants
1. A `PlayerProfile` at `/playerProfiles/{userId}` can only be created or updated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. `PlayerProfile` documents contain zero PII (no email, phone, or address) and enforce strict integer bounds (`trophies >= 0 && trophies <= 100000`), immutable `uid` and `createdAt`, and server-enforced `request.time` timestamps.
3. Trophy updates per match are bounded (`incoming.trophies <= existing.trophies + 60`) to prevent client tampering.
4. A `MatchRecord` at `/matchHistory/{matchId}` can only be created by its owner (`ownerId == request.auth.uid`) when their `PlayerProfile` exists, is immutable once created (`update, delete: if false`), and only readable/listable when `resource.data.ownerId == request.auth.uid`.
5. Global leaderboard reads on `/playerProfiles` are gated by `isSignedIn() && resource.data.isPublic == true`.
6. Exclusive `isCreator: true` status on `PlayerProfile` may only be set or retained when `request.auth.token.email == 'pandurizky377@gmail.com' && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** to `/playerProfiles/user1` (`request.auth == null`).
2. **Unverified email write** (`email_verified == false`) attempting to create `/playerProfiles/user1`.
3. **Identity spoofing**: User A (`uid: 'alice'`) creating `/playerProfiles/bob` or setting `uid: 'bob'` inside `/playerProfiles/alice`.
4. **Shadow/Ghost field injection**: Creating `PlayerProfile` with an extra field `{ ..., isAdmin: true }`.
5. **Resource poisoning (oversized ID)**: Creating `/playerProfiles/${'a'.repeat(200)}` (blocked by `isValidId`).
6. **Resource poisoning (oversized string)**: Setting `displayName` to 500 characters (blocked by `.size() <= 40`).
7. **Negative / fraudulent trophies**: Setting `trophies: -50` or jumping `trophies` by `+5000` in a single update.
8. **Timestamp spoofing**: Providing a forged past `createdAt` or `updatedAt` instead of `request.time`.
9. **Immutable field tampering**: Updating `createdAt` or `uid` on an existing `PlayerProfile`.
10. **Orphaned MatchRecord**: Creating a `MatchRecord` before a `PlayerProfile` exists or with `ownerId != request.auth.uid`.
11. **MatchHistory tampering**: Attempting to `update` or `delete` an existing `MatchRecord`.
12. **Blanket private profile scraping**: Listing `/playerProfiles` where `isPublic == false` for another user.
13. **Creator badge privilege escalation**: Any non-creator user attempting to set `isCreator: true` on their `PlayerProfile`.
