import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import AppRoutes from "../components/AppRoutes";
import { keepDraft, listDrafts, newNoteId } from "../drafts";
import theme from "../theme";
import { bodyFromText, measure } from "../editor/content";
import { makeNote, startFakeServer } from "./fakeServer";

// The real editor needs a real browser. This one keeps the text only.
vi.mock("../editor/RichTextEditor", () => ({
  default: ({ initialBody, heading, isReadOnly, onChange }) => (
    <>
    {heading}
    <textarea
      aria-label="Note"
      defaultValue={measure(initialBody).text}
      readOnly={isReadOnly}
      onChange={(event) => onChange(bodyFromText(event.target.value))}
    />
    </>
  ),
}));

const signOut = vi.fn();
vi.mock("@clerk/react", () => ({
  Show: ({ when, children }) => (when === "signed-in" ? children : null),
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "user_1" }),
  useClerk: () => ({ signOut }),
  useUser: () => ({ user: { firstName: "Asha", fullName: "Asha Rao", primaryEmailAddress: { emailAddress: "a@example.com" } } }),
}));

const first = makeNote("1", "First", "Buy milk", { created_at: "2026-01-02T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" });
const second = makeNote("2", "Another", "Call the bank", { created_at: "2026-01-05T00:00:00Z", updated_at: "2026-01-05T00:00:00Z" });
const work = { id: "w", name: "Work", color: "red" };
const college = { id: "c", name: "College", parent_id: null };
const maths = { id: "m", name: "Maths", parent_id: "c" };

function open(data = {}, { path = "/", before } = {}) {
  const server = startFakeServer(data);
  before?.(server);
  const router = createMemoryRouter([{ path: "*", element: <AppRoutes /> }], { initialEntries: [path] });
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
  return { server, router, user: userEvent.setup() };
}

afterEach(() => vi.useRealTimers());

const button = (name, scope = screen) => scope.getByRole("button", { name });
const findButton = (name) => screen.findByRole("button", { name });
// Links in the sidebar also say how many notes there are.
const link = (name) => new RegExp(`^${name}(, \\d+ notes?)?$`);
const goTo = (user, name) => user.click(screen.getByRole("link", { name: link(name) }));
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

