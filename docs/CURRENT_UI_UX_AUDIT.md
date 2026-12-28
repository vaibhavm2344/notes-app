# Audit of the current application, and plan

29 December 2026. **Status: approved, and all seven stages built.** The result is at the end; the rest is the audit as it was approved.

Covers the redesigned app on the branch `ui-redesign`, which was not committed yet at the time of the audit. Checked in a real browser with the real API and a throwaway database, at 320, 360, 375, 390, 414, 768, 1024 and 1440 px.

## How the app is built

| Part | What there is |
|---|---|
| Pages | All notes, Pinned, Archive, Trash, folder, label, note (`/note/:id`), sign in, sign up |
| Components | 40 or so in `Frontend/src/components`, and the editor in `Frontend/src/editor`. The largest are `App.jsx` (497 lines) and `NoteEditor.jsx` (466) |
| State | React hooks only: `useNotes`, `useNoteDraft`, `useFolders`, `useLabels`, `useCounts`. Order and layout are kept in the browser |
| Theme | Every color, size and radius is in `tokens.js`; `theme.js` turns them into the MUI theme. The brief's colors are already in use |
| CSS | MUI styles, plus `styles.css` for the font and reduced motion |
| API | `/api/notes`, `/folders`, `/labels`, `/counts`, `/attachments`, `/trash`. See API_DOCUMENTATION.md |
| Models | Note, NoteVersion, Folder, Label, Attachment, AttachmentData, User, AuditLog. See DATABASE_DESIGN.md |

## What the brief asks for and already works

- **Sidebar:** active page, menus for folders and labels, counts, create, rename, delete, phone drawer. Deleting a folder keeps its notes.
- **Cards:** title, preview, checklist progress, label chips, pin, time of last edit, menu, hover buttons. The whole card opens the note, and the buttons on it do not.
- **Search:** title, text, checklist items, labels and names of attached files; short delay while typing, highlighting, history, clear, Ctrl+K, combined filters.
- **Editor:** every format listed except colored code, plus photos, files, undo, autosave, conflict handling. Text is stored as a checked tree, never as HTML.
- **States:** skeletons, empty views with a next step, and errors with a retry.
- **Version history,** number 2 on the brief's list of new features.

## Gaps

| No. | Gap | Evidence | Priority |
|---|---|---|---|
| 1 | Text typed while offline is lost if the tab closes or crashes | Typed offline, closed the tab, opened the note again: the text was gone. The browser warns before a normal close, but not after a crash | **High** |
| 2 | No "Offline" state | It says "Not saved. Trying again soon", the same as for a server error | Medium |
| 3 | Small touch targets | On a 375 px phone, 21 of 22 controls are under 44 px. Menus on cards are 32 px and checklist boxes 24 px. This meets WCAG AA (24 px), but is hard to hit | Medium |
| 4 | Newer phones: no room for the notch and home bar | `viewport-fit=cover` is missing, so the space reserved at the bottom is always 0. The sidebar uses `100vh`, not the visible height | Medium |
| 5 | Folders inside folders cannot be folded away one by one | Only the whole Folders list can | Medium |
| 6 | Search does not look at folder names | Searching "Projects" finds nothing, though that folder has notes | Medium |
| 7 | No thumbnails in the list layout, and no names of files on cards | Only a paperclip with a number | Low |
| 8 | No choice of density | Grid and list only | Low |
| 9 | Code blocks have no colors | Plain text in one color | Low |
| 10 | Security tests are spread out | No single test tries every route with another person's IDs, or with database operators in place of text | Medium |

Already fine, and checked again: no sideways scroll at any size, the last note is never hidden behind "New note", the tools stay visible on a short screen, and there are no console errors.

## Search speed

Measured with 15,000 notes of about 300 words, 5,000 of them belonging to the person searching:

| Request | Time |
|---|---|
| First page of the list | 13 ms |
| Search for one word | 17 to 23 ms |
| Search for two words | 28 ms |

The index finds that person's notes, and only those are read. This is fast enough to keep. The alternative is Atlas Search, which ranks results and forgives typing mistakes, but works only on Atlas, so the tests and CI could not run it. Reconsider it if people reach tens of thousands of notes. These times are from a local database; Atlas adds the network.

## Plan

Seven small stages. Each ends with the build, all tests, a browser run on desktop and phone, a check of console and network errors, and the security tests for what changed.

### 1. Never lose text (gaps 1 and 2)

A copy of unsaved text is kept in this browser until the server confirms it. After a crash the note opens with that text, and saves it. If the note was changed elsewhere meanwhile, the choice between the two versions appears, as today. New notes that never reached the server are offered on the next visit. States become Saving, Saved, Offline and Not saved.

**Privacy:** the copy is tied to the account, removed as soon as it is saved, and removed at sign-out. Signing out with unsaved text asks first.

Files: `autosave.js`, `hooks/useNoteDraft.js`, `NoteEditor.jsx`, `App.jsx`, `AccountMenu.jsx`, new `drafts.js`; tests `App.test.jsx`, `autosave.test.js`, new `drafts.test.js`.

