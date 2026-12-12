import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "prisma/config";

import { localDatabaseUrl } from "./src/lib/db/connection";

const migrationUrl =
  process.env.MIGRATION_DATABASE_URL ??
  (existsSync(".env.migrate")
    ? parseEnv(readFileSync(".env.migrate", "utf8"))
        .MIGRATION_DATABASE_URL
    : undefined);

export default defineConfig({
  schema: "prisma/schema.prisma",

  ...(migrationUrl
    ? {
        datasource: {
          url: localDatabaseUrl(
            migrationUrl,
            "sicolonet_migrator",
          ),
        },
      }
    : {}),
});
