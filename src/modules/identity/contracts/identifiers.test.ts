import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMembershipId, parseTenantRoleId, parseUserId } from "./identifiers";
import { parseTenantId, type MembershipResolution, type TenantId, type TenantRoleId, type UserId } from "../index";

const uuid = "00000000-0000-4000-8000-00000000000a";

test("accepts one UUID selector and normalizes its case", () => {
  assert.equal(parseTenantId(uuid.toUpperCase()), uuid);
  assert.equal(parseMembershipId(uuid), uuid);
  assert.equal(parseTenantRoleId(uuid), uuid);
});

test("rejects malformed, ambiguous and client-supplied identity objects", () => {
  for (const value of [
    null, undefined, false, 1, "", [uuid], { tenantId: uuid, userId: "peer" },
    " " + uuid, uuid + "\n", uuid + "/extra", uuid + "," + uuid,
    uuid.replace("-8000-", "-0000-"), uuid.replace("-4000-", "-0000-"),
    "00000000-0000-0000-0000-000000000000", "m16-staff",
  ]) {
    for (const parse of [parseTenantId, parseMembershipId, parseTenantRoleId]) {
      assert.equal(parse(value), null);
    }
  }
});

test("preserves opaque user IDs without coercion or silent repair", () => {
  assert.equal(parseUserId("m16-Staff"), "m16-Staff");
  for (const value of [null, 1, {}, ["peer"], "", " ", " A", "A ", "A\0B", "A\nB", "\ud800"]) {
    assert.equal(parseUserId(value), null);
  }
});

// Compiled by tsc. Removing a brand or exposing data on denial must break CI.
export function checkContract(result: MembershipResolution): void {
  if (result.kind === "denied") {
    // @ts-expect-error A denial carries no account or membership.
    void result.userId;
    return;
  }

  // @ts-expect-error Tenant and membership UUIDs are distinct.
  void (result.membershipId satisfies TenantId);
  // @ts-expect-error A user cannot select a tenant.
  void (result.userId satisfies TenantId);
  // @ts-expect-error A membership cannot stand in for a role.
  void (result.membershipId satisfies TenantRoleId);
  // @ts-expect-error A raw string requires validation.
  void ("untrusted" satisfies UserId);
  // @ts-expect-error Consumers cannot grant themselves roles.
  result.roleIds.push(result.roleIds[0]);
}
