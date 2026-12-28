import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { expect, test, vi } from "vitest";
import App from "../components/App";
import theme from "../theme";

const signOut = vi.fn();
vi.mock("@clerk/react", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "user_1" }),
  useClerk: () => ({ signOut }),
  useUser: () => ({ user: { primaryEmailAddress: { emailAddress: "a@example.com" } } }),
}));

const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
const list = (...notes) => ok({ notes, nextCursor: null });
const fail = (status) => new Response("stack trace", { status });
const first = { id: "1", title: "First", content: "Buy milk", created_at: "2026-01-02T00:00:00Z", revision: 0 };
const second = { id: "2", title: "Another", content: "Call the bank", created_at: "2026-01-05T00:00:00Z", revision: 0 };

function renderApp(...responses) {
  const fetch = vi.fn();
  responses.forEach((r) => (r instanceof Error ? fetch.mockRejectedValueOnce(r) : fetch.mockResolvedValueOnce(r)));
  vi.stubGlobal("fetch", fetch);
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </ThemeProvider>
  );
  return { fetch, user: userEvent.setup() };
}

const titles = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

test("shows a loading state, then the notes, newest first", async () => {
  renderApp(list(first, second));
  expect(screen.getByRole("status", { name: "Loading notes" })).toBeInTheDocument();
  await screen.findByText("First");
  expect(titles()).toEqual(["Another", "First"]);
  expect(screen.getByText("2 notes")).toBeInTheDocument();
});

test("loads every page", async () => {
  const { fetch } = renderApp(ok({ notes: [second], nextCursor: "abc" }), list(first));
  await screen.findByText("First");
  expect(titles()).toEqual(["Another", "First"]);
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([
    "/api/notes?limit=100",
    "/api/notes?limit=100&cursor=abc",
  ]);
});

test("if a later page fails, shows an error rather than part of the list", async () => {
  renderApp(ok({ notes: [second], nextCursor: "abc" }), fail(429));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
  expect(screen.queryByText("Another")).not.toBeInTheDocument();
});

test("shows an empty state", async () => {
  renderApp(list());
  expect(await screen.findByText("No notes yet")).toBeInTheDocument();
});

