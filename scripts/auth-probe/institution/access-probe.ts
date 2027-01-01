import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../src/generated/prisma/client";
import { localDatabaseUrl } from "../../../src/lib/db/connection";
import { authorize, openScope, resolve, selectTenant, type Tx } from "./access";

const a = "00000000-0000-4000-8000-00000000000a";
const b = "00000000-0000-4000-8000-00000000000b";
let stage = "configuration";

async function visible(tx: Tx, expected: string[]) {
  const rows = await tx.$queryRaw<{ note: string }[]>`SELECT note FROM public.m16_resource`;
  assert.deepEqual(rows.map(row => row.note), expected);
}

async function closed(tx: Tx) {
  await visible(tx, []);
  assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
}

function transactions(db: PrismaClient, tag: string) {
  let pid: number | undefined;
  return (name: string, check: (tx: Tx) => Promise<void>) => {
    stage = name;
    return db.$transaction(async tx => {
      const [state] = await tx.$queryRaw<{ pid: number; ready: boolean }[]>`
        SELECT pg_backend_pid() AS pid,
          current_database() = 'sicolonet' AND current_setting('cluster_name') = ${tag}
          AND current_user = 'sicolonet_app' AND session_user = current_user
          AND NOT rolsuper AND NOT rolbypassrls
          AND row_security_active('public.m16_resource'::regclass)
          AND NOT pg_has_role(current_user, 'sicolonet_migrator', 'MEMBER')
          AND NULLIF(current_setting('sicolonet.tenant_id', true), '') IS NULL AS ready
        FROM pg_roles WHERE rolname = current_user`;
      assert.equal(state.ready, true);
      pid ??= state.pid;
      assert.equal(state.pid, pid);
      await closed(tx);
      await check(tx);
    });
  };
}

type Run = ReturnType<typeof transactions>;

async function checkBootstrap(run: Run, staff: string, peer: string) {
  await run("initial privileges", async tx => {
    const [result] = await tx.$queryRaw<{ restricted: boolean }[]>`
      SELECT count(*) = 8 AND bool_and(
        NOT has_any_column_privilege(c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')
        AND NOT has_table_privilege(c.oid, 'DELETE, TRUNCATE, TRIGGER, MAINTAIN')
      ) AS restricted
      FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
        AND c.relname IN ('Tenant','Membership','TenantRole','MembershipRole',
          'Permission','RolePermission','m16_session','m16_scope')`;
    assert.equal(result.restricted, true);
    const initial = await resolve(tx, staff, a);
    assert.ok(initial);
    assert.equal(initial.actor, "m16-staff");
    assert.deepEqual([...initial.roles], ["reader", "writer"]);
    assert.deepEqual([...initial.permissions], ["resource.read", "resource.write"]);
    await closed(tx);
    await selectTenant(tx, a);
    await closed(tx);
  });

  for (const [ticket, tenant] of [[randomUUID(), a], [staff, randomUUID()], [peer, b]]) {
    await run("unknown ticket, tenant or membership", async tx => {
      assert.equal(await resolve(tx, ticket, tenant), null);
      assert.equal(await openScope(tx, ticket, tenant, "resource.read"), false);
      await selectTenant(tx, tenant);
      await closed(tx);
    });
  }
  await run("other account", async tx => {
    const other = await authorize(tx, peer, a, "resource.read");
    assert.equal(other?.actor, "m16-peer");
    await visible(tx, ["peer"]);
    assert.equal(await openScope(tx, staff, a, "resource.write"), false);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
  });
}

