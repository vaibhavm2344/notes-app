# UI/UX audit and redesign proposal

29 December 2026. **Status: approved and built, all eight stages.** The result is at the end; the rest is the audit as it was approved.

Checked at commit `c9cdbc7` in a real browser with 8 realistic notes, at 375, 390, 768, 1024, 1440 and 1920 px, in light and dark. Drawings of the proposal are in the private canvas "Notes app redesign proposal".

## Pages today

| Address | Shows |
|---|---|
| `/` | All notes, pinned first |
| `/folder/:id`, `/label/:id` | Notes in a folder or with a label |
| `/archive`, `/trash` | Archived and deleted notes |
| `/login`, `/register` | Clerk sign-in |

Notes, labels, folders, templates and history open in pop-ups, which have no address.

## What already works and stays

- Autosave with retry, conflict handling and a warning before text is lost.
- Undo for archive, trash and restore; confirmation before anything is deleted for good.
- Skeletons while loading, error messages with retry, and an explanation in each empty view.
- No sideways scroll at any of the six sizes. No accessibility scan (axe) failures. No console errors.
- Ownership checks on the server, and formatted text rebuilt from an allowed list, never HTML.

## Problems

| No. | Problem | Evidence |
|---|---|---|
| 1 | Notes start too far down | First note at 295 px on a 900 px laptop screen, and at 450 px on a 375 x 812 phone |
| 2 | Few notes fit on screen | 2 whole cards at 1440 x 900; 1 on a 375 px phone |
| 3 | Cards are busy | Five buttons on every card, and long previews set the height of the whole row |
| 4 | The editor is cramped | A pop-up with a writing area 220 px high, even at 1920 x 1080 |
| 5 | Pop-ups open over pop-ups | Labels, folder and history, from inside the editor |
| 6 | An open note has no address | Reloading closes it, and the Back button leaves the page behind it |
| 7 | Pin, color and archive are missing from the editor | They exist only on the card |
| 8 | The phone toolbar takes three rows | 121 px, before any text |
| 9 | Wide screens waste space | At 1920 px the notes sit in a 1200 px column that does not line up with the search box |
| 10 | The sidebar is long and flat | With 5 folders and 4 labels it already runs past a 900 px screen. No counts, no collapsing, no menu per item |
| 11 | Search does the minimum | No highlighting, shortcut or recent searches |
| 12 | Filters are few | Creation date and "include archive" only |
| 13 | No Pinned page, Settings or Help | Shortcuts such as Ctrl+Enter are not explained anywhere |
| 14 | `App.jsx` does too much | 525 lines: layout, lists, dialogs and messages |

## Checking the colors in the brief

WCAG asks for 4.5:1 for text, and 3:1 for the edges of fields and for icons that carry meaning.

| Color | Where | Ratio | Result |
|---|---|---|---|
| White on `#4F46E5` | Main buttons | 6.3 | Pass |
| `#172033` on `#F8FAFC` | Main text | 15.6 | Pass |
| `#64748B` on white | Secondary text | 4.8 | Pass |
| `#64748B` on `#EEF2FF` | Secondary text on a tint | 4.3 | **Fail** |
| White on `#10B981` | Text on success green | 2.5 | **Fail** |
| `#4F46E5` on `#172033` | Links and icons in dark | 2.6 | **Fail** |
| `#E2E8F0` on white | Edge of a text field | 1.2 | **Fail** |
| `#94A3B8` on `#172033` | Secondary text in dark | 6.3 | Pass |

Every color in the brief is kept, with four additions:

1. `#526077` for secondary text in light, readable on tints too.
2. `#047857` for success text. `#10B981` stays for progress bars.
3. `#A5B4FC` for links and active icons in dark. Buttons stay `#4F46E5`.
4. `#7C8AA0` (light) and `#64748B` (dark) for the edges of fields and buttons. Cards keep `#E2E8F0` and `#293548`.

## Proposed redesign

