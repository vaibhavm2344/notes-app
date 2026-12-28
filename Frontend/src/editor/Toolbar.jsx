import React, { useRef, useState } from "react";
import AttachIcon from "@mui/icons-material/AttachFile";
import BoldIcon from "@mui/icons-material/FormatBold";
import BulletIcon from "@mui/icons-material/FormatListBulleted";
import ChecklistIcon from "@mui/icons-material/Checklist";
import CodeBlockIcon from "@mui/icons-material/IntegrationInstructionsOutlined";
import CodeIcon from "@mui/icons-material/Code";
import DividerIcon from "@mui/icons-material/HorizontalRule";
import ItalicIcon from "@mui/icons-material/FormatItalic";
import LinkIcon from "@mui/icons-material/Link";
import NumberedIcon from "@mui/icons-material/FormatListNumbered";
import PhotoIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import QuoteIcon from "@mui/icons-material/FormatQuote";
import RedoIcon from "@mui/icons-material/Redo";
import StrikeIcon from "@mui/icons-material/StrikethroughS";
import UnderlineIcon from "@mui/icons-material/FormatUnderlined";
import UndoIcon from "@mui/icons-material/Undo";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Tooltip from "@mui/material/Tooltip";
import { useEditorState } from "@tiptap/react";
import { FILE_TYPES, PHOTO_TYPES } from "./files";
import LinkDialog from "./LinkDialog";

const MOD = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl+";

const MARKS = [
  { name: "bold", label: "Bold", keys: `${MOD}B`, icon: <BoldIcon />, run: (c) => c.toggleBold() },
  { name: "italic", label: "Italic", keys: `${MOD}I`, icon: <ItalicIcon />, run: (c) => c.toggleItalic() },
  { name: "underline", label: "Underline", keys: `${MOD}U`, icon: <UnderlineIcon />, run: (c) => c.toggleUnderline() },
  { name: "strike", label: "Strikethrough", icon: <StrikeIcon />, run: (c) => c.toggleStrike() },
  { name: "code", label: "Code", icon: <CodeIcon />, run: (c) => c.toggleCode() },
];

const BLOCKS = [
  { name: "bulletList", label: "Bulleted list", icon: <BulletIcon />, run: (c) => c.toggleBulletList() },
  { name: "orderedList", label: "Numbered list", icon: <NumberedIcon />, run: (c) => c.toggleOrderedList() },
  { name: "taskList", label: "Checklist", icon: <ChecklistIcon />, run: (c) => c.toggleTaskList() },
  { name: "blockquote", label: "Quote", icon: <QuoteIcon />, run: (c) => c.toggleBlockquote() },
  { name: "codeBlock", label: "Code block", icon: <CodeBlockIcon />, run: (c) => c.toggleCodeBlock() },
];

function Tool({ label, keys, icon, isOn, ...props }) {
  return (
    <Tooltip title={keys ? `${label} (${keys})` : label}>
      {/* The span keeps the tooltip working while the button is off. */}
      <span>
        <IconButton
          size="small"
          aria-label={label}
          aria-pressed={isOn}
          // Keeps the text selected while the button is used.
          onMouseDown={(event) => event.preventDefault()}
          sx={{
            p: 0.75, borderRadius: 1, color: "text.primary",
            "&[aria-pressed=true]": { bgcolor: "primary.main", color: "primary.contrastText" },
          }}
          {...props}
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
}

// A button that opens the browser's file picker.
function PickFiles({ accept, onPick, ...tool }) {
  const input = useRef(null);
  return (
    <>
      <Tool {...tool} onClick={() => input.current.click()} />
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={accept}
        aria-label={tool.label}
        onChange={(event) => {
          onPick([...event.target.files]);
          event.target.value = ""; // So the same file can be picked again.
        }}
      />
    </>
  );
}

function Toolbar({ editor, onAddFiles }) {
  const [link, setLink] = useState(null); // The address being edited, or null.
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      on: Object.fromEntries([...MARKS, ...BLOCKS, { name: "link" }].map(({ name }) => [name, e.isActive(name)])),
      style: [1, 2, 3].find((level) => e.isActive("heading", { level })) ?? 0,
      canMark: !e.isActive("codeBlock"), // Code blocks hold plain text only.
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      hasSelection: !e.state.selection.empty,
    }),
  });
  const run = (command) => command(editor.chain().focus()).run();
  const tool = ({ name, label, keys, icon, run: command }, disabled = false) => (
    <Tool key={name} label={label} keys={keys} icon={icon} isOn={state.on[name]} disabled={disabled} onClick={() => run(command)} />
  );

  function saveLink(href) {
    const chain = editor.chain().focus().extendMarkRange("link");
    // With nothing selected there is no text to link, so the address is added.
    if (state.hasSelection || state.on.link) chain.setLink({ href }).run();
    else chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    setLink(null);
  }

  return (
    <Box
      role="toolbar"
      aria-label="Formatting"
      sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.25, p: 0.5, borderBottom: 1, borderColor: "divider" }}
    >
      <Select
        size="small"
        variant="standard"
        disableUnderline
        value={state.style}
        onChange={(event) => {
          const level = event.target.value;
          run((c) => (level ? c.setHeading({ level }) : c.setParagraph()));
        }}
        inputProps={{ "aria-label": "Text style" }}
        // The editor takes focus back itself.
        MenuProps={{ disableRestoreFocus: true }}
        sx={{ px: 1, minWidth: 118 }}
      >
        <MenuItem value={0}>Normal text</MenuItem>
        <MenuItem value={1}>Heading 1</MenuItem>
        <MenuItem value={2}>Heading 2</MenuItem>
        <MenuItem value={3}>Heading 3</MenuItem>
      </Select>
      {MARKS.map((mark) => tool(mark, !state.canMark))}
      <Tool
        label="Link"
        icon={<LinkIcon />}
        isOn={state.on.link}
        disabled={!state.canMark}
        onClick={() => setLink(editor.getAttributes("link").href ?? "")}
      />
      {BLOCKS.map((block) => tool(block))}
      <Tool label="Divider" icon={<DividerIcon />} onClick={() => run((c) => c.setHorizontalRule())} />
      <PickFiles label="Add photo" icon={<PhotoIcon />} accept={PHOTO_TYPES} onPick={onAddFiles} />
      <PickFiles label="Attach file" icon={<AttachIcon />} accept={FILE_TYPES} onPick={onAddFiles} />
      <Tool label="Undo" keys={`${MOD}Z`} icon={<UndoIcon />} disabled={!state.canUndo} onClick={() => run((c) => c.undo())} />
      <Tool label="Redo" icon={<RedoIcon />} disabled={!state.canRedo} onClick={() => run((c) => c.redo())} />

      {link !== null && (
        <LinkDialog
          initial={link}
          onClose={() => setLink(null)}
          onSave={saveLink}
          onRemove={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            setLink(null);
          }}
        />
      )}
    </Box>
  );
}

export default Toolbar;
