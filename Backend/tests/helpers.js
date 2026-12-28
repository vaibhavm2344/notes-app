import { createSign, generateKeyPairSync } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Note from "../models/Note.js";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const issuer = "fake.clerk.accounts.dev";

// Fake keys, made for this run. Clerk checks tokens offline when given jwtKey.
const clerk = {
  publishableKey: `pk_test_${Buffer.from(`${issuer}$`).toString("base64")}`,
  secretKey: `sk_test_${"x".repeat(42)}`,
  jwtKey: publicKey.export({ type: "spki", format: "pem" }),
};

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

// Marks a token as a Clerk session token, as Clerk's own tokens are.
const SESSION_CATEGORY = "cl_B7d4PD111AAA";

export function tokenFor(userId, claims = {}, category = SESSION_CATEGORY) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    encode({ alg: "RS256", typ: "JWT", kid: "ins_test", cat: category }),
    encode({
      iss: `https://${issuer}`, sub: userId, sid: `sess_${userId}`,
      iat: now - 5, nbf: now - 10, exp: now + 600, v: 2, sts: "active", ...claims,
    }),
  ].join(".");
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url")}`;
}

// Replaces the driver calls the app uses with an array. Express, Clerk
// and Mongoose still run for real. Set TEST_MONGODB_URI to use real MongoDB.
function useMemoryCollection() {
  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  let docs = [];
  const matches = (filter) => (doc) =>
    Object.entries(filter).every(([key, value]) =>
      value?.$in ? value.$in.includes(doc[key] ?? null) : String(doc[key]) === String(value)
    );

  Object.assign(Note.collection, {
    insertOne: async (doc) => {
      docs.push(doc);
      return { acknowledged: true, insertedId: doc._id };
    },
    find: (filter) => ({
      toArray: async () => docs.filter(matches(filter)).sort((a, b) => b.createdAt - a.createdAt),
    }),
    findOne: async (filter) => docs.find(matches(filter)) ?? null,
    findOneAndUpdate: async (filter, { $set, $inc }) => {
      const doc = docs.find(matches(filter));
      if (!doc) return null;
      Object.assign(doc, $set);
      for (const [key, by] of Object.entries($inc)) doc[key] = (doc[key] ?? 0) + by;
      return { ...doc };
    },
    updateOne: async (filter, { $unset }) => {
      const doc = docs.find(matches(filter));
      for (const key of Object.keys($unset)) delete doc[key];
    },
    deleteOne: async (filter) => {
      const index = docs.findIndex(matches(filter));
      if (index >= 0) docs.splice(index, 1);
      return { acknowledged: true, deletedCount: index >= 0 ? 1 : 0 };
    },
    deleteMany: async () => {
      docs = [];
      return { acknowledged: true, deletedCount: 0 };
    },
  });
}

export async function startTestServer() {
  const uri = process.env.TEST_MONGODB_URI;
  if (uri) {
    // The suite clears the notes collection, so refuse anything but a test database.
    if (!/\/[\w-]*test[\w-]*(\?|$)/.test(uri) || !/^mongodb:\/\/(localhost|127\.0\.0\.1)[:/]/.test(uri)) {
      throw new Error("TEST_MONGODB_URI must be a local database with 'test' in its name");
    }
    await mongoose.connect(uri);
  } else {
    useMemoryCollection();
  }

  const app = createApp({ corsOrigin: "http://localhost:5173", clerk });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://localhost:${server.address().port}`;

  return {
    async request(method, path, { token, body, raw } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...(token && { authorization: `Bearer ${token}` }),
          ...((body !== undefined || raw) && { "content-type": "application/json" }),
        },
        body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
      return { status: res.status, headers: res.headers, text, json };
    },
    clear: () => Note.collection.deleteMany({}),
    async stop() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
    },
  };
}
