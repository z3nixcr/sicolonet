-- Run only inside the guarded, disposable transaction created by run.sh.
DO $probe$
DECLARE
  a uuid;
  b uuid;
  member_a uuid;
  member_b uuid;
  teacher_a uuid;
  teacher_b uuid;
  director_a uuid;
  permission_id uuid;
  code_name text;
BEGIN
  INSERT INTO "User" (id, name, email, "updatedAt")
    VALUES ('probe-15', 'Staff', 'staff15@example.test', now());
  INSERT INTO "Tenant" (name) VALUES ('A') RETURNING id INTO a;
  INSERT INTO "Tenant" (name) VALUES ('B') RETURNING id INTO b;
  INSERT INTO "Membership" ("tenantId", "userId", status)
    VALUES (a, 'probe-15', 'ACTIVE') RETURNING id INTO member_a;
  INSERT INTO "Membership" ("tenantId", "userId", status)
    VALUES (b, 'probe-15', 'ACTIVE') RETURNING id INTO member_b;

  INSERT INTO "TenantRole" ("tenantId", code, name)
    VALUES (a, 'teacher', 'Docente') RETURNING id INTO teacher_a;
  INSERT INTO "TenantRole" ("tenantId", code, name)
    VALUES (b, 'teacher', 'Docente') RETURNING id INTO teacher_b;
  INSERT INTO "TenantRole" ("tenantId", code, name)
    VALUES (a, 'director', 'Dirección') RETURNING id INTO director_a;
  INSERT INTO "MembershipRole" ("tenantId", "membershipId", "roleId")
    VALUES (a, member_a, teacher_a), (a, member_a, director_a), (b, member_b, teacher_b);
  INSERT INTO "Permission" (code) VALUES ('attendance.write') RETURNING id INTO permission_id;
  INSERT INTO "RolePermission" ("tenantId", "roleId", "permissionId")
    VALUES (a, teacher_a, permission_id), (b, teacher_b, permission_id);

  BEGIN
    INSERT INTO "Membership" ("tenantId", "userId", status) VALUES (a, 'probe-15', 'ACTIVE');
    RAISE EXCEPTION 'Duplicate membership accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "TenantRole" ("tenantId", code, name) VALUES (a, 'teacher', 'Otro');
    RAISE EXCEPTION 'Duplicate local role accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "MembershipRole" ("tenantId", "membershipId", "roleId") VALUES (a, member_a, teacher_a);
    RAISE EXCEPTION 'Duplicate assignment accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "Permission" (code) VALUES ('attendance.write');
    RAISE EXCEPTION 'Duplicate global permission accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "RolePermission" ("tenantId", "roleId", "permissionId") VALUES (a, teacher_a, permission_id);
    RAISE EXCEPTION 'Duplicate permission grant accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "MembershipRole" ("tenantId", "membershipId", "roleId") VALUES (a, member_a, teacher_b);
    RAISE EXCEPTION 'Foreign role accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "MembershipRole" ("tenantId", "membershipId", "roleId") VALUES (a, member_b, teacher_a);
    RAISE EXCEPTION 'Foreign membership accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO "RolePermission" ("tenantId", "roleId", "permissionId") VALUES (a, teacher_b, permission_id);
    RAISE EXCEPTION 'Foreign permission grant accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    DELETE FROM "User" WHERE id = 'probe-15';
    RAISE EXCEPTION 'Deletion of linked identity accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    UPDATE "Membership" SET status = 'SUSPENDED' WHERE "tenantId" = a;
    RAISE EXCEPTION 'Suspension without timestamp accepted';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS code_name = CONSTRAINT_NAME;
    IF code_name <> 'Membership_status_dates_check' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE "Membership" SET status = 'REVOKED', "revokedAt" = now() - interval '1 day'
      WHERE "tenantId" = a;
    RAISE EXCEPTION 'Revocation before creation accepted';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS code_name = CONSTRAINT_NAME;
    IF code_name <> 'Membership_chronology_check' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE "Membership" SET status = 'REVOKED', "revokedAt" = now() + interval '1 day'
      WHERE "tenantId" = a;
    RAISE EXCEPTION 'Revocation after last update accepted';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS code_name = CONSTRAINT_NAME;
    IF code_name <> 'Membership_chronology_check' THEN RAISE; END IF;
  END;
  UPDATE "Membership" SET status = 'SUSPENDED', "suspendedAt" = now() WHERE "tenantId" = a;
  BEGIN
    UPDATE "Membership" SET status = 'REVOKED', "revokedAt" = now() WHERE "tenantId" = a;
    RAISE EXCEPTION 'Conflicting timestamps accepted';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS code_name = CONSTRAINT_NAME;
    IF code_name <> 'Membership_status_dates_check' THEN RAISE; END IF;
  END;
  DELETE FROM "MembershipRole" WHERE "tenantId" = a AND "membershipId" = member_a;
  UPDATE "Membership" SET status = 'REVOKED', "suspendedAt" = NULL, "revokedAt" = now()
    WHERE "tenantId" = a AND id = member_a;
  IF NOT EXISTS (SELECT FROM "Membership" WHERE "tenantId" = a AND id = member_a AND status = 'REVOKED')
    OR NOT EXISTS (SELECT FROM "Membership" WHERE "tenantId" = b AND id = member_b AND status = 'ACTIVE')
    OR (SELECT count(*) FROM "MembershipRole" WHERE "tenantId" = b) <> 1 THEN
    RAISE EXCEPTION 'Unexpected local revocation result';
  END IF;
END;
$probe$;
