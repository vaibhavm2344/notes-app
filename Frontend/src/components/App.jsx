import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import Header from "./Header";
import Footer from "./Footer";
import Note from "./Note";
import CreateArea from "./CreateArea";

function App() {
  const navigate = useNavigate();
  const [notes, setNotes] = useState([]);
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded) return;
    setAuthLoading(false);
    if (!isSignedIn) {
      setNotes([]);
      navigate("/login");
    }
  }, [isLoaded, isSignedIn, navigate]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;
    fetchNotes();
  }, [isLoaded, isSignedIn, userId]);

  async function fetchNotes() {
    try {
      const res = await fetch("/api/notes", {
        method: "GET",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Failed to load notes (${res.status})`);
      const data = await res.json();
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }

  async function addNote(newNote) {
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newNote),
      });
      if (!res.ok) throw new Error(`Failed to add note (${res.status})`);
      const data = await res.json();
      setNotes((prev) => [data, ...prev]);
    } catch (err) {
      console.error(err);
    }
  }

  async function deleteNote(id) {
    try {
      const res = await fetch(`/api/notes/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Failed to delete note (${res.status})`);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  if (authLoading) {
    return (
      <div className="auth-loading">
        <span className="auth-spinner large" />
      </div>
    );
  }

  return (
    <div>
      <Header />
      <CreateArea onAdd={addNote} />
      {notes.map((noteItem) => (
        <Note
          key={noteItem.id}
          id={noteItem.id}
          title={noteItem.title}
          content={noteItem.content}
          onDelete={deleteNote}
        />
      ))}
      <Footer />
    </div>
  );
}

export default App;
