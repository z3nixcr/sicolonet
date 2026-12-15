import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";

const load = createRequire(import.meta.url);
const { readAuthConfig } = load("../../src/lib/auth/config.ts");
const { createAuth } = load("../../src/lib/auth/server.ts");
const env = {
  NODE_ENV: "production",
  BETTER_AUTH_URL: "https://auth.example.test",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
};

test("accepts an explicit HTTPS origin and normalizes a trailing slash", () => {
  const config = readAuthConfig({ ...env, BETTER_AUTH_URL: env.BETTER_AUTH_URL + "/" });
  assert.equal(config.baseURL, env.BETTER_AUTH_URL);
  assert.ok(config.secret === env.BETTER_AUTH_SECRET);
});

test("permits local HTTP only for development and tests", () => {
  for (const NODE_ENV of ["development", "test"]) {
    for (const BETTER_AUTH_URL of ["http://localhost:3000", "http://127.0.0.1:3100"]) {
      const config = readAuthConfig({ ...env, NODE_ENV, BETTER_AUTH_URL });
      assert.equal(config.baseURL, BETTER_AUTH_URL);
    }
  }
  for (const NODE_ENV of ["production", undefined]) {
    assert.throws(
      () => readAuthConfig({ ...env, NODE_ENV, BETTER_AUTH_URL: "http://localhost:3000" }),
      { message: "Invalid BETTER_AUTH_URL" },
    );
  }
});

test("rejects ambiguous origins without reflecting input", () => {
  for (const BETTER_AUTH_URL of [
    undefined, "", "not a URL", "http://auth.example.test", "http://localhost.example.test",
    "https://user:private@example.test", "https://*.example.test", "https://example.test:0",
    "https://example.test/api/auth", "https://example.test?private", "https://example.test#x",
    "ftp://example.test", " https://example.test", "https://example.test/path/..",
  ]) {
    assert.throws(
      () => readAuthConfig({ ...env, NODE_ENV: "development", BETTER_AUTH_URL }),
      { message: "Invalid BETTER_AUTH_URL" },
    );
  }
});

test("requires a 32-byte hex secret and rejects repeated bytes", () => {
  for (const BETTER_AUTH_SECRET of [
    undefined, "", "ab".repeat(32), "x".repeat(64), env.BETTER_AUTH_SECRET.slice(1),
    env.BETTER_AUTH_SECRET + " ", env.BETTER_AUTH_SECRET + "ab",
  ]) {
    assert.throws(
      () => readAuthConfig({ ...env, BETTER_AUTH_SECRET }),
      { message: "Invalid BETTER_AUTH_SECRET" },
    );
  }
});

test("rejects additional secrets or trusted origins", () => {
  for (const name of ["BETTER_AUTH_SECRETS", "BETTER_AUTH_TRUSTED_ORIGINS"]) {
    assert.throws(() => readAuthConfig({ ...env, [name]: "unexpected" }), {
      message: "Unexpected Better Auth environment overrides",
    });
  }
});

test("requires mail delivery before creating a database client", () => {
  assert.throws(() => createAuth(), { message: "Missing auth mail delivery" });
});
