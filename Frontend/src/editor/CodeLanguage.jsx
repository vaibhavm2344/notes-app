import React from "react";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { useEditorState } from "@tiptap/react";
import { LANGUAGES, languageOf } from "./languages";

const NONE = "none"; // A select cannot hold null.

// Chooses the language of the code block that the cursor is in.
function CodeLanguage({ editor }) {
  const { isInCode, language } = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ isInCode: e.isActive("codeBlock"), language: languageOf(e.getAttributes("codeBlock").language) }),
  });
  if (!isInCode) return null;

  return (
    <Box
      role="group"
      aria-label="Code block"
      sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, px: 1.5, py: 0.5, borderBottom: 1, borderColor: "divider" }}
    >
      <Typography variant="body2" color="text.secondary">Code in</Typography>
      <Select
        size="small"
        variant="standard"
        disableUnderline
        value={language ?? NONE}
        onChange={(event) => {
          const next = event.target.value === NONE ? null : event.target.value;
          editor.chain().focus().updateAttributes("codeBlock", { language: next }).run();
        }}
        inputProps={{ "aria-label": "Language" }}
        // The editor takes focus back itself.
        MenuProps={{ disableRestoreFocus: true, slotProps: { paper: { sx: { maxHeight: 360 } } } }}
        sx={{ fontSize: "0.875rem", fontWeight: 500 }}
      >
        <MenuItem value={NONE}>No language</MenuItem>
        {Object.entries(LANGUAGES).map(([key, name]) => <MenuItem key={key} value={key}>{name}</MenuItem>)}
      </Select>
    </Box>
  );
}

export default CodeLanguage;
