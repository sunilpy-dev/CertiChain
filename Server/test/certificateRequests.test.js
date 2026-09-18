const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');

let server;
let baseUrl;

// Seeded user tokens
let studentToken;
let student2Token;
let deptOfficerToken;
let registrarToken;
let platformAdminToken;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  // Ensure student 2 exists in DB for multi-student lifecycle testing
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ('f0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Priya Patel', 'priya.patel@student.nit.local', '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
    ON CONFLICT (id) DO NOTHING;
  `);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ('e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', '2022-CSE-099', 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 9.10, 'Distinction')
    ON CONFLICT (institution_id, roll_number) DO NOTHING;
  `);

  // Clean up any existing test records for test students to ensure deterministic test isolation
  await db.query(`
    DELETE FROM audit_logs WHERE entity_type IN ('CERTIFICATE_REQUEST', 'CERTIFICATE') AND actor_user_id IN (
      'f0000000-0000-0000-0000-000000000004',
      'f0000000-0000-0000-0000-000000000005'
    )
  `);
  await db.query(`
    DELETE FROM blockchain_transactions WHERE certificate_id IN (
      SELECT id FROM certificates WHERE student_id IN ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002')
    )
  `);
  await db.query(`
    DELETE FROM certificates WHERE student_id IN ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002')
  `);
  await db.query(`
    DELETE FROM certificate_requests WHERE student_id IN ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002')
  `);

  studentToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000004',
      email: 'aarav.kumar@student.nit.local',
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  student2Token = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000005',
      email: 'priya.patel@student.nit.local',
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  deptOfficerToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000003',
      email: 'officer.cse@nit.local',
      role: 'DEPARTMENT_OFFICER',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  registrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000002',
      email: 'registrar@nit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  platformAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000001',
      email: 'admin@certichain.local',
      role: 'PLATFORM_ADMIN',
    },
    config.jwt.secret,
    { expiresIn: '1h' }
  );
});

test.after(() => {
  if (server) server.close();
});

