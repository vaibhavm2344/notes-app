import React, { useEffect } from "react";
import Box from "@mui/material/Box";
import { EditorContent, useEditor } from "@tiptap/react";
import { extensions } from "./extensions";
import Toolbar from "./Toolbar";

const styles = {
  "& .tiptap": {
    minHeight: 220, p: 2, outline: "none", overflowWrap: "anywhere", fontSize: "1.0625rem", lineHeight: 1.55,
    "& > :first-of-type": { mt: 0 },
    "& p": { my: 0 },
    "& h1, & h2, & h3": { lineHeight: 1.3, mt: 2, mb: 0.5 },
    "& h1": { fontSize: "1.5rem" },
    "& h2": { fontSize: "1.3125rem" },
    "& h3": { fontSize: "1.125rem" },
    "& ul, & ol": { my: 0.5, pl: 3.5 },
    "& ul[data-type=taskList]": { listStyle: "none", pl: 0.5 },
    "& ul[data-type=taskList] ul[data-type=taskList]": { pl: 1 },
    "& li[data-checked]": { display: "flex", alignItems: "flex-start", gap: 1.25 },
    "& li[data-checked] > label": { flex: "0 0 auto", lineHeight: 1.55 },
    "& li[data-checked] > div": { flex: 1, minWidth: 0 },
    "& li[data-checked=true] > div > p": { textDecoration: "line-through", color: "text.secondary" },
    "& input[type=checkbox]": { width: 24, height: 24, m: 0, verticalAlign: "middle", accentColor: "var(--mui-palette-primary-main)" },
    "& blockquote": { mx: 0, my: 1, pl: 2, borderLeft: "4px solid", borderColor: "pad.main" },
    "& code": { px: 0.5, py: 0.25, borderRadius: 0.5, bgcolor: "action.selected", fontSize: "0.9375em" },
    "& pre": { my: 1, p: 1.5, borderRadius: 1, bgcolor: "action.selected", whiteSpace: "pre-wrap" },
    "& pre code": { p: 0, bgcolor: "transparent" },
    "& hr": { my: 2, border: 0, borderTop: "2px solid", borderColor: "divider" },
    "& hr.ProseMirror-selectednode": { borderColor: "primary.main" },
    "& a": { color: "primary.main" },
    "& p.is-editor-empty:first-of-type::before": {
      content: "attr(data-placeholder)", float: "left", height: 0, color: "text.secondary", pointerEvents: "none",
    },
  },
};

// `initialBody` is read once. To load other text, give the editor a new `key`.
function RichTextEditor({ initialBody, isReadOnly = false, autoFocus = false, onChange }) {
  const editor = useEditor({
    extensions,
    content: initialBody,
    editable: !isReadOnly,
    autofocus: autoFocus ? "end" : false,
    editorProps: { attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "Note" } },
    onUpdate: ({ editor: e }) => onChange?.(e.getJSON()),
  });

  useEffect(() => {
    editor?.setEditable(!isReadOnly, false);
  }, [editor, isReadOnly]);

  if (!editor) return null;
  return (
    <Box
      sx={{
        border: 1, borderColor: "text.secondary", borderRadius: 1,
        "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 1px var(--mui-palette-primary-main)" },
        ...styles,
      }}
    >
      {!isReadOnly && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </Box>
  );
}

export default RichTextEditor;
