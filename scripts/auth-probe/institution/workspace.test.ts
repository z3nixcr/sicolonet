import assert from "node:assert/strict";
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { withProbeWorkspace } from "./workspace";

function fixture(t: TestContext): string {
  const modules = mkdtempSync(join(tmpdir(), "sicolonet-test-modules-"));
  t.after(() => rm(modules, { recursive: true, force: true }));
  writeFileSync(join(modules, "marker"), "keep");
  return modules;
}

test("removes generated files and preserves the linked directory on repeated runs", async (t) => {
  const modules = fixture(t);
  for (let i = 0; i < 2; i++) {
    let directory = "";
    await withProbeWorkspace(modules, (work) => {
      directory = work;
      assert.equal(readFileSync(join(work, "node_modules", "marker"), "utf8"), "keep");
      mkdirSync(join(work, "generated"));
      writeFileSync(join(work, "generated", "client.ts"), "export {};");
    });
    assert.ok(directory);
    assert.equal(lstatSync(directory, { throwIfNoEntry: false }), undefined);
    assert.equal(readFileSync(join(modules, "marker"), "utf8"), "keep");
  }
});

test("cleans up and rethrows the original validation failure", async (t) => {
  const modules = fixture(t);
  const failure = new Error("validation failed");
  let directory = "";
  await assert.rejects(withProbeWorkspace(modules, (work) => {
    directory = work;
    throw failure;
  }), (error: unknown) => error === failure);
  assert.ok(directory);
  assert.equal(lstatSync(directory, { throwIfNoEntry: false }), undefined);
  assert.equal(readFileSync(join(modules, "marker"), "utf8"), "keep");
});

test("refuses a substituted link and preserves both failure causes", async (t) => {
  const modules = fixture(t);
  const other = fixture(t);
  const failure = new Error("validation failed");
  let directory = "";
  await assert.rejects(withProbeWorkspace(modules, (work) => {
    directory = work;
    const link = join(work, "node_modules");
    unlinkSync(link);
    symlinkSync(other, link, process.platform === "win32" ? "junction" : "dir");
    throw failure;
  }), (error: unknown) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.errors.length, 2);
    assert.equal(error.errors[0], failure);
    const cleanup: unknown = error.errors[1];
    assert.ok(cleanup instanceof Error);
    assert.match(cleanup.message, /Unexpected node_modules target/);
    return true;
  });
  assert.ok(directory);
  const link = join(directory, "node_modules");
  assert.ok(lstatSync(link).isSymbolicLink());
  unlinkSync(link);
  rmdirSync(directory);
  assert.equal(readFileSync(join(other, "marker"), "utf8"), "keep");
});

test("fails on cleanup alone if a directory replaces the link", async (t) => {
  const modules = fixture(t);
  let directory = "";
  await assert.rejects(withProbeWorkspace(modules, (work) => {
    directory = work;
    const link = join(work, "node_modules");
    unlinkSync(link);
    mkdirSync(link);
  }), /Unexpected node_modules entry/);
  assert.ok(directory);
  rmdirSync(join(directory, "node_modules"));
  rmdirSync(directory);
});