test('Certificate Request Workflow & Strict Single Active Request Lifecycle Suite', async (t) => {
  let testRequestId;
  let testRequestId2;

  await t.test('1. Student Profile Management (/api/students/me)', async (st) => {
    await st.test('Student can retrieve own academic profile', async () => {
      const res = await fetch(`${baseUrl}/api/students/me`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.profile);
      assert.strictEqual(data.profile.rollNumber, '2022-CSE-042');
      assert.strictEqual(data.profile.course, 'Bachelor of Engineering in Computer Engineering');
      assert.strictEqual(data.profile.departmentName, 'Computer Engineering');
    });

    await st.test('Non-student is forbidden from accessing /api/students/me', async () => {
      const res = await fetch(`${baseUrl}/api/students/me`, {
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('Student is blocked from modifying authoritative academic fields (e.g. CGPA)', async () => {
      const res = await fetch(`${baseUrl}/api/students/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ cgpa: 9.99 }),
      });
      assert.strictEqual(res.status, 403);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'FORBIDDEN_ACADEMIC_MODIFICATION');
    });
  });

  await t.test('2. Request Creation & Submission (POST /api/certificate-requests)', async (st) => {
    await st.test('Student can submit a certificate request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Degree completion requirement for university graduation 2026',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.request);
      assert.strictEqual(data.request.status, 'PENDING_VERIFICATION');
      testRequestId = data.request.id;
    });

    await st.test('Duplicate prevention: Student blocked from submitting second request while PENDING_VERIFICATION', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Second duplicate request while first is pending verification',
        }),
      });

      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'EXISTING_REQUEST_PENDING_VERIFICATION');
    });

    await st.test('Non-student cannot create certificate request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${deptOfficerToken}`,
        },
        body: JSON.stringify({ request_reason: 'Invalid submission' }),
      });
      assert.strictEqual(res.status, 403);
    });
  });

  await t.test('3. Request Querying & Scoped Listing (GET /api/certificate-requests)', async (st) => {
    await st.test('Student sees their submitted requests', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.requests));
      assert.ok(data.requests.some((r) => r.id === testRequestId));
    });

    await st.test('Department Officer sees requests belonging to their department', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.requests));
      assert.ok(data.requests.some((r) => r.id === testRequestId));
    });

    await st.test('Department Officer views request detail with student snapshot', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}`, {
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.request.id, testRequestId);
      assert.strictEqual(data.request.student_name, 'Aarav Kumar');
      assert.strictEqual(data.request.roll_number, '2022-CSE-042');
    });
  });

  await t.test('4. Department Verification (POST /api/certificate-requests/:id/verify)', async (st) => {
    await st.test('Registrar cannot verify (only Department Officer)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('Registrar cannot approve request before department verification', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'INVALID_STATUS_TRANSITION');
    });

    await st.test('Department Officer verifies request -> DEPARTMENT_VERIFIED', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.request.status, 'DEPARTMENT_VERIFIED');
      assert.ok(data.request.verified_by);
      assert.ok(data.request.verified_at);
    });

    await st.test('Duplicate prevention: Student blocked from submitting second request while DEPARTMENT_VERIFIED', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Second duplicate request while first is department verified',
        }),
      });

      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'EXISTING_REQUEST_DEPARTMENT_VERIFIED');
    });

    await st.test('Officer cannot re-verify an already verified request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'INVALID_STATUS_TRANSITION');
    });
  });

  await t.test('5. Registrar Approval (POST /api/certificate-requests/:id/approve)', async (st) => {
    await st.test('Department Officer cannot approve request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('Registrar approves verified request -> APPROVED', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.request.status, 'APPROVED');
      assert.ok(data.request.approved_by);
      assert.ok(data.request.approved_at);
    });

    await st.test('Duplicate prevention: Student blocked from submitting second request while APPROVED', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Second duplicate request while first is approved',
        }),
      });

      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'EXISTING_REQUEST_APPROVED');
    });
  });

  await t.test('6. Duplicate Prevention when Certificate is ISSUED', async (st) => {
    await st.test('Student blocked from submitting request once certificate is ISSUED', async () => {
      // Simulate completed issuance state for testRequestId
      await db.query(`UPDATE certificate_requests SET status = 'ISSUED' WHERE id = $1`, [testRequestId]);

      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Request after degree already issued',
        }),
      });

      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'CERTIFICATE_ALREADY_ISSUED');
    });
  });

  await t.test('7. Rejection Lifecycle & Subsequent Re-submission (Priya Patel)', async (st) => {
    await st.test('Student 2 (Priya Patel) submits initial request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student2Token}`,
        },
        body: JSON.stringify({
          request_reason: 'First request for Priya that will get rejected',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      testRequestId2 = data.request.id;
    });

    await st.test('Rejection requires non-empty reason', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId2}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${deptOfficerToken}`,
        },
        body: JSON.stringify({ reason: '   ' }),
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'MISSING_REJECTION_REASON');
    });

    await st.test('Department Officer rejects request -> REJECTED', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId2}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${deptOfficerToken}`,
        },
        body: JSON.stringify({ reason: 'Incomplete prerequisite laboratory credits.' }),
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.request.status, 'REJECTED');
      assert.strictEqual(data.request.rejection_reason, 'Incomplete prerequisite laboratory credits.');
    });

    await st.test('Cannot verify or approve a rejected request', async () => {
      const verifyRes = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId2}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(verifyRes.status, 400);

      const approveRes = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId2}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(approveRes.status, 400);
    });

    await st.test('After rejection, student IS PERMITTED to submit a new request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student2Token}`,
        },
        body: JSON.stringify({
          request_reason: 'Resubmitting after fulfilling missing lab credits requirement.',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.request);
      assert.strictEqual(data.request.status, 'PENDING_VERIFICATION');
      assert.notStrictEqual(data.request.id, testRequestId2);
    });

    await st.test('Student history retains both the rejected request and the new pending request', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        headers: { Authorization: `Bearer ${student2Token}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.requests));
      assert.strictEqual(data.requests.length, 2);
      assert.ok(data.requests.some((r) => r.id === testRequestId2 && r.status === 'REJECTED'));
      assert.ok(data.requests.some((r) => r.status === 'PENDING_VERIFICATION'));
    });
  });

  await t.test('8. Audit Logging Verification', async () => {
    const { rows } = await db.query(
      `SELECT action, entity_id FROM audit_logs WHERE entity_id = $1 ORDER BY created_at ASC`,
      [testRequestId]
    );

    const actions = rows.map((r) => r.action);
    assert.ok(actions.includes('CERTIFICATE_REQUESTED'));
    assert.ok(actions.includes('CERTIFICATE_REQUEST_VERIFIED'));
    assert.ok(actions.includes('CERTIFICATE_REQUEST_APPROVED'));
  });
});
