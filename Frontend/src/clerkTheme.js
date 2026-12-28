// Dark text on yellow, and a darker link color, keep Clerk's forms readable.
export const appearance = {
  variables: {
    colorPrimary: "#f5ba13",
    colorPrimaryForeground: "#2d2d2d",
  },
  elements: {
    footerActionLink: { color: "#8a6100", "&:hover": { color: "#6b4b00" } },
  },
};

// Replaces "Sign in to My Application" on the first step of each form.
export const localization = {
  signIn: {
    start: { title: "Welcome back", subtitle: "Sign in to access your notes" },
  },
  signUp: {
    start: { title: "Create your account", subtitle: "Join Notes to start capturing ideas" },
  },
};
