export const NO_FILTERS = {
  folder: "", labels: [], pinned: false, withArchive: false, files: false, type: "", by: "edited", from: "", to: "",
};

export const TYPES = { checklist: "Checklist", photo: "Photo", code: "Code" };

export const countFilters = (f) =>
  [f.folder, f.labels.length > 0, f.pinned, f.withArchive, f.files, f.type, f.from || f.to].filter(Boolean).length;

// A day as the date fields write it, `ago` days before today.
export function dayAgo(ago) {
  const date = new Date();
  date.setDate(date.getDate() - ago);
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// The buttons above the list. Each one switches a single filter.
export const QUICK_FILTERS = [
  { name: "Checklists", isOn: (f) => f.type === "checklist", on: () => ({ type: "checklist" }), off: { type: "" } },
  { name: "With attachments", isOn: (f) => f.files, on: () => ({ files: true }), off: { files: false } },
  {
    name: "Edited this week",
    isOn: (f) => f.by === "edited" && f.from === dayAgo(6) && !f.to,
    on: () => ({ by: "edited", from: dayAgo(6), to: "" }),
    off: { from: "" },
  },
];
