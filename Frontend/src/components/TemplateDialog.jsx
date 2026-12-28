import React from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import { TEMPLATES } from "../templates";

function TemplateDialog({ open, onClose, onChoose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="templates-title">
      <DialogTitle id="templates-title" sx={{ fontWeight: 700 }}>Start from a template</DialogTitle>
      <DialogContent sx={{ px: 1 }}>
        <List disablePadding>
          {TEMPLATES.map((template) => (
            <ListItem key={template.name} disablePadding>
              <ListItemButton onClick={() => onChoose(template.make())} sx={{ borderRadius: 1 }}>
                <ListItemText
                  primary={template.name}
                  secondary={template.description}
                  slotProps={{ primary: { sx: { fontWeight: 700 } } }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}

export default TemplateDialog;
