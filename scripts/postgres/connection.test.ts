import assert from "node:assert/strict";
import { test } from "node:test";

import { localDatabaseUrl } from "../../src/lib/db/connection";

const app = "sicolonet_app";
const migrator = "sicolonet_migrator";

const appUrl =
  "postgresql://sicolonet_app:test@127.0.0.1:5432/sicolonet";

const migratorUrl = appUrl.replace(app, migrator);

test("valid application URL", () => {
  assert.equal(localDatabaseUrl(appUrl, app), appUrl);
});

test("valid migration URL", () => {
  assert.equal(
    localDatabaseUrl(migratorUrl, migrator),
    migratorUrl,
  );
});

const invalid = [
  ["migrator as application", migratorUrl, app],
  ["application as migrator", appUrl, migrator],
  ["administrator", appUrl.replace(app, "postgres"), app],
  ["missing URL", undefined, app],
  ["missing password", appUrl.replace(":test", ""), app],
  [
    "wrong database",
    appUrl.replace("/sicolonet", "/other"),
    app,
  ],
  ["user override", appUrl + "?user=postgres", app],
  [
    "remote host",
    appUrl.replace("127.0.0.1", "example.org"),
    app,
  ],
  ["missing port", appUrl.replace(":5432", ""), app],
  [
    "wrong protocol",
    appUrl.replace("postgresql:", "https:"),
    app,
  ],
] as const;

for (const [name, url, role] of invalid) {
  test("rejects " + name, () => {
    assert.throws(() => localDatabaseUrl(url, role), {
      message:
        "Invalid PostgreSQL configuration for " +
        role +
        ".",
    });
  });
}
