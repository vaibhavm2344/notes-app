import React, { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { getVersion, getVersions } from "../api";
import { bodyFromText } from "../editor/content";
import { formatDateTime } from "../notesView";
import LazyEditor from "./LazyEditor";

const Loading = ({ label }) => (
  <Box role="status" aria-label={label} sx={{ display: "grid", placeItems: "center", minHeight: 200 }}>
    <CircularProgress />
  </Box>
);

// `onRestore` puts a version back, and throws if it could not.
function HistoryDialog({ noteId, isReadOnly, onClose, onRestore }) {
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [versions, setVersions] = useState(null);
  const [shown, setShown] = useState(null); // The version being looked at.
  const [wanted, setWanted] = useState(null); // Its revision, set at once.
  const [error, setError] = useState("");
  const [isRestoring, setRestoring] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    getVersions(noteId).then(
      (list) => {
        if (!isCurrent) return;
        setVersions(list);
        setWanted(list[0]?.revision ?? null);
      },
      (err) => isCurrent && setError(err.message)
    );
    return () => {
      isCurrent = false;
    };
  }, [noteId]);

  const load = useCallback(
    async (revision, isCurrent) => {
      setError("");
      try {
        const version = await getVersion(noteId, revision);
        if (isCurrent()) setShown(version);
      } catch (err) {
        if (isCurrent()) setError(err.message);
      }
    },
    [noteId]
  );

  useEffect(() => {
    if (wanted === null) return undefined;
    let isWanted = true;
    load(wanted, () => isWanted);
    return () => {
      isWanted = false;
    };
  }, [wanted, load]);

  async function restore() {
    setRestoring(true);
    setError("");
    try {
      await onRestore(shown.revision);
      onClose();
    } catch (err) {
      setError(err.message);
      setRestoring(false);
    }
  }

  const isShown = shown !== null && shown.revision === wanted;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" fullScreen={isPhone} aria-labelledby="history-title">
      <DialogTitle id="history-title" sx={{ fontWeight: 700 }}>Earlier versions</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {versions === null && !error && <Loading label="Loading versions" />}
        {versions?.length === 0 && (
          <Typography color="text.secondary">
            There are none yet. While you edit a note, its earlier text is kept about every 10 minutes.
          </Typography>
        )}
        {versions?.length > 0 && (
          <Box sx={{ display: "grid", gridTemplateColumns: { sm: "220px minmax(0, 1fr)" }, gap: 2 }}>
            <List aria-label="Versions" disablePadding sx={{ maxHeight: { xs: 180, sm: 420 }, overflowY: "auto" }}>
              {versions.map((version) => (
                <ListItem key={version.revision} disablePadding>
                  <ListItemButton
                    selected={version.revision === wanted}
                    aria-current={version.revision === wanted ? "true" : undefined}
                    onClick={() => setWanted(version.revision)}
                    sx={{ borderRadius: 1 }}
                  >
                    <ListItemText
                      primary={formatDateTime(version.saved_at)}
                      secondary={version.preview.trim().split("\n")[0] || version.title || "Untitled"}
                      slotProps={{ primary: { sx: { fontWeight: 600 } }, secondary: { noWrap: true, sx: { color: "text.primary" } } }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
            <Box role="region" aria-label="Chosen version" sx={{ minWidth: 0 }}>
              {isShown ? (
                <>
                  <Typography component="h3" sx={{ fontWeight: 700, fontSize: "1.1875rem", mb: 1, overflowWrap: "anywhere" }}>
                    {shown.title || "Untitled"}
                  </Typography>
                  <LazyEditor key={shown.revision} isReadOnly initialBody={shown.body ?? bodyFromText(shown.content)} />
                </>
              ) : (
                !error && <Loading label="Loading the version" />
              )}
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose} disabled={isRestoring}>Close</Button>
        {!isReadOnly && versions?.length > 0 && (
          <Button variant="contained" onClick={restore} disabled={!isShown || isRestoring}>
            {isRestoring ? "Restoring…" : "Restore this version"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default HistoryDialog;
