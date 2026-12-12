import assert from "node:assert/strict";

import { getPrisma } from "../../src/lib/db/prisma";

async function checkApplication() {
  const prisma = getPrisma();

  try {
    assert.equal(getPrisma(), prisma);

    const [session] = await prisma.$queryRaw<
      {
        account: string;
        db: string;
        can_create: boolean;
      }[]
    >`
      SELECT
        current_user::text AS account,
        current_database()::text AS db,
        has_schema_privilege(
          'public',
          'CREATE'
        ) AS can_create
    `;

    assert.equal(session.account, "sicolonet_app");
    assert.equal(session.db, "sicolonet");
    assert.equal(session.can_create, false);

    console.log("Database connection successful.");
    console.log("Database: sicolonet");
    console.log("Role: sicolonet_app");
    console.log("CREATE privilege: false");
    console.log("Prisma client reuse: verified");
  } finally {
    await prisma.$disconnect();
  }
}

checkApplication().catch(() => {
  console.error(
    "Database verification failed. Check DATABASE_URL, PostgreSQL and role permissions.",
  );

  process.exitCode = 1;
});
