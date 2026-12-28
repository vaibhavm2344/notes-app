# Access control

Every rule is in `Backend/policy.js`. Anything not listed there is denied. The frontend only hides or shows controls; the server decides.

## Two separate layers

- **Platform role** (`user`, `admin`, `super_admin`): what someone may do in the admin area.
- **Relation to a note** (`owner` today): what someone may do with that note.

A platform role never opens someone else's notes.

## Notes

| Action | Owner | Anyone else, including admins |
|---|---|---|
| Read, edit, organize, trash, restore, delete | Yes | No |

Photos and files open only for the person who uploaded them. Sharing a note in Phase 6 will have to extend that rule.

Labels and folders are personal. Only the person who made one can see, change or use it.

The history of a note follows the note: whoever may read the note may read it, and restoring needs the right to edit.

Editor and Viewer are added with sharing in Phase 6. That means adding rows to the policy, not new checks in each route.

## Platform

These rules are written and tested, but no admin routes use them until Phase 6.

| Action | User | Admin | Super Admin |
|---|---|---|---|
| List users | No | Yes | Yes |
| Read the audit log | No | Yes | Yes |
| Suspend | No | Users only | Users and Admins |
| Change roles | No | No | Yes |

Nobody can change their own role or status.

## How a request is checked

1. Clerk verifies the session, and that it was issued for one of the sites in `CORS_ORIGIN`.
2. The user's record is read from the database. Suspended accounts get 403, deleted ones 401. This happens on every request, so changes apply at once.
3. The note is loaded and the policy is asked. If the person may not read the note, the answer is 404, the same as for a note that does not exist. The refusal is recorded.
4. The database write repeats the owner check in its filter.
