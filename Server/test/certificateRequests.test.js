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
let deptOfficerToken;
let registrarToken;
let platformAdminToken;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  studentToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000004', email: 'aarav.kumar@student.nit.local', role: 'STUDENT' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  deptOfficerToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000003', email: 'officer.cse@nit.local', role: 'DEPARTMENT_OFFICER' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  registrarToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000002', email: 'registrar@nit.local', role: 'INSTITUTION_ADMIN' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  platformAdminToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000001', email: 'admin@certichain.local', role: 'PLATFORM_ADMIN' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );
});

test.after(() => {
  if (server) server.close();
});

test('Certificate Request Workflow Test Suite', async (t) => {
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

    await st.test('Student creates a second request for rejection test', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Duplicate request intended for rejection testing',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      testRequestId2 = data.request.id;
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
  });

  await t.test('6. Rejection Workflow (POST /api/certificate-requests/:id/reject)', async (st) => {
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
  });

  await t.test('7. Audit Logging Verification', async () => {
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
