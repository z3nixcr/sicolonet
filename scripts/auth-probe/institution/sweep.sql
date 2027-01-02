\set ON_ERROR_STOP on
-- run.sh only, in one transaction. Neither runtime role can start a sweep.
SET LOCAL search_path = pg_catalog, pg_temp;
SELECT set_config('sicolonet.expected_cluster', :'cluster_tag', true);
DO $guard$
BEGIN
  IF current_database() <> 'sicolonet' OR session_user <> 'postgres' OR current_user <> session_user
     OR current_setting('cluster_name') !~ '^m01004_[0-9a-f]{16}$'
     OR current_setting('cluster_name') <> current_setting('sicolonet.expected_cluster')
     OR NOT EXISTS (SELECT FROM pg_class WHERE oid = 'public.m16_scope'::regclass
                    AND relowner = 'sicolonet_migrator'::regrole) THEN
    RAISE EXCEPTION 'Unexpected M01-022 target';
  END IF;
END $guard$;

-- Unrelated canary, never an audit implementation.
CREATE TABLE public.m22_audit_fixture (marker text PRIMARY KEY);
INSERT INTO public.m22_audit_fixture VALUES ('preserved');
GRANT SELECT ON public.m22_audit_fixture TO sicolonet_migrator;

CREATE ROLE sicolonet_sweeper NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE ROLE sicolonet_maintenance LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
GRANT CONNECT ON DATABASE sicolonet TO sicolonet_maintenance;
GRANT USAGE ON SCHEMA public TO sicolonet_sweeper, sicolonet_maintenance;
GRANT SELECT (tx), DELETE ON public.m16_scope TO sicolonet_sweeper;

-- Single worker. Its separate snapshot excludes grants still in progress.
CREATE FUNCTION public.m22_sweep() RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $sweep$
DECLARE
  removed integer;
BEGIN
  IF session_user <> 'sicolonet_maintenance' THEN
    RAISE insufficient_privilege;
  END IF;
  DELETE FROM public.m16_scope
  WHERE tx IN (SELECT tx FROM public.m16_scope ORDER BY tx LIMIT 8);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END $sweep$;
ALTER FUNCTION public.m22_sweep() OWNER TO sicolonet_sweeper;
REVOKE ALL ON FUNCTION public.m22_sweep() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.m22_sweep() TO sicolonet_maintenance;

DO $check$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM pg_roles WHERE rolname IN ('sicolonet_sweeper','sicolonet_maintenance')
  LOOP
    IF r.rolcanlogin <> (r.rolname = 'sicolonet_maintenance')
       OR r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication
       OR has_schema_privilege(r.oid,'public','CREATE')
       OR has_function_privilege(r.oid,'public.resolve_membership(text,uuid,text)','EXECUTE')
       OR EXISTS (SELECT FROM pg_auth_members WHERE roleid = r.oid OR member = r.oid)
       OR EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace
          AND relkind IN ('r','p') AND (r.rolname <> 'sicolonet_sweeper' OR relname <> 'm16_scope')
          AND (has_any_column_privilege(r.oid,oid,'SELECT,INSERT,UPDATE,REFERENCES')
               OR has_table_privilege(r.oid,oid,'DELETE,TRUNCATE,TRIGGER,MAINTAIN'))) THEN
      RAISE EXCEPTION 'Unexpected maintenance privilege';
    END IF;
  END LOOP;
  IF has_function_privilege('sicolonet_app','public.m22_sweep()','EXECUTE')
     OR has_function_privilege('sicolonet_access','public.m22_sweep()','EXECUTE')
     OR has_column_privilege('sicolonet_scope_reader','public.m16_scope','actor','SELECT')
     OR has_column_privilege('sicolonet_resolver','public.m16_scope','principal','INSERT')
     OR has_table_privilege('sicolonet_sweeper','public.m16_scope','TRUNCATE')
     OR has_any_column_privilege('sicolonet_sweeper','public.m16_scope','INSERT,UPDATE')
     OR EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'public.m16_scope'::regclass
       AND attnum > 0 AND NOT attisdropped AND attname <> 'tx'
       AND has_column_privilege('sicolonet_sweeper',attrelid,attnum,'SELECT')) THEN
    RAISE EXCEPTION 'Unexpected scope privilege';
  END IF;
END $check$;
