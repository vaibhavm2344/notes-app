import React, { lazy, Suspense } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

// Loaded when a note is first opened, because the editor is large.
const RichTextEditor = lazy(() => import("../editor/RichTextEditor"));

function LazyEditor(props) {
  return (
    <Suspense
      fallback={
        <Box role="status" aria-label="Opening the note" sx={{ display: "grid", placeItems: "center", minHeight: 280 }}>
          <CircularProgress />
        </Box>
      }
    >
      <RichTextEditor {...props} />
    </Suspense>
  );
}

export default LazyEditor;
