import React, { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEditorState } from "@tiptap/react";
import { downloadUrl, fileUrl } from "../api";

const DESCRIPTION_MAX = 300;

function DescriptionDialog({ initial, onClose, onSave }) {
  const [value, setValue] = useState(initial);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="description-title">
      <DialogTitle id="description-title" sx={{ fontWeight: 700 }}>Describe this photo</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          multiline
          margin="dense"
          label="Description"
          helperText="Search can find it, and screen readers read it out."
          value={value}
          onChange={(event) => setValue(event.target.value.slice(0, DESCRIPTION_MAX))}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => onSave(value.trim())}>Save description</Button>
      </DialogActions>
    </Dialog>
  );
}

// What can be done with the photo or file that is selected in the text.
function SelectedFile({ editor, isReadOnly }) {
  const [isDescribing, setDescribing] = useState(false);
  const selected = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const node = e.state.selection.node;
      return ["image", "file"].includes(node?.type.name) ? { type: node.type.name, ...node.attrs } : null;
    },
  });
  if (!selected) return null;
  const isPhoto = selected.type === "image";

  return (
    <Box
      role="group"
      aria-label={isPhoto ? "Selected photo" : "Selected file"}
      sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.5, px: 1.5, py: 0.5, borderBottom: 1, borderColor: "divider" }}
    >
      <Typography variant="body2" sx={{ fontWeight: 700, mr: 1, overflowWrap: "anywhere" }}>
        {isPhoto ? selected.alt || "Photo" : selected.name}
      </Typography>
      {isPhoto && (
        <Button size="small" href={fileUrl(selected.id)} target="_blank" rel="noopener">Open</Button>
      )}
      <Button size="small" href={downloadUrl(selected.id)}>Download</Button>
      {isPhoto && !isReadOnly && (
        <Button size="small" onClick={() => setDescribing(true)}>{selected.alt ? "Edit description" : "Describe"}</Button>
      )}
      {!isReadOnly && (
        <Button size="small" color="error" onClick={() => editor.chain().focus().deleteSelection().run()}>Remove</Button>
      )}
      {isDescribing && (
        <DescriptionDialog
          initial={selected.alt}
          onClose={() => setDescribing(false)}
          onSave={(alt) => {
            editor.commands.updateAttributes("image", { alt });
            setDescribing(false);
          }}
        />
      )}
    </Box>
  );
}

export default SelectedFile;
