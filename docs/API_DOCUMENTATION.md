# API

All paths start with `/api` and use JSON. The browser sends Clerk's session cookie by itself; other clients send `Authorization: Bearer <Clerk session token>`.

## Notes

| Method and path | Does | Success |
|---|---|---|
| `GET /api/notes?view=active&limit=50&cursor=…` | Lists your notes, newest first. `view` is `active`, `archive` or `trash` | 200, `{ notes, nextCursor }` |
| `POST /api/notes` | Creates a note from `title`, `content` and, if wanted, `labelIds` | 200, the note |
| `PUT /api/notes/:id` | Replaces `title` and `content`; needs `revision` | 200, the note |
| `PATCH /api/notes/:id` | Changes any of `pinned`, `archived`, `color`, `labelIds` | 200, the note |
| `POST /api/notes/:id/trash` | Moves the note to the trash | 200, the note |
| `POST /api/notes/:id/restore` | Puts it back where it was | 200, the note |
| `DELETE /api/notes/:id` | Deletes a note for good. Works only from the trash | 200 |
| `DELETE /api/trash` | Deletes everything in your trash for good | 200, `{ deleted }` |

A note looks like this:

```json
{
  "id": "6b327d278658842a27559cc9",
  "title": "Groceries",
  "content": "Milk",
  "created_at": "2026-12-28T15:15:51.550Z",
  "updated_at": "2026-12-28T15:20:02.101Z",
  "revision": 1,
  "pinned": false,
  "color": "none",
  "label_ids": [],
  "archived": false,
  "trashed_at": null,
  "purge_at": null
}
```

- **Limits:** title 300 characters, content 50,000. At least one must contain text. Other fields in the body are ignored.
- **Paging:** `limit` is 1 to 100. Send `nextCursor` back as `cursor` for the next page; `null` means there are no more.
- **Editing:** send the `revision` you loaded. If the note has changed since, you get 409 with the current version as `note`, and nothing is overwritten.

- **Organizing:** `PATCH` does not change the revision or the edited date, so it never conflicts with someone typing. Pinning takes a note out of the archive, and archiving unpins it.
- **Trash:** a note in the trash cannot be edited until it is restored. It is deleted for good at `purge_at`.
- **Colors:** `none`, `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `pink`, `gray`.

## Labels

| Method and path | Does | Success |
|---|---|---|
| `GET /api/labels` | Lists your labels by name | 200, `{ labels }` |
| `POST /api/labels` | Creates one from `name` and, if wanted, `color` | 200, `{ id, name, color }` |
| `PATCH /api/labels/:id` | Changes `name` or `color` | 200, the label |
| `DELETE /api/labels/:id` | Deletes it and takes it off your notes. The notes stay | 200 |

Names have up to 50 characters and are unique per person, ignoring capitals; a repeat gets 409. Each person can have 100 labels.

## Account events

`POST /api/webhooks/clerk` exists only when `CLERK_WEBHOOK_SIGNING_SECRET` is set. It accepts events signed by Clerk. `user.deleted` blocks the account and deletes its notes and labels for good. Other events are ignored.

## Errors

Every error is `{ "error": "message" }`, with no internal details.

| Status | Meaning |
|---|---|
| 400 | The request is not valid |
| 401 | Not signed in, or the session has ended |
| 403 | The account is suspended, or the request came from an unknown website |
| 404 | No such note, or it is not yours |
| 409 | The note changed after you loaded it, or the label name is taken |
| 413 | The request is larger than 400 KB |
| 429 | Too many requests |

## Rate limits, per minute

| Limit | Requests |
|---|---|
| Per network address, before sign-in | 600 |
| Per person | 300 |
| Per person, changes only | 120 |

Counts are held in memory, so each server counts separately.