test("a failed load shows an error, not an empty account, and can be retried", async () => {
  const { user } = renderApp(fail(500), list(first));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your notes");
  expect(screen.queryByText("No notes yet")).not.toBeInTheDocument();
  expect(screen.queryByText(/stack trace/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("First")).toBeInTheDocument();
});

test("explains an ended session and a lost connection", async () => {
  const { user } = renderApp(fail(401), new TypeError("Failed to fetch"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sign in again");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Check your connection"));
});

test("searches titles and text, and recovers from no results", async () => {
  const { user } = renderApp(list(first, second));
  await screen.findByText("First");
  const search = screen.getByRole("textbox", { name: "Search notes" });
  await user.type(search, "BANK call");
  expect(titles()).toEqual(["Another"]);
  expect(screen.getByText("1 of 2 notes")).toBeInTheDocument();
  await user.clear(search);
  await user.type(search, "zebra");
  expect(screen.getByText("Nothing matches “zebra”")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Show all notes" }));
  expect(titles()).toHaveLength(2);
});

test("remembers the chosen layout and order", async () => {
  const { user } = renderApp(list(first, second));
  await screen.findByText("First");
  await user.click(screen.getByRole("combobox", { name: "Sort notes" }));
  await user.click(screen.getByRole("option", { name: "Oldest first" }));
  await user.click(screen.getByRole("button", { name: "List" }));
  expect(titles()).toEqual(["First", "Another"]);
  expect(localStorage.getItem("notes.sort")).toBe("oldest");
  expect(localStorage.getItem("notes.view")).toBe("list");
});

async function openNote(...responses) {
  const app = renderApp(list(first), ...responses);
  await app.user.click(await screen.findByRole("button", { name: "First" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Edit note" }));
  return { ...app, dialog, title: dialog.getByLabelText("Title"), content: dialog.getByLabelText("Note") };
}

const dialogGone = () =>
  waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit note" })).not.toBeInTheDocument());

test("opens a note, and closes at once when nothing changed", async () => {
  const { user, dialog, title, content } = await openNote();
  expect(title).toHaveValue("First");
  expect(content).toHaveValue("Buy milk");
  expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await user.click(dialog.getByRole("button", { name: "Close" }));
  await dialogGone();
});

test("the edit button opens the editor", async () => {
  const { user } = renderApp(list(first));
  await user.click(await screen.findByRole("button", { name: "Edit note: First" }));
  expect(within(await screen.findByRole("dialog")).getByLabelText("Title")).toHaveValue("First");
});

test("saves an edit and updates the card", async () => {
  const saved = { ...first, title: "First, revised", revision: 1, updated_at: "2026-02-03T12:00:00Z" };
  const { fetch, user, dialog, title } = await openNote(ok(saved));
  await user.type(title, ", revised");
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await dialogGone();
  expect(titles()).toEqual(["First, revised"]);
  expect(screen.getByText(/^Edited /)).toBeInTheDocument();
  const [path, options] = fetch.mock.lastCall;
  expect([path, options.method]).toEqual(["/api/notes/1", "PUT"]);
  expect(JSON.parse(options.body)).toEqual({ title: "First, revised", content: "Buy milk", revision: 0 });
});

test("a failed edit keeps the text and can be saved again", async () => {
  const { user, dialog, content } = await openNote(fail(500), ok({ ...first, content: "Buy milk!", revision: 1 }));
  await user.type(content, "!");
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  expect(await dialog.findByRole("alert")).toHaveTextContent("Could not save your changes");
  expect(content).toHaveValue("Buy milk!");
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await dialogGone();
});

test("a note cannot be edited down to nothing", async () => {
  const { user, dialog, title, content } = await openNote();
  await user.clear(title);
  await user.clear(content);
  expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
});

test("asks before discarding changes", async () => {
  const { fetch, user, title } = await openNote();
  await user.type(title, "x");
  await user.keyboard("{Escape}");
  await user.click(await screen.findByRole("button", { name: "Keep editing" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(title).toHaveValue("Firstx");
  await user.keyboard("{Escape}");
  await user.click(await screen.findByRole("button", { name: "Discard changes" }));
  await dialogGone();
  await waitFor(() => expect(titles()).toEqual(["First"]));
  expect(fetch).toHaveBeenCalledTimes(1);
});

const latest = { ...first, title: "Changed elsewhere", revision: 4 };
const conflict = () => new Response(JSON.stringify({ error: "Note has changed", note: latest }), { status: 409 });

test("on a conflict, can save over the other version", async () => {
  const { fetch, user, dialog, title } = await openNote(conflict(), ok({ ...first, title: "Firstx", revision: 5 }));
  await user.type(title, "x");
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  expect(await dialog.findByRole("alert")).toHaveTextContent("changed somewhere else");
  expect(title).toHaveValue("Firstx");
  await user.click(dialog.getByRole("button", { name: "Save my version" }));
  await dialogGone();
  expect(JSON.parse(fetch.mock.lastCall[1].body)).toMatchObject({ title: "Firstx", revision: 4 });
});

test("on a conflict, can switch to the other version", async () => {
  const { user, dialog, title } = await openNote(conflict());
  await user.type(title, "x");
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  await user.click(await dialog.findByRole("button", { name: "Use the other version" }));
  expect(title).toHaveValue("Changed elsewhere");
  expect(dialog.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Close" }));
  await dialogGone();
  expect(titles()).toEqual(["Changed elsewhere"]);
});

test("cancelling a delete sends nothing and keeps the note", async () => {
  const { fetch, user } = renderApp(list(first));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByText("First")).toBeInTheDocument();
});

test("deletes a note after confirmation", async () => {
  const { fetch, user } = renderApp(list(first), ok("OK"));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Delete note" }));
  expect(await screen.findByText("No notes yet")).toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith("/api/notes/1", expect.objectContaining({ method: "DELETE" }));
});

test("a note already deleted elsewhere is removed without an error", async () => {
  const { user } = renderApp(list(first), fail(404));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Delete note" }));
  expect(await screen.findByText("No notes yet")).toBeInTheDocument();
});

test("a failed delete keeps the note and shows an error", async () => {
  const { user } = renderApp(list(first), fail(500));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Delete note" }));
  expect(await screen.findByText(/Could not delete the note/)).toBeInTheDocument();
  expect(screen.getByText("First")).toBeInTheDocument();
});

test("signs out from the account menu", async () => {
  const { user } = renderApp(list());
  await user.click(screen.getByRole("button", { name: "Account" }));
  expect(screen.getByText("a@example.com")).toBeInTheDocument();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
