type DatabaseRole = "sicolonet_app" | "sicolonet_migrator" | "sicolonet_access";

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

export function localMigrationDatasource(
  value: string | undefined,
  shadowName: string | undefined,
) {
  if (!value && shadowName === undefined) {
    return undefined;
  }

  const url = localDatabaseUrl(value, "sicolonet_migrator");
  if (shadowName === undefined) {
    return { url };
  }

  if (shadowName !== "sicolonet_shadow") {
    throw new Error("Invalid local shadow database name.");
  }

  const shadow = new URL(url);
  shadow.pathname = "/sicolonet_shadow";
  return { url, shadowDatabaseUrl: shadow.href };
}
