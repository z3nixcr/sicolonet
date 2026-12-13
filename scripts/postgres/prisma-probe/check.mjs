import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.ts";
import { verifyTenantIsolation } from "./tenant-isolation.mjs";

const expected = {
  sicolonet_app: [1],
  sicolonet_migrator: [1, 2],
};

const role = process.env.PGUSER;
assert.ok(Object.hasOwn(expected, role), "Se esperaba una de las dos cuentas de prueba");
const adapter = new PrismaPg({ max: 1, connectionTimeoutMillis: 5000 });
const client = new PrismaClient({ adapter });

try {
  const [session] = await client.$queryRaw`SELECT current_user::text AS name`;
  assert.equal(session.name, role);
  const rows = await client.roleProbe.findMany({ orderBy: { id: "asc" } });
  assert.deepEqual(rows.map((row) => row.id), expected[role]);
  console.log(`Acceso verificado con Prisma para ${role}`);

  if (role === "sicolonet_app") {
    await verifyTenantIsolation(client);
  }
} finally {
  await client.$disconnect();
}
