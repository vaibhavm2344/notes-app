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
    socialButtonsBlockButton: { border: "1px solid var(--mui-palette-text-secondary)" },
    socialButtonsBlockButtonText: { color: "var(--mui-palette-text-primary)" },
    formFieldInput: { border: "1px solid var(--mui-palette-text-secondary)" },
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
