# Database

MongoDB, through Mongoose. Models are in `Backend/models`.

## Collections

**notes**

| Field | Notes |
|---|---|
| `userId` | Owner's Clerk ID. Set by the server only |
| `title` | Up to 300 characters |
| `body` | Formatted text as a tree, up to 50,000 typed characters. `null` in notes from before the editor |
| `content` | The same text without formatting, for search and previews |
| `attachmentIds` | Files shown in `body` |
| `previewBody`, `coverId` | The start of `body` and its first photo, for cards |
| `checklist` | `{ done, total }` of the checklist items. Missing in older notes, where it is worked out when listed |
| `clientKey` | Random key from the client, so a repeated request makes one note |
| `createdAt`, `updatedAt` | Set automatically |
| `__v` | Revision number, raised by each edit |
| `pinned`, `color`, `labelIds`, `folderId` | How the note is organized |
| `versionedAt`, `editedBy` | When its text was last put in the history, and who wrote the present text |
| `archivedAt`, `trashedAt` | Set while the note is in the archive or trash |
| `purgeAt` | Set only in the trash. MongoDB deletes the note after this time |

Indexes: `userId, createdAt (newest first), _id`, and the same with `updatedAt`. They match the two usual orders of the list.

Expiry index: `purgeAt`. MongoDB checks it about once a minute and skips notes where the field is empty or missing.

Unique index: `userId, clientKey`, only for notes that have a key.

Search looks through one person's notes only, found by the first index. It matches parts of words, which MongoDB's text index cannot do. With many thousands of long notes per person, a search service would be faster.

**labels**

| Field | Notes |
|---|---|
| `userId`, `name`, `color` | Name up to 50 characters |
| `nameKey` | The name in lower case |

Unique index: `userId, nameKey`, so two requests at once cannot make the same label twice.

**folders**

| Field | Notes |
|---|---|
| `userId`, `name`, `nameKey` | As for labels |
| `parentId` | The folder it is in, or `null` |

Unique index: `userId, parentId, nameKey`.

**noteversions**

| Field | Notes |
|---|---|
| `noteId`, `revision` | Which note, and its revision number at the time |
| `authorId`, `savedAt` | Who wrote the text, and when |
| `title`, `content`, `body`, `previewBody`, `coverId`, `attachmentIds` | The text as it was |

Unique index: `noteId, revision`. Up to 50 per note. They are deleted with the note. When MongoDB empties the trash by itself, the hourly job removes them.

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

Actions: `user.created`, `user.deleted`, `note.deleted`, `trash.emptied`, and `note:<action>.denied`. MongoDB removes entries after 365 days.

**attachments** and **attachmentdata**

| Field | Notes |
|---|---|
| `userId`, `name`, `type`, `size` | In `attachments`. `type` is worked out from the bytes |
| `unusedSince` | Set while no note, or version in a history, shows the file. It is deleted a day later |
| `data` | The bytes, in `attachmentdata` under the same ID |

An hourly job in the server deletes unused files.

### Why files are in MongoDB

This needs no extra service or account, and files are private from the start. The cost is space: files count towards the size of the database plan and its backups. If that gets tight, move the bytes to a storage service such as Amazon S3 or Cloudflare R2. Only `services/attachments.js` reads and writes them, so nothing else would change.

## Code languages

A code block in `body` may have a `language`. Older notes have none, and nothing needs converting. **Rollback:** older code drops the language when the note is next saved, and keeps the text.

## Interface redesign migration

Nothing needs converting. Notes get `checklist` when they are next edited. Starting the server adds the index on `updatedAt`. **Rollback:** older code ignores both.

## Folders and history migration

Nothing needs converting. Notes without the new fields are in no folder. A note's history starts with its first edit after the update; its text from before that edit is kept. Starting the server adds the two collections and their indexes.

**Rollback to the attachments version:** that code ignores folders and history, and no note text is lost. Its hourly job does not know about history, so it deletes photos and files that only an old version shows. Notes themselves keep theirs. To remove the new data as well, drop `folders` and `noteversions`.

## Attachments migration

Nothing needs converting. Starting the server adds the two collections and an index on `attachmentIds`. **Rollback:** the Phase 4 code refuses to save notes that contain photos or files, but still shows their text.

## Phase 4 migration

Nothing needs converting. A plain-text note gets a `body` when it is next edited; just opening it changes nothing. Older notes lack the new fields, which means the same as "not pinned, no color, not archived, not in the trash". Starting the server adds the `labels` collection and the `purgeAt` index.

**Rollback to the first half of Phase 4:** notes still show, as plain text from `content`. Editing one there leaves an outdated `body` behind, so clear `body` on such notes before moving forward again.

**Rollback to Phase 2:** that code ignores the new fields, so archived and trashed notes appear in the main list again. First drop the index `purgeAt_1`, or MongoDB keeps deleting trashed notes when their time is up.

## Phase 2 migration

Nothing needs converting. When the server starts, Mongoose adds the new index and the two new collections. Existing notes are not changed.

The older index on `userId` alone (`userId_1`) is no longer needed. It is harmless and has been left in place; drop it by hand if you want to.

**Rollback:** run the Phase 1 code. It ignores the new collections and index. To remove them as well, drop `users`, `auditlogs` and the index `userId_1_createdAt_-1__id_-1`.
