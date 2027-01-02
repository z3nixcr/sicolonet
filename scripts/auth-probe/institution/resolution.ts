import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

import { PrismaClient } from "../../../src/generated/prisma/client";
import { createAuth } from "../../../src/lib/auth/server";
import { localDatabaseUrl } from "../../../src/lib/db/connection";
import { getPrisma } from "../../../src/lib/db/prisma";
import { createMembershipOperation } from "../../../src/modules/identity/server";
import type { Tx } from "./access";
import { exerciseRevocations } from "./revocation";
import { scopeClients } from "./scope-clients";
import { exerciseScopes } from "./scope-probe";

const a = "00000000-0000-4000-8000-00000000000a";
const b = "00000000-0000-4000-8000-00000000000b";
const origin = "https://auth.example.test";
const tag = process.argv[2];
const secret = () => randomBytes(32).toString("hex");
const denied = { kind: "denied" };
let stage = "configuration";

function connection(value: string | undefined, role: Parameters<typeof localDatabaseUrl>[1]) {
  const url = new URL(localDatabaseUrl(value, role));
  assert.equal(url.hostname, "127.0.0.1");
  assert.notEqual(url.port, "5432");
  return url.href;
}

// A query error can look like a legitimate denial to the caller. Count errors
// without retaining messages, SQL parameters or session credentials.
let queryErrors = 0;
function pool(connectionString: string) {
  const client = new PrismaClient({
    log: [{ level: "error", emit: "event" }],
    adapter: new PrismaPg({
      connectionString, max: 1, connectionTimeoutMillis: 5000, lock_timeout: 6000, statement_timeout: 8000,
    }),
    transactionOptions: { timeout: 12000 },
  });
  client.$on("error", () => { queryErrors += 1; });
  return client;
}

async function verify(db: PrismaClient, role: string) {
  const [row] = await db.$queryRaw<{ valid: boolean }[]>`
    SELECT current_setting('cluster_name') = ${tag} AND current_database() = 'sicolonet'
      AND current_user::text = ${role} AND session_user = current_user
      AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb
      AND has_schema_privilege('public','CREATE') = ${role === "sicolonet_migrator"} AS valid
    FROM pg_roles WHERE rolname = current_user`;
  assert.equal(row.valid, true);
}

async function closed(tx: Tx) {
  const [state] = await tx.$queryRaw<{ pid: number; clean: boolean }[]>`
    SELECT pg_backend_pid() AS pid,
      NULLIF(current_setting('sicolonet.tenant_id', true), '') IS NULL
      AND row_security_active('public.m16_resource'::regclass)
      AND NOT EXISTS (SELECT FROM public.m16_resource) AS clean`;
  assert.equal(state.clean, true);
  await tx.$queryRaw`SELECT set_config('sicolonet.tenant_id', ${a}, true)`;
  assert.deepEqual(await tx.$queryRaw`SELECT note FROM public.m16_resource`, []);
  return state.pid;
}

async function provision(auth: ReturnType<typeof createAuth>, db: PrismaClient, id: string) {
  const password = secret();
  const user = await db.user.update({
    where: { id }, data: { emailVerified: true }, select: { email: true },
  });
  await db.account.create({ data: {
    id: randomUUID(), accountId: id, userId: id, providerId: "credential",
    password: await hashPassword(password),
  } });
  return () => signIn(auth, user.email, password);
}

