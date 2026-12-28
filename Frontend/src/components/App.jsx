import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import { createNote, getNotes, removeNote } from "../api";
import Header from "./Header";
import Footer from "./Footer";
import Note from "./Note";
import CreateArea from "./CreateArea";

function App() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [notes, setNotes] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setNotes([]);
      navigate("/login");
    }
  }, [isLoaded, isSignedIn, navigate]);

  const loadNotes = useCallback(async () => {
    setStatus("loading");
    try {
      setNotes(await getNotes());
      setStatus("ready");
    } catch (err) {
      setLoadError(err.message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (isLoaded && isSignedIn && userId) loadNotes();
  }, [isLoaded, isSignedIn, userId, loadNotes]);

  // Errors are left to CreateArea, which keeps the text and shows the message.
  async function addNote(newNote) {
    const saved = await createNote(newNote);
    setNotes((prev) => [saved, ...prev]);
  }

  async function deleteNote(id) {
    try {
      await removeNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setActionError(err.message);
    }
  }

  if (!isLoaded) {
    return (
      <div className="auth-loading" role="status" aria-label="Loading">
        <span className="auth-spinner large" />
      </div>
    );
  }

  return (
    <div>
      <Header />
      {/* Hidden until notes load, so a slow list cannot overwrite a new note. */}
      {status === "ready" && <CreateArea onAdd={addNote} />}

      {status === "loading" && (
        <div className="notes-status" role="status" aria-label="Loading notes">
          <span className="auth-spinner large" />
        </div>
      )}
      {status === "error" && (
        <div className="notes-status">
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={loadNotes}>
                Try again
              </Button>
            }
          >
            {loadError}
          </Alert>
        </div>
      )}
      {status === "ready" && notes.length === 0 && (
        <p className="notes-status">No notes yet. Write your first one above.</p>
      )}
      {status === "ready" &&
        notes.map((noteItem) => (
          <Note
            key={noteItem.id}
            id={noteItem.id}
            title={noteItem.title}
            content={noteItem.content}
            onDelete={deleteNote}
          />
        ))}

      <Snackbar
        open={actionError !== ""}
        autoHideDuration={6000}
        onClose={(event, reason) => {
          if (reason !== "clickaway") setActionError("");
        }}
      >
        <Alert severity="error" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      </Snackbar>
      <Footer />
    </div>
  );
}

export default App;
