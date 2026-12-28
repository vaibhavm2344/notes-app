import React from "react";
import { useNow } from "../hooks/useNow";
import { formatAgo, formatDateTime } from "../notesView";

function TimeAgo({ value }) {
  const now = useNow();
  return (
    <time dateTime={value} title={formatDateTime(value)}>
      {formatAgo(value, now)}
    </time>
  );
}

export default TimeAgo;
