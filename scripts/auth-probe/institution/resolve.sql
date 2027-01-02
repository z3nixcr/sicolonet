-- Installed only by run.sh, after the M01-016 fixtures. Never a Prisma migration.
DO $guard$
BEGIN
  IF current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$'
     OR current_database() <> 'sicolonet' OR current_user <> 'sicolonet_migrator' THEN
    RAISE EXCEPTION 'Unexpected membership probe target';
  END IF;
END $guard$;

CREATE FUNCTION public.resolve_membership(proof text, center uuid, required_code text)
RETURNS TABLE (actor text, tenant uuid, member uuid, roles text[])
LANGUAGE plpgsql VOLATILE STRICT SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $resolve$
DECLARE
  expiry timestamp;
  permitted boolean;
  readable boolean;
BEGIN
  -- The access login cannot enumerate, issue or change session credentials.
  IF session_user <> 'sicolonet_access' OR proof = '' THEN RETURN; END IF;
  SELECT s."userId", m."tenantId", m.id, s."expiresAt"
    INTO actor, tenant, member, expiry
  FROM public."Session" s
  JOIN public."User" u ON u.id = s."userId" AND u."emailVerified"
  JOIN public."Membership" m ON m."userId" = u.id AND m."tenantId" = center
  WHERE s.token = proof AND m.status = 'ACTIVE'
    AND s."expiresAt" > (clock_timestamp() AT TIME ZONE 'UTC')
  FOR SHARE OF s, u, m;
  IF NOT FOUND THEN RETURN; END IF;

  -- Keep decisive rows stable until the operation finishes, including after a lock wait.
  WITH assigned AS MATERIALIZED (
    SELECT r.id
    FROM public."MembershipRole" mr
    JOIN public."TenantRole" r
      ON (r."tenantId", r.id) = (mr."tenantId", mr."roleId")
    WHERE mr."tenantId" = center AND mr."membershipId" = member AND r."isActive"
    ORDER BY r.id FOR SHARE OF mr, r
  ), grants AS MATERIALIZED (
    SELECT p.code
    FROM assigned a
    JOIN public."RolePermission" rp ON rp."tenantId" = center AND rp."roleId" = a.id
    JOIN public."Permission" p ON p.id = rp."permissionId"
    WHERE p.code IN (required_code, 'resource.read')
    ORDER BY rp."roleId", p.id FOR SHARE OF rp, p
  )
  SELECT ARRAY(SELECT id::text FROM assigned ORDER BY id),
         EXISTS (SELECT FROM grants WHERE code = required_code),
         EXISTS (SELECT FROM grants WHERE code = 'resource.read')
    INTO roles, permitted, readable;
  IF NOT permitted OR expiry <= (clock_timestamp() AT TIME ZONE 'UTC') THEN RETURN; END IF;

  -- Disposable resource policy only. A write also needs read permission in this probe.
  IF NOT readable OR required_code NOT IN ('resource.read','resource.write') THEN RETURN; END IF;
  -- A second grant aborts the transaction. The adapter also guards savepoint rollback.
  INSERT INTO public.m16_scope (tx, actor, tenant, member, operation)
    VALUES (pg_current_xact_id(), actor, center, member, required_code)
    ON CONFLICT (tx) DO NOTHING;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Scope already opened' USING ERRCODE = 'P2201';
  END IF;
  RETURN NEXT;
END $resolve$;

REVOKE ALL ON FUNCTION public.resolve_membership(text, uuid, text) FROM PUBLIC, sicolonet_app;
-- The operator grants execution only after separating the function owners.
REVOKE ALL ON FUNCTION public.m16_open(uuid, uuid, text), public.m16_resolve(uuid, uuid),
  public.m16_allowed(uuid, uuid, boolean) FROM sicolonet_app;
REVOKE ALL ON public.m16_resource FROM sicolonet_app;
ALTER POLICY m16_read ON public.m16_resource TO sicolonet_access;
ALTER POLICY m16_write ON public.m16_resource TO sicolonet_access;

-- Re-establish the initial assignments after the M01-016 revocation scenarios.
INSERT INTO public."MembershipRole" ("tenantId", "membershipId", "roleId")
SELECT m."tenantId", m.id, r.id FROM public."Membership" m
JOIN public."TenantRole" r ON r."tenantId" = m."tenantId"
WHERE m."userId" = 'm16-staff' AND m."tenantId" = '00000000-0000-4000-8000-00000000000a'
  AND r.code = 'writer';
