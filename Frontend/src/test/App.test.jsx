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
const fail = (status) => new Response("stack trace", { status });
const first = { id: "1", title: "First", content: "Buy milk", created_at: "2026-01-02T00:00:00Z" };
const second = { id: "2", title: "Another", content: "Call the bank", created_at: "2026-01-05T00:00:00Z" };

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
  renderApp(ok([first, second]));
  expect(screen.getByRole("status", { name: "Loading notes" })).toBeInTheDocument();
  await screen.findByText("First");
  expect(titles()).toEqual(["Another", "First"]);
  expect(screen.getByText("2 notes")).toBeInTheDocument();
});

test("shows an empty state", async () => {
  renderApp(ok([]));
  expect(await screen.findByText("No notes yet")).toBeInTheDocument();
});

test("a failed load shows an error, not an empty account, and can be retried", async () => {
  const { user } = renderApp(fail(500), ok([first]));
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
  const { user } = renderApp(ok([first, second]));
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
  const { user } = renderApp(ok([first, second]));
  await screen.findByText("First");
  await user.click(screen.getByRole("combobox", { name: "Sort notes" }));
  await user.click(screen.getByRole("option", { name: "Oldest first" }));
  await user.click(screen.getByRole("button", { name: "List" }));
  expect(titles()).toEqual(["First", "Another"]);
  expect(localStorage.getItem("notes.sort")).toBe("oldest");
  expect(localStorage.getItem("notes.view")).toBe("list");
});

test("opens a note to read it", async () => {
  const { user } = renderApp(ok([first]));
  await user.click(await screen.findByRole("button", { name: "First" }));
  const dialog = await screen.findByRole("dialog", { name: "First" });
  expect(within(dialog).getByText("Buy milk")).toBeInTheDocument();
});

test("cancelling a delete sends nothing and keeps the note", async () => {
  const { fetch, user } = renderApp(ok([first]));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByText("First")).toBeInTheDocument();
});

test("deletes a note after confirmation", async () => {
  const { fetch, user } = renderApp(ok([first]), ok("OK"));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Delete note" }));
  expect(await screen.findByText("No notes yet")).toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith("/api/notes/1", expect.objectContaining({ method: "DELETE" }));
});

test("a failed delete keeps the note and shows an error", async () => {
  const { user } = renderApp(ok([first]), fail(500));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await user.click(screen.getByRole("button", { name: "Delete note" }));
  expect(await screen.findByText(/Could not delete the note/)).toBeInTheDocument();
  expect(screen.getByText("First")).toBeInTheDocument();
});

test("signs out from the account menu", async () => {
  const { user } = renderApp(ok([]));
  await user.click(screen.getByRole("button", { name: "Account" }));
  expect(screen.getByText("a@example.com")).toBeInTheDocument();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
});
