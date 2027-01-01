import { parseMembershipId, parseTenantId, parseTenantRoleId, parseUserId } from "../contracts/identifiers";
import type { TenantId, TenantRoleId } from "../contracts/identifiers";
import type { MembershipResolution } from "../contracts/membership";

type Active = Extract<MembershipResolution, { kind: "active" }>;
type Result<T> = { kind: "denied" } | { kind: "completed"; value: T };

type Session = {
  user: { id: string; emailVerified: boolean };
  session: { userId: string; token: string; expiresAt: Date };
};

type Ports<Tx> = {
  session(headers: Headers): Promise<Session | null>;
  transaction<T>(run: (tx: Tx) => Promise<T>): Promise<T>;
  lookup(tx: Tx, token: string, tenant: TenantId, permission: string): Promise<unknown[]>;
  select(tx: Tx, tenant: TenantId): Promise<void>;
};

function resolve(rows: unknown[], actor: string, tenant: TenantId): Active | null {
  const userId = parseUserId(actor);
  if (!userId || rows.length !== 1) return null;
  const [row] = rows;
  if (!row || typeof row !== "object" || !("actor" in row) || row.actor !== userId ||
      !("tenant" in row) || row.tenant !== tenant || !("member" in row) ||
      !("roles" in row) || !Array.isArray(row.roles) || !row.roles.length) return null;

  const membershipId = parseMembershipId(row.member);
  if (!membershipId) return null;
  const roles = new Set<TenantRoleId>();
  for (const value of row.roles) {
    const role = parseTenantRoleId(value);
    if (!role || roles.has(role)) return null;
    roles.add(role);
  }
  return Object.freeze({
    kind: "active", tenantId: tenant, userId, membershipId, roleIds: Object.freeze([...roles]),
  });
}

// Bind the required permission in server code, before receiving the selector.
export function membershipOperation<Tx>(ports: Ports<Tx>, permission: string) {
  if (!permission || permission.trim() !== permission) throw new Error("Invalid permission");

  return async function run<T>(
    headers: Headers,
    selector: unknown,
    work: (tx: Tx, membership: Active) => Promise<T>,
  ): Promise<Result<T>> {
    const tenant = parseTenantId(selector);
    if (!tenant) return { kind: "denied" };

    let entered = false;
    try {
      const identity = await ports.session(headers);
      if (!identity || identity.user.emailVerified !== true) return { kind: "denied" };
      const { session, user } = identity;
      if (typeof session.token !== "string" || !session.token || session.userId !== user.id || !parseUserId(user.id) ||
          !(session.expiresAt.getTime() > Date.now())) return { kind: "denied" };

      const value = await ports.transaction(async tx => {
        const rows = await ports.lookup(tx, session.token, tenant, permission);
        const membership = resolve(rows, user.id, tenant);
        // Reject inside the transaction to roll back even a malformed positive result.
        if (!membership) throw new Error("Membership denied");
        await ports.select(tx, tenant);
        entered = true;
        return work(tx, membership);
      });
      return { kind: "completed", value };
    } catch (error) {
      // Never misreport an operation or commit failure as an authorization denial.
      if (entered) throw error;
      return { kind: "denied" };
    }
  };
}
