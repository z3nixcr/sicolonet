declare const idKind: unique symbol;
type Id<K extends string> = string & { readonly [idKind]: K };

export type UserId = Id<"User">;
export type TenantId = Id<"Tenant">;
export type MembershipId = Id<"Membership">;
export type TenantRoleId = Id<"TenantRole">;

// User.id is opaque text. Never trim or case-fold an identity.
export function parseUserId(value: unknown): UserId | null {
  if (typeof value !== "string" || !value || value.trim() !== value ||
      !value.isWellFormed() || /\p{Cc}/u.test(value)) return null;
  return value as UserId;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseUuid<K extends "Tenant" | "Membership" | "TenantRole">(value: unknown): Id<K> | null {
  if (typeof value !== "string" || !uuid.test(value)) return null;
  return value.toLowerCase() as Id<K>;
}

export const parseTenantId = parseUuid<"Tenant">;
export const parseMembershipId = parseUuid<"Membership">;
export const parseTenantRoleId = parseUuid<"TenantRole">;
