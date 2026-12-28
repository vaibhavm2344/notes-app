import { createTheme } from "@mui/material/styles";
import { dark, FONT, light, RADIUS, TOUCH, TOUCH_SIZE } from "./tokens";

const palette = (t, onPrimary) => ({
  primary: { main: t.primary, contrastText: onPrimary },
  success: { main: t.success },
  error: { main: t.error, ...(onPrimary !== "#ffffff" && { contrastText: "#450a0a" }) },
  background: { default: t.background, paper: t.surface },
  text: { primary: t.text, secondary: t.textSoft },
  divider: t.border,
  // Not MUI's own. In `sx`, use them as "ui.card" and so on.
  ui: {
    card: t.card, field: t.field, accent: t.accent, progress: t.progress, code: t.code,
    codeComment: t.codeComment, codeKeyword: t.codeKeyword, codeString: t.codeString, codeNumber: t.codeNumber, codeTitle: t.codeTitle, match: t.match,
    button: t.button, buttonHover: t.buttonHover, onButton: t.onButton,
  },
});

const ui = (name) => `var(--mui-palette-ui-${name})`;
const color = (name) => `var(--mui-palette-${name})`;

const touch = (style) => ({ [TOUCH]: style });

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "class" },
  colorSchemes: {
    light: { palette: palette(light, "#ffffff") },
    dark: { palette: palette(dark, "#1e1b4b") },
  },
  shape: { borderRadius: RADIUS.base },
  typography: {
    fontFamily: FONT,
    h1: { fontSize: "1.625rem", fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.02em" },
    h2: { fontSize: "1rem", fontWeight: 600, lineHeight: 1.35 },
    body1: { fontSize: "1rem", lineHeight: 1.55 },
    body2: { fontSize: "0.875rem", lineHeight: 1.5 },
    button: { fontSize: "0.9375rem", fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          "&.Mui-focusVisible": { outline: `3px solid ${color("primary-main")}`, outlineOffset: 2 },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 40, borderRadius: 10, ...touch({ minHeight: TOUCH_SIZE }) },
        sizeSmall: { minHeight: 34, borderRadius: RADIUS.base, fontSize: "0.875rem", ...touch({ minHeight: TOUCH_SIZE }) },
        // The main button is the same indigo in both themes.
        containedPrimary: {
          backgroundColor: ui("button"),
          color: ui("onButton"),
          "&:hover": { backgroundColor: ui("buttonHover") },
        },
        outlinedPrimary: {
          color: color("text-primary"),
          borderColor: ui("field"),
          fontWeight: 500,
          "&:hover": { borderColor: color("primary-main"), backgroundColor: ui("accent") },
        },
      },
    },
    MuiIconButton: { styleOverrides: { root: touch({ minWidth: TOUCH_SIZE, minHeight: TOUCH_SIZE }) } },
    MuiCheckbox: { styleOverrides: { root: touch({ minWidth: TOUCH_SIZE, minHeight: TOUCH_SIZE }) } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          ...touch({ minHeight: TOUCH_SIZE }),
          "&:hover:not(.Mui-focused, .Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: color("text-secondary") },
        },
        notchedOutline: { borderColor: ui("field"), "& legend": { fontSize: "0.85em" } },
      },
    },
    // MUI shrinks labels to 75% above a field, which is only 12px. The outline
    // above uses the same 85%, so that its gap fits the label.
    MuiInputLabel: {
      styleOverrides: { outlined: { "&.MuiInputLabel-shrink": { transform: "translate(14px, -9px) scale(0.85)" } } },
    },
    // Dark mode must not tint raised surfaces.
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: RADIUS.dialog } } },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: "1.1875rem", fontWeight: 700 } } },
    MuiPopover: {
      styleOverrides: { paper: { borderRadius: RADIUS.card, border: `1px solid ${color("divider")}` } },
    },
    MuiMenuItem: { styleOverrides: { root: { fontSize: "0.9375rem", minHeight: 40, ...touch({ minHeight: TOUCH_SIZE }) } } },
    MuiListItemIcon: { styleOverrides: { root: { color: color("text-secondary") } } },
    // MUI's default placeholder is too faint to read comfortably.
    MuiInputBase: {
      styleOverrides: { input: { "&::placeholder": { color: color("text-secondary"), opacity: 1 } } },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: color("text-secondary"),
          borderColor: ui("field"),
          ...touch({ minWidth: TOUCH_SIZE }),
          "&.Mui-selected, &.Mui-selected:hover": { color: color("primary-main"), backgroundColor: ui("accent") },
        },
      },
    },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: "0.8125rem" } } },
  },
});

export default theme;
