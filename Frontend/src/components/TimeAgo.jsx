import React from "react";
import { useNow } from "../hooks/useNow";
import { formatAgo, formatDateTime } from "../notesView";

// `inSentence` is for the middle of a sentence. Dates keep their capitals.
function TimeAgo({ value, inSentence = false }) {
  const now = useNow();
  const text = formatAgo(value, now);
  return (
    <time dateTime={value} title={formatDateTime(value)}>
      {inSentence ? text.replace(/^(Just now|Yesterday)$/, (words) => words.toLowerCase()) : text}
    </time>
  );
}

export default TimeAgo;
