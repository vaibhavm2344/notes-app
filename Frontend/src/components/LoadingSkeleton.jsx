import React from "react";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import NotesGrid from "./NotesGrid";
import NotesList from "./NotesList";

function LoadingSkeleton({ isList }) {
  const Layout = isList ? NotesList : NotesGrid;
  return (
    <Box role="status" aria-label="Loading notes">
      <Skeleton variant="rounded" width={240} height={32} sx={{ mb: 4 }} />
      <Layout>
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} component="li" variant="rounded" height={isList ? 84 : 208} />
        ))}
      </Layout>
    </Box>
  );
}

export default LoadingSkeleton;