test("loads the next page on request, and keeps the first if that fails", async () => {
  const { server, user } = open({ notes: [first, second], pageSize: 1 });
  await findButton("First");
  expect(cards()).toEqual(["First"]);
  expect(screen.getByText("2 notes")).toBeInTheDocument();
  server.failNext("GET", "/api/notes", 429);
  await user.click(button("Show more notes"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
  expect(cards()).toEqual(["First"]);
  await user.click(button("Show more notes"));
  await waitFor(() => expect(cards()).toEqual(["Another", "First"]));
  expect(screen.queryByRole("button", { name: "Show more notes" })).not.toBeInTheDocument();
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

test("searches on the server once typing pauses, and recovers from no results", async () => {
  const { server, user } = open({ notes: [first, second] });
  await findButton("First");
  const search = screen.getByRole("combobox", { name: "Search notes" });
  await user.type(search, "bank");
  await waitFor(() => expect(cards()).toEqual(["Another"]));
  expect(screen.getByText("1 note found")).toBeInTheDocument();
  expect(server.calls.filter((c) => c.path.includes("q=")).map((c) => c.path)).toEqual([
    "/api/notes?view=active&q=bank&sort=edited",
  ]);
  await user.clear(search);
  await user.type(search, "zebra");
  expect(await screen.findByText("Nothing matches “zebra”")).toBeInTheDocument();
  await user.click(button("Show all notes"));
  await waitFor(() => expect(cards()).toHaveLength(2));
});

test("combines filters, counts them, and clears them", async () => {
  const { server, user } = open({
    notes: [first, { ...second, label_ids: ["w"], folder_id: "c" }, { ...first, id: "3", title: "Old", archived: true, updated_at: "2026-01-01T00:00:00Z" }],
    labels: [work],
    folders: [college],
  });
  await findButton("First");
  await user.click(button("Filter"));
  const filter = within(await screen.findByRole("dialog", { name: "Filter notes" }));
  await user.click(filter.getByRole("checkbox", { name: "Include archived notes" }));
  fireEvent.change(filter.getByLabelText("Up to"), { target: { value: "2026-01-03" } });
  await waitFor(() => expect(filter.getByRole("button", { name: "Clear filters" })).toBeEnabled());
  await user.click(button("Done", filter));
  await waitFor(() => expect(cards()).toEqual(["First", "Old"]));
  expect(screen.getByText(/^Archived,/)).toBeInTheDocument();
  await user.click(button("Filter (2)"));
  await user.click(await findButton("Clear filters"));

  await user.click(screen.getByRole("combobox", { name: "Folder" }));
  await user.click(await screen.findByRole("option", { name: "College" }));
  await user.click(screen.getByRole("combobox", { name: /Has all these labels/ }));
  await user.click(await screen.findByRole("option", { name: "Work" }));
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("combobox", { name: "Contains" }));
  await user.click(await screen.findByRole("option", { name: "Code" }));
  await user.click(await screen.findByRole("checkbox", { name: "Has attachments" }));
  await user.click(button("Done"));
  await findButton("Filter (4)");
  const asked = Object.fromEntries(new URL(server.calls.filter((c) => c.path.startsWith("/api/notes?")).at(-1).path, "http://x").searchParams);
  expect(asked).toEqual({ view: "active", label: "w", folder: "c", has: "file,code", sort: "edited" });
});

test("quick filters switch on and off", async () => {
  const { server, user } = open({ notes: [first, { ...second, checklist: { done: 1, total: 3 } }] });
  await findButton("First");
  expect(screen.getByText("1 of 3 done")).toBeInTheDocument();
  await user.click(button("Checklists"));
  expect(button("Checklists")).toHaveAttribute("aria-pressed", "true");
  expect(await findButton("Filter (1)")).toBeInTheDocument();
  await waitFor(() => expect(server.calls.at(-1).path).toContain("has=checklist"));
  await user.click(button("Edited this week"));
  await waitFor(() => expect(server.calls.at(-1).path).toContain("by=edited&from="));
  await user.click(button("All"));
  await waitFor(() => expect(cards()).toHaveLength(2));
  expect(button("All")).toHaveAttribute("aria-pressed", "true");
});

test("marks the words that match, also far down in a note", async () => {
  const { user } = open({ notes: [first, { ...second, content: "the bank card", match: "the bank card" }] });
  await findButton("First");
  await user.type(screen.getByRole("combobox", { name: "Search notes" }), "bank");
  await waitFor(() => expect(cards()).toEqual(["Another"]));
  expect(screen.getByText("bank", { selector: "mark" })).toBeInTheDocument();
});

test("Ctrl+K goes to the search box, which offers recent searches until sign-out", async () => {
  const { user } = open({ notes: [first, second] });
  await findButton("First");
  await user.keyboard("{Control>}k{/Control}");
  const search = screen.getByRole("combobox", { name: "Search notes" });
  expect(search).toHaveFocus();
  await user.keyboard("bank{Enter}");
  await waitFor(() => expect(cards()).toEqual(["Another"]));
  await user.keyboard("{Escape}");
  expect(search).toHaveValue("");
  await user.keyboard("{ArrowDown}");
  await user.click(await screen.findByRole("option", { name: "bank" }));
  expect(search).toHaveValue("bank");
  await user.click(button(/^Account/));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(localStorage.getItem("notes.recentSearches")).toBeNull();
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

const editorGone = () => waitFor(() => expect(screen.queryByLabelText("Title")).not.toBeInTheDocument());
const status = () => screen.getByTestId("save-status").textContent;

async function openNote({ data = first, before } = {}) {
  const app = open({ notes: [data] }, { before });
  await app.user.click(await findButton(data.title));
  await screen.findByLabelText("Note");
  return { ...app, title: screen.getByLabelText("Title"), content: screen.getByLabelText("Note") };
}

test("looking at a note saves nothing", async () => {
  const { server, user, title, content } = await openNote();
  expect(title).toHaveValue("First");
  expect(content).toHaveValue("Buy milk");
  await user.click(button("Done"));
  await editorGone();
  expect(server.writes()).toEqual([]);
});

test("the edit button opens the editor", async () => {
  const { user } = open({ notes: [first] });
  await user.click(await findButton("Edit note: First"));
  expect(await screen.findByLabelText("Title")).toHaveValue("First");
});

test("saves by itself after a pause, and updates the card", async () => {
  const { server, user, content } = await openNote();
  await user.type(content, " and tea");
  expect(status()).toBe("Not saved yet");
  await waitFor(() => expect(status()).toMatch(/^Saved /), { timeout: 3000 });
  expect(server.writes()).toEqual([
    { method: "PUT", path: "/api/notes/1", body: { title: "First", body: bodyFromText("Buy milk and tea"), revision: 0 } },
  ]);
  await user.click(button("Done"));
  await editorGone();
  expect(screen.getByText("Buy milk and tea")).toBeInTheDocument();
});

test("Done saves at once and closes", async () => {
  const { server, user, title } = await openNote();
  await user.type(title, "!");
  await user.click(button("Done"));
  await editorGone();
  expect(server.db.notes[0].title).toBe("First!");
});

test("a new note is created once and then updated", async () => {
  const { server, user } = open();
  await user.click(await findButton("New note"));
  await user.type(await screen.findByLabelText("Note"), "Milk");
  await waitFor(() => expect(status()).toMatch(/^Saved /), { timeout: 3000 });
  await user.type(screen.getByLabelText("Title"), "Shop");
  await user.click(button("Done"));
  await editorGone();
  expect(server.writes().map((c) => c.method)).toEqual(["POST", "PUT"]);
  expect(cards()).toEqual(["Shop"]);
});

test("a new note left empty is not created", async () => {
  const { server, user } = open();
  await user.click(await findButton("New note"));
  await screen.findByLabelText("Note");
  await user.click(button("Done"));
  await editorGone();
  expect(server.writes()).toEqual([]);
});

test("if saving fails, says so, keeps the text and lets you save again", async () => {
  const { server, user, content } = await openNote({ before: (s) => s.failNext("PUT", "/api/notes", "offline") });
  await user.type(content, "!");
  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("You are offline. Your text is kept on this device");
  expect(status()).toBe("Offline. Kept on this device");
  act(() => void window.dispatchEvent(new Event("online")));
  await waitFor(() => expect(status()).toMatch(/^Saved /));
  expect(content).toHaveValue("Buy milk!");
  expect(server.db.notes[0].preview).toBe("Buy milk!");
});

// What the browser says about the connection. Restored after each test.
function setOnline(isOnline) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: isOnline });
  act(() => void window.dispatchEvent(new Event(isOnline ? "online" : "offline")));
}
afterEach(() => delete navigator.onLine);

test("closing offline is instant, and the note is saved by itself later", async () => {
  const { server, user, content } = await openNote();
  setOnline(false);
  await user.type(content, "!");
  expect(status()).toBe("Offline. Kept on this device");
  await user.click(button("Done"));
  await editorGone();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(await screen.findByText(/You are offline. “First” is kept on this device/)).toBeInTheDocument();
  expect(server.writes()).toEqual([]);
  setOnline(true);
  await waitFor(() => expect(server.db.notes[0].preview).toBe("Buy milk!"));
  await waitFor(() => expect(screen.queryByText(/“First”/)).not.toBeInTheDocument());
  expect(screen.getByText("Buy milk!")).toBeInTheDocument();
});

test("a new note written offline is made once the connection returns", async () => {
  const { server, user } = open();
  await user.click(await findButton("New note"));
  setOnline(false);
  await user.type(await screen.findByLabelText("Note"), "Idea");
  await user.click(button("Done"));
  await editorGone();
  expect(await screen.findByText(/“Idea” is kept on this device/)).toBeInTheDocument();
  setOnline(true);
  await waitFor(() => expect(server.db.notes.map((n) => n.preview)).toEqual(["Idea"]));
  expect(await findButton("Untitled")).toBeInTheDocument();
});

test("a server that does not answer never holds the page for long", async () => {
  const { server, user, content } = await openNote();
  server.failNext("PUT", "/api/notes", "hang");
  await user.type(content, "!");
  await user.click(button("Done"));
  expect(await findButton("Saving…")).toBeDisabled();
  await waitFor(() => expect(screen.queryByLabelText("Title")).not.toBeInTheDocument(), { timeout: 4500 });
  await waitFor(() => expect(server.db.notes[0].preview).toBe("Buy milk!"));
  await waitFor(() => expect(listDrafts("user_1")).toEqual([]));
}, 10_000);

test("going offline ends a request that is on its way", async () => {
  const { server, user, content } = await openNote();
  server.failNext("PUT", "/api/notes", "hang");
  await user.type(content, "!");
  await waitFor(() => expect(status()).toBe("Saving…"), { timeout: 3000 });
  setOnline(false);
  await waitFor(() => expect(status()).toBe("Offline. Kept on this device"));
  await user.click(button("Done"));
  await editorGone();
});

test("a note saved later never overwrites a change from elsewhere", async () => {
  const { server, user, content } = await openNote();
  setOnline(false);
  await user.type(content, "!");
  await user.click(button("Done"));
  await editorGone();
  Object.assign(server.db.notes[0], { title: "Changed elsewhere", body: bodyFromText("Theirs"), preview: "Theirs", revision: 5 });
  setOnline(true);
  expect(await screen.findByText(/“First” could not be saved by itself/)).toBeInTheDocument();
  expect(server.db.notes[0].preview).toBe("Theirs");
  await user.click(button("Open"));
  expect(await screen.findByRole("button", { name: "Save my version" }, { timeout: 3000 })).toBeInTheDocument();
  expect(screen.getByLabelText("Note")).toHaveValue("Buy milk!");
});

test("a list or note that could not load comes back with the connection", async () => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
  open({ notes: [first] }, { path: "/note/1" });
  expect(await screen.findByText(/Could not open the note. Check your connection/)).toBeInTheDocument();
  setOnline(true);
  expect(await screen.findByLabelText("Title")).toHaveValue("First");
});

test("closing asks first if the text can never be saved as it is", async () => {
  const { server, user, content } = await openNote();
  server.failNext("PUT", "/api/notes", { status: 400, body: { error: "No" } });
  await user.type(content, "!");
  await user.click(button("Done"));
  await user.click(await findButton("Keep editing"));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(content).toHaveValue("Buy milk!");
  server.failNext("PUT", "/api/notes", { status: 400, body: { error: "No" } });
  await user.click(button("Done"));
  await user.click(await findButton("Close without saving"));
  await editorGone();
  expect(listDrafts("user_1")).toEqual([]);
});

test("if the answer to a save is lost, the retry does not look like a conflict", async () => {
  const { server, user, content } = await openNote({ before: (s) => s.failNext("PUT", "/api/notes", "lost answer") });
  await user.type(content, "!");
  await screen.findByRole("alert", {}, { timeout: 3000 });
  await user.type(content, "?");
  await waitFor(() => expect(status()).toMatch(/^Saved /), { timeout: 3000 });
  expect(screen.queryByText(/changed somewhere else/)).not.toBeInTheDocument();
  expect(server.db.notes[0].preview).toBe("Buy milk!?");
});

test("if the answer to creating a note is lost, there is still only one note", async () => {
  const { server, user } = open({}, { before: (s) => s.failNext("POST", "/api/notes", "lost answer") });
  await user.click(await findButton("New note"));
  await user.type(await screen.findByLabelText("Note"), "Milk");
  await screen.findByRole("alert", {}, { timeout: 3000 });
  await user.type(screen.getByLabelText("Note"), " and tea");
  await user.click(button("Done"));
  await editorGone();
  expect(server.db.notes.map((n) => n.preview)).toEqual(["Milk and tea"]);
});

test("clearing a note does not save it empty", async () => {
  const { server, user, title, content } = await openNote();
  await user.clear(title);
  await user.clear(content);
  expect(status()).toBe("Not saved: a note needs some text");
  await user.click(button("Done"));
  await user.click(await findButton("Close without saving"));
  await editorGone();
  expect(server.db.notes[0].title).toBe("First");
});

test("text over the limit is kept and explained", async () => {
  const { user, title } = await openNote();
  await user.clear(title);
  await user.click(title);
  await user.paste("x".repeat(312));
  expect(screen.getByRole("alert")).toHaveTextContent("12 characters over the limit of 300");
  expect(title.value).toHaveLength(312);
});

test("if a note cannot be opened, explains and tries again", async () => {
  const { server, user } = open({ notes: [first] });
  await findButton("First");
  server.failNext("GET", "/api/notes/1", 500);
  await user.click(button("First"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not open the note");
  await user.click(button("Try again"));
  expect(await screen.findByLabelText("Title")).toHaveValue("First");
});

// Someone changes the note elsewhere while it is open here.
async function openConflict() {
  const app = await openNote();
  Object.assign(app.server.db.notes[0], { title: "Changed elsewhere", body: bodyFromText("Their text"), revision: 4 });
  await app.user.type(app.title, "x");
  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("changed somewhere else");
  return app;
}

test("on a conflict, saves nothing until you choose your version", async () => {
  const { server, user, title } = await openConflict();
  await user.type(title, "y");
  expect(server.writes()).toHaveLength(1);
  expect(server.db.notes[0].title).toBe("Changed elsewhere");
  await user.click(button("Save my version"));
  await waitFor(() => expect(server.writes().at(-1).body.keepCurrent).toBe(true));
  await waitFor(() => expect(status()).toMatch(/^Saved /));
  expect(server.db.notes[0]).toMatchObject({ title: "Firstxy", revision: 5 });
});

test("on a conflict, can switch to the other version", async () => {
  const { server, user } = await openConflict();
  await user.click(button("Use the other version"));
  expect(screen.getByLabelText("Title")).toHaveValue("Changed elsewhere");
  expect(screen.getByLabelText("Note")).toHaveValue("Their text");
  await user.click(button("Done"));
  await editorGone();
  expect(cards()).toEqual(["Changed elsewhere"]);
  expect(server.writes()).toHaveLength(1);
});

test("deleting from the editor keeps the newest text in the trash", async () => {
  const { server, user, content } = await openNote();
  await user.type(content, "!");
  await user.click(button("Move to trash"));
  expect(await screen.findByText("Note moved to the trash")).toBeInTheDocument();
  expect(server.db.notes[0].preview).toBe("Buy milk!");
  expect(server.db.notes[0].trashed_at).not.toBeNull();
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
  await goTo(user, "All notes");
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
  await goTo(user, "All notes");
  expect(await findButton("First")).toBeInTheDocument();
});

test("a trashed note opens to read, not to edit", async () => {
  const { user } = open({ notes: [trashed] }, { path: "/trash" });
  await user.click(await findButton("First"));
  expect(await screen.findByLabelText("Note")).toHaveAttribute("readonly");
  expect(screen.getByLabelText("Title")).toHaveAttribute("readonly");
  expect(button("Restore")).toBeInTheDocument();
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

const labelPanel = async () => within(await screen.findByRole("dialog", { name: "Labels" }));
const panelGone = (name) => waitFor(() => expect(screen.queryByRole("dialog", { name })).not.toBeInTheDocument());
async function placeMenu(user, name, item) {
  await user.click(await findButton(`Options for ${name}`));
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

test("a label page shows its notes, and new notes there get the label", async () => {
  const { server, user } = open({ notes: [{ ...first, label_ids: ["w"] }, second], labels: [work] });
  await user.click(await screen.findByRole("link", { name: "Work, 1 note" }));
  expect(await screen.findByRole("heading", { name: "Work" })).toBeInTheDocument();
  await waitFor(() => expect(cards()).toEqual(["First"]));
  await user.click(button("New note"));
  await user.type(await screen.findByLabelText("Note"), "New one");
  await user.click(button("Done"));
  await editorGone();
  expect(cards()).toHaveLength(2);
  expect(server.writes().at(-1).body.labelIds).toEqual(["w"]);
  expect(await screen.findByRole("link", { name: "Work, 2 notes" })).toBeInTheDocument();
});

test("puts labels on a note, including one made on the spot", async () => {
  const { server, user } = open({ notes: [first], labels: [work] });
  await chooseFromMenu(user, "First", "Labels");
  const panel = await labelPanel();
  await user.click(panel.getByRole("checkbox", { name: "Work" }));
  await waitFor(() => expect(server.db.notes[0].label_ids).toEqual(["w"]));
  await user.type(panel.getByLabelText("New label"), "Home{Enter}");
  expect(await panel.findByRole("checkbox", { name: "Home" })).toBeChecked();
  await user.click(button("Done", panel));
  await panelGone("Labels");
  expect(server.db.notes[0].label_ids).toEqual(["w", "label-2"]);
  expect(screen.getByRole("list", { name: "Labels on this note" })).toHaveTextContent("HomeWork");
});

test("a label that could not be saved is unticked again", async () => {
  const { server, user } = open({ notes: [first], labels: [work] });
  await chooseFromMenu(user, "First", "Labels");
  const panel = await labelPanel();
  server.failNext("PATCH", "/api/notes", 500);
  await user.click(panel.getByRole("checkbox", { name: "Work" }));
  expect(await panel.findByRole("alert")).toHaveTextContent("Could not update the note");
  expect(panel.getByRole("checkbox", { name: "Work" })).not.toBeChecked();
});

test("a label name that was typed but not added is still used", async () => {
  const { server, user } = open({ notes: [first] });
  await chooseFromMenu(user, "First", "Labels");
  const panel = await labelPanel();
  await user.type(panel.getByLabelText("New label"), "Travel");
  await user.click(button("Done", panel));
  await panelGone("Labels");
  expect(screen.getByRole("list", { name: "Labels on this note" })).toHaveTextContent("Travel");
  expect(server.db.labels.map((l) => l.name)).toEqual(["Travel"]);
});

test("labels can be chosen while writing a new note", async () => {
  const { server, user } = open({ labels: [work] });
  await user.click(await findButton("New note"));
  await screen.findByLabelText("Note");
  await user.click(button("Add label"));
  const panel = await labelPanel();
  await user.click(panel.getByRole("checkbox", { name: "Work" }));
  await user.click(button("Done", panel));
  await panelGone("Labels");
  expect(server.writes()).toEqual([]);
  await user.type(screen.getByLabelText("Note"), "Report");
  await user.click(button("Done"));
  await editorGone();
  expect(server.db.notes[0].label_ids).toEqual(["w"]);
});

test("labels can be changed while editing, without losing unsaved text", async () => {
  const { server, user } = open({ notes: [first], labels: [work] });
  await user.click(await findButton("First"));
  await user.type(await screen.findByLabelText("Note"), "!");
  await user.click(button("Add label"));
  const panel = await labelPanel();
  await user.click(panel.getByRole("checkbox", { name: "Work" }));
  await waitFor(() => expect(server.db.notes[0].label_ids).toEqual(["w"]));
  await user.click(button("Done", panel));
  await panelGone("Labels");
  await user.type(screen.getByLabelText("Note"), "?");
  await user.click(button("Done"));
  await editorGone();
  expect(server.db.notes[0]).toMatchObject({ preview: "Buy milk!?", label_ids: ["w"] });
});

test("makes and changes labels from the sidebar, and explains a name that is taken", async () => {
  const { server, user } = open({ labels: [work] });
  await user.click(await findButton("New label"));
  await user.type(await screen.findByLabelText("Name"), "Work{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("You already have a label with this name");
  await user.type(screen.getByLabelText("Name"), " trips");
  await user.click(screen.getByRole("combobox", { name: "Color" }));
  await user.click(await screen.findByRole("option", { name: "Blue" }));
  await user.click(button("Add label"));
  await panelGone("New label");
  expect(server.db.labels.at(-1)).toMatchObject({ name: "Work trips", color: "blue" });

  await placeMenu(user, "Work", "Edit label");
  await user.clear(await screen.findByLabelText("Name"));
  await user.type(screen.getByLabelText("Name"), "Office{Enter}");
  expect(await screen.findByRole("link", { name: "Office" })).toBeInTheDocument();
});

test("deleting a label asks first, keeps its notes, and leaves its page", async () => {
  const { server, user } = open({ notes: [{ ...first, label_ids: ["w"] }], labels: [work] }, { path: "/label/w" });
  await placeMenu(user, "Work", "Delete label");
  await user.click(await findButton("Delete label"));
  await waitFor(() => expect(server.db.labels).toEqual([]));
  expect(await screen.findByRole("heading", { name: /^Good .*, Asha$/ })).toBeInTheDocument();
  await waitFor(() => expect(cards()).toEqual(["First"]));
});

test("an address with an unknown label explains itself", async () => {
  open({ notes: [first] }, { path: "/label/gone" });
  expect(await screen.findByRole("heading", { name: "This label no longer exists" })).toBeInTheDocument();
});

// ---------- Folders ----------

test("folders are listed as a tree, and a folder page starts notes inside it", async () => {
  const { server, user } = open({ notes: [{ ...first, folder_id: "m" }, second], folders: [maths, college] });
  expect(await screen.findByText("College / Maths")).toBeInTheDocument();
  await screen.findByRole("link", { name: "College, 1 note" }); // Counts what is in Maths too.
  const links = within(screen.getByRole("list", { name: "Folders" })).getAllByRole("link");
  expect(links.map((l) => l.getAttribute("aria-label"))).toEqual(["College, 1 note", "College / Maths, 1 note"]);
  await user.click(links[1]);
  expect(await screen.findByRole("heading", { name: "College / Maths" })).toBeInTheDocument();
  await waitFor(() => expect(cards()).toEqual(["First"]));
  await user.click(button("New note"));
  await user.type(await screen.findByLabelText("Note"), "Algebra");
  await user.click(button("Done"));
  await editorGone();
  expect(server.db.notes.at(-1).folder_id).toBe("m");
});

test("a folder with others inside can be folded, and stays so", async () => {
  const { user } = open({ folders: [college, maths] });
  await screen.findByRole("link", { name: "College / Maths" });
  const arrow = button("Folders inside College");
  expect(arrow).toHaveAttribute("aria-expanded", "true");
  await user.click(arrow);
  expect(screen.queryByRole("link", { name: "College / Maths" })).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("notes.sidebar.folded"))).toEqual(["c"]);
  await user.click(arrow);
  expect(screen.getByRole("link", { name: "College / Maths" })).toBeInTheDocument();
});

test("a card names its first file, and compact notes are remembered", async () => {
  const { user } = open({ notes: [{ ...first, file_count: 3, file_name: "bill.pdf", cover_id: "p1" }] });
  expect(await screen.findByText("bill.pdf")).toBeInTheDocument();
  expect(screen.getByText("and 1 more")).toBeInTheDocument();
  await user.click(button("List"));
  expect(screen.getByRole("img", { name: "Photo in this note" })).toBeInTheDocument();
  await user.click(button("Settings"));
  await user.click(await screen.findByRole("combobox", { name: "Size of notes" }));
  await user.click(await screen.findByRole("option", { name: /^Compact/ }));
  await user.click(button("Done"));
  expect(localStorage.getItem("notes.density")).toBe("compact");
});

test("a list in the sidebar can be folded away, and stays so", async () => {
  const { user } = open({ folders: [college] });
  await screen.findByRole("link", { name: "College" });
  await user.click(button("Folders"));
  expect(screen.queryByRole("link", { name: "College" })).not.toBeInTheDocument();
  expect(localStorage.getItem("notes.sidebar.folders")).toBe("closed");
});

test("moves a note to a folder made on the spot, and it leaves the old folder's page", async () => {
  const { server, user } = open({ notes: [{ ...first, folder_id: "c" }], folders: [college] }, { path: "/folder/c" });
  await chooseFromMenu(user, "First", "Folder");
  expect(await screen.findByRole("menuitemradio", { name: "College" })).toBeChecked();
  await user.type(screen.getByRole("textbox", { name: "New folder" }), "Home");
  await user.click(button("Add and move"));
  expect(await screen.findByRole("heading", { name: "No notes in “College”" })).toBeInTheDocument();
  expect(server.db.notes[0].folder_id).toBe("folder-2");
});

test("a folder cannot be put inside itself, and deleting one keeps its notes", async () => {
  const { server, user } = open({ notes: [{ ...first, folder_id: "m" }], folders: [college, maths] }, { path: "/folder/m" });
  await placeMenu(user, "College", "Edit folder");
  await user.click(await screen.findByRole("combobox", { name: "Is in" }));
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["No other folder"]);
  await user.keyboard("{Escape}");
  await user.clear(screen.getByLabelText("Name"));
  await user.type(screen.getByLabelText("Name"), "School{Enter}");
  await placeMenu(user, "School / Maths", "Delete folder");
  expect(await screen.findByText(/The notes stay, and move to the folder above/)).toBeInTheDocument();
  await user.click(button("Delete folder"));
  await waitFor(() => expect(server.db.folders).toHaveLength(1));
  expect(await screen.findByRole("heading", { name: "School" })).toBeInTheDocument();
  await waitFor(() => expect(cards()).toEqual(["First"]));
});

// ---------- Templates ----------

test("a template fills a new note, which is saved with Done but not with Escape", async () => {
  const { server, user } = open();
  await user.click(await findButton("Templates"));
  await user.click(await findButton(/^Meeting notes/));
  expect((await screen.findByLabelText("Note")).value).toContain("Agenda");
  expect(screen.getByLabelText("Title").value).toMatch(/^Meeting, /);
  await user.keyboard("{Escape}");
  await editorGone();
  expect(server.writes()).toEqual([]);

  await user.click(await findButton("Templates"));
  await user.click(await findButton(/^Project plan/));
  await screen.findByLabelText("Note");
  await user.click(await findButton("Done"));
  await editorGone();
  expect(server.db.notes[0].title).toBe("Project: ");
});

// ---------- History ----------

const old = { revision: 2, title: "Before", content: "Old text", preview: "Old text", body: null, saved_at: "2026-01-01T10:00:00Z" };

test("shows an earlier version and puts it back, after saving what was typed", async () => {
  const { server, user } = open({ notes: [first], versions: [old] });
  await user.click(await findButton("First"));
  await user.type(await screen.findByLabelText("Note"), "!");
  await user.click(button("History"));
  const history = within(await screen.findByRole("dialog", { name: "Earlier versions" }));
  await waitFor(() => expect(history.getByLabelText("Note")).toHaveValue("Old text"));
  expect(history.getByLabelText("Note")).toHaveAttribute("readonly");
  await user.click(button("Restore this version", history));
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Before"));
  expect(screen.getByLabelText("Note")).toHaveValue("Old text");
  expect(server.writes().map((c) => c.method)).toEqual(["PUT", "POST"]);
  expect(server.writes()[1].body).toEqual({ revision: 1 });
  await user.click(button("Done"));
  await editorGone();
  expect(cards()).toEqual(["Before"]);
});

test("explains when there are no earlier versions", async () => {
  const { user } = open({ notes: [first] });
  await user.click(await findButton("First"));
  await user.click(await findButton("History"));
  expect(await screen.findByText(/There are none yet/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Restore this version" })).not.toBeInTheDocument();
});

// ---------- Text that was not saved ----------

const kept = (text, extra) => ({ title: "First", body: bodyFromText(text), ...extra });

test("a server error is not called offline, and can be tried again", async () => {
  const { user, content } = await openNote({ before: (s) => s.failNext("PUT", "/api/notes", 500) });
  await user.type(content, "!");
  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("Could not save your changes");
  expect(status()).toBe("Not saved. Trying again soon");
  await user.click(button("Save now"));
  await waitFor(() => expect(status()).toMatch(/^Saved /));
});

test("what is typed is kept in the browser until it is saved", async () => {
  const { user, content } = await openNote();
  await user.type(content, "!");
  await waitFor(() => expect(listDrafts("user_1")).toHaveLength(1));
  expect(listDrafts("user_1")[0]).toMatchObject({ id: "1", revision: 0, body: bodyFromText("Buy milk!") });
  await waitFor(() => expect(status()).toMatch(/^Saved /), { timeout: 3000 });
  expect(listDrafts("user_1")).toEqual([]);
});

test("after a crash, a note opens with the lost text and saves it", async () => {
  keepDraft("user_1", "1", kept("Buy milk and tea", { revision: 0 }));
  const { server } = open({ notes: [first] }, { path: "/note/1" });
  expect(await screen.findByLabelText("Note")).toHaveValue("Buy milk and tea");
  expect(screen.getByText(/It is back/)).toBeInTheDocument();
  await waitFor(() => expect(server.db.notes[0].preview).toBe("Buy milk and tea"), { timeout: 3000 });
  await waitFor(() => expect(listDrafts("user_1")).toEqual([]));
});

test("if the note changed meanwhile, lost text does not overwrite it", async () => {
  keepDraft("user_1", "1", kept("Mine", { revision: 0 }));
  const { server, user } = open({ notes: [{ ...first, revision: 3 }] }, { path: "/note/1" });
  await user.click(await screen.findByRole("button", { name: "Use the other version" }, { timeout: 3000 }));
  expect(screen.getByLabelText("Note")).toHaveValue("Buy milk");
  expect(server.db.notes[0].preview).toBe("Buy milk");
  expect(listDrafts("user_1")).toEqual([]);
});

test("a new note lost in a crash is saved from the list", async () => {
  keepDraft("user_1", newNoteId("k1"), kept("Idea", { title: "", clientKey: "k1", labelIds: ["w"], folderId: null }));
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
  const { server } = open({ labels: [work] });
  await waitFor(() => expect(server.db.notes[0]).toMatchObject({ preview: "Idea", label_ids: ["w"], clientKey: "k1" }));
  vi.restoreAllMocks();
  expect(await findButton("Untitled")).toBeInTheDocument();
  await waitFor(() => expect(listDrafts("user_1")).toEqual([]));
});

test("text that another tab may still be writing is left alone", async () => {
  keepDraft("user_1", "1", kept("Buy milk and", { revision: 0 }));
  const { server } = open({ notes: [first] });
  await findButton("First");
  expect(screen.queryByText(/kept on this device|Saving “/)).not.toBeInTheDocument();
  expect(server.writes()).toEqual([]);
});

test("another person's kept text is not shown", async () => {
  keepDraft("user_2", "1", kept("Secret", { revision: 0 }));
  open({ notes: [first] }, { path: "/note/1" });
  expect(await screen.findByLabelText("Note")).toHaveValue("Buy milk");
});

test("text of a note that is gone can become a new note", async () => {
  keepDraft("user_1", "9", kept("Rescue me", { revision: 0 }));
  const { server, user } = open({}, { path: "/note/9" });
  await user.click(await findButton("Save it as a new note"));
  expect(await screen.findByLabelText("Note")).toHaveValue("Rescue me");
  await waitFor(() => expect(server.db.notes.map((n) => n.preview)).toEqual(["Rescue me"]), { timeout: 3000 });
  expect(listDrafts("user_1").filter((d) => d.id === "9")).toEqual([]);
});

test("signing out with unsaved text asks first, and then removes it", async () => {
  signOut.mockClear();
  keepDraft("user_1", "1", kept("Buy milk!", { revision: 0 }));
  const { user } = open({ notes: [first] });
  await user.click(button(/^Account/));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  await user.click(await findButton("Cancel"));
  expect(signOut).not.toHaveBeenCalled();
  expect(listDrafts("user_1")).toHaveLength(1);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await user.click(button(/^Account/));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  await user.click(await findButton("Sign out"));
  expect(signOut).toHaveBeenCalledOnce();
  expect(listDrafts("user_1")).toEqual([]);
});

// ---------- The page of a note ----------

const at = (router) => router.state.location.pathname;

test("a note has its own address, which opens it directly", async () => {
  const { router, user } = open({ notes: [first, second] }, { path: "/note/1" });
  expect(await screen.findByLabelText("Title")).toHaveValue("First");
  expect(document.title).toBe("First | Notes");
  await user.click(button("Back to the list"));
  await editorGone();
  expect(at(router)).toBe("/");
  expect(await findButton("Another")).toBeInTheDocument();
});

test("a new note gets its address when it is first saved, and stays open", async () => {
  const { router, user } = open();
  await user.click(await findButton("New note"));
  expect(at(router)).toBe("/note/new");
  await user.type(await screen.findByLabelText("Note"), "Milk");
  await waitFor(() => expect(at(router)).toBe("/note/new-0"), { timeout: 3000 });
  expect(screen.getByLabelText("Note")).toHaveValue("Milk");
  await user.type(screen.getByLabelText("Note"), " and tea");
  await user.click(button("Done"));
  await editorGone();
  expect(at(router)).toBe("/");
  expect(screen.getByText("Milk and tea")).toBeInTheDocument();
});

test("the browser's Back button saves first, and returns to the same list", async () => {
  const { server, router, user } = open({ notes: [{ ...first, folder_id: "c" }], folders: [college] }, { path: "/folder/c" });
  await user.click(await findButton("First"));
  await user.type(await screen.findByLabelText("Note"), "!");
  act(() => void router.navigate(-1));
  await editorGone();
  expect(at(router)).toBe("/folder/c");
  expect(server.db.notes[0].preview).toBe("Buy milk!");
  expect(await findButton("First")).toHaveFocus();
});

test("if saving fails, Back asks first, and staying keeps the text and the address", async () => {
  const { server, router, user, content } = await openNote();
  server.failNext("PUT", "/api/notes", { status: 400, body: { error: "No" } });
  await user.type(content, "!");
  act(() => void router.navigate(-1));
  await user.click(await findButton("Keep editing"));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(at(router)).toBe("/note/1");
  expect(content).toHaveValue("Buy milk!");
  act(() => void router.navigate(-1));
  await editorGone();
  expect(server.db.notes[0].preview).toBe("Buy milk!");
});

test("pins, colors and archives from the editor, and keeps unsaved text", async () => {
  const { server, user, content } = await openNote();
  await user.type(content, "!");
  await user.click(button("Pin"));
  expect(await findButton("Unpin")).toHaveAttribute("aria-pressed", "true");
  await user.click(button("Note color"));
  await user.click(await screen.findByRole("radio", { name: "Blue" }));
  await waitFor(() => expect(server.db.notes[0].color).toBe("blue"));
  await user.keyboard("{Escape}");
  await user.click(await findButton("Archive"));
  await user.click(await findButton("Undo"));
  expect(await findButton("Archive")).toBeInTheDocument();
  await waitFor(() => expect(server.db.notes[0]).toMatchObject({ archived: false, pinned: true, color: "blue", preview: "Buy milk!" }));
  await user.click(button("Done"));
  await editorGone();
  expect(cards("Pinned notes")).toEqual(["First"]);
});

test("a filter and a search are still there after reading a note", async () => {
  const { user } = open({ notes: [first, second] });
  await findButton("First");
  await user.type(screen.getByRole("combobox", { name: "Search notes" }), "bank");
  await waitFor(() => expect(cards()).toEqual(["Another"]));
  await user.click(button("Another"));
  await screen.findByLabelText("Title");
  await user.keyboard("{Escape}");
  await editorGone();
  expect(screen.getByRole("combobox", { name: "Search notes" })).toHaveValue("bank");
  expect(cards()).toEqual(["Another"]);
});

// ---------- Settings and help ----------

test("settings change the theme, order and layout; help lists the shortcuts", async () => {
  const { user } = open({ notes: [first, second] });
  await findButton("First");
  await user.click(button("Settings"));
  await user.click(await screen.findByRole("combobox", { name: "Order of notes" }));
  await user.click(await screen.findByRole("option", { name: "Title A to Z" }));
  await user.click(screen.getByRole("combobox", { name: "Theme" }));
  await user.click(await screen.findByRole("option", { name: "Dark" }));
  await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
  await user.click(button("Done"));
  await user.click(await findButton("Help"));
  expect(await screen.findByText("Ctrl + Enter")).toBeInTheDocument();
  expect(localStorage.getItem("notes.sort")).toBe("title");
});

test("the Pinned page lists pinned notes only, and drops one that is unpinned", async () => {
  const { user } = open({ notes: [{ ...first, pinned: true }, second] });
  await user.click(await screen.findByRole("link", { name: "Pinned, 1 note" }));
  await waitFor(() => expect(cards()).toEqual(["First"]));
  await user.click(button("Unpin note: First"));
  expect(await screen.findByRole("heading", { name: "Nothing is pinned" })).toBeInTheDocument();
});

// ---------- Moving around ----------

test("signs out from the account menu", async () => {
  const { user } = open();
  await user.click(button(/^Account/));
  expect(screen.getByText("a@example.com")).toBeInTheDocument();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
