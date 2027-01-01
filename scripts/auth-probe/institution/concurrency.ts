import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../src/generated/prisma/client";
import { localDatabaseUrl } from "../../../src/lib/db/connection";
import { authorize, type Tx } from "./access";

const a = "00000000-0000-4000-8000-00000000000a";
const b = "00000000-0000-4000-8000-00000000000b";
type Role = "sicolonet_migrator" | "sicolonet_app";
type Connection = { db: PrismaClient; role: Role };
type Action = (tx: Tx) => Promise<void>;
let stage = "configuration";

function connect(role: Role): Connection {
  const value = role === "sicolonet_app" ? process.env.DATABASE_URL : process.env.MIGRATION_DATABASE_URL;
  const connectionString = localDatabaseUrl(value, role);
  const url = new URL(connectionString);
  assert.equal(url.hostname, "127.0.0.1");
  assert.notEqual(url.port, "5432");
  const adapter = new PrismaPg({ connectionString, max: 2, connectionTimeoutMillis: 5000 });
  return { role, db: new PrismaClient({ adapter }) };
}

function transaction({ db, role }: Connection, action: (tx: Tx, pid: number) => Promise<void>) {
  return db.$transaction(async tx => {
    const [row] = await tx.$queryRaw<{ pid: number; valid: boolean }[]>`
      SELECT pg_backend_pid() AS pid,
        current_setting('cluster_name') = ${process.argv[2]} AND current_database() = 'sicolonet'
        AND current_user::text = ${role} AND session_user = current_user
        AND NOT rolsuper AND NOT rolbypassrls AS valid
      FROM pg_roles WHERE rolname = current_user`;
    assert.equal(row.valid, true);
    await tx.$executeRaw`SET LOCAL statement_timeout = '12s'`;
    await action(tx, row.pid);
  }, { isolationLevel: "ReadCommitted", timeout: 20000, maxWait: 5000 });
}

// Hold the first transaction until PostgreSQL confirms the second is waiting for it.
async function contend(first: Connection, hold: Action, second: Connection, wait: Action) {
  let waiter: number | undefined;
  let pending: Promise<void> | undefined;
  try {
    await transaction(first, async (tx, owner) => {
      await hold(tx);
      pending = transaction(second, async (other, pid) => {
        waiter = pid;
        await wait(other);
      });
      // Observe early failures immediately, and propagate them below after releasing the lock.
      const ended = pending.then(() => { throw new Error("Expected a blocked transaction"); });
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        await Promise.race([ended, delay(25)]);
        if (waiter === undefined) continue;
        assert.notEqual(owner, waiter);
        const [state] = await tx.$queryRaw<{ blocked: boolean }[]>`
          SELECT pg_backend_pid() = ANY(pg_blocking_pids(${waiter}::int)) AS blocked`;
        if (state.blocked) return;
      }
      throw new Error("No matching PostgreSQL lock wait");
    });
  } finally {
    await pending;
  }
}

async function duplicateMembership(admin: Connection) {
  stage = "membership uniqueness";
  const insert = (tx: Tx) => tx.$executeRaw`
    INSERT INTO public."Membership" ("tenantId", "userId", status)
    VALUES (${b}::uuid, 'm16-peer', 'ACTIVE')
    ON CONFLICT ("tenantId", "userId") DO NOTHING`;
  await contend(admin, async tx => {
    assert.equal(await insert(tx), 1);
  }, admin, async tx => {
    assert.equal(await insert(tx), 0);
  });
  await transaction(admin, async tx => {
    const where = { tenantId: b, userId: "m16-peer" };
    assert.equal(await tx.membership.count({ where }), 1);
    assert.equal((await tx.membership.deleteMany({ where })).count, 1);
  });
}

async function writeFirst(app: Connection, admin: Connection, ticket: string) {
  stage = "authorized write before suspension";
  await contend(app, async tx => {
    assert.ok(await authorize(tx, ticket, a, "resource.write"));
    assert.equal(await tx.$executeRaw`
      UPDATE public.m16_resource SET note = 'serialized' WHERE note = 'saved'`, 1);
  }, admin, async tx => {
    assert.equal(await tx.$executeRaw`
      UPDATE public."Membership" SET status = 'SUSPENDED', "suspendedAt" = now(), "updatedAt" = now()
      WHERE "tenantId" = ${a}::uuid AND "userId" = 'm16-staff' AND status = 'ACTIVE'`, 1);
    const rows = await tx.$queryRaw<{ note: string }[]>`
      SELECT note FROM public.m16_resource WHERE tenant = ${a}::uuid AND note = 'serialized'`;
    assert.equal(rows.length, 1);
  });
}

async function revokeFirst(app: Connection, admin: Connection, ticket: string) {
  stage = "reactivation before revocation";
  await transaction(admin, async tx => {
    assert.equal(await tx.$executeRaw`
      UPDATE public."Membership" SET status = 'ACTIVE', "suspendedAt" = NULL, "updatedAt" = now()
      WHERE "tenantId" = ${a}::uuid AND "userId" = 'm16-staff' AND status = 'SUSPENDED'`, 1);
  });
  stage = "revocation before pending write";
  await contend(admin, async tx => {
    assert.equal(await tx.$executeRaw`
      WITH revoked AS (
        UPDATE public."Membership" SET status = 'REVOKED', "revokedAt" = now(), "updatedAt" = now()
        WHERE "tenantId" = ${a}::uuid AND "userId" = 'm16-staff' AND status = 'ACTIVE'
        RETURNING "tenantId", id
      )
      DELETE FROM public."MembershipRole" mr USING revoked r
      WHERE (mr."tenantId", mr."membershipId") = (r."tenantId", r.id)`, 2);
  }, app, async tx => {
    assert.equal(await authorize(tx, ticket, a, "resource.write"), null);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
  });
}

async function main() {
  const [, , tag, phase] = process.argv;
  assert.match(tag, /^m01004_[0-9a-f]{16}$/);
  assert.ok(phase === "suspend" || phase === "revoke");
  const ticket = process.env.M16_STAFF;
  assert.ok(ticket);
  const app = connect("sicolonet_app");
  const admin = connect("sicolonet_migrator");
  try {
    if (phase === "suspend") {
      await duplicateMembership(admin);
      console.log("PASS M01-017 - concurrent membership uniqueness");
      await writeFirst(app, admin, ticket);
    } else {
      await revokeFirst(app, admin, ticket);
    }
  } finally {
    await Promise.all([app.db.$disconnect(), admin.db.$disconnect()]);
  }
  console.log("PASS M01-017 -", stage);
}

main().catch(() => {
  console.error("FAIL M01-017 -", stage);
  process.exitCode = 1;
});
