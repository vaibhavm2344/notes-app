import React, { createContext, useContext } from "react";
import CheckedIcon from "@mui/icons-material/CheckBox";
import FileIcon from "@mui/icons-material/AttachFile";
import UncheckedIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import Box from "@mui/material/Box";
import Highlight from "./Highlight";

const Words = createContext([]); // What was searched for.

// Shows the start of a note on its card, with its formatting. It builds plain
// elements from the checked tree the server sends; no HTML is ever inserted.

const HEADING_SIZE = { 1: "1rem", 2: "0.9375rem", 3: "0.875rem" };

const MARKS = {
  bold: (child) => <strong>{child}</strong>,
  italic: (child) => <em>{child}</em>,
  underline: (child) => <u>{child}</u>,
  strike: (child) => <s>{child}</s>,
  code: (child) => (
    <Box component="code" sx={{ px: 0.5, py: 0.125, borderRadius: 0.5, bgcolor: "ui.code", fontSize: "0.9375em" }}>{child}</Box>
  ),
  // Not a real link: the whole card is one button that opens the note.
  link: (child) => <Box component="span" sx={{ color: "primary.main", textDecoration: "underline" }}>{child}</Box>,
};

function Inline({ nodes = [] }) {
  const words = useContext(Words);
  return nodes.map((node, i) => {
    if (node.type === "hardBreak") return <br key={i} />;
    const text = (node.marks ?? []).reduce((child, mark) => MARKS[mark.type]?.(child) ?? child, <Highlight text={node.text} words={words} />);
    return <React.Fragment key={i}>{text}</React.Fragment>;
  });
}

const Blocks = ({ nodes = [] }) => nodes.map((node, i) => <Block key={i} node={node} />);

function Block({ node }) {
  switch (node.type) {
    case "heading":
      // Not a heading element, so that the page's headings stay the note titles.
      return (
        <Box data-format="heading" sx={{ fontWeight: 700, fontSize: HEADING_SIZE[node.attrs.level], lineHeight: 1.35 }}>
          <Inline nodes={node.content} />
        </Box>
      );
    case "bulletList":
    case "orderedList":
      return (
        <Box component={node.type === "bulletList" ? "ul" : "ol"} start={node.attrs?.start} sx={{ m: 0, pl: 3, ...(node.type === "bulletList" && { listStyleType: "disc" }) }}>
          {node.content.map((item, i) => <li key={i}><Blocks nodes={item.content} /></li>)}
        </Box>
      );
    case "taskList":
      return node.content.map((item, i) => {
        const Icon = item.attrs.checked ? CheckedIcon : UncheckedIcon;
        return (
          <Box key={i} sx={{ display: "flex", gap: 1 }}>
            <Icon titleAccess={item.attrs.checked ? "Done:" : "To do:"} sx={{ fontSize: "1.125rem", mt: 0.25, color: "text.secondary" }} />
            <Box sx={{ minWidth: 0, ...(item.attrs.checked && { textDecoration: "line-through", color: "text.secondary" }) }}>
              <Blocks nodes={item.content} />
            </Box>
          </Box>
        );
      });
    case "blockquote":
      return (
        <Box component="blockquote" sx={{ m: 0, my: 0.5, pl: 1.5, borderLeft: "3px solid", borderColor: "primary.main" }}>
          <Blocks nodes={node.content} />
        </Box>
      );
    case "codeBlock":
      return (
        <Box component="pre" sx={{ m: 0, my: 0.5, px: 1.25, py: 0.75, borderRadius: 1, bgcolor: "ui.code", fontSize: "0.8125rem", whiteSpace: "pre-wrap" }}>
          <code><Inline nodes={node.content} /></code>
        </Box>
      );
    case "horizontalRule":
      return <Box component="hr" sx={{ my: 1, border: 0, borderTop: "2px solid", borderColor: "divider" }} />;
    case "file":
      return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, my: 0.25, fontWeight: 600 }}>
          <FileIcon titleAccess="File:" fontSize="small" />
          {node.attrs.name}
        </Box>
      );
    default:
      return <Box sx={{ whiteSpace: "pre-wrap", minHeight: "1.5em" }}><Inline nodes={node.content} /></Box>;
  }
}

function NotePreview({ body, words, isShort }) {
  const height = isShort ? 42 : 96;
  return (
    <Box
      sx={{
        position: "relative", mt: 0.75, maxHeight: height, overflow: "hidden", overflowWrap: "anywhere", fontSize: "0.875rem", lineHeight: 1.5,
        // Sits just inside the full height, so it shows only on long notes.
        "&::after": {
          content: '""', position: "absolute", insetInline: 0, top: height - 20, height: 20,
          background: "linear-gradient(transparent, var(--surface))",
        },
      }}
    >
      <Words.Provider value={words}>
        <Blocks nodes={body.content} />
      </Words.Provider>
    </Box>
  );
}

export default NotePreview;
