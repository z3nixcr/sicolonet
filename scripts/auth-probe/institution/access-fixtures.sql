-- Deliberately reuse local identifiers across centres to expose incomplete joins.
DO $seed$
DECLARE
  a constant uuid := '00000000-0000-4000-8000-00000000000a';
  b constant uuid := '00000000-0000-4000-8000-00000000000b';
  staff constant uuid := gen_random_uuid();
  peer constant uuid := gen_random_uuid();
  reader constant uuid := gen_random_uuid();
  writer constant uuid := gen_random_uuid();
  can_read constant uuid := gen_random_uuid();
  can_write constant uuid := gen_random_uuid();
BEGIN
  INSERT INTO public."User" (id, name, email, "updatedAt") VALUES
    ('m16-staff', 'Staff', 'staff16@example.test', now()),
    ('m16-peer', 'Peer', 'peer16@example.test', now());
  INSERT INTO public.m16_session (actor) VALUES ('m16-staff'), ('m16-peer');
  INSERT INTO public."Tenant" (id, name) VALUES (a, 'A'), (b, 'B');
  INSERT INTO public."Membership" ("tenantId", id, "userId", status) VALUES
    (a, staff, 'm16-staff', 'ACTIVE'), (b, staff, 'm16-staff', 'ACTIVE'),
    (a, peer, 'm16-peer', 'ACTIVE');
  INSERT INTO public."TenantRole" ("tenantId", id, code, name, "isActive") VALUES
    (a, reader, 'reader', 'Lectura', true), (a, writer, 'writer', 'Edición', true),
    (b, reader, 'reader', 'Lectura', true), (b, writer, 'writer', 'Edición', false);
  INSERT INTO public."Permission" (id, code) VALUES
    (can_read, 'resource.read'), (can_write, 'resource.write');
  INSERT INTO public."RolePermission" ("tenantId", "roleId", "permissionId") VALUES
    (a, reader, can_read), (a, writer, can_write),
    (b, reader, can_read), (b, writer, can_write);
  INSERT INTO public."MembershipRole" ("tenantId", "membershipId", "roleId") VALUES
    (a, staff, reader), (a, staff, writer), (b, staff, reader), (b, staff, writer),
    (a, peer, reader);
  INSERT INTO public.m16_resource (tenant, assigned, note) VALUES
    (a, staff, 'A'), (a, peer, 'peer'), (b, staff, 'B');
END $seed$;
