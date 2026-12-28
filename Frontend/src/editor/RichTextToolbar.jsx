import React, { useRef, useState } from "react";
import AttachIcon from "@mui/icons-material/AttachFile";
import BoldIcon from "@mui/icons-material/FormatBold";
import BulletIcon from "@mui/icons-material/FormatListBulleted";
import ChecklistIcon from "@mui/icons-material/Checklist";
import CodeBlockIcon from "@mui/icons-material/IntegrationInstructionsOutlined";
import CodeIcon from "@mui/icons-material/Code";
import DividerIcon from "@mui/icons-material/HorizontalRule";
import ItalicIcon from "@mui/icons-material/FormatItalic";
import MoreIcon from "@mui/icons-material/MoreHoriz";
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
import Popover from "@mui/material/Popover";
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
            "& svg": { fontSize: 22 },
            "&[aria-pressed=true]": { bgcolor: "ui.accent", color: "primary.main" },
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

// `isCompact` is for phones: one row, with the rest behind a button.
function RichTextToolbar({ editor, isPage = false, isCompact = false, onAddFiles }) {
  const [link, setLink] = useState(null); // The address being edited, or null.
  const [more, setMore] = useState(null);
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

  const styleMenu = (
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
      sx={{ px: 1, minWidth: 126, fontSize: "0.9375rem", fontWeight: 500 }}
    >
      <MenuItem value={0}>Normal text</MenuItem>
      <MenuItem value={1}>Heading 1</MenuItem>
      <MenuItem value={2}>Heading 2</MenuItem>
      <MenuItem value={3}>Heading 3</MenuItem>
    </Select>
  );
  const mark = (name) => tool(MARKS.find((m) => m.name === name), !state.canMark);
  const block = (name) => tool(BLOCKS.find((b) => b.name === name));
  const linkTool = (
    <Tool
      key="link"
      label="Link"
      icon={<LinkIcon />}
      isOn={state.on.link}
      disabled={!state.canMark}
      onClick={() => setLink(editor.getAttributes("link").href ?? "")}
    />
  );
  const divider = <Tool key="divider" label="Divider" icon={<DividerIcon />} onClick={() => run((c) => c.setHorizontalRule())} />;
  const photo = <PickFiles key="photo" label="Add photo" icon={<PhotoIcon />} accept={PHOTO_TYPES} onPick={onAddFiles} />;
  const attach = <PickFiles key="file" label="Attach file" icon={<AttachIcon />} accept={FILE_TYPES} onPick={onAddFiles} />;
  const undo = <Tool key="undo" label="Undo" keys={`${MOD}Z`} icon={<UndoIcon />} disabled={!state.canUndo} onClick={() => run((c) => c.undo())} />;
  const redo = <Tool key="redo" label="Redo" icon={<RedoIcon />} disabled={!state.canRedo} onClick={() => run((c) => c.redo())} />;

  const linkDialog = link !== null && (
    <LinkDialog
      initial={link}
      onClose={() => setLink(null)}
      onSave={saveLink}
      onRemove={() => {
        editor.chain().focus().extendMarkRange("link").unsetLink().run();
        setLink(null);
      }}
    />
  );

  if (isCompact) {
    return (
      <Box
        role="toolbar"
        aria-label="Formatting"
        sx={{ display: "flex", justifyContent: "space-between", p: 0.75, "& button": { width: 42, height: 44 } }}
      >
        {mark("bold")}
        {block("taskList")}
        {block("bulletList")}
        {photo}
        {attach}
        {undo}
        {redo}
        <Tool label="More formatting" icon={<MoreIcon />} aria-haspopup="dialog" aria-expanded={Boolean(more)} onClick={(event) => setMore(event.currentTarget)} />
        <Popover
          open={Boolean(more)}
          anchorEl={more}
          onClose={() => setMore(null)}
          disableRestoreFocus
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          transformOrigin={{ vertical: "bottom", horizontal: "right" }}
          slotProps={{ paper: { role: "dialog", "aria-label": "More formatting", sx: { p: 1.5, width: 260 } } }}
        >
          {styleMenu}
          <Box sx={{ display: "flex", flexWrap: "wrap", mt: 1, "& button": { width: 44, height: 44 } }} onClick={() => setMore(null)}>
            {["italic", "underline", "strike", "code"].map(mark)}
            {linkTool}
            {["orderedList", "blockquote", "codeBlock"].map(block)}
            {divider}
          </Box>
        </Popover>
        {linkDialog}
      </Box>
    );
  }

  const gap = (name) => <Box key={name} aria-hidden="true" sx={{ width: "1px", height: 20, mx: 0.75, bgcolor: "divider" }} />;
  return (
    <Box
      role="toolbar"
      aria-label="Formatting"
      sx={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.25, p: 0.75, borderBottom: 1, borderColor: "divider",
        ...(isPage && { justifyContent: "center", bgcolor: "background.default" }),
      }}
    >
      {styleMenu}
      {gap("a")}
      {MARKS.map(({ name }) => mark(name))}
      {linkTool}
      {gap("b")}
      {BLOCKS.map(({ name }) => block(name))}
      {divider}
      {gap("c")}
      {photo}
      {attach}
      {gap("d")}
      {undo}
      {redo}
      {linkDialog}
    </Box>
  );
}

export default RichTextToolbar;
