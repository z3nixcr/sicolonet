BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
  IF current_user <> 'sicolonet_migrator' THEN
    RAISE EXCEPTION 'Unexpected migration role';
  END IF;
END;
$guard$;

CREATE TYPE public."MembershipStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');

CREATE TABLE public."Tenant" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE public."Membership" (
  "tenantId" UUID NOT NULL,
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "status" public."MembershipStatus" NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "suspendedAt" TIMESTAMPTZ(3),
  "revokedAt" TIMESTAMPTZ(3),
  CONSTRAINT "Membership_pkey" PRIMARY KEY ("tenantId", "id"),
  CONSTRAINT "Membership_tenantId_fkey" FOREIGN KEY ("tenantId")
    REFERENCES public."Tenant" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public."User" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

ALTER TABLE public."Membership"
  ADD CONSTRAINT "Membership_status_dates_check" CHECK (
    ("status" = 'ACTIVE' AND "suspendedAt" IS NULL AND "revokedAt" IS NULL)
    OR ("status" = 'SUSPENDED' AND "suspendedAt" IS NOT NULL AND "revokedAt" IS NULL)
    OR ("status" = 'REVOKED' AND "revokedAt" IS NOT NULL AND "suspendedAt" IS NULL)
  ),
  ADD CONSTRAINT "Membership_chronology_check" CHECK (
    "createdAt" <= "updatedAt"
    AND ("suspendedAt" IS NULL OR "suspendedAt" BETWEEN "createdAt" AND "updatedAt")
    AND ("revokedAt" IS NULL OR "revokedAt" BETWEEN "createdAt" AND "updatedAt")
  );

CREATE TABLE public."TenantRole" (
  "tenantId" UUID NOT NULL,
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "TenantRole_pkey" PRIMARY KEY ("tenantId", "id"),
  CONSTRAINT "TenantRole_tenantId_fkey" FOREIGN KEY ("tenantId")
    REFERENCES public."Tenant" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE public."MembershipRole" (
  "tenantId" UUID NOT NULL,
  "membershipId" UUID NOT NULL,
  "roleId" UUID NOT NULL,
  CONSTRAINT "MembershipRole_pkey" PRIMARY KEY ("tenantId", "membershipId", "roleId"),
  CONSTRAINT "MembershipRole_tenantId_membershipId_fkey" FOREIGN KEY ("tenantId", "membershipId")
    REFERENCES public."Membership" ("tenantId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "MembershipRole_tenantId_roleId_fkey" FOREIGN KEY ("tenantId", "roleId")
    REFERENCES public."TenantRole" ("tenantId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE public."Permission" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE public."RolePermission" (
  "tenantId" UUID NOT NULL,
  "roleId" UUID NOT NULL,
  "permissionId" UUID NOT NULL,
  CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("tenantId", "roleId", "permissionId"),
  CONSTRAINT "RolePermission_tenantId_roleId_fkey" FOREIGN KEY ("tenantId", "roleId")
    REFERENCES public."TenantRole" ("tenantId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId")
    REFERENCES public."Permission" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "Membership_tenantId_userId_key" ON public."Membership" ("tenantId", "userId");
CREATE INDEX "Membership_userId_status_idx" ON public."Membership" ("userId", "status");
CREATE UNIQUE INDEX "TenantRole_tenantId_code_key" ON public."TenantRole" ("tenantId", "code");
CREATE INDEX "MembershipRole_tenantId_roleId_idx" ON public."MembershipRole" ("tenantId", "roleId");
CREATE UNIQUE INDEX "Permission_code_key" ON public."Permission" ("code");
CREATE INDEX "RolePermission_permissionId_idx" ON public."RolePermission" ("permissionId");

-- No runtime grants or permissive policies until an authenticated resolver exists.
REVOKE ALL ON TABLE public."Tenant", public."Membership", public."TenantRole",
  public."MembershipRole", public."Permission", public."RolePermission"
  FROM PUBLIC, sicolonet_app;
ALTER TABLE public."Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."TenantRole" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."MembershipRole" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Permission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."RolePermission" ENABLE ROW LEVEL SECURITY;

COMMIT;
