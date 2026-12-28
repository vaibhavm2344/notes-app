import { afterEach, expect, test, vi } from "vitest";
import { dropDraft, forgetDrafts, keepDraft, listDrafts, readDraft } from "../drafts";
import { bodyFromText } from "../editor/content";

const draft = (text) => ({ title: "", body: bodyFromText(text), revision: 1 });

afterEach(() => vi.useRealTimers());

test("drafts are kept per person and note, newest first", () => {
  vi.useFakeTimers();
  keepDraft("a", "1", draft("one"));
  vi.advanceTimersByTime(1000);
  keepDraft("a", "2", draft("two"));
  keepDraft("ab", "1", draft("other"));
  expect(listDrafts("a").map((d) => d.id)).toEqual(["2", "1"]);
  dropDraft("a", "1");
  expect(readDraft("a", "1")).toBeNull();
  forgetDrafts("a");
  expect(listDrafts("a")).toEqual([]);
  expect(listDrafts("ab")).toHaveLength(1);
});

test("damaged and month-old drafts are removed", () => {
  localStorage.setItem("notes.draft.a.x", "{oops");
  localStorage.setItem("notes.draft.a.y", JSON.stringify({ title: 5 }));
  keepDraft("a", "old", draft("old"));
  vi.useFakeTimers({ now: Date.now() + 31 * 864e5 });
  expect(listDrafts("a")).toEqual([]);
  expect(localStorage).toHaveLength(0);
});

test("says so when the browser cannot keep anything", () => {
  const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
  expect(keepDraft("a", "1", draft("x"))).toBe(false);
  full.mockRestore();
});
