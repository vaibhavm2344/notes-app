// What a code block can be written in. The server keeps the same list, in
// Backend/services/languages.js, and test/content.test.js compares them.
export const LANGUAGES = {
  bash: "Bash", c: "C", cpp: "C++", csharp: "C#", css: "CSS", go: "Go", java: "Java", javascript: "JavaScript", json: "JSON",
  kotlin: "Kotlin", markdown: "Markdown", php: "PHP", python: "Python", ruby: "Ruby", rust: "Rust", sql: "SQL", swift: "Swift",
  typescript: "TypeScript", xml: "HTML, XML", yaml: "YAML",
};

const ALIASES = {
  "c#": "csharp", "c++": "cpp", cs: "csharp", golang: "go", html: "xml", js: "javascript", jsx: "javascript", kt: "kotlin", md: "markdown",
  py: "python", rb: "ruby", rs: "rust", sh: "bash", shell: "bash", svg: "xml", ts: "typescript", tsx: "typescript", yml: "yaml",
};

// The name a language is stored under, or null for one that is not known.
export function languageOf(value) {
  if (typeof value !== "string") return null;
  const name = value.toLowerCase();
  const known = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
  return Object.hasOwn(LANGUAGES, known) ? known : null;
}
