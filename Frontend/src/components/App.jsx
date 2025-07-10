import React, {useEffect, useState } from "react";
import Header from "./Header";
import Footer from "./Footer";
import Note from "./Note";
import CreateArea from "./CreateArea";

function App() {

  const [notes, setNotes] = useState([]);

  useEffect(() => {
    fetch('/api/notes')
      .then(res => res.json())
      .then(data => setNotes(data));
  }, []);

  function addNote(newNote) {
    fetch('/api/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(newNote)
    })
    .then(res => res.json())
    .then(data => setNotes(prev => [...prev, data]));
  }

  function deleteNote(id) {
    fetch(`/api/notes/${id}`, {
      method: 'DELETE'
    })
    .then(() => setNotes(prev => prev.filter(note => note._id !== id)));
  }

  console.log(notes);
  return (
    <div>
      <Header />
      <CreateArea onAdd={addNote}/>
      {
      notes.map((noteItem)=> {
        return (
          <Note
            key = {noteItem._id}
            id = {noteItem._id}
            title = {noteItem.title}
            content = {noteItem.content}
            onDelete = {deleteNote}
          />);
        }
        )
      }
      <Footer />
    </div>
  );
}

export default App;
