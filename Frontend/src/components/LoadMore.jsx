import React, { useEffect, useRef } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

// Loads the next page when the end of the list comes near. The button stays
// for keyboards, and for trying again after an error.
function LoadMore({ isLoading, error, onLoad }) {
  const end = useRef(null);
  const latest = useRef(onLoad);
  useEffect(() => {
    latest.current = onLoad;
  });

  useEffect(() => {
    if (isLoading || error || !("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && latest.current(), {
      rootMargin: "400px",
    });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [isLoading, error]);

  return (
    <Box ref={end} sx={{ display: "grid", justifyItems: "center", gap: 1, mt: 3 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="outlined" onClick={onLoad} disabled={isLoading}>
        {isLoading ? "Loading…" : "Show more notes"}
      </Button>
    </Box>
  );
}

export default LoadMore;
