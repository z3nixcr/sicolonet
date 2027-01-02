#!/usr/bin/env bash
set +x
set -euo pipefail

# Run from the repository root. Read only the committed snapshot.
work=$(mktemp -d /tmp/sicolonet-auth.XXXXXXXX)
container=
reference=

remove_probe() {
  local id=$container
  # docker run can be interrupted after creation but before printing the ID.
  if [[ ! $id =~ ^[0-9a-f]{64}$ ]]; then
    id=$(docker ps -aq --no-trunc --filter "label=$label") || return 1
  fi
  # Never remove by name or act on an empty, partial or ambiguous result.
  [[ $id =~ ^[0-9a-f]{64}$ ]] || return 1
  printf 'id=%s\n' "$id" >> "$reference" || printf 'M01-004: container %s\n' "$id" >&2
  docker rm -f "$id" >/dev/null
}

cleanup() {
  local status=$?
  trap '' HUP INT TERM
  if [[ -n "$reference" ]]; then
    if remove_probe; then
      rm -f -- "$reference"
    else
      printf 'M01-004: removal unconfirmed for %s. See %s or run docker ps -a --no-trunc --filter label=%s\n' \
        "$tag" "$reference" "$label" >&2
      if (( status == 0 )); then status=1; fi
    fi
  fi
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
unset BETTER_AUTH_URL BETTER_AUTH_SECRETS BETTER_AUTH_TRUSTED_ORIGINS
unset M22_MAINTENANCE DATABASE_URL ACCESS_DATABASE_URL RETIRED_PASSWORD MIGRATION_DATABASE_URL PRISMA_SHADOW_DATABASE BETTER_AUTH_SECRET \
  SICOLONET_AUTH_PROBE POSTGRES_PASSWORD PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE
export NEXT_TELEMETRY_DISABLED=1

git archive HEAD -- app public src/lib/db src/lib/auth src/modules/identity prisma/schema.prisma prisma/migrations prisma.config.ts \
  next.config.ts tsconfig.json eslint.config.mjs package.json pnpm-lock.yaml \
  pnpm-workspace.yaml scripts/postgres/local-roles.sql scripts/postgres/local-shadow.sql scripts/auth-probe |
  tar -x -C "$work"
cd "$work"
fixtures=scripts/auth-probe
route='app/api/auth/[...all]'
[[ ! -e "$route/route.ts" && ! -e probe-auth.ts ]]
mkdir -p "$route"
mv "$fixtures/route.ts.in" "$route/route.ts"
mv "$fixtures/probe-auth.ts.in" probe-auth.ts
mv "$fixtures/check.mjs" check.mjs

node --version
pnpm --version
printf '\nstrictPeerDependencies: true\nminimumReleaseAgeStrict: true\n' >> pnpm-workspace.yaml
cp pnpm-workspace.yaml expected-policy.yaml
pnpm install --frozen-lockfile
cmp expected-policy.yaml pnpm-workspace.yaml
pnpm run db:validate
pnpm run typecheck
pnpm run test:identity
node --conditions=react-server --import tsx --test "$fixtures/config.test.mjs" "$fixtures/mail.test.mjs" "$fixtures/recovery.test.mjs" \
  "$fixtures/institution/workspace.test.ts" "$fixtures/institution/scope.test.ts"
pnpm run lint
pnpm run build

# Generate and check an isolated client from the versioned schema before opening a database.
institution="$fixtures/institution"
node --import tsx "$institution/prepare.ts"

tag=m01004_$(openssl rand -hex 8)
admin=$(openssl rand -hex 32)
app=$(openssl rand -hex 32)
migrator=$(openssl rand -hex 32)
# Keep a non-secret recovery reference outside the disposable checkout.
label=org.sicolonet.auth-probe=$(openssl rand -hex 16)
reference=$(mktemp /tmp/sicolonet-auth-container.XXXXXXXX)
printf 'name=%s\nlabel=%s\n' "$tag" "$label" > "$reference"
printf 'M01-004: %s (%s), reference %s\n' "$tag" "$label" "$reference"
container=$(POSTGRES_PASSWORD="$admin" docker run --rm -d --name "$tag" --label "$label" \
  --tmpfs /var/lib/postgresql/data -p 127.0.0.1::5432 \
  -e POSTGRES_DB=sicolonet -e POSTGRES_PASSWORD postgres:17.12-bookworm \
  -c "cluster_name=$tag")
[[ $container =~ ^[0-9a-f]{64}$ ]]
addr=$(docker port "$container" 5432/tcp)
[[ $addr =~ ^127\.0\.0\.1:[0-9]+$ && $addr != 127.0.0.1:5432 ]]
for i in {1..60}; do
  if docker exec "$container" pg_isready -qh 127.0.0.1 -U postgres -d sicolonet; then
    break
  fi
  if [[ $i == 60 ]]; then echo "PostgreSQL timeout" >&2; exit 1; fi
  sleep 1
done

# Provision exclusively through the freshly created container ID.
probe_psql() {
  docker exec -i -e PGPASSWORD "$container" psql -Xw -h 127.0.0.1 \
    -d sicolonet -v ON_ERROR_STOP=1 "$@"
}
docker cp scripts/postgres/local-roles.sql "$container:/tmp/roles.sql"
printf '%s\n' "$app" "$app" "$migrator" "$migrator" |
  PGPASSWORD="$admin" probe_psql -U postgres -f /tmp/roles.sql
PGPASSWORD="$admin" probe_psql -U postgres -f - < scripts/postgres/local-shadow.sql

# Scope migration credentials to the CLI and check the versioned history.
migrate() {
  MIGRATION_DATABASE_URL="postgresql://sicolonet_migrator:$migrator@$addr/sicolonet" \
    PRISMA_SHADOW_DATABASE=sicolonet_shadow \
    node node_modules/prisma/build/index.js migrate "$@" --config prisma.config.ts
}
migration_history() {
  PGPASSWORD="$migrator" probe_psql -U sicolonet_migrator -Atc \
    'SELECT id, migration_name, checksum, finished_at IS NOT NULL, rolled_back_at IS NULL
     FROM public._prisma_migrations ORDER BY migration_name, id'
}

institution_db() {
  PGPASSWORD="$migrator" probe_psql -U sicolonet_migrator "$@"
}
verify_target() {
  local target
  target=$(institution_db -Atc "SELECT current_setting('cluster_name'), current_database(), current_user")
  [[ $target == "$tag|sicolonet|sicolonet_migrator" ]]
}

# Exercise an upgrade from the recorded identity migration in the disposable archive.
verify_target
[[ $PWD == "$work" && ! -e .git ]]
upgrade=20270101000000_institution
mv "prisma/migrations/$upgrade" "$work/$upgrade"
migrate deploy
prior=$(migration_history)
[[ $(wc -l <<< "$prior") == 1 && "$prior" == *"|20261215000000_identity|"* ]]
institution_db -1 -f - <<'SQL'
INSERT INTO public."User" (id, name, email, "updatedAt")
VALUES ('upgrade-17', 'Before', 'before17@example.test', now());
SQL
# Rehearse rollback before the real deploy. Replace only the final COMMIT
# in the input stream and leave the versioned file byte-for-byte intact.
sql="$work/$upgrade/migration.sql"
[[ $(head -n 1 "$sql") == 'BEGIN;' && $(tail -n 1 "$sql") == 'COMMIT;' ]]
{
  sed '$d' "$sql"
  cat <<'SQL'
SELECT 1 FROM public."RolePermission" LIMIT 0;
ROLLBACK;
SQL
} | institution_db -f -
[[ $(institution_db -Atc "SELECT count(*) FROM pg_type WHERE typnamespace = 'public'::regnamespace
    AND typname IN ('Tenant','Membership','TenantRole','MembershipRole','Permission','RolePermission','MembershipStatus')") == 0 ]]
[[ $(migration_history) == "$prior" ]]
echo "PASS M01-017 - transactional DDL rollback"
mv "$work/$upgrade" "prisma/migrations/$upgrade"

migrate deploy
first=$(migration_history)
grep -Fxq "$prior" <<< "$first"
files=(prisma/migrations/*/migration.sql)
[[ $(wc -l <<< "$first") -eq ${#files[@]} ]]
for file in "${files[@]}"; do
  name=$(basename "$(dirname "$file")")
  checksum=$(sha256sum "$file" | cut -d' ' -f1)
  grep -Fq "|$name|$checksum|t|t" <<< "$first"
done
migrate deploy
migrate status
migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
migrate diff --from-migrations prisma/migrations --to-config-datasource --exit-code
[[ $(migration_history) == "$first" ]]
echo "PASS M01-007 - checksum, second deploy and shadow replay"

verify_target
institution_db -1 -f - <<'SQL'
DO $upgrade$
BEGIN
  DELETE FROM public."User" WHERE id = 'upgrade-17' AND name = 'Before'
    AND email = 'before17@example.test' AND NOT "emailVerified";
  IF NOT FOUND THEN RAISE EXCEPTION 'Existing identity changed'; END IF;
END;
$upgrade$;
SQL
PGPASSWORD="$app" probe_psql -U sicolonet_app -f - < "$institution/privileges.sql"
echo "PASS M01-017 - identity upgrade, ownership, RLS and denied direct access"

institution_db -c 'BEGIN' -c 'SET LOCAL search_path = public' -f - -c 'ROLLBACK' < "$institution/test.sql"
remaining=$(institution_db -Atc 'SELECT count(*) FROM public."Tenant"')
[[ $remaining == 0 && $(migration_history) == "$first" ]]
echo "PASS M01-015 - uniqueness, composite keys, status dates, rollback and migration history"

# Install the failure trigger only after comparing the migrated databases.
PGPASSWORD="$migrator" probe_psql -U sicolonet_migrator -1 -f - < "$fixtures/reset.sql"
PGPASSWORD="$app" probe_psql -U sicolonet_app -f - < "$fixtures/identity.sql"
PGPASSWORD="$migrator" probe_psql -U sicolonet_migrator -f - <<'SQL'
DELETE FROM public."User" WHERE id = 'cascade-probe';
DO $cascade$
BEGIN
  IF EXISTS (SELECT FROM public."User")
     OR EXISTS (SELECT FROM public."Session")
     OR EXISTS (SELECT FROM public."Account")
     OR (SELECT count(*) FROM public."Verification") <> 1 THEN
    RAISE EXCEPTION 'Unexpected cascade result';
  END IF;
END $cascade$;
DELETE FROM public."Verification" WHERE id = 'independent-probe';
SQL
echo "PASS M01-007 - permissions, constraints and cascades"

# The handler deliberately raises a database error. Emit only sanitized stages.
DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
  node --conditions=react-server --import tsx check.mjs "$tag" 2>/dev/null || {
    echo "M01-004 failed during module loading or handler checks" >&2
    exit 1
  }
[[ $(migration_history) == "$first" ]]

# Only the synthetic credentials, authorization helpers and resources are ephemeral.
verify_target
cat "$institution/access.sql" "$institution/access-fixtures.sql" |
  institution_db -1 -c 'SET LOCAL search_path = public' -f -

staff_ticket=$(institution_db -Atc "SELECT ticket FROM public.m16_session WHERE actor = 'm16-staff'")
peer_ticket=$(institution_db -Atc "SELECT ticket FROM public.m16_session WHERE actor = 'm16-peer'")
probe_access() {
  M16_STAFF="$staff_ticket" M16_PEER="$peer_ticket" \
    DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
    node --import tsx "$institution/access-probe.ts" "$tag" "$1"
}

# Only this harness needs both roles. Never pass migration credentials to the application.
probe_contention() {
  verify_target
  M16_STAFF="$staff_ticket" \
    DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
    MIGRATION_DATABASE_URL="postgresql://sicolonet_migrator:$migrator@$addr/sicolonet" \
    node --import tsx "$institution/concurrency.ts" "$tag" "$1"
}

probe_access active
probe_contention suspend
probe_access suspended
probe_contention revoke
probe_access revoked
institution_db -1 -f - <<'SQL'
UPDATE public."Membership" SET status = 'ACTIVE', "revokedAt" = NULL, "updatedAt" = now()
WHERE "userId" = 'm16-staff' AND "tenantId" = '00000000-0000-4000-8000-00000000000a'
  AND status = 'REVOKED';
SQL
probe_access regranted
institution_db -1 -f - <<'SQL'
INSERT INTO public."MembershipRole" ("tenantId", "membershipId", "roleId")
SELECT m."tenantId", m.id, r.id
FROM public."Membership" m JOIN public."TenantRole" r ON r."tenantId" = m."tenantId"
WHERE m."userId" = 'm16-staff' AND m."tenantId" = '00000000-0000-4000-8000-00000000000a'
  AND r.code = 'reader';
SQL
probe_access restored
institution_db -1 -c "DELETE FROM public.m16_session WHERE actor = 'm16-staff'"
probe_access expired
[[ $(migration_history) == "$first" ]]
echo "PASS M01-016 - migration history unchanged"

# M01-001: separate Better Auth's session privileges from school access.
verify_target
access_password=$(openssl rand -hex 32)
printf '%s\n' "$access_password" "$access_password" |
  PGPASSWORD="$admin" probe_psql -U postgres \
    -c 'CREATE ROLE sicolonet_access LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT' \
    -c '\password sicolonet_access' \
    -c 'GRANT CONNECT ON DATABASE sicolonet TO sicolonet_access' \
    -c 'GRANT USAGE ON SCHEMA public TO sicolonet_access'
institution_db -1 -f - < "$institution/resolve.sql"

# M01-021: retire the older fixture permissions before granting access.
verify_target
cat "$institution/owners.sql" "$institution/owner-checks.sql" |
  PGPASSWORD="$admin" probe_psql -U postgres -v cluster_tag="$tag" -1 -f -
echo "PASS M01-021 - internal owners, lock columns and rejected updates"

# M01-022: fixed batch, separate connection, no maintenance secret in either application URL.
verify_target
maintenance=$(openssl rand -hex 32)
[[ $maintenance != "$app" && $maintenance != "$access_password" && $maintenance != "$migrator" ]]
PGPASSWORD="$admin" probe_psql -U postgres -v cluster_tag="$tag" -1 -f - < "$institution/sweep.sql"
printf '%s\n' "$maintenance" "$maintenance" |
  PGPASSWORD="$admin" probe_psql -U postgres -c '\password sicolonet_maintenance'

# Pause between phases. No rotation while a runtime connection remains.
runtime_drained() {
  local count
  for _ in {1..40}; do
    count=$(PGPASSWORD="$admin" probe_psql -U postgres -Atc \
      "SELECT count(*) FROM pg_stat_activity
       WHERE usename IN ('sicolonet_app','sicolonet_access','sicolonet_maintenance')")
    if [[ $count == 0 ]]; then return 0; fi
    sleep 0.1
  done
  echo "M01-021 runtime connections still open" >&2
  return 1
}

check_clients() {
  verify_target
  DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
    ACCESS_DATABASE_URL="postgresql://sicolonet_access:$access_password@$addr/sicolonet" \
    RETIRED_PASSWORD="$2" \
    node --import tsx "$institution/credentials.mjs" "$tag" "$1"
  runtime_drained
}

rotate_client() {
  local role="$1" old replacement
  case "$role" in
    sicolonet_app) old=$app ;;
    sicolonet_access) old=$access_password ;;
    *) return 1 ;;
  esac
  verify_target
  runtime_drained
  replacement=$(openssl rand -hex 32)
  [[ $replacement =~ ^[0-9a-f]{64}$ && $replacement != "$old" ]]
  printf '%s\n' "$replacement" "$replacement" |
    PGPASSWORD="$admin" probe_psql -U postgres -c "\\password $role"
  if [[ $role == sicolonet_app ]]; then app=$replacement; else access_password=$replacement; fi
  check_clients "$role" "$old"
}

check_clients initial ""
rotate_client sicolonet_app
rotate_client sicolonet_access
echo "PASS M01-021 - both runtime credentials rotated and pools drained"

# Only the disposable test driver provisions users and changes assignments.
verify_target
M22_MAINTENANCE="$maintenance" \
  DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
  ACCESS_DATABASE_URL="postgresql://sicolonet_access:$access_password@$addr/sicolonet" \
  MIGRATION_DATABASE_URL="postgresql://sicolonet_migrator:$migrator@$addr/sicolonet" \
  node --conditions=react-server --import tsx "$institution/resolution.ts" "$tag" 2>/dev/null || {
    echo "M01-001/M01-019/M01-022 failed during module loading or membership checks" >&2
    exit 1
  }
[[ $(migration_history) == "$first" ]]
runtime_drained
echo "PASS M01-021 - session and revocation regression with rotated credentials, unchanged history"
echo "PASS M01-001 - migration history unchanged"
echo "PASS M01-019 - migration history unchanged"
echo "PASS M01-022 - clients drained and migration history unchanged"
