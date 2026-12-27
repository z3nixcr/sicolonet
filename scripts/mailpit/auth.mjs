import assert from "node:assert/strict";
import { createRecoveryProbe } from "../auth-probe/recovery.mjs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";

const load = createRequire(import.meta.url);
const { sendMailpit } = load("../../src/lib/auth/mailpit.ts");
const { renderAuthMail } = load("../../src/lib/auth/mail.ts");
const origin = "https://auth.example.test";

function sample(kind) {
  const token = randomUUID();
  const route = kind === "verify"
    ? "/api/auth/verify-email?token=" + token + "&callbackURL=%2F"
    : "/api/auth/reset-password/" + token + "?callbackURL=";
  return { kind, email: "staff+" + randomUUID() + "@example.test", token, url: origin + route };
}

async function expectFailure(message, reason) {
  await assert.rejects(() => sendMailpit(message), (error) =>
    error instanceof Error && error.message === reason && error.cause === undefined);
}

async function restrictions() {
  const message = sample("verify");
  for (const email of ["staff@example.org", "staff@example.test.invalid", "a,b@example.test",
    "a\r\nBcc: other@example.test", "a@example.test\n"]) {
    await expectFailure({ ...message, email }, "Invalid Mailpit recipient");
  }
  await expectFailure({ ...message, url: "https://other.example.test/" }, "Invalid authentication link");
  process.env.BETTER_AUTH_URL = "https://other.example.test";
  await expectFailure(message, "Invalid Mailpit origin");
  process.env.BETTER_AUTH_URL = origin;
  process.env.NODE_ENV = "production";
  await expectFailure(message, "Mailpit disabled");
  process.env.NODE_ENV = "test";
  console.log("PASS M01-012 - recipient, link, origin and production guards");
}

const normalize = (body) => body.replaceAll("\r\n", "\n").trimEnd();

// Exercise the real transport without issuing real tokens or using PostgreSQL.
async function checkRecovery(message, offline) {
  const results = [];
  let attempts = 0;
  const probe = createRecoveryProbe({
    issue: async () => ({ message, expiresAt: Date.now() + 60_000 }),
    send: async (mail) => {
      attempts++;
      return sendMailpit(mail);
    },
    record: event => results.push(event.result),
  });
  const first = probe.submit(message.email, "source-1");
  const second = probe.submit(message.email, "source-2");
  assert.deepEqual(first, { status: 202, body: "Solicitud recibida." });
  assert.deepEqual(second, first);
  await probe.drain();
  assert.equal(attempts, 1);
  assert.deepEqual(results, ["duplicate", offline ? "uncertain" : "sent"]);
  console.log("PASS M01-013 - one SMTP attempt for duplicate recovery requests");
}

async function deliver(kind, read) {
  const message = sample(kind);
  const expected = renderAuthMail(kind, message.url);
  if (kind === "reset") await checkRecovery(message, false);
  else await sendMailpit(message);
  for (let attempt = 0; attempt < 20; attempt++) {
    const matches = read("messages").messages.filter((item) =>
      item.To.some((to) => to.Address === message.email));
    if (matches.length) {
      assert.equal(matches.length, 1);
      const id = matches[0].ID;
      assert.ok(typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id));
      const mail = read("message/" + id);
      assert.ok(mail.From.Address === "sender@example.test");
      assert.ok(mail.To.length === 1 && mail.To[0].Address === message.email);
      assert.ok(mail.Subject === expected.subject);
      assert.ok(normalize(mail.Text) === normalize(expected.text));
      assert.ok(normalize(mail.HTML) === normalize(expected.html));
      console.log("PASS M01-012 - " + kind + " recipient, subject, text, HTML and original link");
      return;
    }
    await wait(250);
  }
  throw new Error("Missing synthetic message");
}

// Standalone probe only. Use synthetic values in this process, without loading .env files.
export async function checkAuth(offline, read) {
  if (process.env.NODE_ENV && !["development", "test"].includes(process.env.NODE_ENV)) {
    throw new Error("Mailpit disabled");
  }
  process.env.NODE_ENV = "test";
  process.env.BETTER_AUTH_URL = origin;
  await restrictions();
  for (const kind of ["verify", "reset"]) {
    if (offline) {
      await expectFailure(sample(kind), "Local mail delivery failed");
      if (kind === "reset") await checkRecovery(sample(kind), true);
      console.log("PASS M01-012 - " + kind + " unavailable SMTP, sanitized error");
    } else {
      await deliver(kind, read);
    }
  }
}
