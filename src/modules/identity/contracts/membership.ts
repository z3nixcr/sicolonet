import type { MembershipId, TenantId, TenantRoleId, UserId } from "./identifiers";

// Membership and role identifiers are local to the selected tenant.
export type MembershipKey = Readonly<{
  tenantId: TenantId;
  membershipId: MembershipId;
  userId: UserId;
}>;

// Internal to one operation. Active membership still requires a permission check.
export type MembershipResolution =
  | Readonly<{ kind: "denied" }>
  | (MembershipKey & Readonly<{ kind: "active"; roleIds: readonly TenantRoleId[] }>);
