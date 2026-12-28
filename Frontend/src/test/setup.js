import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

configure({ asyncUtilTimeout: 3000 }); // One second is too short on a busy computer.

afterEach(() => {
  localStorage.clear();
  cleanup();
  vi.unstubAllGlobals();
});

// jsdom has no matchMedia, which MUI uses for screen size and dark mode.
window.matchMedia ??= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
});
