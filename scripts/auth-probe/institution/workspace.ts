import assert from "node:assert/strict";
import { lstatSync, mkdtempSync, realpathSync, symlinkSync, unlinkSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function cleanProbe(work: string, modules: string): Promise<void> {
  assert.ok(lstatSync(work).isDirectory(), "Unexpected probe directory");
  const link = join(work, "node_modules");
  const info = lstatSync(link, { throwIfNoEntry: false });
  if (info) {
    assert.ok(info.isSymbolicLink(), "Unexpected node_modules entry");
    assert.equal(realpathSync(link), realpathSync(modules), "Unexpected node_modules target");
    unlinkSync(link);
    assert.equal(lstatSync(link, { throwIfNoEntry: false }), undefined);
  }

  // Recursive rmSync can fail with EPERM on Windows even after unlinking the junction.
  await rm(work, { recursive: true, maxRetries: 5, retryDelay: 200 });
  assert.equal(lstatSync(work, { throwIfNoEntry: false }), undefined);
}

export async function withProbeWorkspace(
  modules: string,
  run: (work: string) => void | Promise<void>,
): Promise<void> {
  const work = mkdtempSync(join(tmpdir(), "sicolonet-m01015-"));
  try {
    symlinkSync(modules, join(work, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    await run(work);
  } catch (error) {
    try {
      await cleanProbe(work, modules);
    } catch (cleanup) {
      throw new AggregateError([error, cleanup], "Institution probe and cleanup failed");
    }
    throw error;
  }
  await cleanProbe(work, modules);
}
