const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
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
let testRollNumber;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  const uniqueSuffix = Date.now().toString().slice(-6);
  const testStudentId = crypto.randomUUID();
  const testStudent2Id = crypto.randomUUID();
  const testProfileId = crypto.randomUUID();
  const testProfile2Id = crypto.randomUUID();
  testRollNumber = `2022-CSE-${uniqueSuffix}`;
  const testRollNumber2 = `2022-CSE-${(parseInt(uniqueSuffix) + 1).toString()}`;

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Aarav Kumar', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [testStudentId, `aarav.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.65, 'Distinction')
  `, [testProfileId, testStudentId, testRollNumber]);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Priya Patel', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [testStudent2Id, `priya.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 9.10, 'Distinction')
  `, [testProfile2Id, testStudent2Id, testRollNumber2]);

  studentToken = jwt.sign(
    { id: testStudentId, email: `aarav.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  student2Token = jwt.sign(
    { id: testStudent2Id, email: `priya.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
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
      assert.strictEqual(data.profile.rollNumber, testRollNumber);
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

    await st.test('Student is blocked from creating duplicate request while active request exists (409 Conflict)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          request_reason: 'Duplicate request attempt while pending',
        }),
      });

      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'ACTIVE_REQUEST_EXISTS');
    });

    await st.test('Second student creates request for rejection testing', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student2Token}`,
        },
        body: JSON.stringify({
          request_reason: 'Request intended for rejection testing',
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
      assert.strictEqual(data.request.roll_number, testRollNumber);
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

    await st.test('Student can submit a new certificate request after prior request is rejected', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student2Token}`,
        },
        body: JSON.stringify({
          request_reason: 'Resubmitting certificate request with updated credits',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.request);
      assert.strictEqual(data.request.status, 'PENDING_VERIFICATION');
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

  await t.test('8. Re-Issuance Eligibility & Issued Certificate Protection', async (st) => {
    const uniqueSuffix = Date.now().toString().slice(-6);
    const reissuedStudentId = crypto.randomUUID();
    const reissuedProfileId = crypto.randomUUID();
    const reissuedRoll = `2022-REISSUE-${uniqueSuffix}`;

    await db.query(`
      INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
      VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Reissue Test Student', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
    `, [reissuedStudentId, `reissue.${uniqueSuffix}@student.nit.local`]);

    await db.query(`
      INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
      VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.75, 'Distinction')
    `, [reissuedProfileId, reissuedStudentId, reissuedRoll]);

    const reissueStudentToken = jwt.sign(
      { id: reissuedStudentId, email: `reissue.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
      config.jwt.secret,
      { expiresIn: '1h' }
    );

    // Initial Certificate Request (Never Issued -> 201)
    await st.test('Student with no prior certificate can request certificate (201)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reissueStudentToken}`,
        },
        body: JSON.stringify({
          certificate_type: 'BE_DEGREE',
          request_reason: 'Initial degree request',
        }),
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.request);

      // Verify and Approve and mark ISSUED
      await db.query(`
        UPDATE certificate_requests
        SET status = 'ISSUED', verified_at = NOW(), approved_at = NOW(), updated_at = NOW()
        WHERE id = $1
      `, [data.request.id]);

      // Insert certificate row as ISSUED
      const certId = `CERT-2026-${uniqueSuffix.padStart(6, '0')}`;
      await db.query(`
        INSERT INTO certificates (
          certificate_id, request_id, institution_id, student_id,
          certificate_type, student_name_snapshot, roll_number_snapshot,
          course_snapshot, department_snapshot, graduation_year_snapshot,
          cgpa_snapshot, grade_snapshot, issuing_authority, issue_date,
          status, mime_type, file_size_bytes, certificate_hash, issued_at, created_at, updated_at
        ) VALUES (
          $1, $2, 'a0000000-0000-0000-0000-000000000001', $3,
          'BE_DEGREE', 'Reissue Test Student', $4,
          'Bachelor of Engineering in Computer Engineering', 'Computer Engineering', 2026,
          8.75, 'Distinction', 'Office of the Registrar', NOW(),
          'ISSUED', 'application/pdf', 15000, 'mockhash123', NOW(), NOW(), NOW()
        )
      `, [certId, data.request.id, reissuedProfileId, reissuedRoll]);
    });

    await st.test('Student with ISSUED certificate and no newer approved correction cannot request certificate (409 CERTIFICATE_ALREADY_ISSUED)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reissueStudentToken}`,
        },
        body: JSON.stringify({
          certificate_type: 'BE_DEGREE',
          request_reason: 'Duplicate request attempt',
        }),
      });
      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'CERTIFICATE_ALREADY_ISSUED');
    });

    await st.test('Student with ISSUED certificate becomes eligible after an academic correction is APPROVED (201)', async () => {
      // Simulate an APPROVED academic correction created after the certificate issuance
      const corrId = crypto.randomUUID();
      await db.query(`
        INSERT INTO academic_corrections (
          id, student_id, user_id, institution_id, department_id, proposed_full_name,
          correction_reason, status, verified_by, verified_at, approved_by, approved_at, created_at, updated_at
        ) VALUES (
          $1, $2, $3, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Reissue Test Student PhD',
          'Academic record corrected', 'APPROVED',
          'f0000000-0000-0000-0000-000000000003', NOW(),
          'f0000000-0000-0000-0000-000000000002', NOW() + INTERVAL '1 second', NOW(), NOW() + INTERVAL '1 second'
        )
      `, [corrId, reissuedProfileId, reissuedStudentId]);

      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reissueStudentToken}`,
        },
        body: JSON.stringify({
          certificate_type: 'BE_DEGREE',
          request_reason: 'Requesting updated certificate with approved corrections',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.request);
      assert.strictEqual(data.request.status, 'PENDING_VERIFICATION');

      // Now simulate this new request being ISSUED
      await db.query(`
        UPDATE certificate_requests
        SET status = 'ISSUED', verified_at = NOW(), approved_at = NOW(), updated_at = NOW() + INTERVAL '2 seconds'
        WHERE id = $1
      `, [data.request.id]);

      const replacementCertId = `CERT-2026-${(parseInt(uniqueSuffix) + 1).toString().padStart(6, '0')}`;
      await db.query(`
        INSERT INTO certificates (
          certificate_id, request_id, institution_id, student_id,
          certificate_type, student_name_snapshot, roll_number_snapshot,
          course_snapshot, department_snapshot, graduation_year_snapshot,
          cgpa_snapshot, grade_snapshot, issuing_authority, issue_date,
          status, mime_type, file_size_bytes, certificate_hash, issued_at, created_at, updated_at
        ) VALUES (
          $1, $2, 'a0000000-0000-0000-0000-000000000001', $3,
          'BE_DEGREE', 'Reissue Test Student PhD', $4,
          'Bachelor of Engineering in Computer Engineering', 'Computer Engineering', 2026,
          8.75, 'Distinction', 'Office of the Registrar', NOW(),
          'ISSUED', 'application/pdf', 15000, 'mockhash456', NOW() + INTERVAL '2 seconds', NOW() + INTERVAL '2 seconds', NOW() + INTERVAL '2 seconds'
        )
      `, [replacementCertId, data.request.id, reissuedProfileId, reissuedRoll]);
    });

    await st.test('Subsequent request after replacement certificate issuance is blocked again (409 CERTIFICATE_ALREADY_ISSUED)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reissueStudentToken}`,
        },
        body: JSON.stringify({
          certificate_type: 'BE_DEGREE',
          request_reason: 'Another duplicate attempt',
        }),
      });
      assert.strictEqual(res.status, 409);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'CERTIFICATE_ALREADY_ISSUED');
    });
  });
});
