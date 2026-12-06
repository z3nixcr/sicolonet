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
BEGIN
  IF EXISTS (
    SELECT FROM pg_authid
    WHERE rolname IN ('sicolonet_app', 'sicolonet_migrator') AND rolpassword IS NULL
  ) THEN
    RAISE EXCEPTION 'Ambos roles requieren una contraseña';
  END IF;
END $$;
COMMIT;
