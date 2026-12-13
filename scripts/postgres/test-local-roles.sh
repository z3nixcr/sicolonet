#!/usr/bin/env bash
# Solo para la instancia desechable del workflow.
set -euo pipefail
if [[ -n ${1:-} ]]; then
  # Run Prisma fixtures only in the disposable PostgreSQL workflow.
  [[ ${GITHUB_ACTIONS:-} == true && ${COMPOSE_PROJECT_NAME:-} == sicolonet-smoke ]]
  [[ $PGHOST == 127.0.0.1 && $PGDATABASE == sicolonet && $PGPORT == 55432 ]]
fi

app_password=$(openssl rand -hex 32)
migration_password=$(openssl rand -hex 32)
provision_roles() {
  printf '%s\n' "$app_password" "$app_password" "$migration_password" "$migration_password" |
    psql -Xw -f scripts/postgres/local-roles.sql
}

psql -Xw -v ON_ERROR_STOP=1 -c 'CREATE TABLE public.shared_probe (id integer);
  GRANT SELECT ON public.shared_probe TO PUBLIC;'
if result=$(provision_roles 2>&1); then
  echo "El alta permitió acceso a una tabla existente." >&2
  exit 1
fi
grep -Fq 'public.shared_probe' <<< "$result"
test "$(psql -XwAt -c "SELECT count(*) FROM pg_roles
  WHERE rolname IN ('sicolonet_app', 'sicolonet_migrator')")" = 0
test "$(psql -XwAt -c "SELECT has_table_privilege('public', 'public.shared_probe', 'SELECT')")" = t
psql -Xw -c 'REVOKE SELECT ON public.shared_probe FROM PUBLIC'
provision_roles

PGPASSWORD="$migration_password" psql -Xw -U sicolonet_migrator -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE public.role_probe (id integer PRIMARY KEY);
INSERT INTO public.role_probe VALUES (1), (2);
ALTER TABLE public.role_probe ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible ON public.role_probe FOR SELECT TO sicolonet_app USING (id = 1);
GRANT SELECT ON public.role_probe TO sicolonet_app;
SQL

if [[ -n ${1:-} ]]; then
  PGPASSWORD="$migration_password" psql -Xw -U sicolonet_migrator \
    -v ON_ERROR_STOP=1 -f "$1/tenant-isolation.sql"

  psql -Xw -f scripts/postgres/local-shadow.sql
  if result=$(psql -Xw -v VERBOSITY=sqlstate -f scripts/postgres/local-shadow.sql 2>&1); then
    echo "Se aceptó una base auxiliar preexistente." >&2
    exit 1
  fi
  grep -qw 42P04 <<< "$result"
fi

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

if [[ -n ${1:-} ]]; then
  test "$(psql -XwAt -c "SELECT has_database_privilege(current_user, 'sicolonet_shadow', 'CONNECT')")" = f
  if result=$(psql -Xw -d sicolonet_shadow -c 'SELECT 1' 2>&1); then
    echo "La aplicación consiguió acceder a la base auxiliar." >&2
    exit 1
  fi
  grep -Fq 'permission denied for database' <<< "$result"
  (
    unset PGUSER PGPASSWORD POSTGRES_PASSWORD

    DATABASE_URL="postgresql://sicolonet_app:$app_password@$PGHOST:$PGPORT/$PGDATABASE" \
      pnpm run db:check

    export MIGRATION_DATABASE_URL="postgresql://sicolonet_migrator:$migration_password@$PGHOST:$PGPORT/$PGDATABASE"
    pnpm run db:check:migrator

    # Replay a disposable migration twice and compare with the existing probe.
    export PRISMA_SHADOW_DATABASE=sicolonet_shadow
    mkdir -p "$1/migrations/0001_probe"
    printf '%s\n' 'provider = "postgresql"' > "$1/migrations/migration_lock.toml"
    cat > "$1/migrations/0001_probe/migration.sql" <<'SQL'
DO $check$
BEGIN
  IF current_database() <> 'sicolonet_shadow' OR current_user <> 'sicolonet_migrator' THEN
    RAISE EXCEPTION 'Destino o cuenta inesperados para la prueba';
  END IF;
END;
$check$;
CREATE TABLE public.role_probe (id integer PRIMARY KEY);
SQL
    for attempt in 1 2; do
      echo "Verificación de la base auxiliar $attempt/2"
      pnpm exec prisma migrate diff \
        --from-migrations "$1/migrations" --to-schema "$1/schema.prisma" --exit-code
    done
  )

  cd "$1"

  node --import tsx check.mjs

  PGUSER=sicolonet_migrator PGPASSWORD="$migration_password" \
    node --import tsx check.mjs
fi
