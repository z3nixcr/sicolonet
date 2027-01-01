import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMembershipId, parseTenantId, parseUserId } from "../contracts/identifiers";
import { planTransition, type Action, type Membership } from "./membership";

function required<T>(value: T | null): T {
  assert(value !== null);
  return value;
}

const tenantId = required(parseTenantId("00000000-0000-4000-8000-00000000000a"));
const other = required(parseTenantId("00000000-0000-4000-8000-00000000000b"));
const membershipId = required(parseMembershipId("00000000-0000-4000-8000-000000000001"));
const userId = required(parseUserId("staff"));
const actorId = required(parseUserId("admin"));

const key = { tenantId, membershipId, userId, createdAt: 10, updatedAt: 20 };
const active: Membership = { ...key, status: "ACTIVE", suspendedAt: null, revokedAt: null };
const suspended: Membership = { ...key, status: "SUSPENDED", suspendedAt: 15, revokedAt: null };
const revoked: Membership = { ...key, status: "REVOKED", suspendedAt: null, revokedAt: 20 };

const actions: Action[] = ["suspend", "resume", "revoke", "regrant"];
const expected: Record<Membership["status"], Partial<Record<Action, Membership["status"]>>> = {
  ACTIVE: { suspend: "SUSPENDED", revoke: "REVOKED" },
  SUSPENDED: { resume: "ACTIVE", revoke: "REVOKED" },
  REVOKED: { regrant: "ACTIVE" },
};

for (const current of [active, suspended, revoked]) {
  for (const action of actions) {
    test(`${current.status} / ${action}`, () => {
      const result = planTransition(Object.freeze(current), action, actorId, 30);
      const to = expected[current.status][action];
      if (!to) {
        assert.deepEqual(result, { kind: "rejected", reason: "invalid-transition" });
        return;
      }

      assert.deepEqual(result, {
        kind: "planned",
        membership: {
          ...key, status: to, updatedAt: 30,
          suspendedAt: to === "SUSPENDED" ? 30 : null,
          revokedAt: to === "REVOKED" ? 30 : null,
        },
        assignments: to === "REVOKED" || current.status === "REVOKED" ? "clear" : "retain",
        audit: { actorId, action, from: current.status, to, at: 30 },
      });
    });
  }
}

test("rejects invalid instants and nonchronological changes", () => {
  for (const at of [NaN, Infinity, 20.5, 19, Number.MAX_SAFE_INTEGER]) {
    assert.deepEqual(planTransition(active, "suspend", actorId, at),
      { kind: "rejected", reason: "invalid-time" });
  }
  for (const suspendedAt of [9, 21]) {
    assert.equal(planTransition({ ...suspended, suspendedAt }, "resume", actorId, 30).kind, "rejected");
  }
  assert.equal(planTransition(suspended, "resume", actorId, 20).kind, "planned");
});

test("rejects inconsistent state and dates at runtime", () => {
  // @ts-expect-error Deliberately violate the state invariant at the adapter boundary.
  const broken: Membership = { ...active, revokedAt: 20 };
  assert.deepEqual(planTransition(broken, "suspend", actorId, 30),
    { kind: "rejected", reason: "invalid-state" });
});

test("a new grant in A does not restore old assignments or change B", () => {
  const b: Membership = { ...active, tenantId: other };
  const stop = planTransition(active, "revoke", actorId, 30);
  assert(stop.kind === "planned");
  const grant = planTransition(stop.membership, "regrant", actorId, 40);
  assert(grant.kind === "planned");
  assert.equal(grant.assignments, "clear");
  assert.equal(grant.membership.tenantId, tenantId);
  assert.equal(grant.membership.membershipId, b.membershipId);
  assert.notEqual(grant.membership.tenantId, b.tenantId);
  const pause = planTransition(b, "suspend", actorId, 40);
  assert(pause.kind === "planned");
  assert.equal(pause.membership.tenantId, other);
  assert.equal(pause.membership.status, "SUSPENDED");
  assert.equal(grant.membership.status, "ACTIVE");
});
