import assert from "node:assert/strict";
import type { PrismaClient } from "../../../src/generated/prisma/client";
import type { createAuth } from "../../../src/lib/auth/server";
import { createMembershipOperation } from "../../../src/modules/identity/server";
import type { Tx } from "./access";
import { contend, type Barrier } from "./lock-wait";

const changes = ["membership", "assignment", "role", "permission", "session"] as const;
type Change = typeof changes[number];

// The outcome refers to the first transaction. The waiting transaction
// always attempts to commit. Keep expectations independent of the runner.
const orders = [
  { first: "write", rollback: false, allowed: true, persisted: true, revoked: true },
  { first: "write", rollback: true, allowed: true, persisted: false, revoked: true },
  { first: "revoke", rollback: false, allowed: false, persisted: false, revoked: true },
  { first: "revoke", rollback: true, allowed: true, persisted: true, revoked: false },
] as const;
type Order = typeof orders[number];

type Fixture = {
  auth: ReturnType<typeof createAuth>;
  access: PrismaClient;
  admin: PrismaClient;
  staff: Headers;
  peer: Headers;
  signIn: () => Promise<Headers>;
  a: string;
  b: string;
  member: string;
  pid: number;
  closed: (tx: Tx) => Promise<number>;
  stage: (name: string) => void;
};

async function backend(tx: Tx) {
  const [row] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
  return row.pid;
}

// Only the fixture controller may revoke or explicitly restore synthetic grants.
async function controls(admin: PrismaClient, tenantId: string, membershipId: string) {
  const where = { tenantId, membershipId };
  const assignments = await admin.membershipRole.findMany({ where });
  assert.equal(assignments.length, 2);
  const writer = await admin.tenantRole.findFirstOrThrow({ where: { tenantId, code: "writer", isActive: true } });
  const permission = await admin.permission.findUniqueOrThrow({ where: { code: "resource.write" } });
  const mapping = { tenantId, roleId: writer.id, permissionId: permission.id };
  const role = { tenantId, id: writer.id };
  const member = { tenantId, id: membershipId, userId: "m16-staff" };
  const assignment = { ...where, roleId: writer.id };

  async function revoke(tx: Tx, change: Change, sessionId: string) {
    const revokedAt = new Date();
    switch (change) {
      case "membership":
        assert.equal((await tx.membership.updateMany({
          where: { ...member, status: "ACTIVE" }, data: { status: "REVOKED", revokedAt, updatedAt: revokedAt },
        })).count, 1);
        assert.equal((await tx.membershipRole.deleteMany({ where })).count, 2);
        break;
      case "assignment":
        assert.equal((await tx.membershipRole.deleteMany({ where: assignment })).count, 1);
        break;
      case "role":
        assert.equal((await tx.tenantRole.updateMany({
          where: { ...role, isActive: true }, data: { isActive: false },
        })).count, 1);
        break;
      case "permission":
        assert.equal((await tx.rolePermission.deleteMany({ where: mapping })).count, 1);
        break;
      case "session":
        assert.equal((await tx.session.deleteMany({ where: { id: sessionId, userId: member.userId } })).count, 1);
        break;
    }
  }

  async function reset(tx: Tx, change: Change) {
    switch (change) {
      case "membership":
        assert.equal((await tx.membership.updateMany({
          where: { ...member, status: "REVOKED" }, data: { status: "ACTIVE", revokedAt: null },
        })).count, 1);
        assert.equal((await tx.membershipRole.createMany({ data: assignments })).count, 2);
        break;
      case "assignment":
        await tx.membershipRole.create({ data: assignment });
        break;
      case "role":
        assert.equal((await tx.tenantRole.updateMany({
          where: { ...role, isActive: false }, data: { isActive: true },
        })).count, 1);
        break;
      case "permission":
        await tx.rolePermission.create({ data: mapping });
        break;
      case "session":
        // A deleted session stays deleted. The next case signs in again.
        break;
    }
  }
  return { revoke, reset };
}

