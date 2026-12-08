# Taskora Firestore Security Specification

## 1. Data Invariants
1. **Identity & Verification**: Only authenticated users with verified emails (`request.auth.token.email_verified == true`) can mutate data.
2. **PII Isolation**: User email addresses are stored in `users/{uid}/private/info`, strictly readable and writable only by `uid`.
3. **Master Gate RBAC**: Every project subcollection (`columns`, `tasks`, `comments`, `activity`, `invites`, `presence`) derives authorization from `projects/{projectId}.members[request.auth.uid]`.
4. **Role Hierarchy**:
   - `Owner`: Full control, including project deletion and member management.
   - `Admin`: Manage members, settings, columns, tasks, and comments.
   - `Member`: Create/edit/delete tasks, move tasks, add comments, react to comments, edit/delete own comments.
   - `Viewer`: Read-only access (plus personal presence updates and starring in own user profile).
5. **Immutable Ownership & Timestamps**: `ownerId`, `creatorId`, `authorId`, `projectId`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Invite Integrity**: Non-members cannot list invites or self-assign roles on `projects/{projectId}` unless atomically accepting a valid `pending` invite via `getAfter` validation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unverified User Write**: Creating a project when `email_verified == false`.
2. **Shadow Field Injection on Create**: Creating a task with an undeclared field `isAdminApproved: true`.
3. **Shadow Field Injection on Update**: Updating a task with an unexpected key `creatorId: "other-uid"`.
4. **Viewer Mutation**: A user with role `'Viewer'` attempting to create, update, or delete a task or column.
5. **Member Privilege Escalation**: A `'Member'` attempting to update `projects/{projectId}.members` to promote themselves to `'Admin'`.
6. **Cross-Author Comment Edit**: A `'Member'` attempting to edit or delete a comment authored by another user.
7. **PII Cross-Read**: User A attempting to `get` `users/userB/private/info`.
8. **Blanket Query Scraping**: User A attempting to `list` `/projects` without membership (`memberIds` check).
9. **ID Poisoning**: Creating a task or project with a 300-character ID or invalid characters (`../bad`).
10. **Timestamp Spoofing**: Creating a task with a backdated `createdAt` not equal to `request.time`.
11. **Unbounded Array Exhaustion**: Creating a task with 50 labels (`labels.size() > 10`) or 1MB title (`title.size() > 200`).
12. **Self-Join Without Invite**: A non-member attempting to add their UID to `projects/{projectId}.members` without an atomic pending invite transition.
