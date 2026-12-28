import { expect, test } from "vitest";
import { COLORS } from "../colors";
import theme from "../theme";
import * as tokens from "../tokens";

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

// 4.5 and 3 are the WCAG AA minimums for text and for icons.
for (const scheme of ["light", "dark"]) {
  const { text, primary, error, background } = theme.colorSchemes[scheme].palette;
  test.each(Object.entries(COLORS))(`text is readable on %s in ${scheme} mode`, (key, color) => {
    expect(contrast(text.primary, color[scheme])).toBeGreaterThan(4.5);
    expect(contrast(text.secondary, color[scheme])).toBeGreaterThan(4.5);
    expect(contrast(primary.main, color[scheme])).toBeGreaterThan(3);
    expect(contrast(error.main, color[scheme])).toBeGreaterThan(3);
    expect(contrast(color.dot, background.paper)).toBeGreaterThan(3);
  });
}

// Pairs that are not cards. 3 is enough for the edge of a field.
for (const [name, t] of Object.entries({ light: tokens.light, dark: tokens.dark })) {
  test.each([
    ["text", "background", 4.5], ["textSoft", "background", 4.5], ["textSoft", "surface", 4.5], ["textSoft", "accent", 4.5],
    ["primary", "surface", 4.5], ["primary", "accent", 4.5], ["primary", "background", 4.5], ["onButton", "button", 4.5],
    ["success", "surface", 4.5], ["error", "surface", 4.5], ["text", "match", 4.5], ["text", "code", 4.5],
    ...["codeComment", "codeKeyword", "codeString", "codeNumber", "codeTitle"].map((name) => [name, "code", 4.5]),
    ["field", "surface", 3], ["field", "background", 3], ["field", "card", 3],
  ])(`${name}: %s on %s`, (a, b, least) => {
    expect(contrast(t[a], t[b])).toBeGreaterThan(least);
  });
}
