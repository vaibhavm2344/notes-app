import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createAutosave } from "../autosave";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const temporary = Object.assign(new Error("offline"), { isTemporary: true });
const final = Object.assign(new Error("conflict"), { isFinal: true });

function setup(...results) {
  const sent = [];
  const states = [];
  const save = vi.fn(async (draft) => {
    sent.push(draft);
    const result = results.shift();
    if (result instanceof Error) throw result;
    await result;
  });
  const autosave = createAutosave({ save, onStatus: ({ state }) => states.push(state) });
  return { autosave, sent, states };
}
const pass = (ms) => vi.advanceTimersByTimeAsync(ms);
function gate() {
  let open;
  const promise = new Promise((resolve) => (open = resolve));
  return { promise, open };
}

test("saves once, a second after the last change", async () => {
  const { autosave, sent, states } = setup();
  autosave.change("a");
  await pass(900);
  autosave.change("ab");
  await pass(900);
  expect(sent).toEqual([]);
  await pass(100);
  expect(sent).toEqual(["ab"]);
  expect(states.at(-1)).toBe("saved");
  expect(autosave.isDirty()).toBe(false);
});

test("never runs two saves at once, and sends what was typed meanwhile", async () => {
  const slow = gate();
  const { autosave, sent } = setup(slow.promise);
  autosave.change("a");
  await pass(1000);
  autosave.change("b");
  await pass(5000);
  expect(sent).toEqual(["a"]);
  slow.open();
  await pass(1000);
  expect(sent).toEqual(["a", "b"]);
  expect(autosave.isDirty()).toBe(false);
});

test("tries again by itself, waiting longer each time", async () => {
  const { autosave, sent, states } = setup(temporary, temporary);
  autosave.change("a");
  await pass(1000);
  expect(states.at(-1)).toBe("retrying");
  await pass(2000);
  expect(sent).toHaveLength(2);
  await pass(4000);
  expect(sent).toHaveLength(2);
  await pass(1000);
  expect(sent).toHaveLength(3);
  expect(states.at(-1)).toBe("saved");
});

test("a lasting error waits for the next change", async () => {
  const { autosave, sent, states } = setup(new Error("no"));
  autosave.change("a");
  await pass(60_000);
  expect([sent.length, states.at(-1)]).toEqual([1, "failed"]);
  autosave.change("b");
  await pass(1000);
  expect(states.at(-1)).toBe("saved");
});

test("a conflict stops everything until someone decides", async () => {
  const { autosave, sent, states } = setup(final);
  autosave.change("a");
  await pass(1000);
  autosave.change("b");
  await pass(60_000);
  expect(await autosave.flush()).toBe(false);
  expect([sent, states.at(-1)]).toEqual([["a"], "stopped"]);
  await autosave.resume();
  expect(sent).toEqual(["a", "b"]);
  expect(autosave.isDirty()).toBe(false);
});

test("a draft that cannot be saved is not sent, and counts as unsaved", async () => {
  const { autosave, sent } = setup();
  autosave.change("a");
  autosave.change(null);
  await pass(5000);
  expect(await autosave.flush()).toBe(false);
  expect(sent).toEqual([]);
});

test("flush waits for a running save and then sends the rest", async () => {
  const slow = gate();
  const { autosave, sent } = setup(slow.promise);
  autosave.change("a");
  await pass(1000);
  autosave.change("b");
  const flushed = autosave.flush();
  slow.open();
  expect(await flushed).toBe(true);
  expect(sent).toEqual(["a", "b"]);
});

test("flush reports a failure instead of trying forever", async () => {
  const { autosave, sent } = setup(temporary);
  autosave.change("a");
  expect(await autosave.flush()).toBe(false);
  expect(sent).toHaveLength(1);
});

test("nothing is sent after reset or dispose", async () => {
  const { autosave, sent } = setup();
  autosave.change("a");
  autosave.reset();
  await pass(5000);
  expect(await autosave.flush()).toBe(true);
  autosave.change("b");
  autosave.dispose();
  await pass(5000);
  expect(sent).toEqual([]);
});
