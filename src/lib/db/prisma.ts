import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../../generated/prisma/client";
import { localDatabaseUrl } from "./connection";

const globalForPrisma = globalThis as typeof globalThis & {
  sicolonetPrisma?: PrismaClient;
};

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.sicolonetPrisma) {
    const connectionString = localDatabaseUrl(
      process.env.DATABASE_URL,
      "sicolonet_app",
    );

    const adapter = new PrismaPg({
      connectionString,
      connectionTimeoutMillis: 5000,
    });

    globalForPrisma.sicolonetPrisma = new PrismaClient({
      adapter,
    });
  }

  return globalForPrisma.sicolonetPrisma;
}
