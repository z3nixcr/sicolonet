GRANT SELECT, INSERT, UPDATE, DELETE ON
  public."User", public."Account", public."Session", public."Verification"
  TO sicolonet_app;

-- nextval survives rollback. Count only attempts that reached the password
-- write after consuming the link and revoking the user's sessions.
CREATE SEQUENCE public.reset_attempt;
GRANT USAGE, SELECT ON SEQUENCE public.reset_attempt TO sicolonet_app;

CREATE FUNCTION public.probe_reset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT FROM public."Session" WHERE "userId" = NEW."userId")
     OR EXISTS (
       SELECT FROM public."Verification"
       WHERE value = NEW."userId" AND "expiresAt" > CURRENT_TIMESTAMP
     ) THEN
    RAISE EXCEPTION 'Unexpected state before reset';
  END IF;

  IF nextval('public.reset_attempt') = 1 THEN
    RAISE EXCEPTION 'M01-004 simulated failure';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER fail_first_reset AFTER UPDATE OF password ON public."Account"
FOR EACH ROW WHEN (OLD.password IS DISTINCT FROM NEW.password)
EXECUTE FUNCTION public.probe_reset();
