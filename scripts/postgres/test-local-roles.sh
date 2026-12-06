#!/usr/bin/env bash
# Solo para la instancia desechable del workflow.
set -euo pipefail
app_password=$(openssl rand -hex 32)
migration_password=$(openssl rand -hex 32)
printf '%s\n' "$app_password" "$app_password" "$migration_password" "$migration_password" |
  psql -Xw -f scripts/postgres/local-roles.sql

PGPASSWORD="$migration_password" psql -Xw -U sicolonet_migrator -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE public.role_probe (id integer PRIMARY KEY);
INSERT INTO public.role_probe VALUES (1), (2);
ALTER TABLE public.role_probe ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible ON public.role_probe FOR SELECT TO sicolonet_app USING (id = 1);
GRANT SELECT ON public.role_probe TO sicolonet_app;
SQL

export PGPASSWORD="$app_password" PGUSER=sicolonet_app
test "$(psql -XwAt -c 'SELECT id FROM public.role_probe')" = 1
test "$(psql -XwAt -c "SELECT count(*) FROM pg_roles
  WHERE rolname IN ('sicolonet_app', 'sicolonet_migrator')
    AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)")" = 0

expect_denied() {
  local result
  if result=$(psql -Xw -v VERBOSITY=sqlstate -c "$1" 2>&1); then
    echo "Permiso inesperado para $PGUSER: $1" >&2
    return 1
  fi
  grep -qw 42501 <<< "$result"
}

expect_denied 'CREATE TABLE public.forbidden_probe (id integer)'
expect_denied 'ALTER TABLE public.role_probe DISABLE ROW LEVEL SECURITY'
expect_denied 'SET ROLE sicolonet_migrator'
expect_denied 'INSERT INTO public.role_probe VALUES (3)'
