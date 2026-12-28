import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { expect, test, vi } from "vitest";
import AppRoutes from "../components/AppRoutes";
import theme from "../theme";
import { makeNote, startFakeServer } from "./fakeServer";

const signOut = vi.fn();
vi.mock("@clerk/react", () => ({
  Show: ({ when, children }) => (when === "signed-in" ? children : null),
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "user_1" }),
  useClerk: () => ({ signOut }),
  useUser: () => ({ user: { primaryEmailAddress: { emailAddress: "a@example.com" } } }),
}));

const first = makeNote("1", "First", "Buy milk", { created_at: "2026-01-02T00:00:00Z" });
const second = makeNote("2", "Another", "Call the bank", { created_at: "2026-01-05T00:00:00Z" });
const work = { id: "w", name: "Work", color: "red" };

function open(data = {}, { path = "/", before } = {}) {
  const server = startFakeServer(data);
  before?.(server);
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </ThemeProvider>
  );
  return { server, user: userEvent.setup() };
}

const button = (name, scope = screen) => scope.getByRole("button", { name });
const findButton = (name) => screen.findByRole("button", { name });
const goTo = (user, name) => user.click(screen.getByRole("link", { name }));
const cards = (name = "Notes") =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("heading")
    .map((h) => h.textContent);
