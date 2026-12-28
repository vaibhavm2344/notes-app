// Every color, size and radius of the design. theme.js turns them into the MUI
// theme, so a change here changes the whole app. Contrast is checked in
// test/colors.test.js.

export const FONT = '"Inter Variable", system-ui, sans-serif';

export const SIZES = { sidebar: 250, header: 68, page: 28, text: 760 };

// `radius.base` is what `borderRadius: 1` means in an `sx` prop.
export const RADIUS = { base: 8, card: 12, dialog: 14 };

export const light = {
  background: "#f8fafc",
  surface: "#ffffff", // Sidebar, header and dialogs.
  card: "#ffffff",
  text: "#172033",
  textSoft: "#526077", // Readable on every tint, unlike the lighter #64748b.
  border: "#e2e8f0",
  field: "#7c8aa0", // Edges of fields and buttons, which must be easy to see.
  primary: "#4f46e5", // Links, icons and marks.
  button: "#4f46e5",
  buttonHover: "#4338ca",
  onButton: "#ffffff",
  accent: "#eef2ff", // Behind whatever is chosen.
  success: "#047857",
  progress: "#10b981",
  error: "#b91c1c",
  code: "#f1f5f9",
  match: "#fde68a",
};

export const dark = {
  background: "#0b1120",
  surface: "#111827",
  card: "#172033",
  text: "#f1f5f9",
  textSoft: "#94a3b8",
  border: "#293548",
  field: "#64748b",
  primary: "#a5b4fc", // #4f46e5 is too dark to read here.
  button: "#4f46e5",
  buttonHover: "#4338ca",
  onButton: "#ffffff",
  accent: "#25265a",
  success: "#34d399",
  progress: "#10b981",
  error: "#fca5a5",
  code: "#0b1120",
  match: "#6b5310",
};
