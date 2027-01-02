import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { localDatabaseUrl } from "../../../src/lib/db/connection";
import type { Connection } from "./scope";

// Keep the pg binding local to this probe. Check result fields at runtime.
type Client = Connection & { connect(): Promise<void>; end(): Promise<void> };
type Role = "sicolonet_access" | "sicolonet_maintenance";
const load = createRequire(resolve("package.json"));
const { Client }: { Client: new (config: {
  user: Role; password: string; host: string; port: number; database: string;
  connectionTimeoutMillis: number; statement_timeout: number; lock_timeout: number;
}) => Client } = load("pg");

export function scopeClients(tag: string, accessUrl: string, maintenance: string | undefined) {
  assert.match(tag, /^m01004_[0-9a-f]{16}$/);
  const url = new URL(localDatabaseUrl(accessUrl, "sicolonet_access"));
  assert.equal(url.hostname, "127.0.0.1");
  assert.notEqual(url.port, "5432");
  assert.match(url.password, /^[0-9a-f]{64}$/);
  assert.ok(maintenance && /^[0-9a-f]{64}$/.test(maintenance) && maintenance !== url.password);

  async function use(role: Role, password: string, work: (client: Connection, pid: number) => Promise<void>) {
    const client = new Client({
      user: role, password, host: url.hostname, port: Number(url.port), database: "sicolonet",
      connectionTimeoutMillis: 5000, statement_timeout: 5000, lock_timeout: 2000,
    });
    try {
      await client.connect();
      const { rows: [row] } = await client.query(`
        SELECT pg_backend_pid() AS pid, current_setting('cluster_name') = $1
          AND current_database() = 'sicolonet' AND session_user = current_user
          AND current_user::text = $2 AND NOT rolsuper AND NOT rolbypassrls
          AND NOT has_schema_privilege('public','CREATE') AS valid
        FROM pg_roles WHERE rolname = current_user`, [tag, role]);
      assert.ok(row.valid === true && typeof row.pid === "number");
      await work(client, row.pid);
    } finally {
      await client.end();
    }
  }

  const password = maintenance;
  return (work: (access: Connection, worker: Connection, pid: number) => Promise<void>) =>
    use("sicolonet_access", url.password, (access, pid) =>
      use("sicolonet_maintenance", password, async (worker, other) => {
        assert.notEqual(pid, other);
        await work(access, worker, pid);
      }));
}
