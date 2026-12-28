import { dark, light } from "./tokens";

// One entry per color the server accepts (Backend/models/colors.js).
// `light` and `dark` are card backgrounds, checked for text contrast in
// colors.test.js. `dot` marks labels.
export const COLORS = {
  none: { name: "No color", light: light.card, dark: dark.card, dot: "#7d86a3" },
  red: { name: "Red", light: "#fef1f0", dark: "#46262b", dot: "#dc4437" },
  orange: { name: "Orange", light: "#fef3e8", dark: "#432f20", dot: "#d26a12" },
  yellow: { name: "Yellow", light: "#fef9e3", dark: "#3a3218", dot: "#a8820a" },
  green: { name: "Green", light: "#eaf8f1", dark: "#17362e", dot: "#3a944c" },
  teal: { name: "Teal", light: "#e6f7f6", dark: "#163639", dot: "#1b8f96" },
  blue: { name: "Blue", light: "#edf4fe", dark: "#1b3154", dot: "#4a7be8" },
  purple: { name: "Purple", light: "#f4f0fe", dark: "#2e2650", dot: "#9068e0" },
  pink: { name: "Pink", light: "#fef0f6", dark: "#42263a", dot: "#d0488c" },
  gray: { name: "Gray", light: "#eef2f6", dark: "#2a3447", dot: "#7b8292" },
};

const find = (color) => COLORS[color] ?? COLORS.none;

export const dotColor = (color) => find(color).dot;

// For an `sx` list. Picks the background for the current light or dark theme.
export const surface = (color) => (theme) => ({
  backgroundColor: "var(--surface)", // Also used to fade out long previews.
  "--surface": find(color).light,
  ...theme.applyStyles("dark", { "--surface": find(color).dark }),
});
