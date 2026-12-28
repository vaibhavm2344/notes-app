// Every access rule lives here. Anything not listed is denied.

export const ROLES = { USER: "user", ADMIN: "admin", SUPER_ADMIN: "super_admin" };

// What each platform role may do. Used by the admin area (Phase 6).
const PLATFORM = {
  [ROLES.USER]: [],
  [ROLES.ADMIN]: ["users:list", "users:suspend", "audit:read"],
  [ROLES.SUPER_ADMIN]: ["users:list", "users:suspend", "audit:read", "users:set-role"],
};

// What a person may do with a note, by their relation to it. Platform roles are
// left out on purpose: being an admin never opens someone's notes.
const NOTE = {
  owner: ["note:read", "note:update", "note:organize", "note:trash", "note:delete"],
};

// Files belong to whoever uploaded them. Sharing (Phase 6) will add to this.
const ATTACHMENT = {
  owner: ["attachment:read"],
};

function noteRelation(user, note) {
  return note.userId === user.id ? "owner" : null;
}

const allows = (table, key, action) => Object.hasOwn(table, key) && table[key].includes(action);

export function canOnNote(user, action, note) {
  if (user.status !== "active") return false;
  return allows(NOTE, noteRelation(user, note) ?? "", action);
}

export function canOnAttachment(user, action, file) {
  if (user.status !== "active") return false;
  return allows(ATTACHMENT, file.userId === user.id ? "owner" : "", action);
}

// `target` is the user record being acted on, where there is one.
export function canOnPlatform(user, action, target) {
  if (user.status !== "active" || !allows(PLATFORM, user.role, action)) return false;
  if (!target) return true;
  if (target.id === user.id) return false; // Nobody changes their own access.
  if (action === "users:suspend") {
    const reach = user.role === ROLES.SUPER_ADMIN ? [ROLES.USER, ROLES.ADMIN] : [ROLES.USER];
    return reach.includes(target.role);
  }
  return true;
}

// Labels are personal: only the person who made one can use or change it.
export function ownLabels(user) {
  return { userId: user.id };
}

export function ownFolders(user) {
  return { userId: user.id };
}

export function ownAttachments(user) {
  return { userId: user.id };
}

// The database filter for every note this person may see in their list.
export function visibleNotes(user) {
  return { userId: user.id };
}
