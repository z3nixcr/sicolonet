-- Disposable CI database only. The migrator owns the tables, the app exercises RLS.
BEGIN;

CREATE TABLE public.tenant_student_probe (
  tenant_id integer NOT NULL,
  code text NOT NULL,
  label text NOT NULL,
  PRIMARY KEY (tenant_id, code)
);

CREATE TABLE public.tenant_enrollment_probe (
  tenant_id integer NOT NULL,
  student_code text NOT NULL,
  PRIMARY KEY (tenant_id, student_code),
  CONSTRAINT enrollment_student_fk FOREIGN KEY (tenant_id, student_code)
    REFERENCES public.tenant_student_probe (tenant_id, code)
);

INSERT INTO public.tenant_student_probe VALUES
  (101, 'EST-001', 'Alumno A'),
  (202, 'EST-001', 'Alumno B'),
  (202, 'SOLO-B', 'Exclusivo B');

ALTER TABLE public.tenant_student_probe ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_enrollment_probe ENABLE ROW LEVEL SECURITY;

-- Compare the integer key as text so a missing, empty or malformed setting cannot match.
CREATE POLICY student_scope ON public.tenant_student_probe TO sicolonet_app
  USING (tenant_id::text = NULLIF(current_setting('sicolonet.tenant_id', true), ''))
  WITH CHECK (tenant_id::text = NULLIF(current_setting('sicolonet.tenant_id', true), ''));

CREATE POLICY enrollment_scope ON public.tenant_enrollment_probe TO sicolonet_app
  USING (tenant_id::text = NULLIF(current_setting('sicolonet.tenant_id', true), ''))
  WITH CHECK (tenant_id::text = NULLIF(current_setting('sicolonet.tenant_id', true), ''));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_student_probe TO sicolonet_app;
GRANT SELECT, INSERT ON public.tenant_enrollment_probe TO sicolonet_app;
COMMIT;