async function chooseFromMenu(user, title, item) {
  await user.click(await findButton(`More options for note: ${title}`));
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

// ---------- Loading ----------

test("shows a loading state, then the notes, newest first", async () => {
  open({ notes: [first, second] });
  expect(screen.getByRole("status", { name: "Loading notes" })).toBeInTheDocument();
  await findButton("First");
  expect(cards()).toEqual(["Another", "First"]);
  expect(screen.getByText("2 notes")).toBeInTheDocument();
});

test("loads every page", async () => {
  const { server } = open({ notes: [first, second], pageSize: 1 });
  await findButton("First");
  expect(cards()).toHaveLength(2);
  expect(server.calls.filter((c) => c.path.startsWith("/api/notes")).map((c) => c.path)).toEqual([
    "/api/notes?view=active&limit=100",
    "/api/notes?view=active&limit=100&cursor=1",
  ]);
});

test("if a later page fails, shows an error rather than part of the list", async () => {
  open({ notes: [first, second], pageSize: 1 }, { before: (s) => s.failNext("GET", "/api/notes?view=active&limit=100&cursor", 429) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
  expect(screen.queryByRole("button", { name: "First" })).not.toBeInTheDocument();
});

test("a failed load shows an error, not an empty account, and can be retried", async () => {
  const { user } = open({ notes: [first] }, { before: (s) => s.failNext("GET", "/api/notes", 500) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your notes");
  expect(screen.queryByText("No notes yet")).not.toBeInTheDocument();
  expect(screen.queryByText(/stack trace/)).not.toBeInTheDocument();
  await user.click(button("Try again"));
  expect(await findButton("First")).toBeInTheDocument();
});

test("explains an ended session and a lost connection", async () => {
  const { user } = open(
    {},
    { before: (s) => { s.failNext("GET", "/api/notes", 401); s.failNext("GET", "/api/notes", "offline"); } }
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Sign in again");
  await user.click(button("Try again"));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Check your connection"));
});

test("each view has its own empty state", async () => {
  const { user } = open();
  expect(await screen.findByRole("heading", { name: "No notes yet" })).toBeInTheDocument();
  await goTo(user, "Archive");
  expect(await screen.findByRole("heading", { name: "The archive is empty" })).toBeInTheDocument();
  await goTo(user, "Trash");
  expect(await screen.findByRole("heading", { name: "The trash is empty" })).toBeInTheDocument();
});

// ---------- Finding notes ----------

test("searches titles and text, and recovers from no results", async () => {
  const { user } = open({ notes: [first, second] });
  await findButton("First");
  const search = screen.getByRole("textbox", { name: "Search notes" });
  await user.type(search, "BANK call");
  expect(cards()).toEqual(["Another"]);
  expect(screen.getByText("1 of 2 notes")).toBeInTheDocument();
  await user.clear(search);
  await user.type(search, "zebra");
  expect(screen.getByText("Nothing matches “zebra”")).toBeInTheDocument();
  await user.click(screen.getAllByRole("button", { name: "Clear search" }).at(-1));
  expect(cards()).toHaveLength(2);
});

test("remembers the chosen layout and order", async () => {
  const { user } = open({ notes: [first, second] });
  await findButton("First");
  await user.click(screen.getByRole("combobox", { name: "Sort notes" }));
  await user.click(screen.getByRole("option", { name: "Oldest first" }));
  await user.click(button("List"));
  expect(cards()).toEqual(["First", "Another"]);
  expect(localStorage.getItem("notes.sort")).toBe("oldest");
  expect(localStorage.getItem("notes.view")).toBe("list");
});

// ---------- Editing ----------

async function openNote(before) {
  const app = open({ notes: [first] }, { before });
  await app.user.click(await findButton("First"));
  const dialog = within(await screen.findByRole("dialog", { name: "Edit note" }));
  return { ...app, dialog, title: dialog.getByLabelText("Title"), content: dialog.getByLabelText("Note") };
}

const dialogGone = () =>
  waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit note" })).not.toBeInTheDocument());

test("opens a note, and closes at once when nothing changed", async () => {
  const { user, dialog, title, content } = await openNote();
  expect(title).toHaveValue("First");
  expect(content).toHaveValue("Buy milk");
  expect(button("Save changes", dialog)).toBeDisabled();
  await user.click(button("Close", dialog));
  await dialogGone();
});

test("the edit button opens the editor", async () => {
  const { user } = open({ notes: [first] });
  await user.click(await findButton("Edit note: First"));
  expect(within(await screen.findByRole("dialog")).getByLabelText("Title")).toHaveValue("First");
});

test("saves an edit and updates the card", async () => {
  const { server, user, dialog, title } = await openNote();
  await user.type(title, ", revised");
  await user.click(button("Save changes", dialog));
  await dialogGone();
  expect(cards()).toEqual(["First, revised"]);
  expect(screen.getByText(/^Edited /)).toBeInTheDocument();
  expect(server.writes()).toEqual([
    { method: "PUT", path: "/api/notes/1", body: { title: "First, revised", content: "Buy milk", revision: 0 } },
  ]);
});

test("a failed edit keeps the text and can be saved again", async () => {
  const { user, dialog, content } = await openNote((s) => s.failNext("PUT", "/api/notes", 500));
  await user.type(content, "!");
  await user.click(button("Save changes", dialog));
  expect(await dialog.findByRole("alert")).toHaveTextContent("Could not save your changes");
  expect(content).toHaveValue("Buy milk!");
  await user.click(button("Save changes", dialog));
  await dialogGone();
});

test("a note cannot be edited down to nothing", async () => {
  const { user, dialog, title, content } = await openNote();
  await user.clear(title);
  await user.clear(content);
  expect(button("Save changes", dialog)).toBeDisabled();
});

test("asks before discarding changes", async () => {
  const { server, user, title } = await openNote();
  await user.type(title, "x");
  await user.keyboard("{Escape}");
  await user.click(await findButton("Keep editing"));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(title).toHaveValue("Firstx");
  await user.keyboard("{Escape}");
  await user.click(await findButton("Discard changes"));
  await dialogGone();
  await waitFor(() => expect(cards()).toEqual(["First"]));
  expect(server.writes()).toEqual([]);
});

test("deleting from the editor also asks about unsaved changes", async () => {
  const { server, user, dialog, title } = await openNote();
  await user.type(title, "x");
  await user.click(button("Delete", dialog));
  expect(server.writes()).toEqual([]);
  await user.click(await findButton("Discard changes"));
  expect(await screen.findByText("Note moved to the trash")).toBeInTheDocument();
});

const latest = { ...first, title: "Changed elsewhere", revision: 4 };
const conflict = (s) =>
  s.failNext("PUT", "/api/notes", { status: 409, body: { error: "Note has changed", note: latest } });

test("on a conflict, can save over the other version", async () => {
  const { server, user, dialog, title } = await openNote(conflict);
  await user.type(title, "x");
  await user.click(button("Save changes", dialog));
  expect(await dialog.findByRole("alert")).toHaveTextContent("changed somewhere else");
  expect(title).toHaveValue("Firstx");
  await user.click(button("Save my version", dialog));
  await dialogGone();
  expect(server.writes().at(-1).body).toMatchObject({ title: "Firstx", revision: 4 });
});

test("on a conflict, can switch to the other version", async () => {
  const { user, dialog, title } = await openNote(conflict);
  await user.type(title, "x");
  await user.click(button("Save changes", dialog));
  await user.click(await dialog.findByRole("button", { name: "Use the other version" }));
  expect(title).toHaveValue("Changed elsewhere");
  await user.click(button("Close", dialog));
  await dialogGone();
  expect(cards()).toEqual(["Changed elsewhere"]);
});

// ---------- Pin, archive and color ----------

test("pinned notes get their own section, and lose it when unpinned", async () => {
  const { user } = open({ notes: [first, second] });
  await user.click(await findButton("Pin note: First"));
  await screen.findByRole("heading", { name: "Pinned" });
  expect(cards("Pinned notes")).toEqual(["First"]);
  expect(cards()).toEqual(["Another"]);
  await user.click(button("Unpin note: First"));
  await waitFor(() => expect(cards()).toEqual(["Another", "First"]));
});

test("archiving can be undone, and brings the pin back", async () => {
  const { server, user } = open({ notes: [{ ...first, pinned: true }, second] });
  await chooseFromMenu(user, "First", "Archive");
  expect(await screen.findByText("Note archived")).toBeInTheDocument();
  expect(cards()).toEqual(["Another"]);
  await user.click(button("Undo"));
  await waitFor(() => expect(cards("Pinned notes")).toEqual(["First"]));
  expect(server.writes().at(-1).body).toEqual({ archived: false, pinned: true });
});

test("an archived note is listed in the archive and can be moved out", async () => {
  const { user } = open({ notes: [{ ...first, archived: true }] }, { path: "/archive" });
  await chooseFromMenu(user, "First", "Move out of archive");
  await screen.findByRole("heading", { name: "The archive is empty" });
  await goTo(user, "Notes");
  expect(await findButton("First")).toBeInTheDocument();
});

test("sets a color, and goes back to the old one if saving fails", async () => {
  const { server, user } = open({ notes: [first] });
  await chooseFromMenu(user, "First", "Color");
  await user.click(await screen.findByRole("radio", { name: "Blue" }));
  await waitFor(() => expect(server.db.notes[0].color).toBe("blue"));
  server.failNext("PATCH", "/api/notes", 500);
  await user.click(screen.getByRole("radio", { name: "Red" }));
  expect(await screen.findByText(/Could not update the note/)).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Blue" })).toBeChecked();
});

// ---------- Trash ----------

test("delete moves a note to the trash, and can be undone", async () => {
  const { server, user } = open({ notes: [first, second] });
  await user.click(await findButton("Delete note: First"));
  expect(await screen.findByText("Note moved to the trash")).toBeInTheDocument();
  expect(cards()).toEqual(["Another"]);
  await user.click(button("Undo"));
  await waitFor(() => expect(cards()).toHaveLength(2));
  expect(server.writes().map((c) => c.path)).toEqual(["/api/notes/1/trash", "/api/notes/1/restore"]);
});

test("a failed delete keeps the note and shows an error", async () => {
  const { user } = open({ notes: [first] }, { before: (s) => s.failNext("POST", "/api/notes/1/trash", 500) });
  await user.click(await findButton("Delete note: First"));
  expect(await screen.findByText(/Could not delete the note/)).toBeInTheDocument();
  expect(cards()).toEqual(["First"]);
});

const trashed = { ...first, trashed_at: "2026-01-03T00:00:00Z", purge_at: new Date(Date.now() + 9.5 * 864e5).toISOString() };

test("the trash shows the time left, and restores", async () => {
  const { user } = open({ notes: [trashed] }, { path: "/trash" });
  expect(await screen.findByText("Deleted for good in 10 days")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^(Edit|Pin|Delete) note/ })).not.toBeInTheDocument();
  await user.click(button("Restore note: First"));
  await screen.findByRole("heading", { name: "The trash is empty" });
  await goTo(user, "Notes");
  expect(await findButton("First")).toBeInTheDocument();
});

test("a trashed note opens to read, not to edit", async () => {
  const { user } = open({ notes: [trashed] }, { path: "/trash" });
  await user.click(await findButton("First"));
  const dialog = within(await screen.findByRole("dialog", { name: "Note in the trash" }));
  expect(dialog.getByLabelText("Note")).toHaveAttribute("readonly");
  expect(dialog.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
  expect(button("Restore", dialog)).toBeInTheDocument();
});

test("deleting for good and emptying the trash both ask first", async () => {
  const { server, user } = open({ notes: [trashed, { ...second, trashed_at: trashed.trashed_at, purge_at: trashed.purge_at }] }, { path: "/trash" });
  await user.click(await findButton("Delete for good note: First"));
  await user.click(await findButton("Cancel"));
  expect(server.writes()).toEqual([]);
  await user.click(await findButton("Delete for good note: First"));
  await user.click(await findButton("Delete for good"));
  await waitFor(() => expect(cards()).toEqual(["Another"]));
  await user.click(await findButton("Empty trash"));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Empty trash" }));
  expect(await screen.findByRole("heading", { name: "The trash is empty" })).toBeInTheDocument();
});

// ---------- Labels ----------

test("a label page shows its notes, and new notes there get the label", async () => {
  const { server, user } = open({ notes: [{ ...first, label_ids: ["w"] }, second], labels: [work] });
  await user.click(await screen.findByRole("link", { name: "Work" }));
  expect(await screen.findByRole("heading", { name: "Work" })).toBeInTheDocument();
  expect(cards()).toEqual(["First"]);
  await user.type(screen.getByLabelText("Note"), "New one");
  await user.click(button("Save note"));
  await waitFor(() => expect(cards()).toHaveLength(2));
  expect(server.writes().at(-1).body.labelIds).toEqual(["w"]);
});

test("puts labels on a note, including one made on the spot", async () => {
  const { server, user } = open({ notes: [first], labels: [work] });
  await chooseFromMenu(user, "First", "Labels");
  await user.click(await screen.findByRole("checkbox", { name: "Work" }));
  await user.type(screen.getByLabelText("New label"), "Home{Enter}");
  expect(await screen.findByRole("checkbox", { name: "Home" })).toBeChecked();
  await user.click(button("Save labels"));
  await waitFor(() => expect(server.db.notes[0].label_ids).toEqual(["label-2", "w"]));
  const tags = await screen.findByRole("list", { name: "Labels on this note" });
  expect(tags).toHaveTextContent("HomeWork");
});

test("a duplicate label name is explained and kept for correction", async () => {
  const { user } = open({ labels: [work] });
  await user.click(await findButton("Edit labels"));
  await user.type(await screen.findByLabelText("New label"), "Work{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("You already have a label with this name");
  expect(screen.getByLabelText("New label")).toHaveValue("Work");
});

test("deleting a label asks first, keeps its notes, and leaves its page", async () => {
  const { server, user } = open({ notes: [{ ...first, label_ids: ["w"] }], labels: [work] }, { path: "/label/w" });
  await user.click(await findButton("Edit labels"));
  await user.click(await findButton("Delete label: Work"));
  await user.click(await findButton("Delete label"));
  await waitFor(() => expect(server.db.labels).toEqual([]));
  await user.click(await findButton("Done"));
  expect(await screen.findByRole("heading", { name: "Your notes" })).toBeInTheDocument();
  expect(cards()).toEqual(["First"]);
});

test("an address with an unknown label explains itself", async () => {
  open({ notes: [first] }, { path: "/label/gone" });
  expect(await screen.findByRole("heading", { name: "This label no longer exists" })).toBeInTheDocument();
});

// ---------- Moving around ----------

test("a half-written note survives a visit to the archive", async () => {
  const { user } = open({ notes: [first] });
  await findButton("First");
  await user.type(screen.getByLabelText("Note"), "Half a thought");
  await goTo(user, "Archive");
  await screen.findByRole("heading", { name: "The archive is empty" });
  await goTo(user, "Notes");
  await findButton("First");
  expect(screen.getByLabelText("Note")).toHaveValue("Half a thought");
});

test("signs out from the account menu", async () => {
  const { user } = open();
  await user.click(button("Account"));
  expect(screen.getByText("a@example.com")).toBeInTheDocument();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
