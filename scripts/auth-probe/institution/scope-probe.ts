import assert from "node:assert/strict";
import type { PrismaClient } from "../../../src/generated/prisma/client";
import type { createAuth } from "../../../src/lib/auth/server";
import { createMembershipOperation } from "../../../src/modules/identity/server";
import type { Operation } from "./access";
import { RepeatedScope, scoped, transaction } from "./scope";
import type { Connection } from "./scope";
import type { scopeClients } from "./scope-clients";

type Setup = {
  clients: ReturnType<typeof scopeClients>;
  auth: ReturnType<typeof createAuth>;
  staff: Headers;
  access: PrismaClient;
  admin: PrismaClient;
  a: string;
  b: string;
  member: string;
  stage(name: string): void;
};

async function batch(worker: Connection, expected: number) {
  const result = await worker.query("SELECT public.m22_sweep() AS removed");
  assert.deepEqual(result.rows, [{ removed: Math.min(8, expected) }]);
}

export async function exerciseScopes(setup: Setup) {
  const { clients, auth, staff, access, admin, a, b, member, stage } = setup;
  stage("session and client boundaries");
  const session = await auth.api.getSession({
    headers: staff, query: { disableCookieCache: true, disableRefresh: true },
  });
  assert.ok(session && session.user.id === "m16-staff" && session.user.emailVerified);
  const proof = session.session.token;
  const read = createMembershipOperation(auth, access, "resource.read");
  const write = createMembershipOperation(auth, access, "resource.write");
  const scopes = async () => (await admin.$queryRaw<{ id: string }[]>`
    SELECT s.tx::text AS id FROM public.m16_scope s ORDER BY s.tx`).map(row => row.id);
  const resources = () => admin.$queryRaw`
    SELECT id, tenant, assigned, note FROM public.m16_resource ORDER BY id`;
  const audit = () => admin.$queryRaw`SELECT marker FROM public.m22_audit_fixture`;
  const original = await resources();
  assert.deepEqual(await audit(), [{ marker: "preserved" }]);

  await clients(async (client, worker, pid) => {
    await assert.rejects(client.query("SELECT public.m22_sweep()"), { code: "42501" });
    await assert.rejects(worker.query("DELETE FROM public.m16_scope WHERE false"), { code: "42501" });
    await assert.rejects(worker.query("SELECT note FROM public.m16_resource LIMIT 0"), { code: "42501" });

    const select = (tenant: string) =>
      client.query("SELECT set_config('sicolonet.tenant_id', $1, true)", [tenant]);
    async function grant(tenant: string, permission: Operation) {
      const result = await client.query(`
        SELECT actor, tenant, member FROM public.resolve_membership($1, $2::uuid, $3)`,
        [proof, tenant, permission]);
      assert.deepEqual(result.rows, [{ actor: "m16-staff", tenant, member }]);
      await select(tenant);
    }
    const notes = async () => (await client.query("SELECT note FROM public.m16_resource")).rows;
    const change = async () =>
      (await client.query("UPDATE public.m16_resource SET note = 'discard'")).rowCount;
    async function hidden() {
      assert.deepEqual(await notes(), []);
      assert.equal(await change(), 0);
    }
    async function current() {
      const { rows: [row] } = await client.query(
        "SELECT pg_backend_pid() AS pid, pg_current_xact_id()::text AS id");
      assert.equal(row.pid, pid);
      assert.ok(typeof row.id === "string" && /^[0-9]+$/.test(row.id));
      return row.id;
    }
    const closed = () => transaction(client, async () => {
      await current();
      const state = await client.query(`
        SELECT NULLIF(current_setting('sicolonet.tenant_id', true), '') IS NULL AS clean`);
      assert.deepEqual(state.rows, [{ clean: true }]);
      await hidden();
      for (const tenant of [a, b]) {
        await select(tenant);
        await hidden();
      }
    });

    stage("reuse and forged selector");
    await closed();
    for (const [tenant, note] of [[a, "confirmed"], [b, "B"]]) {
      const id = await scoped(client, grant, async open => {
        await open(tenant, "resource.read");
        assert.deepEqual(await notes(), [{ note }]);
        assert.equal(await change(), 0);
        await select(tenant === a ? b : a);
        await hidden();
        return current();
      });
      assert.deepEqual(await admin.$queryRaw`
        SELECT principal::text, actor, tenant, member, operation
        FROM public.m16_scope WHERE tx::text = ${id}`, [{
        principal: "sicolonet_access", actor: "m16-staff", tenant, member, operation: "resource.read",
      }]);
      await closed();
    }
    console.log("PASS M01-022 - same backend, A, B, forged selector and inert commits");

    stage("second opening and savepoint");
    const before = await scopes();
    for (const second of [a, b]) {
      await assert.rejects(transaction(client, async () => {
        await grant(a, "resource.write");
        assert.equal(await change(), 1);
        await grant(second, "resource.read");
      }), { code: "P2201" });
      await closed();
    }
    for (const rewind of [false, true]) {
      await assert.rejects(scoped(client, grant, async open => {
        const id = await current();
        await client.query("SAVEPOINT before_grant");
        await open(a, "resource.write");
        assert.equal(await change(), 1);
        if (rewind) {
          await client.query("ROLLBACK TO SAVEPOINT before_grant");
          assert.equal(await current(), id);
          await select(a);
          await hidden();
        }
        await assert.rejects(open(b, "resource.read"), RepeatedScope);
      }), RepeatedScope);
      await closed();
    }
    assert.deepEqual(await scopes(), before);
    assert.deepEqual(await resources(), original);
    console.log("PASS M01-022 - duplicate grant, full rollback and savepoint guard");

    stage("cancellation");
    await assert.rejects(scoped(client, grant, async open => {
      await open(a, "resource.write");
      assert.equal(await change(), 1);
      await client.query("SET LOCAL statement_timeout = '100ms'");
      await client.query("SELECT pg_sleep(3)");
    }), { code: "57014" });
    await closed();
    assert.deepEqual(await scopes(), before);
    assert.deepEqual(await resources(), original);
    console.log("PASS M01-022 - canceled statement, rollback and clean reuse");

    stage("active, committed and rolled-back scopes");
    const active = await scoped(client, grant, async open => {
      await open(a, "resource.write");
      const id = await current();
      assert.deepEqual(await notes(), [{ note: "confirmed" }]);
      const committed = await read(staff, b, async tx => {
        const [row] = await tx.$queryRaw<{ id: string; note: string }[]>`
          SELECT pg_current_xact_id()::text AS id, note FROM public.m16_resource`;
        assert.equal(row.note, "B");
        return row.id;
      });
      assert.ok(committed.kind === "completed");
      const rollback = new Error("deliberate rollback");
      await assert.rejects(write(staff, a, async tx => {
        assert.equal(await tx.$executeRaw`UPDATE public.m16_resource SET note = 'rollback'`, 1);
        throw rollback;
      }), (error: unknown) => error === rollback);
      const pending = [...before, committed.value];
      assert.deepEqual(await scopes(), pending);
      assert.ok(pending.length > 8);
      console.log("PASS M01-022 - independent sessions, only committed scopes visible");

      stage("interrupted sweep");
      await batch(worker, pending.length);
      let remaining = pending.slice(8);
      assert.deepEqual(await scopes(), remaining);
      await assert.rejects(transaction(worker, async () => {
        await batch(worker, remaining.length);
        throw rollback;
      }), (error: unknown) => error === rollback);
      assert.deepEqual(await scopes(), remaining);
      while (remaining.length) {
        await batch(worker, remaining.length);
        remaining = remaining.slice(8);
        assert.deepEqual(await scopes(), remaining);
      }
      await batch(worker, 0);
      assert.equal(await current(), id);
      assert.deepEqual(await notes(), [{ note: "confirmed" }]);
      assert.equal((await client.query("UPDATE public.m16_resource SET note = note")).rowCount, 1);
      return id;
    });
    stage("idempotent sweep");
    assert.deepEqual(await scopes(), [active]);
    await closed();
    await batch(worker, 1);
    await batch(worker, 0);
    assert.deepEqual(await scopes(), []);
    assert.deepEqual(await resources(), original);
    assert.deepEqual(await audit(), [{ marker: "preserved" }]);
    console.log("PASS M01-022 - resumed batches, live grant preserved, repeat sweep empty");
  });
}
