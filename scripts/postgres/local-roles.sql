\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = pg_catalog;
SET LOCAL password_encryption = 'scram-sha-256';

DO $$
BEGIN
  IF current_database() <> 'sicolonet' THEN
    RAISE EXCEPTION 'Ejecuta el alta en la base local sicolonet';
  END IF;
END $$;

-- Si alguno ya existe, abortar sin modificar cuentas ni credenciales.
CREATE ROLE sicolonet_app LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE sicolonet_migrator LOGIN NOSUPERUSER NOBYPASSRLS;

GRANT CONNECT ON DATABASE sicolonet TO sicolonet_app, sicolonet_migrator;
GRANT USAGE ON SCHEMA public TO sicolonet_app;
GRANT USAGE, CREATE ON SCHEMA public TO sicolonet_migrator;
ALTER DEFAULT PRIVILEGES FOR ROLE sicolonet_migrator
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

DO $$
BEGIN
  IF has_database_privilege('sicolonet_app', 'sicolonet', 'CREATE')
     OR EXISTS (
       SELECT FROM pg_namespace
       WHERE nspname !~ '^pg_(toast_)?temp_'
         AND has_schema_privilege('sicolonet_app', oid, 'CREATE')
     ) THEN
    RAISE EXCEPTION 'Revisa los permisos CREATE de PUBLIC antes de continuar';
  END IF;
END $$;

\password sicolonet_app
\password sicolonet_migrator

DO $$
DECLARE
  exposed_object text;
BEGIN
  IF EXISTS (
    SELECT FROM pg_authid
    WHERE rolname IN ('sicolonet_app', 'sicolonet_migrator') AND rolpassword IS NULL
  ) THEN
    RAISE EXCEPTION 'Ambos roles requieren una contraseña';
  END IF;

  SELECT format('%I.%I', n.nspname, c.relname) INTO exposed_object
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
    AND CASE
      WHEN c.relkind = 'S' THEN
        has_sequence_privilege('sicolonet_app', c.oid, 'USAGE, SELECT, UPDATE')
      WHEN c.relkind IN ('r', 'p', 'v', 'm', 'f') THEN
        has_any_column_privilege('sicolonet_app', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')
        OR has_table_privilege('sicolonet_app', c.oid, 'DELETE, TRUNCATE, TRIGGER, MAINTAIN')
      ELSE false
    END
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'sicolonet_app ya tendría permisos sobre %. Revisa los permisos de PUBLIC.', exposed_object;
  END IF;
END $$;
COMMIT;