async function signIn(auth: ReturnType<typeof createAuth>, email: string, password: string) {
  const response = await auth.handler(new Request(origin + "/api/auth/sign-in/email", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200);
  const cookie = response.headers.getSetCookie().find(
    value => /^(?:__Secure-|__Host-)?better-auth\.session_token=/.test(value),
  );
  assert.ok(cookie);
  return new Headers({ cookie: cookie.split(";")[0], origin });
}

async function exercise(
  db: PrismaClient, access: PrismaClient, admin: PrismaClient, clients: ReturnType<typeof scopeClients>,
) {
  stage = "separate privileges";
  const [rights] = await access.$queryRaw<{ limited: boolean }[]>`
    SELECT count(*) = 11 AND bool_and(
      NOT has_any_column_privilege(oid,'SELECT,INSERT,UPDATE,REFERENCES')
      AND NOT has_table_privilege(oid,'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
    ) AND has_function_privilege('public.resolve_membership(text,uuid,text)','EXECUTE')
      AND NOT has_function_privilege('sicolonet_app','public.resolve_membership(text,uuid,text)','EXECUTE')
      AS limited FROM pg_class WHERE relnamespace = 'public'::regnamespace
      AND relname IN ('User','Account','Session','Verification','Membership','Tenant',
        'MembershipRole','TenantRole','RolePermission','Permission','m16_scope')`;
  assert.equal(rights.limited, true);
  const pid = await access.$transaction(closed);

  stage = "Better Auth sign-in";
  const auth = createAuth(async () => { throw new Error("No mail expected"); });
  const staffLogin = await provision(auth, db, "m16-staff");
  const peerLogin = await provision(auth, db, "m16-peer");
  const staff = await staffLogin();
  const peer = await peerLogin();
  const read = createMembershipOperation(auth, access, "resource.read");
  const write = createMembershipOperation(auth, access, "resource.write");
  const unreachable = async () => { throw new Error("Unexpected operation"); };

  async function visible(headers: Headers, center: string, actor: string, note: string, count: number) {
    const result = await read(headers, center, async (tx, membership) => {
      assert.equal(membership.userId, actor);
      assert.equal(membership.tenantId, center);
      assert.equal(membership.roleIds.length, count);
      const rows = await tx.$queryRaw<{ pid: number; note: string }[]>`
        SELECT pg_backend_pid() AS pid, note FROM public.m16_resource`;
      assert.deepEqual(rows, [{ pid, note }]);
      assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
      return membership.membershipId;
    });
    assert.ok(result.kind === "completed");
    return result.value;
  }

  stage = "session, tenant and role boundaries";
  assert.deepEqual(await read(new Headers(), a, unreachable), denied);
  assert.deepEqual(await read(new Headers({ cookie: "better-auth.session_token=invalid" }), a, unreachable), denied);
  assert.deepEqual(await read(staff, { tenantId: a, userId: "m16-peer" }, unreachable), denied);
  assert.deepEqual(await read(staff, randomUUID(), unreachable), denied);
  assert.deepEqual(await read(peer, b, unreachable), denied);
  assert.deepEqual(await write(peer, a, unreachable), denied);
  assert.deepEqual(await write(staff, b, unreachable), denied);
  const member = await visible(staff, a, "m16-staff", "serialized", 2);
  assert.equal(await visible(staff, b, "m16-staff", "B", 1), member);
  assert.notEqual(await visible(peer, a, "m16-peer", "peer", 1), member);
  assert.equal(await access.$transaction(closed), pid);
  console.log("PASS M01-001 - two accounts, local roles, inactive writer, RLS and reused connection");

  stage = "write, rollback and resource scope";
  const rollback = new Error("rollback");
  await assert.rejects(write(staff, a, async tx => {
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'discard'`, 1);
    throw rollback;
  }), (error: unknown) => error === rollback);
  assert.equal(await access.$transaction(closed), pid);
  await visible(staff, a, "m16-staff", "serialized", 2);
  const save = () => write(staff, a, async tx =>
    tx.$executeRaw`UPDATE public.m16_resource SET note = 'confirmed'`);
  assert.deepEqual(await save(), { kind: "completed", value: 1 });
  await visible(staff, a, "m16-staff", "confirmed", 2);
  await visible(peer, a, "m16-peer", "peer", 1);
  await visible(staff, b, "m16-staff", "B", 1);
  console.log("PASS M01-001 - assigned resource only, commit and rollback");

  stage = "M01-019 setup";
  const before = queryErrors;
  await exerciseRevocations({
    auth, access, admin, staff, peer, signIn: staffLogin, a, b, member, pid, closed,
    stage: name => { stage = "M01-019 " + name; },
  });

  assert.equal(queryErrors, before);
  console.log("PASS M01-019 - no hidden query errors");

  await exerciseScopes({
    clients, auth, staff, access, admin, a, b, member,
    stage: name => { stage = "M01-022 " + name; },
  });
  assert.equal(queryErrors, before);
  assert.equal(await access.$transaction(closed), pid);

  stage = "role and membership changes across requests";
  assert.equal(await admin.$executeRaw`
    UPDATE public."TenantRole" SET "isActive" = false WHERE "tenantId" = ${a}::uuid AND code = 'writer'`, 1);
  assert.deepEqual(await save(), denied);
  await visible(staff, a, "m16-staff", "confirmed", 1);
  assert.equal(await admin.$executeRaw`
    UPDATE public."TenantRole" SET "isActive" = true WHERE "tenantId" = ${a}::uuid AND code = 'writer'`, 1);
  await visible(staff, a, "m16-staff", "confirmed", 2);
  assert.equal(await admin.$executeRaw`
    UPDATE public."Membership" SET status = 'SUSPENDED', "suspendedAt" = now(), "updatedAt" = now()
    WHERE "tenantId" = ${a}::uuid AND id = ${member}::uuid AND status = 'ACTIVE'`, 1);
  assert.deepEqual(await save(), denied);
  assert.deepEqual(await read(staff, a, unreachable), denied);
  await visible(staff, b, "m16-staff", "B", 1);
  await admin.$transaction(async tx => {
    assert.equal(await tx.$executeRaw`
      UPDATE public."Membership" SET status = 'REVOKED', "suspendedAt" = NULL,
        "revokedAt" = now(), "updatedAt" = now()
      WHERE "tenantId" = ${a}::uuid AND id = ${member}::uuid AND status = 'SUSPENDED'`, 1);
    assert.equal(await tx.$executeRaw`
      DELETE FROM public."MembershipRole"
      WHERE "tenantId" = ${a}::uuid AND "membershipId" = ${member}::uuid`, 2);
  });
  assert.deepEqual(await save(), denied);
  assert.deepEqual(await read(staff, a, unreachable), denied);
  await visible(staff, b, "m16-staff", "B", 1);
  assert.equal(await admin.$executeRaw`
    UPDATE public."Membership" SET status = 'ACTIVE', "revokedAt" = NULL, "updatedAt" = now()
    WHERE "tenantId" = ${a}::uuid AND id = ${member}::uuid AND status = 'REVOKED'`, 1);
  assert.deepEqual(await read(staff, a, unreachable), denied);
  assert.equal(await admin.$executeRaw`
    INSERT INTO public."MembershipRole" ("tenantId","membershipId","roleId")
    SELECT "tenantId", ${member}::uuid, id FROM public."TenantRole"
    WHERE "tenantId" = ${a}::uuid AND code = 'reader'`, 1);
  assert.equal(await visible(staff, a, "m16-staff", "confirmed", 1), member);
  assert.deepEqual(await save(), denied);
  console.log("PASS M01-001 - stale screen denied, B retained, explicit reader reassignment");

  stage = "session revocation and expiry";
  const previous = await auth.api.getSession({ headers: staff });
  assert.ok(previous);
  const cookie = staff.get("cookie");
  assert.ok(cookie);
  const logout = await auth.handler(new Request(origin + "/api/auth/sign-out", {
    method: "POST", headers: { origin, cookie, "content-type": "application/json" },
    body: "{}",
  }));
  assert.equal(logout.status, 200);
  for (const center of [a, b]) {
    assert.deepEqual(await read(staff, center, unreachable), denied);
    // Even a previously verified proof is checked again at the SQL boundary.
    assert.deepEqual(await access.$queryRaw`
      SELECT * FROM public.resolve_membership(
        ${previous.session.token}::text, ${center}::uuid, 'resource.read')`, []);
  }
  await visible(peer, a, "m16-peer", "peer", 1);
  const valid = await auth.api.getSession({ headers: peer });
  assert.ok(valid);
  await db.session.update({ where: { id: valid.session.id }, data: { expiresAt: new Date(0) } });
  assert.deepEqual(await access.$queryRaw`
    SELECT * FROM public.resolve_membership(${valid.session.token}::text, ${a}::uuid, 'resource.read')`, []);
  assert.deepEqual(await read(peer, a, unreachable), denied);
  assert.equal(await access.$transaction(closed), pid);
  console.log("PASS M01-001 - global logout, stale proofs, independent peer and expiry");
}

async function main() {
  assert.match(tag, /^m01004_[0-9a-f]{16}$/);
  connection(process.env.DATABASE_URL, "sicolonet_app");
  const accessUrl = connection(process.env.ACCESS_DATABASE_URL, "sicolonet_access");
  const clients = scopeClients(tag, accessUrl, process.env.M22_MAINTENANCE);
  delete process.env.M22_MAINTENANCE;
  const access = pool(accessUrl);
  const admin = pool(connection(process.env.MIGRATION_DATABASE_URL, "sicolonet_migrator"));
  delete process.env.MIGRATION_DATABASE_URL;
  delete process.env.ACCESS_DATABASE_URL;
  process.env.BETTER_AUTH_SECRET = secret();
  process.env.BETTER_AUTH_URL = origin;
  const db = getPrisma();
  try {
    await verify(db, "sicolonet_app");
    await verify(access, "sicolonet_access");
    await verify(admin, "sicolonet_migrator");
    await exercise(db, access, admin, clients);
  } finally {
    await Promise.all([db.$disconnect(), access.$disconnect(), admin.$disconnect()]);
  }
}

main().catch(() => {
  console.log(/^M01-0(19|22) /.test(stage) ? "FAIL " + stage : "FAIL M01-001 - " + stage);
  process.exitCode = 1;
});
