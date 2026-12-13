#!/usr/bin/env bash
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
unset DATABASE_URL MIGRATION_DATABASE_URL PRISMA_SHADOW_DATABASE BETTER_AUTH_SECRET \
  SICOLONET_AUTH_PROBE POSTGRES_PASSWORD PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE
export NEXT_TELEMETRY_DISABLED=1

git archive HEAD -- app public src/lib/db prisma/schema.prisma prisma.config.ts \
  next.config.ts tsconfig.json eslint.config.mjs package.json pnpm-lock.yaml \
  pnpm-workspace.yaml scripts/postgres/local-roles.sql scripts/auth-probe |
  tar -x -C "$work"
cd "$work"
fixtures=scripts/auth-probe
route='app/api/auth/[...all]'
[[ ! -e "$route/route.ts" && ! -e probe-auth.ts ]]
mkdir -p "$route"
mv "$fixtures/route.ts.in" "$route/route.ts"
mv "$fixtures/probe-auth.ts.in" probe-auth.ts
mv "$fixtures/check.mjs" check.mjs
cat "$fixtures/models.prisma" >> prisma/schema.prisma

node --version
pnpm --version
printf '\nstrictPeerDependencies: true\nminimumReleaseAgeStrict: true\n' >> pnpm-workspace.yaml
cp pnpm-workspace.yaml expected-policy.yaml
pnpm add --save-exact --lockfile-only --ignore-scripts better-auth@1.7.30
cmp expected-policy.yaml pnpm-workspace.yaml
pnpm install --frozen-lockfile
cmp expected-policy.yaml pnpm-workspace.yaml
pnpm run db:validate
pnpm run typecheck
pnpm run lint
pnpm run build

# An offline diff needs a configured datasource, but never a live connection.
status=0
MIGRATION_DATABASE_URL="postgresql://sicolonet_migrator:$(openssl rand -hex 24)@127.0.0.1:1/sicolonet" \
  node node_modules/prisma/build/index.js migrate diff --config prisma.config.ts \
  --from-empty --to-schema prisma/schema.prisma --script --exit-code > probe.sql || status=$?
[[ $status == 2 && $(grep -c '^CREATE TABLE ' probe.sql) == 4 ]]
[[ $(grep -Fxc 'CREATE SCHEMA IF NOT EXISTS "public";' probe.sql) == 1 ]]
# public exists. The migrator may create tables there, not schemas.
sed -i 's/^CREATE SCHEMA IF NOT EXISTS "public";$/SET LOCAL search_path = public;/' probe.sql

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
[[ $addr =~ ^127\.0\.0\.1:[0-9]+$ ]]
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
{ cat probe.sql; printf '\n'; cat "$fixtures/reset.sql"; } |
  PGPASSWORD="$migrator" probe_psql -U sicolonet_migrator -1 -f -

# The handler deliberately raises a database error. Emit only sanitized stages.
DATABASE_URL="postgresql://sicolonet_app:$app@$addr/sicolonet" \
  node --conditions=react-server --import tsx check.mjs "$tag" 2>/dev/null || {
    echo "M01-004 failed during module loading or handler checks" >&2
    exit 1
  }
