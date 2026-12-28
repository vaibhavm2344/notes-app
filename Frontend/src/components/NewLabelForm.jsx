import React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";

// `newLabel` comes from useNewLabel in the dialog around this.
function NewLabelForm({ newLabel }) {
  const { name, setName, isSaving, error, commit } = newLabel;
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        commit();
      }}
      sx={{ mt: 1 }}
    >
      <Box sx={{ display: "flex", gap: 1 }}>
        <TextField fullWidth size="small" label="New label" value={name} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" variant="outlined" disabled={!name.trim() || isSaving} sx={{ flexShrink: 0 }}>
          Add label
        </Button>
      </Box>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
    </Box>
  );
}

export default NewLabelForm;
