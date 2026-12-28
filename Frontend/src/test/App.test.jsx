import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test, vi } from "vitest";
import App from "../components/App";

vi.mock("@clerk/react", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "user_1" }),
  useClerk: () => ({ signOut: vi.fn() }),
  useUser: () => ({ user: null }),
}));

const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
const fail = (status) => new Response("stack trace", { status });
const note = { id: "1", title: "First", content: "Body" };

function renderApp(...responses) {
  const fetch = vi.fn();
  responses.forEach((r) => (r instanceof Error ? fetch.mockRejectedValueOnce(r) : fetch.mockResolvedValueOnce(r)));
  vi.stubGlobal("fetch", fetch);
  render(<MemoryRouter><App /></MemoryRouter>);
  return { fetch, user: userEvent.setup() };
}

test("lists notes", async () => {
  renderApp(ok([note]));
  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(await screen.findByText("First")).toBeInTheDocument();
});

test("shows an empty state", async () => {
  renderApp(ok([]));
  expect(await screen.findByText(/No notes yet/)).toBeInTheDocument();
});

test("a failed load shows an error, not an empty account, and can be retried", async () => {
  const { user } = renderApp(fail(500), ok([note]));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your notes");
  expect(screen.queryByText(/No notes yet/)).not.toBeInTheDocument();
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

test("deletes a note", async () => {
  const { fetch, user } = renderApp(ok([note]), ok("OK"));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  await waitFor(() => expect(screen.queryByText("First")).not.toBeInTheDocument());
  expect(fetch).toHaveBeenLastCalledWith("/api/notes/1", expect.objectContaining({ method: "DELETE" }));
});

test("a failed delete keeps the note and shows an error", async () => {
  const { user } = renderApp(ok([note]), fail(500));
  await user.click(await screen.findByRole("button", { name: "Delete note: First" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not delete the note");
  expect(screen.getByText("First")).toBeInTheDocument();
});