export async function exerciseRevocations(fixture: Fixture) {
  const { auth, access, admin, a, b, member, pid, staff, peer, signIn, closed, stage } = fixture;
  const adminPid = await admin.$transaction(backend);
  assert.notEqual(adminPid, pid);
  const { revoke, reset } = await controls(admin, a, member);
  const read = createMembershipOperation(auth, access, "resource.read");
  const write = createMembershipOperation(auth, access, "resource.write");
  const denied = { kind: "denied" };
  const unreachable = async () => { throw new Error("Unexpected operation"); };

  async function visible(headers: Headers, center: string, note: string | null) {
    const result = await read(headers, center, async tx => {
      assert.notEqual(note, null);
      assert.equal(await backend(tx), pid);
      assert.deepEqual(await tx.$queryRaw`SELECT note FROM public.m16_resource`, [{ note }]);
      return true;
    });
    assert.deepEqual(result, note === null ? denied : { kind: "completed", value: true });
  }

  const completed = new Set<string>();
  async function run(change: Change, order: Order) {
    const { first, rollback, revoked, allowed, persisted } = order;
    const label = [change, first + "-first", rollback ? "rollback" : "commit"].join(" ");
    stage(label);
    const headers = change === "session" ? await signIn() : staff;
    const current = await auth.api.getSession({ headers });
    assert.ok(current);
    assert.equal(current.user.id, "m16-staff");
    const sessionId = current.session.id;
    const abort = new Error("Deliberate holder rollback");

    const revokeAccess = async (pause?: Barrier) => {
      const operation = admin.$transaction(async tx => {
        assert.equal(await backend(tx), adminPid);
        await revoke(tx, change, sessionId);
        if (pause) {
          await pause(tx);
          if (rollback) throw abort;
        }
      }, { isolationLevel: "ReadCommitted" });
      if (pause && rollback) await assert.rejects(operation, (error: unknown) => error === abort);
      else await operation;
    };

    const save = async (pause?: Barrier) => {
      const operation = write(headers, a, async (tx, membership) => {
        assert.ok(allowed, "Revoked operation entered the callback");
        assert.equal(await backend(tx), pid);
        assert.equal(membership.membershipId, member);
        assert.equal(membership.tenantId, a);
        if (pause) await pause(tx);
        assert.equal(await tx.$executeRaw`
          UPDATE public.m16_resource SET note = ${label} WHERE note = 'confirmed'`, 1);
        if (pause && rollback) throw abort;
        return true;
      });
      if (pause && rollback) await assert.rejects(operation, (error: unknown) => error === abort);
      else assert.deepEqual(await operation, allowed ? { kind: "completed", value: true } : denied);
    };

    if (first === "write") await contend(save, revokeAccess, adminPid);
    else await contend(revokeAccess, save, pid);

    const note = persisted ? label : "confirmed";
    assert.equal(await access.$transaction(closed), pid);
    assert.deepEqual(await admin.$queryRaw`
      SELECT note FROM public.m16_resource WHERE tenant = ${a}::uuid AND assigned = ${member}::uuid`, [{ note }]);
    if (revoked) assert.deepEqual(await write(headers, a, unreachable), denied);
    await visible(headers, a, revoked && (change === "session" || change === "membership") ? null : note);
    await visible(headers, b, revoked && change === "session" ? null : "B");
    assert.deepEqual(await write(staff, b, unreachable), denied);
    await visible(peer, a, "peer");
    if (change === "session") {
      await visible(staff, a, note);
      await visible(staff, b, "B");
    }
    if (revoked) await admin.$transaction(tx => reset(tx, change));
    const restored = await write(revoked ? staff : headers, a, tx => tx.$executeRaw`
      UPDATE public.m16_resource SET note = 'confirmed' WHERE note = ${note}`);
    assert.deepEqual(restored, { kind: "completed", value: 1 });
    assert.equal(await access.$transaction(closed), pid);
    completed.add(label);
    console.log("PASS M01-019 -", label);
  }

  for (const change of changes) {
    for (const order of orders) await run(change, order);
  }
  assert.equal(completed.size, 20);
}
