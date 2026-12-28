// Folders arrive as a flat list, each with the ID of the one it is in.

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });

// Lists every folder right below the one it is in, with its depth and its full
// name, such as "College / Maths".
export function toTree(folders) {
  const known = new Set(folders.map((f) => f.id));
  const ordered = [];
  const seen = new Set();
  (function add(parentId, depth, path) {
    const here = folders.filter((f) => (known.has(f.parent_id) ? f.parent_id : null) === parentId);
    for (const folder of here.sort(byName)) {
      if (seen.has(folder.id)) continue;
      seen.add(folder.id);
      const fullName = path ? `${path} / ${folder.name}` : folder.name;
      ordered.push({ ...folder, depth, fullName });
      add(folder.id, depth + 1, fullName);
    }
  })(null, 0, "");
  return ordered;
}

// The IDs of a folder and everything inside it.
export function insideOf(folders, id) {
  const found = new Set([id]);
  for (const at of found) {
    for (const folder of folders) if (folder.parent_id === at) found.add(folder.id);
  }
  return found;
}

// What to show of a tree from toTree when some folders are folded. The way to
// `currentId`, the folder being viewed, is always open. Each folder gets
// `hasInside` and `isOpen`.
export function unfolded(tree, folded, currentId) {
  const byId = new Map(tree.map((f) => [f.id, f]));
  const above = (id) => {
    const parent = byId.get(byId.get(id)?.parent_id);
    return parent ? [parent.id, ...above(parent.id)] : [];
  };
  const wayToCurrent = new Set(currentId ? above(currentId) : []);
  const isOpen = (id) => !folded.has(id) || wayToCurrent.has(id);
  return tree
    .filter((f) => above(f.id).every(isOpen))
    .map((f) => ({ ...f, isOpen: isOpen(f.id), hasInside: tree.some((g) => g.parent_id === f.id) }));
}
