# API

All paths start with `/api` and use JSON. The browser sends Clerk's session cookie by itself; other clients send `Authorization: Bearer <Clerk session token>`.

## Notes

| Method and path | Does | Success |
|---|---|---|
| `GET /api/notes` | Lists, searches and filters your notes. See below | 200, `{ notes, nextCursor, total }` |
| `GET /api/notes/:id` | Opens one note with its full text | 200, the note |
| `POST /api/notes` | Creates a note from `title`, `body` and, if wanted, `labelIds`, `folderId` and `clientKey` | 200, the note |
| `PUT /api/notes/:id` | Replaces `title` and `body`; needs `revision` | 200, the note |
| `PATCH /api/notes/:id` | Changes any of `pinned`, `archived`, `color`, `labelIds`, `folderId` (`null` for no folder) | 200, the note |
| `POST /api/notes/:id/trash` | Moves the note to the trash | 200, the note |
| `POST /api/notes/:id/restore` | Puts it back where it was | 200, the note |
| `DELETE /api/notes/:id` | Deletes a note for good. Works only from the trash | 200 |
| `DELETE /api/trash` | Deletes everything in your trash for good | 200, `{ deleted }` |

A note looks like this:

```json
{
  "id": "6b327d278658842a27559cc9",
  "title": "Groceries",
  "body": { "type": "doc", "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Milk" }] }] },
  "content": "Milk",
  "preview": "Milk",
  "created_at": "2026-12-28T15:15:51.550Z",
  "updated_at": "2026-12-28T15:20:02.101Z",
  "revision": 1,
  "pinned": false,
  "color": "none",
  "label_ids": [],
  "folder_id": null,
  "file_count": 0,
  "file_name": null,
  "checklist": { "done": 1, "total": 3 },
  "archived": false,
  "trashed_at": null,
  "purge_at": null
}
```

- **Limits:** title 300 characters, content 50,000. At least one must contain text. Other fields in the body are ignored.
- **Text:** `body` is formatted text as a tree of nodes, the format Tiptap uses. HTML is never accepted. The server rebuilds the tree from the allowed list in `services/richText.js` and answers 400 to anything else. `content` is the same text without formatting, made by the server. Plain text can be sent as `content` instead of `body`.
- **Lists** leave out `body` and `content`. They give `preview` (up to 600 characters of plain text), `preview_body` (the first lines with formatting) and `cover_id` (the first photo). `file_name` names the first file other than that photo. `checklist` is `null` without checklist items. With `q`, a note whose match is far from its start also has `match`, the text around it.
- **Photos and files** in `body` are `image` nodes with `id` and `alt`, and `file` nodes with `id`, `name` and `size`. The ID must be one of your own uploads. Addresses of other sites cannot be used.
- **Code blocks** may have a `language` from the list in `services/languages.js`. Any other is left out.
- **Sending twice:** a new note may carry a `clientKey`, a random UUID. If the same key is sent again, the first note comes back with `repeated: true` and no second one is made.
- **Editing:** send the `revision` you loaded. If the note has changed since, you get 409 with the current version as `note`, and nothing is overwritten.

