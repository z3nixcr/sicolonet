import assert from "node:assert/strict";
import { createRequire } from "node:module";
import pg from "pg";

const load = createRequire(import.meta.url);
const { localDatabaseUrl } = load("../../../src/lib/db/connection.ts");
const app = "sicolonet_app";
const access = "sicolonet_access";
const [tag, phase] = process.argv.slice(2);
let stage = "configuration";

/** @param {string | undefined} value @param {"sicolonet_app" | "sicolonet_access"} role */
function connection(value, role) {
  const url = new URL(localDatabaseUrl(value, role));
  assert.equal(url.hostname, "127.0.0.1");
  assert.notEqual(url.port, "5432");
  assert.match(url.password, /^[0-9a-f]{64}$/);
  return { user: role, password: url.password, host: url.hostname, port: Number(url.port),
    database: "sicolonet", max: 1, connectionTimeoutMillis: 5000, statement_timeout: 5000 };
}

/** @param {ReturnType<typeof connection>} config */
async function verify(config) {
  const pool = new pg.Pool(config);
  try {
    const result = await pool.query(`
      SELECT current_setting('cluster_name') = $1 AND current_database() = 'sicolonet'
        AND session_user = current_user AND current_user::text = $2
        AND NOT has_schema_privilege('public','CREATE') AS valid
    `, [tag, config.user]);
    assert.equal(result.rows[0].valid, true);

    const rights = await pool.query(`
      SELECT count(*) = 6 AND bool_and(row_security_active(oid)
        AND NOT has_any_column_privilege(oid, 'SELECT,INSERT,UPDATE,REFERENCES')
        AND NOT has_table_privilege(oid, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')) AS closed
      FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN
        ('Tenant','Membership','MembershipRole','TenantRole','RolePermission','Permission')`);
    assert.equal(rights.rows[0].closed, true);

    const denied = sql => assert.rejects(pool.query(sql), { code: "42501" });
    await denied('SELECT id FROM public."Membership" LIMIT 0');
    await denied('UPDATE public."Membership" SET status = \'ACTIVE\' WHERE false');
    await denied("SELECT public.m22_sweep()");
    await denied("SELECT tx FROM public.m16_scope LIMIT 0");
    await denied("SELECT public.m16_open(gen_random_uuid(), gen_random_uuid(), 'resource.read')");
    await denied("SELECT * FROM public.m16_resolve(gen_random_uuid(), gen_random_uuid())");
    const lookup = `SELECT actor FROM public.resolve_membership(
      'invalid'::text, '00000000-0000-4000-8000-00000000000a'::uuid, 'resource.read'::text)`;
    if (config.user === app) {
      await pool.query('SELECT id FROM public."Session" LIMIT 0');
      await denied(lookup);
      await denied("SELECT public.m16_allowed(gen_random_uuid(), gen_random_uuid(), false)");
      await denied("SELECT note FROM public.m16_resource LIMIT 0");
      await denied("UPDATE public.m16_resource SET note = 'unexpected' WHERE false");
    } else {
      assert.equal((await pool.query(lookup)).rowCount, 0);
      await denied('SELECT token FROM public."Session" LIMIT 0');
      await denied('UPDATE public."User" SET "emailVerified" = true WHERE false');
      assert.equal((await pool.query("SELECT note FROM public.m16_resource")).rowCount, 0);
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  assert.match(tag, /^m01004_[0-9a-f]{16}$/);
  assert.ok(["initial", app, access].includes(phase));
  assert.equal(process.env.MIGRATION_DATABASE_URL, undefined);
  const auth = connection(process.env.DATABASE_URL, app);
  const school = connection(process.env.ACCESS_DATABASE_URL, access);
  assert.equal(auth.port, school.port);
  assert.notEqual(auth.password, school.password);

  for (const role of [app, access]) {
    assert.throws(() => connection(undefined, role));
    assert.throws(() => connection(role === app ? process.env.ACCESS_DATABASE_URL : process.env.DATABASE_URL, role));
    assert.throws(() => connection(`postgresql://${role}@127.0.0.1:${auth.port}/sicolonet`, role));
  }

  stage = "authentication privileges";
  await verify(auth);
  stage = "school privileges";
  await verify(school);
  if (phase !== "initial") {
    stage = "retired credential";
    const previous = process.env.RETIRED_PASSWORD;
    assert.match(previous, /^[0-9a-f]{64}$/);
    assert.notEqual(previous, auth.password);
    assert.notEqual(previous, school.password);
    const old = new pg.Client({ ...(phase === app ? auth : school), password: previous });
    try {
      // Only a password rejection counts. Network and server errors fail the probe.
      await assert.rejects(old.connect(), { code: "28P01" });
    } finally {
      await old.end();
    }
  }
  console.log("PASS M01-021 - fresh connections and privilege boundaries", phase);
}

main().catch(() => {
  console.error("FAIL M01-021 -", stage);
  process.exitCode = 1;
});
