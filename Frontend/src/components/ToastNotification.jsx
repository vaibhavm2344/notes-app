import React from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import { aboveHomeBar } from "../tokens";

// `toast` is { open, severity, message, undo }. With `undo` there is more time.
function ToastNotification({ toast, onClose }) {
  const { open, severity, message, undo } = toast;
  return (
    <Snackbar
      open={open}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      autoHideDuration={severity === "error" || undo ? 8000 : 3500}
      onClose={(event, reason) => reason !== "clickaway" && onClose()}
      // Above the button for a new note, and the editor's tools, on phones.
      sx={{ bottom: { xs: aboveHomeBar(92), sm: aboveHomeBar(24) } }}
    >
      <Alert
        severity={severity}
        variant="filled"
        onClose={undo ? undefined : onClose}
        action={undo && <Button color="inherit" size="small" onClick={undo}>Undo</Button>}
        sx={{
          alignItems: "center", borderRadius: 1.5,
          ...(severity === "success" && {
            bgcolor: "text.primary", color: "background.paper",
            "& .MuiAlert-icon": { color: "ui.progress", opacity: 1 },
          }),
        }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}

export default ToastNotification;
