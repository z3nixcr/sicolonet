import assert from "node:assert/strict";
import type { Prisma } from "../../../src/generated/prisma/client";

export type Tx = Prisma.TransactionClient;
export type Operation = "resource.read" | "resource.write";
type Grant = {
  actor: string;
  tenant: string;
  member: string;
  role_code: string | null;
  permission: string | null;
};

export async function resolve(tx: Tx, ticket: string, tenant: string) {
  const rows = await tx.$queryRaw<Grant[]>`
    SELECT * FROM public.m16_resolve(${ticket}::uuid, ${tenant}::uuid)
    ORDER BY role_code, permission`;
  const first = rows[0];
  if (!first) return null;

  const { actor, member } = first;
  const roles = new Set<string>();
  const permissions = new Set<string>();
  for (const row of rows) {
    assert.equal(row.tenant, tenant);
    assert.equal(row.actor, actor);
    assert.equal(row.member, member);
    if (row.role_code) roles.add(row.role_code);
    if (row.permission) permissions.add(row.permission);
  }
  return { actor, tenant, member, roles, permissions };
}

export async function openScope(tx: Tx, ticket: string, tenant: string, operation: Operation) {
  const [result] = await tx.$queryRaw<{ granted: boolean | null }[]>`
    SELECT public.m16_open(${ticket}::uuid, ${tenant}::uuid, ${operation}::text) AS granted`;
  return result.granted === true;
}

export async function selectTenant(tx: Tx, tenant: string) {
  await tx.$queryRaw`SELECT set_config('sicolonet.tenant_id', ${tenant}, true)`;
}

// A write reads the assigned row first. Both permissions are required.
export async function authorize(tx: Tx, ticket: string, tenant: string, operation: Operation) {
  const identity = await resolve(tx, ticket, tenant);
  if (!identity?.permissions.has("resource.read") || !identity.permissions.has(operation)) {
    return null;
  }
  if (!await openScope(tx, ticket, identity.tenant, operation)) return null;
  await selectTenant(tx, identity.tenant);
  return identity;
}
