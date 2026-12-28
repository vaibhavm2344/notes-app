import React from "react";
import DeleteIcon from "@mui/icons-material/Delete";

function Note({ title, content, id, onDelete }) {
  return (
    <div className="note">
      {title && <h1>{title}</h1>}
      {content && <p>{content}</p>}
      <button
        type="button"
        aria-label={title ? `Delete note: ${title}` : "Delete note"}
        onClick={() => onDelete(id)}
      >
        <DeleteIcon />
      </button>
    </div>
  );
}

export default Note;
