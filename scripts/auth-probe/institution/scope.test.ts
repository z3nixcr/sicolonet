import assert from "node:assert/strict";
import test from "node:test";
import { RepeatedScope, scoped, transaction } from "./scope";

function fixture() {
  const commands: string[] = [];
  const grants: string[] = [];
  const client = {
    async query(sql: string) {
      commands.push(sql);
      return { command: sql, rows: [], rowCount: null };
    },
  };
  return { commands, grants, client, async grant(tenant: string) { grants.push(tenant); } };
}

test("each operation starts fresh and returns only after commit", async () => {
  const { commands, grants, client, grant } = fixture();
  for (const tenant of ["A", "B"]) {
    assert.equal(await scoped(client, grant, async open => {
      await open(tenant, "resource.read");
      return tenant;
    }), tenant);
    assert.equal(commands.at(-1), "COMMIT");
  }
  assert.deepEqual(grants, ["A", "B"]);
});

for (const second of ["A", "B"]) {
  test("caught second opening for " + second + " still aborts the operation", async () => {
    const { commands, grants, client, grant } = fixture();
    await assert.rejects(scoped(client, grant, async open => {
      await open("A", "resource.read");
      await assert.rejects(open(second, "resource.write"), RepeatedScope);
    }), RepeatedScope);
    assert.deepEqual(grants, ["A"]);
    assert.deepEqual(commands, ["BEGIN ISOLATION LEVEL READ COMMITTED", "ROLLBACK"]);
  });
}

test("a missing or failed grant cannot commit", async () => {
  const { commands, client, grant } = fixture();
  await assert.rejects(scoped(client, grant, async () => {}), /Missing scope/);
  await assert.rejects(scoped(client, async () => { throw new Error("denied"); }, async open => {
    await assert.rejects(open("A", "resource.read"), /denied/);
  }), /Missing scope/);
  assert.equal(commands.includes("COMMIT"), false);
  assert.equal(commands.filter(c => c === "ROLLBACK").length, 2);
});

test("an aborted transaction cannot be reported as committed", async () => {
  const { client } = fixture();
  client.query = async () => ({ command: "ROLLBACK", rows: [], rowCount: null });
  await assert.rejects(transaction(client, async () => true), assert.AssertionError);
});

test("an opener retained after a failure cannot reach the next transaction", async () => {
  const { client, grants, grant } = fixture();
  let retry: () => Promise<void> = async () => { throw new Error("not captured"); };
  await assert.rejects(scoped(client, grant, async open => {
    retry = () => open("B", "resource.read");
    throw new Error("aborted");
  }), /aborted/);
  await assert.rejects(retry(), RepeatedScope);
  assert.deepEqual(grants, []);
});
