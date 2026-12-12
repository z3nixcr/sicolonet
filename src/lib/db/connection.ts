type DatabaseRole = "sicolonet_app" | "sicolonet_migrator";

export function localDatabaseUrl(
  value: string | undefined,
  expectedRole: DatabaseRole,
): string {
  const invalid = new Error(
    `Invalid PostgreSQL configuration for ${expectedRole}.`,
  );

  if (!value || !URL.canParse(value)) {
    throw invalid;
  }

  const url = new URL(value);

  if (
    url.protocol !== "postgresql:" ||
    url.username !== expectedRole ||
    !url.password ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.port ||
    url.port === "0" ||
    url.pathname !== "/sicolonet" ||
    url.search ||
    url.hash
  ) {
    throw invalid;
  }

  return url.href;
}
