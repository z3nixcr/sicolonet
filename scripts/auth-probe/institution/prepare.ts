import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const fixtures = resolve("scripts/auth-probe/institution");
const modules = resolve("node_modules");
const base = readFileSync("prisma/schema.prisma", "utf8");
const models = readFileSync(join(fixtures, "models.prisma"), "utf8");

// The Bash runner supplies the diff from its verified disposable database.
function checkSql(): void {
  const diff = readFileSync(0, "utf8");
  assert.ok(diff.trim(), "Prisma returned no SQL for the institutional candidate");
  const sql = diff.replace(/^CREATE SCHEMA IF NOT EXISTS "public";$/gm, "");
  const tables = Array.from(sql.matchAll(/CREATE TABLE (?:"public"\.)?"(\w+)"/g), m => m[1]);
  assert.deepEqual(tables.sort(), [
    "Membership", "MembershipRole", "Permission", "RolePermission", "Tenant", "TenantRole",
  ]);
  assert.doesNotMatch(sql, /\b(?:DROP|TRUNCATE|DELETE FROM|COMMIT|ROLLBACK)\b/i);
  assert.doesNotMatch(sql, /ALTER TABLE (?:"public"\.)?"(?:User|Account|Session|Verification)"/i);
  process.stdout.write(sql + "\n");
}

function replaceOnce(input: string, pattern: RegExp, value: string): string {
  assert.equal(input.match(pattern)?.length, 1, "Unexpected schema layout");
  return input.replace(pattern, value);
}

const isolated = replaceOnce(base, /^\s*output\s*=\s*"\.\.\/src\/generated\/prisma"\s*$/gm,
  '  output = "./generated"');
const candidate = replaceOnce(isolated, /^model User \{$/gm,
  "model User {\n  memberships Membership[]") + "\n" + models;
assert.equal(candidate.match(/^generator\s/gm)?.length, 1);
assert.equal(candidate.match(/^model\s/gm)?.length, 10);

function run(work: string, entry: string, args: string[]): void {
  const child = spawnSync(process.execPath, [join(modules, entry), ...args], {
    cwd: work,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 90_000,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) {
    throw new Error(`${entry} ${args[0]} failed (${child.status})\n${child.stdout}\n${child.stderr}`);
  }
}

function prepare(printSchema: boolean): void {
  const work = mkdtempSync(join(tmpdir(), "sicolonet-m01015-"));
  try {
    // Resolve the installed toolchain without copying credentials or loading the app config.
    symlinkSync(modules, join(work, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    writeFileSync(join(work, "prisma.config.ts"), [
      'import { defineConfig } from "prisma/config";',
      'export default defineConfig({ schema: "schema.prisma" });',
    ].join("\n"));
    writeFileSync(join(work, "schema.prisma"), candidate);
    copyFileSync(join(fixtures, "client.ts.in"), join(work, "client.ts"));
    const prisma = "prisma/build/index.js";
    run(work, prisma, ["validate", "--schema", "schema.prisma"]);
    run(work, prisma, ["generate", "--schema", "schema.prisma", "--no-hints"]);
    run(work, "typescript/bin/tsc", [
      "--noEmit", "--strict", "--skipLibCheck", "--target", "ES2022", "--module", "esnext",
      "--moduleResolution", "bundler", "--allowImportingTsExtensions", "--types", "node", "client.ts",
    ]);
    assert.equal(readFileSync("prisma/schema.prisma", "utf8"), base);
    if (printSchema) process.stdout.write(candidate);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.error("PASS M01-015 - isolated schema, generated client, strict types");
}

if (process.argv[2] === "--check-sql" && process.argv.length === 3) {
  checkSql();
} else {
  const printSchema = process.argv[2] === "--print-schema";
  assert.ok(process.argv.length === (printSchema ? 3 : 2), "Unexpected probe arguments");
  prepare(printSchema);
}