- **Organizing:** `PATCH` does not change the revision or the edited date, so it never conflicts with someone typing. Pinning takes a note out of the archive, and archiving unpins it.
- **Trash:** a note in the trash cannot be edited until it is restored. It is deleted for good at `purge_at`.
- **Colors:** `none`, `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `pink`, `gray`.

### List parameters

| Parameter | Meaning |
|---|---|
| `view` | `active` (default), `archive`, `all` (both of these) or `trash` |
| `q` | Words to find, up to 10. Each must appear in the title, the text, a label's name, or the name of the note's folder or one above it |
| `label` | Only notes with this label ID, or with all of several, separated by commas |
| `pinned` | `true` for pinned notes only |
| `has` | What a note must contain: `checklist`, `photo`, `code`, `file`. Separate several with commas |
| `folder` | Only notes in this folder ID, or in folders inside it |
| `from`, `to` | At or after, and before. Full date and time with a time zone |
| `by` | Which date `from` and `to` mean: `created` (default) or `edited` |
| `sort` | `newest` (default), `oldest`, `edited` or `title` |
| `limit` | 1 to 100, default 50 |
| `cursor` | `nextCursor` from the page before, with the other parameters unchanged |

`total` comes with the first page only. In the `active` view, the first page also holds every pinned note, in addition to `limit`. Up to 50 notes can be pinned.

## Counts

`GET /api/counts` gives the numbers for the sidebar: `{ active, pinned, archive, trash, folders: { id: n }, labels: { id: n } }`. Folders and labels count active notes, and a folder leaves out the folders inside it. Only your own notes are counted.

## Labels

| Method and path | Does | Success |
|---|---|---|
| `GET /api/labels` | Lists your labels by name | 200, `{ labels }` |
| `POST /api/labels` | Creates one from `name` and, if wanted, `color` | 200, `{ id, name, color }` |
| `PATCH /api/labels/:id` | Changes `name` or `color` | 200, the label |
| `DELETE /api/labels/:id` | Deletes it and takes it off your notes. The notes stay | 200 |

Names have up to 50 characters and are unique per person, ignoring capitals; a repeat gets 409. Each person can have 100 labels.

## Folders

| Method and path | Does | Success |
|---|---|---|
| `GET /api/folders` | Lists your folders | 200, `{ folders }` |
| `POST /api/folders` | Creates one from `name` and, if wanted, `parentId` | 200, `{ id, name, parent_id }` |
| `PATCH /api/folders/:id` | Changes `name` or `parentId` (`null` for the top) | 200, the folder |
| `DELETE /api/folders/:id` | Deletes it and the folders inside it. Their notes move to the folder above | 200, `{ moved_to }` |

A note is in one folder or none. Names have up to 50 characters and are unique within the folder they are in, ignoring capitals; a repeat gets 409. Folders can be 5 levels deep, and each person can have 200. A folder cannot go inside itself.

## Note history

| Method and path | Does | Success |
|---|---|---|
| `GET /api/notes/:id/versions` | Lists earlier versions, newest first | 200, `{ versions }` with `revision`, `title`, `preview`, `saved_at`, `author_id` |
| `GET /api/notes/:id/versions/:revision` | Opens one | 200, the same with `content` and `body` |
| `POST /api/notes/:id/versions/:revision/restore` | Puts its text back; needs the note's current `revision` | 200, the note |

- Autosave runs every second or so, so the server keeps one version per 10 minutes of editing, and the newest 50 per note.
- Restoring first keeps the text it replaces, so it can be undone. Labels, folder and color do not change.
- `PUT /api/notes/:id` with `keepCurrent: true` always keeps the replaced text. The app sends it when someone chooses their own text after a conflict.
- A note in the trash can show its history, but nothing can be restored until the note is.

## Photos and files

| Method and path | Does | Success |
|---|---|---|
| `POST /api/attachments` | Uploads one file. The body is the file itself, as `application/octet-stream`, with its URL-encoded name in `X-File-Name` | 200, `{ id, name, type, size }` |
| `GET /api/attachments/:id` | Opens your file. Photos show in the page; everything else downloads. Add `?download` to always download | 200, the file |

- **Kinds:** PNG, JPEG, GIF, WebP, PDF, Word, Excel, PowerPoint (without macros) and plain text. The server decides from the file's contents, not from its name or the type the browser claims. SVG and HTML are only ever treated as plain text.
- **Size:** 10 MB per file, and 100 MB per person unless `ATTACHMENTS_MB_PER_USER` says otherwise.
- **Unused files** are deleted a day after the last note, or version in a note's history, stopped showing them, or at once when that note is deleted for good.

## Account events

`POST /api/webhooks/clerk` exists only when `CLERK_WEBHOOK_SIGNING_SECRET` is set. It accepts events signed by Clerk. `user.deleted` blocks the account and deletes its notes, history, folders, labels and files for good. Other events are ignored.

## Errors

Every error is `{ "error": "message" }`, with no internal details.

| Status | Meaning |
|---|---|
| 400 | The request is not valid |
| 401 | Not signed in, or the session has ended |
| 403 | The account is suspended, or the request came from an unknown website |
| 404 | No such note, or it is not yours |
| 409 | The note changed after you loaded it, or the label or folder name is taken |
| 413 | The request is larger than 2 MB |
| 429 | Too many requests |
| 503 | The server cannot reach the database. Try again later |

## Rate limits, per minute

| Limit | Requests |
|---|---|
| Per network address, before sign-in | 1200 |
| Per person | 900 |
| Per person, changes only | 120 |

Counts are held in memory, so each server counts separately.
