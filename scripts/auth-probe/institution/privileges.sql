-- Inspect the installed migration before adding any test-only grants or functions.
BEGIN;
DO $verify$
DECLARE
  name text;
  relation regclass;
BEGIN
  IF current_user <> 'sicolonet_app' OR session_user <> current_user
     OR current_database() <> 'sicolonet'
     OR current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$' THEN
    RAISE EXCEPTION 'Unexpected access test target';
  END IF;
  PERFORM set_config('sicolonet.tenant_id', '00000000-0000-4000-8000-00000000000a', true);
  FOREACH name IN ARRAY ARRAY['Tenant','Membership','TenantRole','MembershipRole','Permission','RolePermission']
  LOOP
    relation := format('public.%I', name)::regclass;
    IF NOT row_security_active(relation)
       OR NOT EXISTS (SELECT FROM pg_class WHERE oid = relation
                      AND relowner = 'sicolonet_migrator'::regrole)
       OR EXISTS (SELECT FROM pg_policy WHERE polrelid = relation)
       OR has_any_column_privilege(relation, 'SELECT,INSERT,UPDATE,REFERENCES')
       OR has_table_privilege(relation, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN') THEN
      RAISE EXCEPTION 'Unexpected ownership, policy or privileges on %', name;
    END IF;
    BEGIN
      EXECUTE format('SELECT * FROM public.%I LIMIT 1', name);
      RAISE EXCEPTION 'Direct read allowed on %', name;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  IF EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace
             AND left(relname, 4) = 'm16_')
     OR EXISTS (SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace
                AND left(proname, 4) = 'm16_') THEN
    RAISE EXCEPTION 'Probe objects in migration';
  END IF;
END;
$verify$;
ROLLBACK;
