\set ON_ERROR_STOP on
-- Include after the ownership transfer in the same disposable transaction.
DO $verify$
DECLARE
  principal record;
  locked record;
  update_columns text[];
BEGIN
  IF session_user <> 'postgres' OR current_user <> session_user
    OR current_database() <> 'sicolonet'
    OR current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$'
    OR current_setting('cluster_name') <> current_setting('sicolonet.expected_cluster') THEN
    RAISE EXCEPTION 'Unexpected M01-021 audit target';
  END IF;

  IF (SELECT count(*) FROM pg_roles WHERE rolname IN
    ('sicolonet_app','sicolonet_access','sicolonet_resolver','sicolonet_scope_reader')) <> 4 THEN
    RAISE EXCEPTION 'Missing M01-021 role';
  END IF;
  FOR principal IN SELECT * FROM pg_roles WHERE rolname IN
    ('sicolonet_app','sicolonet_access','sicolonet_resolver','sicolonet_scope_reader')
  LOOP
    IF principal.rolcanlogin <> (principal.rolname IN ('sicolonet_app','sicolonet_access'))
      OR principal.rolsuper OR principal.rolcreatedb OR principal.rolcreaterole
      OR principal.rolbypassrls OR principal.rolreplication
      OR has_database_privilege(principal.oid, current_database(), 'CREATE')
      OR has_schema_privilege(principal.oid, 'public', 'CREATE')
      OR EXISTS (SELECT FROM pg_roles r WHERE r.oid <> principal.oid
           AND pg_has_role(principal.oid, r.oid, 'MEMBER'))
      OR EXISTS (SELECT FROM pg_class WHERE relowner = principal.oid AND relkind IN ('r','p')) THEN
      RAISE EXCEPTION 'Unexpected role capability for %', principal.rolname;
    END IF;
  END LOOP;

  IF has_any_column_privilege('sicolonet_scope_reader','public."Session"','SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('sicolonet_scope_reader','public."User"','SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('sicolonet_scope_reader','public.m16_resource','SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('sicolonet_scope_reader','public.m16_scope','INSERT,UPDATE')
    OR has_table_privilege('sicolonet_scope_reader','public.m16_scope','DELETE,TRUNCATE')
    OR has_function_privilege('sicolonet_scope_reader','public.resolve_membership(text,uuid,text)','EXECUTE')
    OR has_function_privilege('sicolonet_resolver','public.m16_allowed(uuid,uuid,boolean)','EXECUTE') THEN
    RAISE EXCEPTION 'Overlapping internal privileges';
  END IF;

  IF NOT EXISTS (SELECT FROM pg_proc WHERE oid = 'public.resolve_membership(text,uuid,text)'::regprocedure
      AND prosecdef AND proowner = 'sicolonet_resolver'::regrole
      AND 'search_path=pg_catalog, pg_temp' = ANY(proconfig))
    OR NOT EXISTS (SELECT FROM pg_proc WHERE oid = 'public.m16_allowed(uuid,uuid,boolean)'::regprocedure
      AND prosecdef AND proowner = 'sicolonet_scope_reader'::regrole
      AND 'search_path=pg_catalog, pg_temp' = ANY(proconfig)) THEN
    RAISE EXCEPTION 'Unexpected security definer settings';
  END IF;

  FOR locked IN SELECT * FROM (VALUES
    ('Session','updatedAt'), ('User','updatedAt'), ('Membership','updatedAt'),
    ('MembershipRole','roleId'), ('TenantRole','name'),
    ('RolePermission','permissionId'), ('Permission','id')
  ) AS permitted(tbl, col)
  LOOP
    SELECT array_agg(attname::text) INTO update_columns FROM pg_attribute
      WHERE attrelid = format('public.%I', locked.tbl)::regclass AND attnum > 0 AND NOT attisdropped
        AND has_column_privilege('sicolonet_resolver', attrelid, attnum, 'UPDATE');
    IF update_columns IS DISTINCT FROM ARRAY[locked.col] THEN
      RAISE EXCEPTION 'Unexpected lock privileges for %', locked.tbl;
    END IF;
  END LOOP;
END $verify$;

SET LOCAL ROLE sicolonet_resolver;
DO $locks$
DECLARE
  target record;
BEGIN
  IF has_any_column_privilege('public.m16_resource', 'SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('public."Account"', 'SELECT,INSERT,UPDATE')
    OR has_column_privilege('public."Session"', 'id', 'SELECT')
    OR has_column_privilege('public."User"', 'email', 'SELECT')
    OR has_column_privilege('public.m16_scope', 'member', 'SELECT') THEN
    RAISE EXCEPTION 'Excess resolver privileges';
  END IF;
  FOR target IN SELECT * FROM (VALUES
    ('Membership','updatedAt','now()'), ('MembershipRole','roleId','"roleId"'),
    ('TenantRole','name','''probe'''), ('RolePermission','permissionId','"permissionId"'),
    ('Permission','id','id')
  ) AS attempts(tbl, col, expression)
  LOOP
    IF NOT row_security_active(format('public.%I', target.tbl)::regclass) THEN
      RAISE EXCEPTION 'Missing resolver RLS';
    END IF;
    BEGIN
      EXECUTE format('UPDATE public.%I SET %I = %s', target.tbl, target.col, target.expression);
      RAISE EXCEPTION 'Expected RLS to reject update of %', target.tbl;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
END $locks$;
RESET ROLE;