### 2. Touch and phones (gaps 3 and 4)

At least 44 px for controls on touch screens; computers stay compact. Room for the notch and home bar.

Files: `index.html`, `theme.js`, `tokens.js`, `NoteCard.jsx`, `FolderItem.jsx`, `AppHeader.jsx`, `AppSidebar.jsx`, `AuthLayout.jsx`, `App.jsx`, `NoteEditor.jsx`, `ToastNotification.jsx`, `editor/RichTextEditor.jsx`, `editor/RichTextToolbar.jsx`.

### 3. Folder tree (gap 5)

An arrow on each folder that has others inside. What is folded is remembered. The folder being viewed always shows.

Files: `folders.js`, `preferences.js`, `AppSidebar.jsx`, `FolderItem.jsx`; tests `App.test.jsx`, `content.test.js`.

### 4. Cards and density (gaps 7 and 8)

Thumbnail in the list layout, the first file's name on the card, and a Comfortable or Compact setting.

Files: `NoteCard.jsx`, `NotePreview.jsx`, `NotesGrid.jsx`, `NotesList.jsx`, `SettingsDialog.jsx`, `FilterMenu.jsx`, `App.jsx`, `NotesPage.jsx`; on the server `services/notes.js`, `services/listing.js`.

### 5. Search in folder names (gap 6)

Finds notes in folders whose name matches, and in the folders inside them. Own folders only.

Files: `Backend/services/listing.js`, `services/folders.js`, `tests/search.test.js`, `NoteCard.jsx`.

### 6. Colored code (gap 9)

A language list on code blocks. Needs two packages: `@tiptap/extension-code-block-lowlight` and `lowlight`. The server stores the language only if it is on a fixed list. The colors are drawn in the browser and never stored. They load with the editor, so the list of notes stays as light as it is.

Files: `editor/extensions.js`, `editor/RichTextEditor.jsx`, `editor/content.js`, `package.json`, `package-lock.json`, `Backend/services/richText.js`; tests `richText.test.js`, `content.test.js`.

### 7. Security and regression round (gap 10)

One test that walks every route as nobody, as another person, as an admin and as a suspended person, with real IDs that belong to someone else. One that sends operators such as `{"$ne": null}`, extra fields such as `userId` and `role`, and scripts to every field. Then all suites again.

Files: new `Backend/tests/access.test.js`, `Backend/tests/injection.test.js`; docs.

## New features afterwards

One at a time, each with its own plan and approval, in the brief's order. Version history is done.

| Order | Feature | Needs a decision first |
|---|---|---|
| 1 | Reminders | How to notify: inside the app only, browser notifications, or email (needs a mail service) |
| 2 | Import and export | No |
| 3 | Bulk actions | No |
| 4 | Attachment management | No |
| 5 | Note sharing | Virus scanning of files must come first |

## Data, risks and rollback

- **Data:** no migration and nothing deleted. The only addition to stored notes is an optional language on code blocks. APIs only gain fields.
- **Main risk:** stage 1 touches the code that saves text. Its tests cover a crash, a lost connection, two devices and signing out.
- **Rollback:** each stage can be undone by itself. For stage 6, older server code ignores the language, so code blocks keep their text.

## Result

| Gap | Now |
|---|---|
| 1. Lost text | Text typed offline survives a closed tab, a crash and a reload, and is saved by itself once there is a connection. Closing a note offline is instant, and takes 3 seconds at most when the server does not answer |
| 2. Offline state | "Offline. Kept on this device", shown at once |
| 3. Touch targets | On touch screens all buttons are at least 44 px. Titles and tick boxes are drawn smaller, but the card and the square around the box take the tap |
| 4. Notch and home bar | Room is kept on every side, and heights follow the visible screen |
| 5. Folder tree | An arrow on each folder with others inside. What is folded is remembered |
| 6. Folder names in search | Found, also through a folder above, and highlighted |
| 7. Cards | Thumbnails in the list layout; the first file is named |
| 8. Density | Settings, "Size of notes": Comfortable or Compact |
| 9. Code colors | 20 languages. "No language" stays plain |
| 10. Security tests | `access.test.js` tries every route as nobody, as another user, admin and super admin, and as a suspended owner. A new route that is not listed there fails the tests. `injection.test.js` sends database operators, extra fields and scripts |

No security problem was found by the new tests.

Found by the owner afterwards and fixed: with the internet off, "Done" froze the page. The server on the same computer still answered the browser, but was itself waiting for Atlas. The first tests had cut off the browser completely, so they missed it. The new ones freeze a real database while the page is in use.

Limits to know:

- The kept text is in the browser's own storage, readable by anyone who can use that browser profile, until it is saved or the person signs out. Text older than 30 days is removed.
- Only text is kept. A photo or file that did not finish uploading has to be added again.
- The page itself still needs a connection to load. Offline, an open page keeps working, but a new tab cannot be opened.
- The notch, home bar and on-screen keyboard could only be tested in simulated phones. Check them on a real one.
