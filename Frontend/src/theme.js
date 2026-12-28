import { createTheme } from "@mui/material/styles";

// The look is a legal pad: ballpoint-blue ink for text and actions, yellow for
// the binding strip and logo only. Text is never placed on yellow in white.
const YELLOW = "#f5ba13";

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "class" },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#1f3a93", dark: "#172c70", contrastText: "#ffffff" },
        error: { main: "#b3261e" },
        pad: { main: YELLOW, ink: "#1f3a93" },
        background: { default: "#f3f5fa", paper: "#ffffff" },
        text: { primary: "#1a2036", secondary: "#535b76" },
        divider: "#d5dae8",
      },
    },
    dark: {
      palette: {
        primary: { main: "#b3c2ff", dark: "#d0daff", contrastText: "#141a33" },
        error: { main: "#ffb4ab", contrastText: "#410002" },
        pad: { main: YELLOW, ink: "#1f3a93" },
        background: { default: "#141826", paper: "#1e2436" },
        text: { primary: "#eceff9", secondary: "#aeb6cf" },
        divider: "#39415a",
      },
    },
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    h1: { fontSize: "1.75rem", fontWeight: 700, lineHeight: 1.2 },
    h2: { fontSize: "1.1875rem", fontWeight: 700, lineHeight: 1.3 },
    body1: { fontSize: "1.0625rem", lineHeight: 1.55 },
    body2: { fontSize: "0.9375rem", lineHeight: 1.5 },
    button: { fontSize: "1rem", fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          "&.Mui-focusVisible": {
            outline: "3px solid var(--mui-palette-primary-main)",
            outlineOffset: 2,
          },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { sizeSmall: { fontSize: "0.9375rem" } },
    },
    // Labels shrink to 75% above a field; this keeps them near 15px. The
    // outline needs the same size so its gap fits the label.
    MuiInputLabel: { styleOverrides: { root: { fontSize: "1.2rem" } } },
    MuiOutlinedInput: { styleOverrides: { notchedOutline: { fontSize: "1.2rem" } } },
    // Dark mode must not tint raised surfaces.
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    // MUI's default placeholder is too faint to read comfortably.
    MuiInputBase: {
      styleOverrides: {
        input: { "&::placeholder": { color: "var(--mui-palette-text-secondary)", opacity: 1 } },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: "var(--mui-palette-text-secondary)",
          "&.Mui-selected, &.Mui-selected:hover": {
            color: "var(--mui-palette-primary-contrastText)",
            backgroundColor: "var(--mui-palette-primary-main)",
          },
        },
      },
    },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: "0.875rem" } } },
  },
});

export default theme;
