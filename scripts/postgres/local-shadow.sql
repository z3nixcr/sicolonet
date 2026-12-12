\set ON_ERROR_STOP on
-- Run once as the local administrator, outside a transaction.
DO $check$
BEGIN
  IF current_database() <> 'sicolonet' THEN
    RAISE EXCEPTION 'Conéctate a la base local sicolonet';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_roles
      WHERE rolname IN ('sicolonet_app', 'sicolonet_migrator')
        AND rolcanlogin AND NOT (rolsuper OR rolcreatedb OR rolcreaterole
                                 OR rolbypassrls OR rolreplication)) <> 2 THEN
    RAISE EXCEPTION 'Comprueba las cuentas locales y sus privilegios';
  END IF;
END;
$check$;

-- CREATE fails on an existing name. Never reconfigure an existing database.
CREATE DATABASE sicolonet_shadow OWNER sicolonet_migrator
  TEMPLATE template0 ALLOW_CONNECTIONS false;

BEGIN;
REVOKE ALL ON DATABASE sicolonet_shadow FROM PUBLIC;
DO $check$
BEGIN
  IF has_database_privilege('sicolonet_app', 'sicolonet_shadow', 'CONNECT')
     OR NOT has_database_privilege('sicolonet_migrator', 'sicolonet_shadow', 'CONNECT') THEN
    RAISE EXCEPTION 'Revisa los permisos de conexión a la base auxiliar';
  END IF;
END;
$check$;
ALTER DATABASE sicolonet_shadow ALLOW_CONNECTIONS true;
COMMIT;
