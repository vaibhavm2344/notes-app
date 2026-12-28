import React from "react";
import CheckedIcon from "@mui/icons-material/CheckBox";
import FileIcon from "@mui/icons-material/AttachFile";
import UncheckedIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import Box from "@mui/material/Box";

// Shows the start of a note on its card, with its formatting. It builds plain
// elements from the checked tree the server sends; no HTML is ever inserted.

const HEADING_SIZE = { 1: "1.25rem", 2: "1.1875rem", 3: "1.0625rem" };

const MARKS = {
  bold: (child) => <strong>{child}</strong>,
  italic: (child) => <em>{child}</em>,
  underline: (child) => <u>{child}</u>,
  strike: (child) => <s>{child}</s>,
  code: (child) => (
    <Box component="code" sx={{ px: 0.5, py: 0.125, borderRadius: 0.5, bgcolor: "action.selected", fontSize: "0.9375em" }}>{child}</Box>
  ),
  // Not a real link: the whole card is one button that opens the note.
  link: (child) => <Box component="span" sx={{ color: "primary.main", textDecoration: "underline" }}>{child}</Box>,
};

function Inline({ nodes = [] }) {
  return nodes.map((node, i) => {
    if (node.type === "hardBreak") return <br key={i} />;
    const text = (node.marks ?? []).reduce((child, mark) => MARKS[mark.type]?.(child) ?? child, node.text);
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
            <Icon titleAccess={item.attrs.checked ? "Done:" : "To do:"} sx={{ fontSize: "1.25rem", mt: 0.375, color: "text.secondary" }} />
            <Box sx={{ minWidth: 0, ...(item.attrs.checked && { textDecoration: "line-through", color: "text.secondary" }) }}>
              <Blocks nodes={item.content} />
            </Box>
          </Box>
        );
      });
    case "blockquote":
      return (
        <Box component="blockquote" sx={{ m: 0, my: 0.5, pl: 1.5, borderLeft: "4px solid", borderColor: "pad.main" }}>
          <Blocks nodes={node.content} />
        </Box>
      );
    case "codeBlock":
      return (
        <Box component="pre" sx={{ m: 0, my: 0.5, px: 1.25, py: 0.75, borderRadius: 1, bgcolor: "action.selected", fontSize: "0.9375rem", whiteSpace: "pre-wrap" }}>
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
      return <Box sx={{ whiteSpace: "pre-wrap", minHeight: "1.55em" }}><Inline nodes={node.content} /></Box>;
  }
}

function NotePreview({ body, isShort }) {
  const height = isShort ? 60 : 200;
  return (
    <Box
      sx={{
        position: "relative", mt: 0.75, maxHeight: height, overflow: "hidden", overflowWrap: "anywhere", fontSize: "1.0625rem", lineHeight: 1.55,
        // Sits just inside the full height, so it shows only on long notes.
        "&::after": {
          content: '""', position: "absolute", insetInline: 0, top: height - 28, height: 28,
          background: "linear-gradient(transparent, var(--surface))",
        },
      }}
    >
      <Blocks nodes={body.content} />
    </Box>
  );
}

export default NotePreview;
