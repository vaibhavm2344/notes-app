import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { measure } from "../editor/content";
import { useOnline } from "../hooks/useOnline";
import ConfirmDialog from "./ConfirmDialog";

const nameOf = (draft) => draft.title.trim() || measure(draft.body).text.trim().split("\n")[0].slice(0, 60) || "Untitled";
const others = (n) => (n === 1 ? "1 other note" : `${n} other notes`);

// Says which notes are only on this device so far. `sync` comes from
// useDraftSync, which saves them by itself where it can.
function UnsavedNotice({ sync, onOpen }) {
  const isOnline = useOnline();
  const [discarding, setDiscarding] = useState({ open: false, draft: null });
  const { waiting, stuck } = sync;
  const [draft] = [...stuck, ...waiting];
  const isStuck = stuck.length > 0;
  const more = (isStuck ? stuck : waiting).length - 1;
  const and = more > 0 ? ` and ${others(more)}` : "";

  return (
    <>
      {draft && (
        <Alert role="status" severity={isStuck ? "warning" : "info"} sx={{ mb: 2.5, borderRadius: 1.5, overflowWrap: "anywhere" }}>
          {isStuck && `“${nameOf(draft)}”${and} could not be saved by itself. Open it to see why. The text is safe on this device.`}
          {!isStuck && isOnline && `Saving “${nameOf(draft)}”${and}…`}
          {!isStuck && !isOnline && `You are offline. “${nameOf(draft)}”${and} ${more > 0 ? "are" : "is"} kept on this device, and saved as soon as you are connected.`}
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
            <Button color="inherit" variant="outlined" size="small" onClick={() => onOpen(draft)}>Open</Button>
            {isStuck && <Button color="inherit" size="small" onClick={() => setDiscarding({ open: true, draft })}>Throw away</Button>}
          </Box>
        </Alert>
      )}
      <ConfirmDialog
        open={discarding.open}
        title="Throw away this text?"
        text={`What you wrote in “${discarding.draft && nameOf(discarding.draft)}” and was not saved will be deleted from this device.`}
        confirmLabel="Throw away"
        onCancel={() => setDiscarding((prev) => ({ ...prev, open: false }))}
        onConfirm={() => {
          sync.discard(discarding.draft.id);
          setDiscarding((prev) => ({ ...prev, open: false }));
        }}
      />
    </>
  );
}

export default UnsavedNotice;
