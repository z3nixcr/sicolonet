-- Disposable experiment only. run.sh installs this as the migrator in one transaction.
DO $guard$
BEGIN
  IF current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$'
     OR current_database() <> 'sicolonet' OR current_user <> 'sicolonet_migrator' THEN
    RAISE EXCEPTION 'Unexpected institutional probe target';
  END IF;
END $guard$;

-- Synthetic, opaque server credentials. Never accept an actor ID from the selector.
CREATE TABLE public.m16_session (
  ticket uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor text NOT NULL UNIQUE REFERENCES public."User"(id)
);

CREATE TABLE public.m16_scope (
  tx xid8 PRIMARY KEY,
  principal name NOT NULL DEFAULT session_user,
  actor text NOT NULL,
  tenant uuid NOT NULL,
  member uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('resource.read', 'resource.write')),
  FOREIGN KEY (tenant, member) REFERENCES public."Membership" ("tenantId", id)
);

CREATE TABLE public.m16_resource (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant uuid NOT NULL,
  assigned uuid NOT NULL,
  note text NOT NULL,
  FOREIGN KEY (tenant, assigned) REFERENCES public."Membership" ("tenantId", id)
);

CREATE FUNCTION public.m16_resolve(uuid, uuid)
RETURNS TABLE (actor text, tenant uuid, member uuid, role_code text, permission text)
LANGUAGE sql STABLE STRICT SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT s.actor, m."tenantId", m.id, r.code, p.code
  FROM public.m16_session s
  JOIN public."Membership" m ON m."userId" = s.actor
  LEFT JOIN (
    public."MembershipRole" mr
    JOIN public."TenantRole" r
      ON (r."tenantId", r.id) = (mr."tenantId", mr."roleId") AND r."isActive"
  ) ON (mr."tenantId", mr."membershipId") = (m."tenantId", m.id)
  LEFT JOIN public."RolePermission" rp
    ON (rp."tenantId", rp."roleId") = (r."tenantId", r.id)
  LEFT JOIN public."Permission" p ON p.id = rp."permissionId"
  WHERE s.ticket = $1 AND m."tenantId" = $2 AND m.status = 'ACTIVE'
$$;

-- Recheck grants in the database, including when called outside the TS helper.
-- One grant per transaction. A committed row cannot authorize another transaction.
CREATE FUNCTION public.m16_open(uuid, uuid, text) RETURNS boolean
LANGUAGE plpgsql VOLATILE STRICT SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  -- Serialize against membership changes. Re-evaluate grants after any lock wait.
  PERFORM 1 FROM public.m16_session s
  JOIN public."Membership" m ON m."userId" = s.actor
  WHERE s.ticket = $1 AND m."tenantId" = $2 AND m.status = 'ACTIVE'
  FOR SHARE OF m;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.m16_scope (tx, actor, tenant, member, operation)
  SELECT pg_current_xact_id(), g.actor, g.tenant, g.member, $3
  FROM public.m16_resolve($1, $2) g
  WHERE $3 IN ('resource.read', 'resource.write')
  GROUP BY g.actor, g.tenant, g.member
  HAVING bool_or(g.permission = 'resource.read') AND bool_or(g.permission = $3)
  ON CONFLICT (tx) DO NOTHING;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.m16_allowed(uuid, uuid, boolean) RETURNS boolean
LANGUAGE sql STABLE STRICT SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT FROM public.m16_scope s
    WHERE s.tx = pg_current_xact_id_if_assigned() AND s.principal = session_user
      AND s.tenant = $1 AND s.member = $2
      AND s.tenant::text = current_setting('sicolonet.tenant_id', true)
      AND (s.operation = 'resource.write' OR (NOT $3 AND s.operation = 'resource.read'))
  )
$$;

REVOKE ALL ON FUNCTION public.m16_resolve(uuid, uuid), public.m16_open(uuid, uuid, text),
  public.m16_allowed(uuid, uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.m16_resolve(uuid, uuid), public.m16_open(uuid, uuid, text),
  public.m16_allowed(uuid, uuid, boolean) TO sicolonet_app;

ALTER TABLE public.m16_resource ENABLE ROW LEVEL SECURITY;
CREATE POLICY m16_read ON public.m16_resource FOR SELECT TO sicolonet_app
  USING (public.m16_allowed(tenant, assigned, false));
CREATE POLICY m16_write ON public.m16_resource FOR UPDATE TO sicolonet_app
  USING (public.m16_allowed(tenant, assigned, true))
  WITH CHECK (public.m16_allowed(tenant, assigned, true));

-- The tenant column is deliberately writable to exercise WITH CHECK.
GRANT SELECT, UPDATE (tenant, note) ON public.m16_resource TO sicolonet_app;
