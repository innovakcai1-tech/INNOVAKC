# INNOVAKCAI Security Specification

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs strictly to `userId` (`request.auth.uid == userId` and `data.ownerId == request.auth.uid`).
2. Writes require an authenticated user with `request.auth.token.email_verified == true`.
3. Every string field is bounded with explicit `.size()` checks matching `firebase-blueprint.json`.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
5. `ownerId` and `createdAt` are immutable after document creation.
6. `createdAt` and `updatedAt` are validated strictly against `request.time`.
7. Completed or cancelled appointments cannot be mutated via normal user updates (terminal state lock).
8. Client PII (email, phone, notes) is strictly isolated to `request.auth.uid == userId`; no cross-user reads or blanket `isSignedIn()` reads exist.
9. All `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid` on top of the bound `{userId}` path wildcard.
10. Unknown/shadow fields are rejected on create via `hasAll` + `hasOnly` and on update via `affectedKeys().hasOnly(...)`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-tenant read**: User B attempts `get /users/userA/appointments/appt1` -> DENIED.
2. **Cross-tenant list**: User B attempts `list /users/userA/clients` -> DENIED.
3. **Unverified email write**: User with `email_verified: false` creates `/users/userA/tasks/t1` -> DENIED.
4. **Owner spoofing on create**: User A creates `/users/userA/tasks/t1` with `ownerId: "userB"` -> DENIED.
5. **Owner reassignment on update**: User A updates `/users/userA/tasks/t1` changing `ownerId` to `"userB"` -> DENIED.
6. **Shadow field injection on create**: User A creates `/users/userA` with extra field `isAdmin: true` -> DENIED.
7. **Shadow field injection on update**: User A updates `/users/userA/clients/c1` with extra field `vipBypass: true` -> DENIED.
8. **ID poisoning**: User A creates `/users/userA/tasks/` + 200-char ID or ID containing spaces -> DENIED.
9. **Value poisoning / size exhaustion**: User A updates `/users/userA/messages/m1` or creates appointment with 5,000-char `notes` -> DENIED.
10. **Forged timestamp**: User A creates `/users/userA/tasks/t1` with `createdAt` set in the past -> DENIED.
11. **Terminal state bypass**: User A updates an appointment whose existing `status == "completed"` -> DENIED.
12. **Type confusion**: User A creates a task with `completed: "yes"` (string instead of bool) or `durationMin: "60"` -> DENIED.
