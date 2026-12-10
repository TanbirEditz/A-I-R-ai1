# Lumina AI Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection)**: Every document under `/users/{userId}` and its subcollections (`conversations`, `messages`, `usageLogs`) is readable and writable exclusively by the authenticated user whose `request.auth.uid == userId`. No cross-user reads or collection-wide `list` operations on `/users` are permitted.
2. **Verified Email Gate**: All Firestore write operations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`.
3. **Master Gate Parent Existence**: Conversations, messages, and usage logs cannot be created as orphans; parent documents (`/users/{userId}` and `/users/{userId}/conversations/{conversationId}`) must exist via `exists()`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `conversationId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
5. **Action-Scoped Updates & Schema Whitelisting**: Updates on `UserProfile` and `Conversation` must pass `isValid*` validation blueprints and allowlisted `affectedKeys().hasOnly(...)` action branches; `Message` and `UsageLog` records are append-only (no client updates).
6. **Path ID & Volumetric Guarding**: All single-document path IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`; every string field enforces explicit `.size()` limits.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Profile Create**: Creating `/users/{uid}` with extra field `isAdmin: true`.
2. **Identity Spoofing on Conversation Create**: Creating `/users/{uid}/conversations/{cid}` with `ownerId: "victim_uid"`.
3. **Cross-User PII Read**: Authenticated user A attempting `get` on `/users/userB`.
4. **Blanket User List Scraping**: Authenticated user attempting `list` on `/users`.
5. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a profile or conversation.
6. **Client Timestamp Forgery**: Creating a `UsageLog` with a backdated client `createdAt` instead of `request.time`.
7. **Immutable Field Tampering**: Updating a `Conversation` to alter `createdAt` or `ownerId`.
8. **Value Poisoning on Theme Update**: Updating `/users/{uid}` with `theme: "neon_hack"` (outside enum).
9. **Resource Exhaustion / Oversized Content**: Creating a `Message` with `content.size() > 32000`.
10. **ID Poisoning**: Creating a document with a 200-character or slash-injected document ID.
11. **Orphan Message Write**: Creating a `Message` under a non-existent `conversationId`.
12. **Usage Log Tampering**: Attempting to `update` an existing `UsageLog` to zero out `totalTokens`.
