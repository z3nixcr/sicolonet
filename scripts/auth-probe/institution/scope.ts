import assert from "node:assert/strict";
import type { Operation } from "./access";

// The test driver alone controls transaction boundaries and fault injection.
export interface Connection {
  query(sql: string, values?: string[]): Promise<{
    command: string;
    rows: Record<string, unknown>[];
    rowCount: number | null;
  }>;
}

export async function transaction<T>(client: Connection, work: () => Promise<T>) {
  await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  try {
    const result = await work();
    const end = await client.query("COMMIT");
    assert.equal(end.command, "COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export class RepeatedScope extends Error {}

type Open = (tenant: string, permission: Operation) => Promise<void>;

// Keep the consumed flag outside SQL. Rolling back an INSERT to a savepoint
// must not permit a second grant, even if the callback catches the error.
export function scoped<T>(client: Connection, grant: Open, run: (open: Open) => Promise<T>) {
  return transaction(client, async () => {
    let attempted = false;
    let granted = false;
    let invalid = false;
    const open: Open = async (tenant, permission) => {
      if (attempted) {
        invalid = true;
        throw new RepeatedScope();
      }
      attempted = true;
      await grant(tenant, permission);
      granted = true;
    };
    try {
      const result = await run(open);
      if (invalid) throw new RepeatedScope();
      if (!granted) throw new Error("Missing scope");
      return result;
    } finally {
      attempted = true;
    }
  });
}
