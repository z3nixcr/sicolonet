import type { UserId } from "../contracts/identifiers";
import type { MembershipKey } from "../contracts/membership";

type State =
  | { status: "ACTIVE"; suspendedAt: null; revokedAt: null }
  | { status: "SUSPENDED"; suspendedAt: number; revokedAt: null }
  | { status: "REVOKED"; suspendedAt: null; revokedAt: number };

// Milliseconds since the Unix epoch, supplied by the server.
export type Membership = MembershipKey & Readonly<State & {
  createdAt: number;
  updatedAt: number;
}>;

export type Action = "suspend" | "resume" | "revoke" | "regrant";

export type Transition =
  | Readonly<{ kind: "rejected"; reason: "invalid-state" | "invalid-time" | "invalid-transition" }>
  | Readonly<{
      kind: "planned";
      membership: Membership;
      assignments: "retain" | "clear";
      audit: Readonly<{
        actorId: UserId;
        action: Action;
        from: State["status"];
        to: State["status"];
        at: number;
      }>;
    }>;

function validInstant(ms: number): boolean {
  return Number.isSafeInteger(ms) && Number.isFinite(new Date(ms).getTime());
}

function nextState(status: State["status"], action: Action, at: number): State | null {
  if (status === "ACTIVE" && action === "suspend") {
    return { status: "SUSPENDED", suspendedAt: at, revokedAt: null };
  }
  if ((status === "ACTIVE" || status === "SUSPENDED") && action === "revoke") {
    return { status: "REVOKED", suspendedAt: null, revokedAt: at };
  }
  if ((status === "SUSPENDED" && action === "resume") ||
      (status === "REVOKED" && action === "regrant")) {
    return { status: "ACTIVE", suspendedAt: null, revokedAt: null };
  }
  return null;
}

// A future use case must authorize the actor and persist the whole plan atomically.
export function planTransition(
  current: Membership,
  action: Action,
  actorId: UserId,
  at: number,
): Transition {
  const { tenantId, membershipId, userId, status, createdAt, updatedAt } = current;
  const { suspendedAt, revokedAt } = current;
  const validState =
    (status === "ACTIVE" && suspendedAt === null && revokedAt === null) ||
    (status === "SUSPENDED" && typeof suspendedAt === "number" && revokedAt === null) ||
    (status === "REVOKED" && suspendedAt === null && typeof revokedAt === "number");
  if (!validState) return { kind: "rejected", reason: "invalid-state" };

  const since = suspendedAt ?? revokedAt ?? createdAt;
  if (![createdAt, since, updatedAt, at].every(validInstant) ||
      since < createdAt || since > updatedAt || at < updatedAt) {
    return { kind: "rejected", reason: "invalid-time" };
  }

  const state = nextState(status, action, at);
  if (!state) return { kind: "rejected", reason: "invalid-transition" };

  return {
    kind: "planned",
    membership: { tenantId, membershipId, userId, createdAt, updatedAt: at, ...state },
    assignments: action === "revoke" || action === "regrant" ? "clear" : "retain",
    audit: { actorId, action, from: status, to: state.status, at },
  };
}
