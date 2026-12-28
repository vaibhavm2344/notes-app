import React, { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { EditorContent, useEditor } from "@tiptap/react";
import { uploadFile } from "../api";
import { extensions } from "./extensions";
import { preparePhoto } from "./files";
import CodeLanguage from "./CodeLanguage";
import SelectedFile from "./SelectedFile";
import { useKeyboardHeight } from "../hooks/useKeyboardHeight";
import { SIZES, TOUCH, TOUCH_SIZE } from "../tokens";
import RichTextToolbar from "./RichTextToolbar";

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
    [TOUCH]: {
      // The whole square around the box takes the tap.
      "& li[data-checked]": { gap: 0.5 },
      "& li[data-checked] > label": { display: "grid", placeItems: "center", width: TOUCH_SIZE, height: TOUCH_SIZE, ml: -1.25 },
      "& li[data-checked] > div": { py: 1 },
    },
    "& li[data-checked=true] > div > p": { textDecoration: "line-through", color: "text.secondary" },
    "& input[type=checkbox]": { width: 24, height: 24, m: 0, verticalAlign: "middle", accentColor: "var(--mui-palette-primary-main)" },
    "& blockquote": { mx: 0, my: 1, pl: 2, borderLeft: "3px solid", borderColor: "primary.main" },
    "& code": { px: 0.5, py: 0.25, borderRadius: 0.5, bgcolor: "ui.code", fontSize: "0.9375em" },
    "& pre": { my: 1, p: 1.5, borderRadius: 1, bgcolor: "ui.code", whiteSpace: "pre-wrap" },
    "& pre code": { p: 0, bgcolor: "transparent" },
    "& .hljs-comment, & .hljs-quote, & .hljs-meta": { color: "ui.codeComment" },
    "& .hljs-keyword, & .hljs-selector-tag, & .hljs-tag, & .hljs-name, & .hljs-literal, & .hljs-type": { color: "ui.codeKeyword" },
    "& .hljs-string, & .hljs-regexp, & .hljs-addition, & .hljs-symbol": { color: "ui.codeString" },
    "& .hljs-number, & .hljs-attr, & .hljs-attribute, & .hljs-variable, & .hljs-deletion": { color: "ui.codeNumber" },
    "& .hljs-title, & .hljs-section, & .hljs-built_in, & .hljs-selector-class, & .hljs-selector-id": { color: "ui.codeTitle" },
    "& hr": { my: 2, border: 0, borderTop: "2px solid", borderColor: "divider" },
    "& hr.ProseMirror-selectednode": { borderColor: "primary.main" },
    "& a": { color: "primary.main" },
    "& img": { display: "block", maxWidth: "100%", maxHeight: 480, my: 1, borderRadius: 1 },
    "& div[data-file-id]": {
      display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 2, my: 1, px: 1.5, py: 1,
      border: "1px solid", borderColor: "text.secondary", borderRadius: 1, cursor: "pointer",
      "& span:first-of-type": { fontWeight: 600 },
      "& span:last-of-type": { color: "text.secondary" },
    },
    "& img.ProseMirror-selectednode, & div.ProseMirror-selectednode": {
      outline: "3px solid var(--mui-palette-primary-main)", outlineOffset: 2,
    },
    "& p.is-editor-empty:first-of-type::before": {
      content: "attr(data-placeholder)", float: "left", height: 0, color: "text.secondary", pointerEvents: "none",
    },
  },
};

// Puts a photo or file below the block with the cursor, or in its place if that
// block is an empty line. Typing can go on meanwhile, so the cursor is left alone.
function insertBlock(editor, node) {
  const { selection, doc } = editor.state;
  const { $to } = selection;
  const at = $to.depth > 0 ? $to.after(1) : selection.to;
  const current = $to.depth === 1 ? $to.parent : null;
  const isEmptyLine = current?.type.name === "paragraph" && current.content.size === 0;
  const from = isEmptyLine ? $to.before(1) : at;
  // Something to type in must follow it.
  const content = at >= doc.content.size ? [node, { type: "paragraph" }] : [node];
  editor.commands.insertContentAt({ from, to: at }, content, { updateSelection: isEmptyLine });
}

