import React from "react";
import { splitMatches } from "../notesView";

// Marks the words that were searched for.
function Highlight({ text, words }) {
  return splitMatches(text, words).map((part, i) =>
    part.isMatch ? <mark key={i}>{part.text}</mark> : <React.Fragment key={i}>{part.text}</React.Fragment>
  );
}

export default Highlight;
