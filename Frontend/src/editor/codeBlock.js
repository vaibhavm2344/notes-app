import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { languageOf } from "./languages";

const lowlight = createLowlight(common);

// A code block with colors. They are drawn while it is on screen and are never
// part of the note. Only its language is stored.
export const CodeBlock = CodeBlockLowlight.extend({
  addAttributes() {
    const { language, ...others } = this.parent();
    return { ...others, language: { ...language, parseHTML: (element) => languageOf(language.parseHTML(element)) } };
  },
}).configure({
  lowlight: {
    ...lowlight,
    // Guessing the language would color plain text at random.
    highlightAuto: () => ({ type: "root", children: [] }),
  },
});