async function checkWrite(run: Run, staff: string) {
  await run("write and WITH CHECK", async tx => {
    assert.ok(await authorize(tx, staff, a, "resource.write"));
    await visible(tx, ["A"]);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'saved'`, 1);
    await visible(tx, ["saved"]);
    const [privilege] = await tx.$queryRaw<{ writable: boolean }[]>`
      SELECT has_column_privilege('public.m16_resource', 'tenant', 'UPDATE') AS writable`;
    assert.equal(privilege.writable, true);
    await tx.$executeRaw`
      DO $test$
      BEGIN
        UPDATE public.m16_resource SET tenant = '00000000-0000-4000-8000-00000000000b';
        RAISE EXCEPTION 'Cross-tenant move was not rejected';
      EXCEPTION WHEN insufficient_privilege THEN
        NULL;
      END $test$`;
    assert.equal(await openScope(tx, staff, b, "resource.read"), false);
    await selectTenant(tx, b);
    await closed(tx);
  });
  await run("after commit, forged selector", async tx => {
    await selectTenant(tx, a);
    await closed(tx);
  });

  const rollback = new Error("deliberate rollback");
  await assert.rejects(run("rollback", async tx => {
    assert.ok(await authorize(tx, staff, a, "resource.write"));
    await visible(tx, ["saved"]);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'discard'`, 1);
    throw rollback;
  }), (error: unknown) => error === rollback);

  await run("after rollback, read only", async tx => {
    assert.ok(await authorize(tx, staff, a, "resource.read"));
    await visible(tx, ["saved"]);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
  });
}

async function checkB(run: Run, staff: string) {
  await run("inactive writer in B", async tx => {
    assert.equal(await authorize(tx, staff, b, "resource.write"), null);
    assert.equal(await openScope(tx, staff, b, "resource.write"), false);
    await closed(tx);
  });
  await run("read in B", async tx => {
    const grant = await authorize(tx, staff, b, "resource.read");
    assert.ok(grant);
    assert.equal(grant.actor, "m16-staff");
    assert.deepEqual([...grant.roles], ["reader"]);
    assert.deepEqual([...grant.permissions], ["resource.read"]);
    await visible(tx, ["B"]);
    assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'unexpected'`, 0);
  });
}

async function checkDenied(run: Run, staff: string, tenant: string, regranted: boolean) {
  await run("denied after change", async tx => {
    const identity = await resolve(tx, staff, tenant);
    if (regranted) {
      assert.ok(identity);
      assert.equal(identity.roles.size, 0);
      assert.equal(identity.permissions.size, 0);
    } else {
      assert.equal(identity, null);
    }
    for (const op of ["resource.read", "resource.write"] as const) {
      assert.equal(await authorize(tx, staff, tenant, op), null);
      assert.equal(await openScope(tx, staff, tenant, op), false);
    }
    await selectTenant(tx, tenant);
    await closed(tx);
  });
}

async function main() {
  const [, , tag, phase] = process.argv;
  assert.match(tag, /^m01004_[0-9a-f]{16}$/);
  assert.ok(["active", "suspended", "revoked", "regranted", "restored", "expired"].includes(phase));
  const staff = process.env.M16_STAFF;
  const peer = process.env.M16_PEER;
  assert.ok(staff && peer && staff !== peer);
  const connectionString = localDatabaseUrl(process.env.DATABASE_URL, "sicolonet_app");
  const url = new URL(connectionString);
  assert.equal(url.hostname, "127.0.0.1");
  assert.notEqual(url.port, "5432");
  const adapter = new PrismaPg({ connectionString, max: 1, connectionTimeoutMillis: 5000 });
  const db = new PrismaClient({ adapter });
  const run = transactions(db, tag);
  try {
    if (phase === "active") {
      await checkBootstrap(run, staff, peer);
      await checkWrite(run, staff);
    } else if (phase === "restored") {
      await run("explicit reader reassignment", async tx => {
        assert.equal(await authorize(tx, staff, a, "resource.write"), null);
        assert.ok(await authorize(tx, staff, a, "resource.read"));
        await visible(tx, ["serialized"]);
      });
    } else {
      await checkDenied(run, staff, a, phase === "regranted");
    }
    if (phase === "expired") {
      await checkDenied(run, staff, b, false);
    } else {
      await checkB(run, staff);
    }
    await run("final unscoped transaction", closed);
  } finally {
    await db.$disconnect();
  }
  console.log("PASS M01-016 -", phase, "RLS, app role and connection reuse");
}

main().catch(() => {
  console.error("FAIL M01-016 -", stage);
  process.exitCode = 1;
});
