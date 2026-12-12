import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "prisma/config";

import { localMigrationDatasource } from "./src/lib/db/connection";

// Keep the URL and the shadow opt-in together when the shell overrides the file.
const migrationEnv =
  process.env.MIGRATION_DATABASE_URL === undefined && existsSync(".env.migrate")
    ? parseEnv(readFileSync(".env.migrate", "utf8"))
    : process.env;

const datasource = localMigrationDatasource(
  migrationEnv.MIGRATION_DATABASE_URL,
  migrationEnv.PRISMA_SHADOW_DATABASE,
);

export default defineConfig({
  schema: "prisma/schema.prisma",
  ...(datasource ? { datasource } : {}),
});
