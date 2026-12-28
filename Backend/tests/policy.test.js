import assert from "node:assert/strict";
import test from "node:test";
import { canOnAttachment, canOnNote, canOnPlatform, ROLES, visibleNotes } from "../policy.js";

const person = (id, role = ROLES.USER, status = "active") => ({ id, role, status });
const note = { userId: "alice" };
const NOTE_ACTIONS = ["note:read", "note:update", "note:organize", "note:trash", "note:delete"];

test("owners can do everything with their note; no other role can do anything", () => {
  for (const action of NOTE_ACTIONS) {
    assert.equal(canOnNote(person("alice"), action, note), true);
    for (const role of Object.values(ROLES)) {
      assert.equal(canOnNote(person("bob", role), action, note), false, `${role} ${action}`);
    }
  }
});

test("unknown actions, roles and statuses are denied", () => {
  assert.equal(canOnNote(person("alice"), "note:share", note), false);
  assert.equal(canOnNote(person("alice"), "constructor", note), false);
  assert.equal(canOnPlatform(person("x", "constructor"), "name"), false);
  assert.equal(canOnPlatform(person("x", "root"), "users:list"), false);
  for (const status of ["suspended", "deleted", undefined]) {
    const user = { ...person("alice", ROLES.SUPER_ADMIN), status };
    assert.equal(canOnNote(user, "note:read", note), false);
    assert.equal(canOnPlatform(user, "users:list"), false);
  }
});

test("files open only for their owner", () => {
  const file = { userId: "alice" };
  assert.equal(canOnAttachment(person("alice"), "attachment:read", file), true);
  assert.equal(canOnAttachment(person("alice"), "attachment:write", file), false);
  assert.equal(canOnAttachment(person("alice", ROLES.USER, "suspended"), "attachment:read", file), false);
  for (const role of Object.values(ROLES)) assert.equal(canOnAttachment(person("bob", role), "attachment:read", file), false);
});

test("platform actions follow the permission matrix", () => {
  const { USER, ADMIN, SUPER_ADMIN } = ROLES;
  const matrix = {
    "users:list": [ADMIN, SUPER_ADMIN],
    "audit:read": [ADMIN, SUPER_ADMIN],
    "users:suspend": [ADMIN, SUPER_ADMIN],
    "users:set-role": [SUPER_ADMIN],
  };
  for (const [action, allowed] of Object.entries(matrix)) {
    for (const role of [USER, ADMIN, SUPER_ADMIN]) {
      assert.equal(canOnPlatform(person("x", role), action), allowed.includes(role), `${role} ${action}`);
    }
  }
});

test("admins suspend users only; super admins also suspend admins", () => {
  const { USER, ADMIN, SUPER_ADMIN } = ROLES;
  const suspend = (by, target) => canOnPlatform(person("me", by), "users:suspend", person("them", target));
  assert.deepEqual([USER, ADMIN, SUPER_ADMIN].map((t) => suspend(ADMIN, t)), [true, false, false]);
  assert.deepEqual([USER, ADMIN, SUPER_ADMIN].map((t) => suspend(SUPER_ADMIN, t)), [true, true, false]);
});

test("nobody changes their own access", () => {
  const me = person("me", ROLES.SUPER_ADMIN);
  assert.equal(canOnPlatform(me, "users:set-role", me), false);
  assert.equal(canOnPlatform(me, "users:suspend", me), false);
});

test("lists are limited to a person's own notes, whatever their role", () => {
  assert.deepEqual(visibleNotes(person("x", ROLES.SUPER_ADMIN)), { userId: "x" });
});
