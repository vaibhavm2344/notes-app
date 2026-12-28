import { useEffect, useState } from "react";

// How much of the page a phone's on-screen keyboard covers. iPhones lay the
// keyboard over the page instead of making it shorter, which would hide
// anything fixed to the bottom.
export function useKeyboardHeight(isActive) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!isActive || !view) return undefined;
    const update = () => setHeight(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
    };
  }, [isActive]);
  return isActive ? height : 0;
}