- **Tokens.** All colors, sizes and spacing in one file. Inter, stored in the project so nothing loads from Google. The yellow strip and ink blue go.
- **Sidebar, 250 px.** Logo; All notes, Pinned, Archive, Trash; folders and labels that collapse, with counts and a menu on each; Settings, Help and account at the bottom. A drawer on phones and small tablets.
- **Header, 68 px.** Search with Ctrl+K, theme, Templates and New note. On phones, icons and a floating New note button.
- **Dashboard.** Greeting, quick filters, Pinned, then Recent. Notes are ordered by last edit unless the person has chosen another order. Uses the full width of large screens.
- **Cards.** Even height, up to 4 lines of preview, checklist progress, photo or file, labels and last edit. Edit, Delete and Pin appear when the card is pointed at or reached by keyboard. On touch screens they are in the menu that is always shown.
- **Editor page.** An address of its own, `/note/:id`, so reload, Back and bookmarks work. A 700 px column of text, a toolbar on top, and pin, color, history, archive and trash in the bar. Folder and labels are chosen from small menus, not pop-ups. On phones it fills the screen, with one row of tools at the bottom.
- **Search and filters.** Matches highlighted. Filters for folder, several labels, pinned, archived, date edited, attachments and content type, which can be combined. Recent searches stay on the device, can be cleared, and are removed at sign-out.
- **Settings and Help.** Theme, default order and layout, account; a list of shortcuts.

## Reminders

The brief lists Reminders in the sidebar and the editor, but the feature does not exist yet. A link and button that do nothing would look broken, so both are left out until reminders are built. The layout has room for them.

## Changes needed on the server

All are additions. No stored note changes and nothing needs migrating.

| Change | Why |
|---|---|
| Counts per view, folder and label | Sidebar |
| Checklist progress and "has files" in lists | Cards |
| Filters: several labels, pinned, date edited, files, content type | Search |

Each reads only the signed-in person's notes, through the same `visibleNotes` rule as today, with tests that another person's notes are never counted or found.

## Components

| In the brief | Today | Plan |
|---|---|---|
| AppSidebar, AppHeader, SearchBar | Sidebar, Header | Rename; split out search |
| NotesGrid, NotesList, NoteCard | App, Note | Split out of App; rename |
| NoteEditor, RichTextToolbar | NoteDialog, Toolbar | Dialog becomes a page; rename |
| LabelChip, FolderItem | LabelTags, Sidebar | Rename; split out |
| FilterMenu, SortMenu | FilterMenu, NotesToolbar | Extend; split out |
| EmptyState, LoadingSkeleton, ToastNotification | Inside App | Split out |
| ConfirmDialog | ConfirmDialog | Keep |

New: SettingsDialog, HelpDialog. Unchanged: autosave, drafts, conflict handling, the API client and all permissions. No new packages.

## Stages

Each ends with the build, tests, a browser run, a check of console and network errors, and its own commit.

| Stage | Main files |
|---|---|
| 1. Tokens and global styles | `theme.js`, `colors.js`, `clerkTheme.js`, `styles.css`, `public/fonts` |
| 2. Sidebar and header | `Sidebar`, `Header`, `Brand`, counts on the server |
| 3. Dashboard and cards | `App`, `Note`, `NotePreview`, `NotesToolbar`, `NewNoteButton`, list data on the server |
| 4. Editor page | `NoteDialog`, `AppRoutes`, `editor/Toolbar`, label and folder menus |
| 5. Search, filters, sorting | `FilterMenu`, `filters.js`, `services/listing.js` |
| 6. Empty states, dialogs, messages | Split out of `App`; Settings and Help |
| 7. Responsive | All six sizes, with before and after pictures |
| 8. Accessibility and regression | Full test run, axe, keyboard only, docs |

**Main risk:** stage 4, because it moves the code that protects unsaved text. The autosave code stays as it is, and leaving the page by link, Back button, reload or closing the tab is tested in a browser.

**Rollback:** the work is on the branch `ui-redesign`, one commit per stage. `main` stays as it is until the owner pushes, and earlier code runs on the same data.

## Result

| Measure | Before | After |
|---|---|---|
| Whole notes on screen, 1440 x 900 | 2 | 6 |
| Whole notes on screen, 375 x 812 | 1 | 2 |
| Where the first note starts on a 375 px phone | 450 px | 143 px |
| Formatting tools on a phone | Three rows, 121 px | One row |
| Sideways scroll at 320 to 1920 px | None | None |

Built differently from the plan:

- Settings and Help are small dialogs opened from the sidebar. Theme, order and layout are kept in the browser, not in the account.
- History still opens in a dialog, because it needs room for the list and the text.
- On phones there is no Done button. The Back arrow saves and closes.
- Folders and labels are edited one at a time from their own menu, in place of the two "manage" windows.

Still open:

- **Reminders** are left out until the feature exists.
- **iPhone keyboard:** the tools at the bottom are written to stay above it, but this could only be tested in a simulated phone. Check it on a real iPhone.
