# Project progress

Last updated: 28 December 2026. Issue IDs refer to the Phase 0 audit.

**Production status: BLOCKED FOR PRODUCTION.** High-severity issues remain open.

## Phases

| Phase | Status |
|---|---|
| 0. Audit | Approved |
| 1. Stabilize | Code complete. Waiting for the setup steps and live check below |
| 2. Backend foundation | Started: note editing API done |
| 3. Interface redesign | Mostly done early, at the owner's request. Note editor added |
| 4. Core note features | Not started |
| 5. Productivity | Not started |
| 6. Sharing and admin | Not started |
| 7. Production | Not started |

## Setup after pulling Phase 1

1. In `Backend/.env`, add `CLERK_PUBLISHABLE_KEY`, using the same value as `VITE_CLERK_PUBLISHABLE_KEY` in `Frontend/.env`.
2. Run `npm install` in `Backend` and in `Frontend`.
3. Run `npm run dev` in both folders, then open http://localhost:5173.

## Phase 1 issues

| Issue | Status | Change |
|---|---|---|
| BUG-01 API returns 500 | Needs setup step 1 | The server stops at startup and names any missing variable |
| BUG-02 Failed saves lose text | Fixed | Text stays until the server confirms; title-only and body-only notes save |
| BUG-03 Enter puts the note in the URL | Fixed | Enter saves the note |
| BUG-05 Invisible errors | Fixed | Loading, empty and error states, with retry |
| BUG-06 Dev command fails | Fixed | Uses Node's watch mode; added `npm start` |
| BUG-07 Database location | Open: owner's answer needed | `MONGODB_URI` accepted, old spelling still works, database name logged at startup. No data moved |
| BUG-08 Double submit | Fixed | Add is disabled while saving or blank |
| BUG-09 Sign-in sub-pages redirect away (found in Phase 1) | Fixed | `/login/*` and `/register/*` now reach Clerk |
| SEC-01 `.env` not ignored | Fixed | Ignored, and CI fails if one is committed |
| SEC-02 GitHub version has no sign-in | Open until merged to `main` | Work is committed on `phase-1-stabilize` |
| SEC-03 Vulnerable packages | Fixed | `npm audit`: 0 known issues in both apps |
| SEC-05 Stack traces in errors | Fixed | Clean JSON errors |
| SEC-10 Old stash | Open: owner's confirmation needed | Stash left in place |
| TEST-01 No tests or CI | Fixed locally | CI has not run on GitHub yet |
| DEP-01 Deprecated packages | Fixed | Moved to `@clerk/react`; removed `redis`, `body-parser`, `mongodb` |

## Phase 3 issues

| Issue | Status | Change |
|---|---|---|
| UI-01 Instant delete | Partly fixed | Delete now asks first. Trash and undo come in Phase 4 |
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

How editing works: every note has a `revision`, which goes up with each save. The client sends the revision it loaded, and the server returns 409 with the current note if it has changed since. The user then picks which version to keep. Editing uses Mongoose's existing `__v` field, so existing notes need no migration.

## Test results

| Check | Result |
|---|---|
| Backend API, authorization and config tests | 40 of 40 pass |
| Frontend component tests | 25 of 25 pass |
| Lint and production build | Pass |
| Browser run with real frontend and API code (before the redesign) | 14 of 14 checks pass |
| Browser run of editing, two devices, real frontend and API code | 11 of 11 checks pass |
| Accessibility scan (axe, WCAG 2.2 AA), light and dark | No WCAG failures |

These ran with test sign-in tokens and an in-memory stand-in for MongoDB. **Not yet tested:** the live Clerk sign-in, the Atlas database, and the MongoDB job in CI.

## Remaining production blockers

- Critical or high: BUG-01 (setup), SEC-02 (merge), UI-01 (delete has no undo).
- Medium and low issues are scheduled in Phases 2 and 7.

## Rollback

Phase 1 changes no stored data. To undo it, switch back to the checkpoint commit "Checkpoint: Clerk authentication and per-user notes" and run `npm install` in both folders. Notes saved without a title or body still display there.
