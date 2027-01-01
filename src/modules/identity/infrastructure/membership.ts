import "server-only";

import type { Prisma, PrismaClient } from "../../../generated/prisma/client";
import type { createAuth } from "../../../lib/auth/server";
import { membershipOperation } from "../application/with-membership";

// The caller owns both clients. The access pool cannot read Better Auth tables.
export function createMembershipOperation(
  auth: ReturnType<typeof createAuth>,
  access: PrismaClient,
  permission: string,
) {
  const query = { disableCookieCache: true, disableRefresh: true };
  return membershipOperation<Prisma.TransactionClient>({
    session: headers => auth.api.getSession({ headers, query }),
    transaction: run => access.$transaction(run, { isolationLevel: "ReadCommitted" }),
    lookup: (tx, token, tenant, required) => tx.$queryRaw<unknown[]>`
      SELECT actor, tenant, member, roles
      FROM public.resolve_membership(${token}::text, ${tenant}::uuid, ${required}::text)`,
    async select(tx, tenant) {
      const [row] = await tx.$queryRaw<{ selected: string }[]>`
        SELECT set_config('sicolonet.tenant_id', ${tenant}, true) AS selected`;
      if (row?.selected !== tenant) throw new Error("Missing scope");
    },
  }, permission);
}
