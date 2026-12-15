-- Run as the application, after all fixtures, in the empty disposable database.
BEGIN;
DO $check$
DECLARE
  bad_email text;
  updated text[];
BEGIN
  IF current_user <> 'sicolonet_app'
     OR has_database_privilege('sicolonet_shadow', 'CONNECT')
     OR has_any_column_privilege('public._prisma_migrations', 'SELECT,INSERT,UPDATE,REFERENCES')
     OR has_table_privilege('public._prisma_migrations', 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
     OR has_table_privilege('public."User"', 'DELETE')
     OR has_table_privilege('public."Account"', 'DELETE')
     OR EXISTS (
       SELECT FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename IN ('User', 'Session', 'Account', 'Verification')
         AND has_table_privilege(format('%I.%I', schemaname, tablename),
                                 'TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')
     ) THEN
    RAISE EXCEPTION 'Unexpected application access';
  END IF;

  SELECT array_agg(entry ORDER BY entry COLLATE "C") INTO updated
  FROM (
    SELECT table_name || '.' || column_name AS entry
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('User', 'Account', 'Session', 'Verification')
      AND has_column_privilege(format('%I.%I', table_schema, table_name), column_name, 'UPDATE')
  ) AS writable;
  IF updated IS DISTINCT FROM ARRAY[
    'Account.password', 'Account.updatedAt', 'Session.expiresAt',
    'Session.updatedAt', 'User.emailVerified', 'User.updatedAt'
  ] THEN
    RAISE EXCEPTION 'Unexpected UPDATE grants';
  END IF;

  FOREACH bad_email IN ARRAY ARRAY[
    '', 'A@example.test', ' a@example.test', E'a@example.test\t', U&'\00A0a@example.test'
  ] LOOP
    BEGIN
      INSERT INTO public."User" (id, name, email, "updatedAt")
        VALUES ('invalid', 'Test', bad_email, now());
      RAISE EXCEPTION 'Accepted an unnormalized email';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END LOOP;

  INSERT INTO public."User" (id, name, email, "updatedAt")
    VALUES ('cascade-probe', 'Test', 'a@example.test', now());
  BEGIN
    INSERT INTO public."User" (id, name, email, "updatedAt")
      VALUES ('duplicate', 'Test', 'a@example.test', now());
    RAISE EXCEPTION 'Accepted a duplicate email';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  INSERT INTO public."Account" (id, "accountId", "providerId", "userId", "updatedAt")
    VALUES ('a', 'cascade-probe', 'credential', 'cascade-probe', now());
  BEGIN
    INSERT INTO public."Account" (id, "accountId", "providerId", "userId", "updatedAt")
      VALUES ('b', 'cascade-probe', 'credential', 'cascade-probe', now());
    RAISE EXCEPTION 'Accepted duplicate credentials';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  INSERT INTO public."Session" (id, token, "expiresAt", "userId", "updatedAt")
    VALUES ('s', 'synthetic', now(), 'cascade-probe', now());
  BEGIN
    INSERT INTO public."Session" (id, token, "expiresAt", "userId", "updatedAt")
      VALUES ('other', 'synthetic', now(), 'cascade-probe', now());
    RAISE EXCEPTION 'Accepted a duplicate session token';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO public."Verification" (id, identifier, value, "expiresAt", "updatedAt")
    VALUES ('independent-probe', 'test', 'cascade-probe', now(), now());
END $check$;
COMMIT;
