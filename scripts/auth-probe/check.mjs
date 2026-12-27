import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import { createRecoveryProbe } from "./scripts/auth-probe/recovery.mjs";
import { hashPassword } from "better-auth/crypto";

const load = createRequire(import.meta.url);
const { getPrisma } = load("./src/lib/db/prisma.ts");
const { GET, POST } = load("./app/api/auth/[...all]/route.ts");
const { origin, inbox } = load("./probe-auth.ts");
const secret = () => randomBytes(32).toString("hex");
const email = "staff@example.test";
const password = secret();
let stage = "setup";

async function call(path, status, body, client, requestOrigin = origin) {
  const handler = body ? POST : GET;
  const response = await handler(new Request(origin + "/api/auth/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      origin: requestOrigin,
      ...(body && { "content-type": "application/json" }),
      ...(client && { cookie: client.cookie }),
    },
    body: JSON.stringify(body),
  }));
  if (response.status !== status) {
    console.log("HTTP", path.split("?")[0], response.status, "expected", status);
    throw new Error("Unexpected status");
  }
  return response;
}

function takeToken(kind) {
  const key = kind + ":" + email;
  const token = inbox.get(key);
  assert.ok(token);
  inbox.delete(key);
  return token;
}

async function login(value = password) {
  const response = await call("sign-in/email", 200, { email, password: value });
  const header = response.headers.getSetCookie().find(
    (item) => /^(?:__Secure-|__Host-)?better-auth\.session_token=/.test(item),
  );
  assert.match(header, /;\s*HttpOnly\b/i);
  assert.match(header, /;\s*Secure\b/i);
  assert.match(header, /;\s*SameSite=Lax\b/i);
  const { token } = await response.json();
  assert.ok(token);
  return { cookie: header.split(";")[0], token };
}

async function session(client, valid) {
  const response = await call("get-session", 200, undefined, client);
  const result = await response.json();
  if (!valid) return assert.equal(result, null);
  assert.equal(result.user.id, "staff");
  assert.equal(result.user.emailVerified, true);
  assert.equal(result.session.token, client.token);
}

async function checkDatabase(db) {
  const tag = process.argv[2];
  assert.match(tag, /^m01004_[a-f0-9]{16}$/);
  const [row] = await db.$queryRaw`
    SELECT current_setting('cluster_name') AS tag, current_user::text AS actor,
      current_database()::text AS db, has_schema_privilege('public', 'CREATE') AS ddl,
      (SELECT count(*)::int FROM pg_tables
       WHERE schemaname = 'public' AND tableowner = 'sicolonet_migrator'
         AND tablename IN ('User', 'Account', 'Session', 'Verification')) AS owned
  `;
  assert.deepEqual(row, { tag, actor: "sicolonet_app", db: "sicolonet", ddl: false, owned: 4 });
  for (const model of [db.user, db.account, db.session, db.verification]) {
    assert.equal(await model.count(), 0);
  }
  await call("get-session", 404);
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_SECRET = secret();
  process.env.SICOLONET_AUTH_PROBE = "1";
  await session(undefined, false);
  console.log("PASS - disposable database, roles, disabled route and anonymous session");
}

async function checkSessions(db) {
  stage = "7.1 public registration";
  const signup = await call("sign-up/email", 400, { name: "Staff", email, password });
  assert.equal((await signup.json()).code, "EMAIL_PASSWORD_SIGN_UP_DISABLED");
  assert.equal(await db.user.count(), 0);

  stage = "7.2 unverified email";
  // Synthetic staff account. Invitation acceptance is outside this probe.
  await db.user.create({
    data: {
      id: "staff", name: "Staff", email,
      accounts: { create: {
        id: "account", accountId: "staff", providerId: "credential",
        password: await hashPassword(password),
      } },
    },
  });
  const denied = await call("sign-in/email", 403, { email, password });
  assert.equal((await denied.json()).code, "EMAIL_NOT_VERIFIED");
  assert.equal(await db.session.count(), 0);

  stage = "7.3 email verification";
  await call("verify-email?token=" + encodeURIComponent(takeToken("verify")), 200);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  assert.equal(user.emailVerified, true);

  stage = "7.4 invalid password";
  await call("sign-in/email", 401, { email, password: secret() });
  assert.equal(await db.session.count(), 0);

  stage = "7.5 authenticated session";
  const first = await login();
  await session(first, true);

  stage = "M01-008 origin protection";
  await call("sign-out", 403, {}, first, "https://other.example.test");
  await session(first, true);
  console.log("PASS M01-008 - secure cookie and rejected cross-origin logout");

  stage = "7.6 logout";
  await call("sign-out", 200, {}, first);
  await session(first, false);

  stage = "7.7 expiry";
  const expired = await login();
  await db.session.update({
    where: { token: expired.token }, data: { expiresAt: new Date(0) },
  });
  await session(expired, false);

  stage = "7.8 selective revocation";
  const a = await login();
  const b = await login();
  await session(b, true);
  await call("revoke-session", 200, { token: b.token }, a);
  await session(b, false);
  await session(a, true);
  console.log("PASS 7.1-7.8 - authentication and sessions");
  return a;
}

