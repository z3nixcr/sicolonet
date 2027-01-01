import assert from "node:assert/strict";
import { test } from "node:test";
import { membershipOperation } from "./with-membership";

const tenant = "00000000-0000-4000-8000-00000000000a";
const other = "00000000-0000-4000-8000-00000000000b";
const member = "00000000-0000-4000-8000-000000000010";
const role = "00000000-0000-4000-8000-00000000001f";
const row = { tenant, actor: "staff", member, roles: [role] };
const headers = new Headers({ "x-user-id": "peer" });
const denied = { kind: "denied" };
const never = async () => { throw new Error("Unexpected access"); };

function fixture() {
  const events: string[] = [];
  const tx = {};
  const user = { id: "staff", emailVerified: true };
  const session = { userId: "staff", token: "synthetic", expiresAt: new Date(Date.now() + 60000) };
  const input = { rows: [row] as unknown[], fail: "", anonymous: false };
  function event(name: string) {
    events.push(name);
    if (input.fail === name) throw new Error("private detail");
  }
  const run = membershipOperation<typeof tx>({
    async session(received) {
      event("session");
      assert.equal(received, headers);
      return input.anonymous ? null : { session, user };
    },
    async transaction(run) {
      event("begin");
      try {
        const result = await run(tx);
        event("commit");
        return result;
      } catch (error) {
        event("rollback");
        throw error;
      }
    },
    async lookup(client, proof, center, permission) {
      event("lookup");
      assert.equal(client, tx);
      assert.equal(proof, session.token);
      assert.equal(center, tenant);
      assert.equal(permission, "report.read");
      return input.rows;
    },
    async select(client, center) {
      event("select");
      assert.equal(client, tx);
      assert.equal(center, tenant);
    },
  }, "report.read");
  return { run, input, session, user, tx, events };
}

test("one transaction per operation, scoped only after lookup, no session proof in the DTO", async () => {
  const { run, events, tx, input } = fixture();
  const outcome = await run(headers, tenant.toUpperCase(), async (client, resolved) => {
    assert.equal(client, tx);
    assert.deepEqual(resolved, {
      kind: "active", tenantId: tenant, userId: "staff", membershipId: member, roleIds: [role],
    });
    assert(Object.isFrozen(resolved) && Object.isFrozen(resolved.roleIds));
    events.push("work");
    return 42;
  });
  assert.deepEqual(outcome, { kind: "completed", value: 42 });
  assert.deepEqual(events, ["session", "begin", "lookup", "select", "work", "commit"]);
  input.rows = [];
  assert.deepEqual(await run(headers, tenant, never), denied);
  assert.deepEqual(events.slice(6), ["session", "begin", "lookup", "rollback"]);
});

test("rejects forged selectors before reading the session", async () => {
  const { run, events } = fixture();
  for (const value of [null, "", [tenant], { tenant, userId: "peer" }, tenant + " "]) {
    assert.deepEqual(await run(headers, value, never), denied);
  }
  assert.deepEqual(events, []);
});

test("missing, expired, unverified and mismatched sessions never reach the pool", async () => {
  for (const invalid of ["anonymous", "expiry", "invalid-date", "unverified", "mismatch", "token"]) {
    const { run, input, user, session, events } = fixture();
    if (invalid === "anonymous") input.anonymous = true;
    if (invalid === "expiry") session.expiresAt = new Date(0);
    if (invalid === "invalid-date") session.expiresAt = new Date(NaN);
    if (invalid === "unverified") user.emailVerified = false;
    if (invalid === "mismatch") session.userId = "peer";
    if (invalid === "token") session.token = "";
    assert.deepEqual(await run(headers, tenant, never), denied);
    assert.deepEqual(events, ["session"]);
  }
});

test("absent or inconsistent grants never open a scope", async () => {
  for (const rows of [
    [], [null], [row, row], [{ ...row, actor: "peer" }], [{ ...row, tenant: other }],
    [{ ...row, member: "invalid" }], [{ ...row, roles: [] }], [{ ...row, roles: [role, "bad"] }],
    [{ ...row, roles: [role, role.toUpperCase()] }], [{ ...row, roles: "admin" }],
  ]) {
    const { run, input, events } = fixture();
    input.rows = rows;
    assert.deepEqual(await run(headers, tenant, never), denied);
    assert.deepEqual(events, ["session", "begin", "lookup", "rollback"]);
  }
});

test("session, pool, lookup and context failures return the same denial", async () => {
  for (const fail of ["session", "begin", "lookup", "select"]) {
    const { run, input, events } = fixture();
    input.fail = fail;
    assert.deepEqual(await run(headers, tenant, never), denied);
    assert(events.includes(fail));
    if (fail === "lookup" || fail === "select") assert.equal(events.at(-1), "rollback");
  }
});

test("work and commit failures cannot masquerade as a denial or success", async () => {
  const { run, input, events } = fixture();
  await assert.rejects(run(headers, tenant, never), /Unexpected access/);
  assert.equal(events.at(-1), "rollback");
  input.fail = "commit";
  await assert.rejects(run(headers, tenant, async () => 1), /private detail/);
});
