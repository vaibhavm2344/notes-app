# API

All paths start with `/api` and use JSON. The browser sends Clerk's session cookie by itself; other clients send `Authorization: Bearer <Clerk session token>`.

## Notes

| Method and path | Does | Success |
|---|---|---|
| `GET /api/notes?limit=50&cursor=…` | Lists your notes, newest first | 200, `{ notes, nextCursor }` |
| `POST /api/notes` | Creates a note from `title` and `content` | 200, the note |
| `PUT /api/notes/:id` | Replaces `title` and `content`; needs `revision` | 200, the note |
| `DELETE /api/notes/:id` | Deletes the note for good | 200 |

A note looks like this:

```json
{
  "id": "6b327d278658842a27559cc9",
  "title": "Groceries",
  "content": "Milk",
  "created_at": "2026-12-28T15:15:51.550Z",
  "updated_at": "2026-12-28T15:20:02.101Z",
  "revision": 1
}
```

- **Limits:** title 300 characters, content 50,000. At least one must contain text. Other fields in the body are ignored.
- **Paging:** `limit` is 1 to 100. Send `nextCursor` back as `cursor` for the next page; `null` means there are no more.
- **Editing:** send the `revision` you loaded. If the note has changed since, you get 409 with the current version as `note`, and nothing is overwritten.

## Account events

`POST /api/webhooks/clerk` exists only when `CLERK_WEBHOOK_SIGNING_SECRET` is set. It accepts events signed by Clerk. `user.deleted` blocks the account and deletes its notes for good. Other events are ignored.

## Errors

Every error is `{ "error": "message" }`, with no internal details.

| Status | Meaning |
|---|---|
| 400 | The request is not valid |
| 401 | Not signed in, or the session has ended |
| 403 | The account is suspended, or the request came from an unknown website |
| 404 | No such note, or it is not yours |
| 409 | The note changed after you loaded it |
| 413 | The request is larger than 400 KB |
| 429 | Too many requests |

## Rate limits, per minute

| Limit | Requests |
|---|---|
| Per network address, before sign-in | 600 |
| Per person | 300 |
| Per person, changes only | 60 |

Counts are held in memory, so each server counts separately.
