\set ON_ERROR_STOP on
-- Only run.sh supplies the tag, on the disposable container, with psql -1.
SET LOCAL search_path = pg_catalog, pg_temp;
SELECT set_config('sicolonet.expected_cluster', :'cluster_tag', true);
DO $guard$
BEGIN
  IF current_user <> 'postgres' OR session_user <> current_user
     OR current_database() <> 'sicolonet'
     OR current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$'
     OR current_setting('cluster_name') <> current_setting('sicolonet.expected_cluster')
     OR NOT EXISTS (SELECT FROM pg_proc
        WHERE oid = 'public.resolve_membership(text,uuid,text)'::regprocedure
          AND proowner = 'sicolonet_migrator'::regrole AND prosecdef) THEN
    RAISE EXCEPTION 'Unexpected M01-021 target';
  END IF;
END $guard$;

CREATE ROLE sicolonet_resolver NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE ROLE sicolonet_scope_reader NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO sicolonet_resolver, sicolonet_scope_reader;

-- FOR SHARE needs UPDATE on at least one column of each locked relation.
GRANT SELECT (token, "userId", "expiresAt"), UPDATE ("updatedAt")
  ON public."Session" TO sicolonet_resolver;
GRANT SELECT (id, "emailVerified"), UPDATE ("updatedAt")
  ON public."User" TO sicolonet_resolver;
GRANT SELECT ("tenantId", id, "userId", status), UPDATE ("updatedAt")
  ON public."Membership" TO sicolonet_resolver;
GRANT SELECT ("tenantId", "membershipId", "roleId"), UPDATE ("roleId")
  ON public."MembershipRole" TO sicolonet_resolver;
GRANT SELECT ("tenantId", id, "isActive"), UPDATE (name)
  ON public."TenantRole" TO sicolonet_resolver;
GRANT SELECT ("tenantId", "roleId", "permissionId"), UPDATE ("permissionId")
  ON public."RolePermission" TO sicolonet_resolver;
GRANT SELECT (id, code), UPDATE (id)
  ON public."Permission" TO sicolonet_resolver;

DO $policies$
DECLARE
  relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['Membership','MembershipRole','TenantRole','RolePermission','Permission']
  LOOP
    EXECUTE format('CREATE POLICY resolver_read ON public.%I FOR SELECT
      TO sicolonet_resolver USING (true)', relation);
    EXECUTE format('CREATE POLICY resolver_lock ON public.%I FOR UPDATE
      TO sicolonet_resolver USING (true) WITH CHECK (false)', relation);
  END LOOP;
END $policies$;

-- INSERT ... ON CONFLICT (tx) reads the conflict key. The RLS predicate
-- lives in a different function which can only inspect the synthetic scope.
GRANT INSERT (tx, actor, tenant, member, operation), SELECT (tx) ON public.m16_scope TO sicolonet_resolver;
GRANT SELECT (tx, principal, tenant, member, operation) ON public.m16_scope TO sicolonet_scope_reader;

ALTER FUNCTION public.resolve_membership(text, uuid, text) OWNER TO sicolonet_resolver;
ALTER FUNCTION public.m16_allowed(uuid, uuid, boolean) OWNER TO sicolonet_scope_reader;
REVOKE ALL ON FUNCTION public.resolve_membership(text, uuid, text),
  public.m16_allowed(uuid, uuid, boolean) FROM PUBLIC, sicolonet_app;
GRANT EXECUTE ON FUNCTION public.resolve_membership(text, uuid, text),
  public.m16_allowed(uuid, uuid, boolean) TO sicolonet_access;
-- Existing synthetic note only. No grant on real school data.
GRANT SELECT, UPDATE (note) ON public.m16_resource TO sicolonet_access;
