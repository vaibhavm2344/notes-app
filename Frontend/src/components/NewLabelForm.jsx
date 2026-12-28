import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";

function NewLabelForm({ onCreate }) {
  const [name, setName] = useState("");
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!name.trim() || isSaving) return;
    setSaving(true);
    setError("");
    try {
      await onCreate({ name });
      setName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ mt: 1 }}>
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
