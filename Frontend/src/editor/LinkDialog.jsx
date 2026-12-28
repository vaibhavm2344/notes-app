import React, { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { linkFromInput } from "./content";

function LinkDialog({ initial, onClose, onSave, onRemove }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    event.stopPropagation();
    const href = linkFromInput(value);
    if (href) onSave(href);
    else setError("Enter a web address, an email address or a phone link, such as tel:12345.");
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="link-title">
      <DialogTitle id="link-title" sx={{ fontWeight: 700 }}>{initial ? "Edit link" : "Add a link"}</DialogTitle>
      <Box component="form" noValidate onSubmit={submit}>
        <DialogContent sx={{ pt: 1 }}>
          <TextField
            autoFocus
            fullWidth
            label="Address"
            placeholder="example.com"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={error !== ""}
            helperText={error}
            slotProps={{ htmlInput: { inputMode: "url" } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {initial && (
            <Button color="error" sx={{ mr: "auto" }} onClick={onRemove}>
              Remove link
            </Button>
          )}
          <Button color="inherit" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained">Save link</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export default LinkDialog;
