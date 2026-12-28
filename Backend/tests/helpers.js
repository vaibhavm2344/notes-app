import { createHmac, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Attachment from "../models/Attachment.js";
import AttachmentData from "../models/AttachmentData.js";
import AuditLog from "../models/AuditLog.js";
import Folder from "../models/Folder.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import NoteVersion from "../models/NoteVersion.js";
import User from "../models/User.js";

export const ORIGIN = "http://localhost:5173";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const issuer = "fake.clerk.accounts.dev";

// Fake keys, made for this run. Clerk checks tokens offline when given jwtKey.
const clerk = {
  publishableKey: `pk_test_${Buffer.from(`${issuer}$`).toString("base64")}`,
  secretKey: `sk_test_${"x".repeat(42)}`,
  jwtKey: publicKey.export({ type: "spki", format: "pem" }),
};
const webhookKey = randomBytes(24);
const webhookSecret = `whsec_${webhookKey.toString("base64")}`;

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

// Marks a token as a Clerk session token, as Clerk's own tokens are.
const SESSION_CATEGORY = "cl_B7d4PD111AAA";

export function tokenFor(userId, claims = {}, category = SESSION_CATEGORY) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    encode({ alg: "RS256", typ: "JWT", kid: "ins_test", cat: category }),
    encode({
      iss: `https://${issuer}`, sub: userId, sid: `sess_${userId}`, azp: ORIGIN,
      iat: now - 5, nbf: now - 10, exp: now + 600, v: 2, sts: "active", ...claims,
    }),
  ].join(".");
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url")}`;
}

// Signs a webhook the way Clerk does.
export function signWebhook(payload, { key = webhookKey, ageSeconds = 0 } = {}) {
  const raw = JSON.stringify(payload);
  const id = `msg_${randomBytes(8).toString("hex")}`;
  const timestamp = Math.floor(Date.now() / 1000) - ageSeconds;
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${raw}`).digest("base64");
  return {
    raw,
    headers: { "svix-id": id, "svix-timestamp": String(timestamp), "svix-signature": `v1,${signature}` },
  };
}

// Tests need a real MongoDB. By default a temporary one is downloaded and run;
// set TEST_MONGODB_URI to use one that is already running on this computer.
let downloaded;
async function connect() {
  const uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    downloaded = await MongoMemoryServer.create();
    return mongoose.connect(downloaded.getUri("notes_test"));
  }
  // The tests erase collections, so refuse anything but a local test database.
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)[:/]/.test(uri) || !/\/[\w-]*test[\w-]*(\?|$)/.test(uri)) {
    throw new Error("TEST_MONGODB_URI must be a local database with 'test' in its name");
  }
  return mongoose.connect(uri);
}

export async function startTestServer(options = {}) {
  await connect();
  await Promise.all([Note.init(), User.init(), AuditLog.init(), Label.init(), Attachment.init(), Folder.init(), NoteVersion.init()]);

  const servers = [];
  async function listen(overrides = {}) {
    const app = createApp({ allowedOrigins: [ORIGIN], clerk, webhookSecret, ...options, ...overrides });
    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    servers.push(server);
    return clientFor(`http://localhost:${server.address().port}`);
  }

  return {
    ...(await listen()),
    listen, // Starts a second app with other settings on the same database.
    clear: () => Promise.all([Folder.deleteMany({}), NoteVersion.deleteMany({}), Attachment.deleteMany({}), AttachmentData.deleteMany({}), Note.deleteMany({}), User.deleteMany({}), AuditLog.deleteMany({}), Label.deleteMany({})]),
    async stop() {
      for (const server of servers) {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
      }
      await mongoose.disconnect();
      await downloaded?.stop();
    },
  };
}

function clientFor(base) {
  return {
    base,
    async request(method, path, { token, body, raw, headers } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...(token && { authorization: `Bearer ${token}` }),
          ...((body !== undefined || raw) && { "content-type": "application/json" }),
          ...headers,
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
  };
}
