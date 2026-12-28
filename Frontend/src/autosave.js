const RETRY_SECONDS = [2, 5, 15, 30, 60];

// Saves a draft shortly after the last change, one save at a time.
//
// `save(draft)` stores it, and throws on failure. An error marked
// `isTemporary` is tried again by itself. One marked `isFinal` stops all
// saving until `resume` is called, because someone has to decide first.
// `onStatus` gets { state, error }, where state is one of:
//   saved, unsaved, saving, retrying, failed, stopped
export function createAutosave({ save, onStatus, delay = 1000 }) {
  let draft = null;
  let version = 0; // Goes up with every change.
  let savedVersion = 0;
  let timer = null;
  let running = null;
  let failures = 0;
  let isStopped = false;
  let isDisposed = false;

  const isDirty = () => version !== savedVersion;
  const report = (state, error = null) => onStatus({ state, error });

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }

  function run() {
    clearTimeout(timer);
    running ??= attempt().finally(() => {
      running = null;
    });
    return running;
  }

  async function attempt() {
    if (!isDirty() || isStopped || draft === null) return false;
    const sending = version;
    report("saving");
    try {
      await save(draft);
    } catch (error) {
      if (error.isTemporary) {
        report("retrying", error);
        if (isDisposed) return false;
        schedule(RETRY_SECONDS[Math.min(failures, RETRY_SECONDS.length - 1)] * 1000);
        failures += 1;
      } else {
        isStopped = Boolean(error.isFinal);
        report(isStopped ? "stopped" : "failed", error);
      }
      return false;
    }
    savedVersion = sending;
    failures = 0;
    if (isDirty()) {
      report("unsaved");
      if (draft !== null && !isDisposed) schedule(delay);
    } else {
      report("saved");
    }
    return true;
  }

  return {
    isDirty,

    // Pass null while the draft cannot be saved, such as when it is empty.
    change(next) {
      draft = next;
      version += 1;
      if (isStopped) return;
      if (next === null) clearTimeout(timer);
      else schedule(delay);
      if (!running) report("unsaved");
    },

    // Saves now. Resolves to true once nothing is left to save.
    async flush() {
      await running;
      // Twice at most: something may be typed while the first is on its way.
      if (await run()) await run();
      return !isDirty();
    },

    // Starts again after a stop. Without `next`, the current draft is sent.
    resume(next) {
      isStopped = false;
      if (next !== undefined) draft = next;
      version += 1;
      return run();
    },

    // Forgets unsaved changes, for when another version is loaded instead.
    reset() {
      clearTimeout(timer);
      isStopped = false;
      savedVersion = version;
      report("saved");
    },

    // A save that is on its way still finishes, but no other one starts.
    dispose() {
      isDisposed = true;
      clearTimeout(timer);
    },
  };
}
