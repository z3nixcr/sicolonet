import assert from "node:assert/strict";
import { test } from "node:test";

import {
  localDatabaseUrl,
  localMigrationDatasource,
} from "../../src/lib/db/connection";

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

test("allows generation without database credentials", () => {
  assert.equal(localMigrationDatasource(undefined, undefined), undefined);
});

test("keeps the migration connection without shadow opt-in", () => {
  assert.deepEqual(localMigrationDatasource(migratorUrl, undefined), {
    url: migratorUrl,
  });
});

test("changes only the database name for the shadow connection", () => {
  const url =
    "postgresql://sicolonet_migrator:p%40ss%23@localhost:55432/sicolonet";
  assert.deepEqual(localMigrationDatasource(url, "sicolonet_shadow"), {
    url,
    shadowDatabaseUrl: url + "_shadow",
  });
});

test("rejects any shadow target except the reserved name", () => {
  for (const name of ["", "sicolonet", "other", "sicolonet_shadow?x=1", appUrl]) {
    assert.throws(() => localMigrationDatasource(migratorUrl, name), {
      message: "Invalid local shadow database name.",
    });
  }
});

test("requires a valid local migrator URL before enabling the shadow", () => {
  for (const url of [
    undefined,
    appUrl,
    migratorUrl + "_shadow",
    migratorUrl + "?user=postgres",
  ]) {
    assert.throws(() => localMigrationDatasource(url, "sicolonet_shadow"), {
      message: "Invalid PostgreSQL configuration for sicolonet_migrator.",
    });
  }
});