// `initialBody` is read once. To load other text, give the editor a new `key`.
// `onBusy` gets a promise for each upload, so nothing closes before it ends.
// `isPage` fills the page and puts `heading` above the text. Otherwise it is a
// box. On phones, the page has its tools at the bottom, near the thumb.
function RichTextEditor({ initialBody, isPage = false, isPhone = false, heading, isReadOnly = false, autoFocus = false, onChange, onBusy }) {
  const [adding, setAdding] = useState(0); // Files still on their way.
  const [error, setError] = useState("");
  const addRef = useRef(null);

  // Takes files that were pasted or dropped. Returns true if there were any.
  const take = (event, data) => {
    const files = [...(data?.files ?? [])];
    // Text copied from Word comes with a picture of itself, which is not wanted.
    if (files.length === 0 || data.getData("text/plain")) return false;
    event.preventDefault();
    addRef.current?.(files);
    return true;
  };

  const editor = useEditor({
    extensions,
    content: initialBody,
    editable: !isReadOnly,
    autofocus: autoFocus ? "end" : false,
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "Note" },
      handlePaste: (view, event) => take(event, event.clipboardData),
      handleDrop: (view, event, slice, isMove) => !isMove && take(event, event.dataTransfer),
    },
    onUpdate: ({ editor: e }) => onChange?.(e.getJSON()),
  });

  async function addFiles(files) {
    setError("");
    setAdding((n) => n + files.length);
    for (const file of files) {
      try {
        const data = file.type.startsWith("image/") ? await preparePhoto(file) : file;
        const { id, name, size, type } = await uploadFile({ data, name: file.name });
        if (editor.isDestroyed) return;
        insertBlock(editor, type.startsWith("image/") ? { type: "image", attrs: { id, alt: "" } } : { type: "file", attrs: { id, name, size } });
      } catch (err) {
        setError(`${file.name}: ${err.message}`);
      } finally {
        setAdding((n) => n - 1);
      }
    }
  }

  function startAdding(files) {
    if (isReadOnly || files.length === 0) return;
    const work = addFiles(files);
    onBusy?.(work);
  }
  useEffect(() => {
    addRef.current = startAdding;
  });

  useEffect(() => {
    editor?.setEditable(!isReadOnly, false);
  }, [editor, isReadOnly]);

  const keyboardHeight = useKeyboardHeight(isPage && isPhone);
  if (!editor) return null;

  const isAtBottom = isPage && isPhone;
  const tools = (
    <Box
      sx={{
        zIndex: 2, bgcolor: "background.paper",
        ...(isAtBottom
          ? { position: "fixed", insetInline: 0, bottom: keyboardHeight, borderTop: isReadOnly ? 0 : 1, borderTopColor: "divider", pb: keyboardHeight ? 0 : "env(safe-area-inset-bottom)" }
          : { position: "sticky", top: isPage ? SIZES.header : 0, borderRadius: isPage ? 0 : 1 }), // Stays in view while a long note scrolls.
      }}
    >
      {isAtBottom && error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      <SelectedFile editor={editor} isReadOnly={isReadOnly} />
      {!isReadOnly && isAtBottom && <CodeLanguage editor={editor} />}
      {!isReadOnly && <RichTextToolbar editor={editor} isPage={isPage} isCompact={isAtBottom} onAddFiles={startAdding} />}
      {!isReadOnly && !isAtBottom && <CodeLanguage editor={editor} />}
      {!isAtBottom && error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
    </Box>
  );
  const text = (
    <>
      <EditorContent editor={editor} />
      <Typography role="status" variant="body2" sx={{ px: isPage ? 0 : 2, pb: adding > 0 ? 1.5 : 0, fontWeight: 600 }}>
        {adding > 0 && (adding === 1 ? "Adding 1 file…" : `Adding ${adding} files…`)}
      </Typography>
    </>
  );

  if (isPage) {
    return (
      <Box sx={{ flex: 1, ...styles }}>
        {!isAtBottom && tools}
        <Box
          sx={{
            maxWidth: SIZES.text, mx: "auto", px: { xs: 2.5, sm: 3.5 },
            "& .tiptap.tiptap": { minHeight: "45vh", px: 0, pt: 0, pb: 4, fontSize: "1.0625rem", lineHeight: 1.65 },
          }}
        >
          {heading}
          {text}
        </Box>
        {isAtBottom && tools}
      </Box>
    );
  }
  return (
    <Box
      sx={{
        border: 1, borderColor: isReadOnly ? "divider" : "ui.field", borderRadius: 1,
        "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 1px var(--mui-palette-primary-main)" },
        ...styles,
      }}
    >
      {tools}
      {text}
    </Box>
  );
}

export default RichTextEditor;
