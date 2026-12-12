DO $check$
BEGIN
  IF current_user <> 'sicolonet_migrator' THEN
    RAISE EXCEPTION 'Unexpected migration role';
  END IF;

  IF current_database() <> 'sicolonet' THEN
    RAISE EXCEPTION 'Unexpected database';
  END IF;

  IF NOT has_schema_privilege('public', 'CREATE') THEN
    RAISE EXCEPTION 'Missing CREATE privilege';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = current_user
      AND (
        rolsuper
        OR rolbypassrls
        OR rolcreaterole
        OR rolcreatedb
        OR rolreplication
      )
  ) THEN
    RAISE EXCEPTION 'Excessive migration privileges';
  END IF;
END;
$check$;