async function checkRecovery(db, a) {
  const next = secret();
  const ask = async (address) =>
    (await call("request-password-reset", 200, { email: address })).json();
  const reset = (token, status, newPassword = next) =>
    call("reset-password", status, { token, newPassword });
  async function attempts() {
    const [row] = await db.$queryRaw`
      SELECT CASE WHEN is_called THEN last_value::int ELSE 0 END AS n
      FROM public.reset_attempt
    `;
    return row.n;
  }

  stage = "8.1 uniform response";
  const unknown = await ask("unknown@example.test");
  assert.equal(inbox.size, 0);
  assert.deepEqual(await ask(email), unknown);
  const expired = takeToken("reset");

  stage = "8.2 expired link";
  // Keep the same link without granting UPDATE on Verification to the app.
  await db.$transaction(async (tx) => {
    const rows = await tx.verification.findMany({ where: { value: "staff" } });
    assert.equal(rows.length, 1);
    const row = rows[0];
    await tx.verification.delete({ where: { id: row.id } });
    await tx.verification.create({ data: { ...row, expiresAt: new Date(0) } });
  });
  const rejected = await reset(expired, 400);
  assert.equal((await rejected.json()).code, "INVALID_TOKEN");
  assert.equal(await attempts(), 0);
  await session(a, true);

  stage = "8.3 rollback";
  await ask(email);
  const token = takeToken("reset");
  assert.notEqual(token, expired);
  await reset(token, 500);
  assert.equal(await attempts(), 1);
  await session(a, true);
  await call("sign-in/email", 401, { email, password: next });
  const b = await login();
  await session(b, true);
  assert.equal(await db.session.count(), 2);

  stage = "8.4 retry";
  const retry = await reset(token, 200);
  assert.equal((await retry.json()).status, true);
  assert.equal(await attempts(), 2);

  stage = "8.5 revoke both sessions";
  assert.equal(await db.session.count(), 0);
  await session(a, false);
  await session(b, false);

  stage = "8.6 replay and password rotation";
  const replay = await reset(token, 400, password);
  assert.equal((await replay.json()).code, "INVALID_TOKEN");
  assert.equal(await attempts(), 2);
  await call("sign-in/email", 401, { email, password });
  const rotated = await login(next);
  await session(rotated, true);
  console.log("PASS 8.1-8.6 - recovery, rollback and revocation");
  return rotated;
}

// Use the existing in-process route and memory inbox. No listener or SMTP here.
async function checkDelivery(db, client) {
  for (const mode of ["slow", "offline"]) {
    stage = "M01-013 " + mode;
    const unknown = "unknown@example.test";
    const seen = await db.verification.findMany({ select: { id: true } });
    const results = [];
    const responses = [];
    let attempts = 0;
    const probe = createRecoveryProbe({
      issue: async (address) => {
        const response = await call("request-password-reset", 200, { email: address });
        responses.push(await response.json());
        if (address === unknown) {
          assert.equal(inbox.has("reset:" + address), false);
          return null;
        }
        const token = takeToken("reset");
        const rows = await db.verification.findMany({ where: { value: "staff" } });
        const fresh = rows.filter(row => !seen.some(old => old.id === row.id));
        assert.equal(fresh.length, 1);
        return { message: { token }, expiresAt: fresh[0].expiresAt.getTime() };
      },
      send: async () => {
        attempts++;
        if (mode === "offline") throw new Error("Synthetic outage");
        await wait(150);
      },
      record: event => results.push(event),
    });
    const times = [];
    for (const address of [email, unknown]) {
      const start = performance.now();
      const receipt = probe.submit(address, "source-1");
      times.push(performance.now() - start);
      assert.deepEqual(receipt, { status: 202, body: "Solicitud recibida." });
      assert.equal(responses.length, 0);
    }
    await probe.drain();
    assert.equal(responses.length, 2);
    assert.deepEqual(responses[0], responses[1]);
    assert.deepEqual(results.map(e => e.result).sort(),
      mode === "slow" ? ["sent", "skipped"] : ["skipped", "uncertain"]);
    assert.equal(attempts, 1);
    assert.equal(inbox.size, 0);
    await session(client, true);
    console.log("PASS M01-013 -", mode, "receipt ms (known, unknown)", ...times.map(t => t.toFixed(3)));
  }
}

async function run() {
  const db = getPrisma();
  try {
    await checkDatabase(db);
    const client = await checkSessions(db);
    const rotated = await checkRecovery(db, client);
    await checkDelivery(db, rotated);
  } finally {
    await db.$disconnect();
  }
}

run().catch(() => {
  console.log("FAIL M01-004", stage);
  process.exitCode = 1;
});
