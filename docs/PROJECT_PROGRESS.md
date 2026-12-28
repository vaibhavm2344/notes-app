# Project progress

Last updated: 29 December 2026. Issue IDs refer to the Phase 0 audit.

**Production status: NOT READY.** No critical or high-severity issue is known, but Phase 7 (hosting, monitoring, backups) has not started.

## Phases

| Phase | Status |
|---|---|
| 0. Audit | Approved |
| 1. Stabilize | Done, checked by the owner with real notes |
| 2. Backend foundation | Done, checked by the owner and pushed to `main` |
| 3. Interface redesign | Done and on `main`: see UI_UX_AUDIT.md. Seven further stages on `polish`: see CURRENT_UI_UX_AUDIT.md |
| 4. Core note features | Done and on `main` |
| 5. Productivity | Attachments done and on `main`. Folders, templates and history on `main`. The rest not started |
| 6. Sharing and admin | Not started |
| 7. Production | Not started |

## Setup after pulling

1. In `Backend/.env`, add `CLERK_PUBLISHABLE_KEY`, using the same value as `VITE_CLERK_PUBLISHABLE_KEY` in `Frontend/.env`.
2. Run `npm install` in `Backend` and in `Frontend`.
3. Run `npm run dev` in both folders, then open http://localhost:5173.

## Phase 1 issues

| Issue | Status | Change |
|---|---|---|
| BUG-01 API returns 500 | Fixed; the key is set | The server stops at startup and names any missing variable |
| BUG-02 Failed saves lose text | Fixed | Text stays until the server confirms; title-only and body-only notes save |
| BUG-03 Enter puts the note in the URL | Fixed | Enter saves the note |
| BUG-05 Invisible errors | Fixed | Loading, empty and error states, with retry |
| BUG-06 Dev command fails | Fixed | Uses Node's watch mode; added `npm start` |
| BUG-07 Database location | Closed | The owner confirmed that the notes are in Atlas, which the app already uses. No migration needed. `MONGODB_URI` accepted, and the old spelling still works |
| BUG-08 Double submit | Fixed | Add is disabled while saving or blank |
| BUG-09 Sign-in sub-pages redirect away (found in Phase 1) | Fixed | `/login/*` and `/register/*` now reach Clerk |
| SEC-01 `.env` not ignored | Fixed | Ignored, and CI fails if one is committed |
| SEC-02 GitHub version has no sign-in | Fixed | Phase 1 was pushed to `main` on 28 December 2026 |
| SEC-03 Vulnerable packages | Fixed | `npm audit`: 0 known issues in both apps |
| SEC-05 Stack traces in errors | Fixed | Clean JSON errors |
| SEC-10 Old stash | Open: owner's confirmation needed | Stash left in place |
| TEST-01 No tests or CI | Fixed | CI passed on GitHub for `main`, including the tests on real MongoDB |
| DEP-01 Deprecated packages | Fixed | Moved to `@clerk/react`; removed `redis`, `body-parser`, `mongodb` |

## Phase 3 issues

| Issue | Status | Change |
|---|---|---|
| UI-01 Instant delete | Fixed | Delete moves a note to the trash, with undo. Deleting for good asks first |
| UI-02 Phone layout | Fixed | No sideways scroll at 320, 375, 768 and 1280 px |
| UI-03 Overlapping footer and titles | Fixed | Footer removed; long titles wrap and shorten |
| UI-04 Accessibility | Fixed | Contrast, labels, visible focus and heading order |
| UI-05 Fonts never load | Fixed | Font stored in the project |
| SEC-09 Assets from other companies | Fixed | Texture and Google Fonts removed |

Also added: search, sorting, grid and list layouts, dark mode and an account menu. Tailwind was removed, as no classes used it.

## Phase 2 issues

