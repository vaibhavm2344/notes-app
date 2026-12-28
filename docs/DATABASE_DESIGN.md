# Database

MongoDB, through Mongoose. Models are in `Backend/models`.

## Collections

**notes**

| Field | Notes |
|---|---|
| `userId` | Owner's Clerk ID. Set by the server only |
| `title`, `content` | Up to 300 and 50,000 characters |
| `createdAt`, `updatedAt` | Set automatically |
| `__v` | Revision number, raised by each edit |

Index: `userId, createdAt (newest first), _id`. It matches the list query, so nothing is sorted in memory.

**users**

| Field | Notes |
|---|---|
| `_id` | Clerk ID |
| `role` | `user`, `admin` or `super_admin` |
| `status` | `active`, `suspended` or `deleted` |

Names, emails and passwords stay in Clerk. The record is made on a person's first request.

**auditlogs**

| Field | Notes |
|---|---|
| `actorId`, `action`, `targetId`, `createdAt` | Who, what, which record, when. Never note text |

Actions: `user.created`, `user.deleted`, `note.deleted`, and `note:update.denied` or `note:delete.denied`. MongoDB removes entries after 365 days.

## Phase 2 migration

Nothing needs converting. When the server starts, Mongoose adds the new index and the two new collections. Existing notes are not changed.

The older index on `userId` alone (`userId_1`) is no longer needed. It is harmless and has been left in place; drop it by hand if you want to.

**Rollback:** run the Phase 1 code. It ignores the new collections and index. To remove them as well, drop `users`, `auditlogs` and the index `userId_1_createdAt_-1__id_-1`.
