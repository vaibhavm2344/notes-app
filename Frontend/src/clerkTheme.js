// Clerk draws outlines as faint shadows. These are stronger; a focused field
// uses a thick ring in the main color instead.
const shadow = (width, color) => ({
  boxShadow: `0 0 0 ${width}px var(--mui-palette-${color}) !important`,
});
const outline = {
  "&:not(:focus)": shadow(1, "text-secondary"),
  "&:focus": shadow(3, "primary-main"),
};

// Clerk's forms use the same colors and font as the rest of the app,
// including dark mode, by reading the theme's CSS variables.
export const appearance = {
  variables: {
    colorPrimary: "var(--mui-palette-primary-main)",
    colorPrimaryForeground: "var(--mui-palette-primary-contrastText)",
    colorBackground: "var(--mui-palette-background-paper)",
    colorForeground: "var(--mui-palette-text-primary)",
    colorMutedForeground: "var(--mui-palette-text-secondary)",
    colorNeutral: "var(--mui-palette-text-primary)",
    colorInput: "var(--mui-palette-background-paper)",
    colorInputForeground: "var(--mui-palette-text-primary)",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "1rem",
    borderRadius: "6px",
  },
  elements: {
    cardBox: {
      border: "1px solid var(--mui-palette-divider)",
      borderTop: "10px solid var(--mui-palette-pad-main)",
      boxShadow: "none",
    },
    card: { boxShadow: "none" },
    socialButtonsBlockButton: outline,
    socialButtonsBlockButtonText: { color: "var(--mui-palette-text-primary)" },
    formFieldInput: outline,
  },
};

// Replaces "Sign in to My Application" on the first step of each form.
export const localization = {
  signIn: {
    start: { title: "Welcome back", subtitle: "Sign in to open your notes" },
  },
  signUp: {
    start: { title: "Create your account", subtitle: "Your notes stay private to you" },
  },
};
