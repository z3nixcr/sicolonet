import assert from "node:assert/strict";

const A = "101";
const B = "202";

async function labels(tx) {
  // No tenant filter here: the database policy must restrict these results.
  const rows = await tx.$queryRaw`
    SELECT label FROM public.tenant_student_probe ORDER BY code
  `;
  return rows.map((row) => row.label);
}

async function enrollments(tx) {
  return tx.$queryRaw`
    SELECT student_code FROM public.tenant_enrollment_probe ORDER BY student_code
  `;
}

async function expectNoAccess(tx) {
  assert.deepEqual(await labels(tx), []);
  assert.deepEqual(await enrollments(tx), []);
  await tx.$executeRaw`
    DO $probe$
    BEGIN
      INSERT INTO public.tenant_student_probe VALUES (101, 'NO-SCOPE', 'Sin acceso');
      RAISE EXCEPTION 'Escritura sin contexto válido';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END; $probe$;
  `;
}

export async function verifyTenantIsolation(client) {
  let backend;

  function inScope(tenant, check) {
    return client.$transaction(async (tx) => {
      const [session] = await tx.$queryRaw`
        SELECT pg_backend_pid() AS pid, current_user::text AS actor,
               NULLIF(current_setting('sicolonet.tenant_id', true), '') AS previous,
               row_security_active('public.tenant_student_probe'::regclass)
               AND row_security_active('public.tenant_enrollment_probe'::regclass) AS rls_active
      `;
      assert.ok(Number.isInteger(session.pid) && session.pid > 0);
      backend ??= session.pid;
      assert.equal(session.pid, backend, "Cambió la conexión física");
      assert.equal(session.actor, "sicolonet_app");
      assert.equal(session.rls_active, true);
      assert.equal(session.previous, null, "Se heredó el contexto anterior");

      if (tenant !== null) {
        await tx.$queryRaw`SELECT set_config('sicolonet.tenant_id', ${tenant}, true)`;
      }
      await check(tx);
    });
  }

  await inScope(null, expectNoAccess);
  await inScope("invalid", expectNoAccess);

  await inScope(A, async (tx) => {
    assert.deepEqual(await labels(tx), ["Alumno A"]);
    assert.equal(await tx.$executeRaw`
      INSERT INTO public.tenant_student_probe VALUES (101, 'EST-002', 'Nuevo A')
    `, 1);
    assert.equal(await tx.$executeRaw`
      UPDATE public.tenant_student_probe SET label = 'Confirmado A' WHERE code = 'EST-002'
    `, 1);
    assert.equal(await tx.$executeRaw`
      UPDATE public.tenant_student_probe SET label = 'Cambio ajeno' WHERE tenant_id = 202
    `, 0);
    assert.equal(await tx.$executeRaw`
      DELETE FROM public.tenant_student_probe WHERE tenant_id = 202
    `, 0);

    // Check specific SQLSTATEs inside subtransactions. Unexpected success fails the test.
    await tx.$executeRaw`
      DO $probe$
      BEGIN
        BEGIN
          INSERT INTO public.tenant_student_probe VALUES (202, 'EST-003', 'Intruso');
          RAISE EXCEPTION 'Se admitió un alta para B desde A';
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;

        BEGIN
          UPDATE public.tenant_student_probe SET tenant_id = 202 WHERE code = 'EST-002';
          RAISE EXCEPTION 'Se permitió cambiar el centro de una fila';
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;

        INSERT INTO public.tenant_enrollment_probe VALUES (101, 'EST-001');
        BEGIN
          INSERT INTO public.tenant_enrollment_probe VALUES (101, 'SOLO-B');
          RAISE EXCEPTION 'Se admitió una matrícula con un alumno de otro centro';
        EXCEPTION WHEN foreign_key_violation THEN NULL;
        END;
      END; $probe$;
    `;
  });

  await inScope(null, expectNoAccess);
  const rollback = new Error("Reversión deliberada de B");
  await assert.rejects(
    inScope(B, async (tx) => {
      assert.deepEqual(await labels(tx), ["Alumno B", "Exclusivo B"]);
      assert.deepEqual(await enrollments(tx), []);
      assert.equal(await tx.$executeRaw`
        INSERT INTO public.tenant_student_probe VALUES (202, 'EST-002', 'Temporal B')
      `, 1);
      assert.deepEqual(await labels(tx), ["Alumno B", "Temporal B", "Exclusivo B"]);
      assert.equal(await tx.$executeRaw`
        DELETE FROM public.tenant_student_probe WHERE code = 'SOLO-B'
      `, 1);
      throw rollback;
    }),
    (error) => error === rollback,
  );

  await inScope(null, expectNoAccess);
  await inScope(A, async (tx) => {
    assert.deepEqual(await labels(tx), ["Alumno A", "Confirmado A"]);
    assert.deepEqual(await enrollments(tx), [{ student_code: "EST-001" }]);
  });
  await inScope(B, async (tx) => {
    assert.deepEqual(await labels(tx), ["Alumno B", "Exclusivo B"]);
  });
  await inScope(null, expectNoAccess);
  console.log(`M01-002: aislamiento A/B, integridad, COMMIT y ROLLBACK verificados en PID ${backend}`);
}
