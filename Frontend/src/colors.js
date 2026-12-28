// One entry per color the server accepts (Backend/models/colors.js).
// `light` and `dark` are card backgrounds, checked for text contrast in
// colors.test.js. `dot` marks labels.
export const COLORS = {
  none: { name: "No color", light: "#ffffff", dark: "#1e2436", dot: "#7d86a3" },
  red: { name: "Red", light: "#fde4e1", dark: "#4a2529", dot: "#dc4437" },
  orange: { name: "Orange", light: "#fde8d3", dark: "#49301f", dot: "#d26a12" },
  yellow: { name: "Yellow", light: "#fcf0bd", dark: "#43391b", dot: "#a8820a" },
  green: { name: "Green", light: "#ddf2dc", dark: "#213e2b", dot: "#3a944c" },
  teal: { name: "Teal", light: "#d5f0ee", dark: "#1b3d41", dot: "#1b8f96" },
  blue: { name: "Blue", light: "#dce8fd", dark: "#223659", dot: "#4a7be8" },
  purple: { name: "Purple", light: "#eae1fb", dark: "#382f57", dot: "#9068e0" },
  pink: { name: "Pink", light: "#fce0ee", dark: "#47293c", dot: "#d0488c" },
  gray: { name: "Gray", light: "#e4e7ee", dark: "#343b4d", dot: "#7b8292" },
};

const find = (color) => COLORS[color] ?? COLORS.none;

export const dotColor = (color) => find(color).dot;

// For an `sx` list. Picks the background for the current light or dark theme.
export const surface = (color) => (theme) => ({
  backgroundColor: "var(--surface)", // Also used to fade out long previews.
  "--surface": find(color).light,
  ...theme.applyStyles("dark", { "--surface": find(color).dark }),
});