| Issue | Status | Change |
|---|---|---|
| BUG-04 Notes cannot be edited | Fixed | `PUT /api/notes/:id` and an edit screen |
| RBAC-01 No central permission check | Fixed | All rules in `policy.js`, denying by default. See RBAC_DESIGN.md |
| AUTH-01 Notes remain after account deletion | Fixed in code, off until set up | Signed Clerk webhook. The owner approved deleting the notes at once and for good. Needs a public address and `CLERK_WEBHOOK_SIGNING_SECRET` |
| DB-01 Unbounded lists | Fixed | Paging and a matching index. The frontend loads more as you scroll |
| SEC-04 No rate limiting | Fixed for one server | Limits per address and per person |
| SEC-06 Tokens from other sites | Fixed | Allowed-site list for tokens and for writes |
| SEC-07 No security headers | Fixed for the API | The website's own headers are set with hosting, in Phase 7 |
| SEC-08 No field limits | Fixed | 300 and 50,000 characters, explained in the editor |
| CQ-01 Tangled code | Fixed | Backend split into routes, services, models and middleware |

How editing works: every note has a `revision`, which goes up with each save. The client sends the revision it loaded, and the server returns 409 with the current note if it has changed since. The user then picks which version to keep. Editing uses Mongoose's existing `__v` field, so existing notes need no migration.

## Phase 4

| Feature | Status |
|---|---|
| Pinning, archive, trash with restore, note colors | Done |
| Labels: create, rename, color, delete, several per note, one page each | Done |
| Trash clean-up after 30 days, set by `TRASH_DAYS` | Done |
| Sidebar | Done |
| Rich text editor (Tiptap): all formats in the plan, with word and character counts | Done |
| Autosave: retries by itself, warns before losing text, handles two devices | Done |
| Search on the server, with date and archive filters and four orders | Done |
| Search suggestions | Left out: results, including matches on label names, appear while typing |

## Phase 5

| Feature | Status |
|---|---|
| Photos and files in notes: pick, paste or drop | Done |
| Folders, up to 5 levels deep, with a page for each | Done |
| Six templates: meeting, journal, study, project, week, personal | Done |
| Note history: view and restore earlier versions | Done |
| Import and export | Not started |
| Changing the order of checklist items | Not started |
| Reminders | Not started. Needs a way to deliver notifications |

Reported by the owner and fixed:

| Issue | Fix |
|---|---|
| Cards showed formatted notes as plain text | Cards show headings, code, lists, ticks, quotes and the first photo |
| A label name typed but not added was lost on "Save labels" or "Done" | It is now added |
| Labels could not be set in the editor | Added a Labels button |
| The page reloaded when the editor was first opened after an update (development only) | Vite looks for new packages at every start |

Known limits: history starts with the first edit after this update, and changes within the same 10 minutes count as one version. Files are not scanned for viruses, because no scanner is set up. Uploads are limited to known types, and everything but photos is only ever a download. Add a scanner such as ClamAV before notes can be shared.

## Test results

| Check | Result |
|---|---|
| Backend tests, on real MongoDB 9 | 191 of 191 pass |
| Frontend component tests | 164 of 164 pass |
| Lint and production build | Pass |
| Browser run of the editor, autosave, two devices and search | 25 of 25 checks pass |
| Browser run of photos, files, card formatting and labels | 15 of 15 checks pass |
| Browser run of the redesign: organizing, folders, filters, note addresses, history, phone | 43 of 43 checks pass |
| Browser run of lost and offline text | 9 of 9 checks pass |
| Browser run with a frozen database | 12 of 12 checks pass |
| Browser run of the folder tree, compact notes, colored code and touch, at nine sizes | 13 of 13 checks pass |
| Accessibility scan (axe, WCAG 2.2 AA), light and dark | No WCAG failures |

These ran with test sign-in tokens and a throwaway database. **Not yet tested:** folders, templates and history with the live account, and the Clerk webhook.

The first `npm test` in `Backend` downloads a temporary MongoDB. To use your own, set `TEST_MONGODB_URI` to a local database with "test" in its name.

## Remaining production blockers

- Critical or high: none known.
- Medium and low issues are scheduled in Phase 7.

## Rollback

Phases 2, 4 and 5: see DATABASE_DESIGN.md.

Phase 1 changes no stored data. To undo it, switch back to the checkpoint commit "Checkpoint: Clerk authentication and per-user notes" and run `npm install` in both folders. Notes saved without a title or body still display there.
