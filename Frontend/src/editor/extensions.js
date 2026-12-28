import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlock } from "./codeBlock";
import { safeLink } from "./content";
import { FileNode, PhotoNode } from "./files";

// What the editor allows. Backend/services/richText.js must accept all of it.
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    codeBlock: false, // Ours has colors.
    trailingNode: false, // It would change a note just by opening it.
    link: {
      openOnClick: false,
      defaultProtocol: "https",
      isAllowedUri: (href) => safeLink(href) !== "",
      HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
    },
  }),
  CodeBlock,
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: { checkboxLabel: (node) => `Done: ${node.firstChild?.textContent || "empty item"}` },
  }),
  PhotoNode,
  FileNode,
  Placeholder.configure({ placeholder: "Write a note" }),
];
