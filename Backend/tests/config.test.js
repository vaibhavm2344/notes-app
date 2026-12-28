import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../config.js";

const valid = {
  MONGODB_URI: "mongodb://localhost/notes",
  CLERK_PUBLISHABLE_KEY: "pk",
  CLERK_SECRET_KEY: "sk",
};

test("names every missing variable without printing values", () => {
  assert.throws(() => loadConfig({ CLERK_SECRET_KEY: "hidden-value" }), (err) => {
    assert.match(err.message, /MONGODB_URI, CLERK_PUBLISHABLE_KEY/);
    assert.doesNotMatch(err.message, /hidden-value/);
    return true;
  });
});

test("accepts a full setup and applies safe defaults", () => {
  const config = loadConfig(valid);
  assert.equal(config.port, 3000);
  assert.deepEqual(config.allowedOrigins, ["http://localhost:5173"]);
  assert.equal(config.trustProxy, 0);
  assert.equal(config.webhookSecret, "");
  assert.equal(config.trashDays, 30);
  assert.deepEqual(config.warnings, []);
});

test("still accepts the old MONDODB_URI name, with a warning", () => {
  const config = loadConfig({ ...valid, MONGODB_URI: undefined, MONDODB_URI: "mongodb://old/db" });
  assert.equal(config.mongoUri, "mongodb://old/db");
  assert.equal(config.warnings.length, 1);
});

test("reads several allowed sites", () => {
  const { allowedOrigins } = loadConfig({ ...valid, CORS_ORIGIN: "https://a.example, https://b.example" });
  assert.deepEqual(allowedOrigins, ["https://a.example", "https://b.example"]);
});

for (const value of ["*", "https://a.example/", "a.example", "https://a.example,", "null", "file:///x"]) {
  test(`refuses the allowed site "${value}"`, () => {
    assert.throws(() => loadConfig({ ...valid, CORS_ORIGIN: value }), /CORS_ORIGIN/);
  });
}

test("rejects invalid numbers", () => {
  assert.throws(() => loadConfig({ ...valid, PORT: "abc" }), /PORT/);
  assert.throws(() => loadConfig({ ...valid, TRUST_PROXY: "true" }), /TRUST_PROXY/);
  assert.throws(() => loadConfig({ ...valid, TRASH_DAYS: "0" }), /TRASH_DAYS/);
});
