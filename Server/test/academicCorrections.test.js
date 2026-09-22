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

// Seeded test tokens & IDs
let studentToken;
let student2Token;
let otherDeptStudentToken;
let noProfileStudentToken;
let deptOfficerToken;
let otherDeptOfficerToken;
let registrarToken;
let platformAdminToken;

let studentUserId;
let student2UserId;
let otherDeptStudentId;
let noProfileStudentId;
let studentProfileId;
let profile2Id;
let otherDeptProfileId;
let initialRollNumber;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  const uniqueSuffix = Date.now().toString().slice(-6);
  studentUserId = crypto.randomUUID();
  student2UserId = crypto.randomUUID();
  otherDeptStudentId = crypto.randomUUID();
  noProfileStudentId = crypto.randomUUID();

  studentProfileId = crypto.randomUUID();
  profile2Id = crypto.randomUUID();
  otherDeptProfileId = crypto.randomUUID();

  initialRollNumber = `2022-CSE-${uniqueSuffix}`;
  const roll2 = `2022-CSE-${(parseInt(uniqueSuffix) + 1).toString()}`;
  const rollOther = `2022-ECE-${uniqueSuffix}`;

  // 1. Primary test student (CSE)
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Rohan Sharma', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [studentUserId, `rohan.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Technology in Computer Science', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.40, 'First Class')
  `, [studentProfileId, studentUserId, initialRollNumber]);

  // 2. Second student (CSE)
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Ananya Gupta', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [student2UserId, `ananya.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Technology in Computer Science', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.90, 'First Class with Distinction')
  `, [profile2Id, student2UserId, roll2]);

  // 3. Other Department student (ECE)
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'STUDENT', 'Vikram Sen', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [otherDeptStudentId, `vikram.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Technology in Electronics', 'd0000000-0000-0000-0000-000000000002', 2022, 2026, 7.80, 'First Class')
  `, [otherDeptProfileId, otherDeptStudentId, rollOther]);

  // 4. Student user without profile
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Ghost User', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [noProfileStudentId, `ghost.${uniqueSuffix}@student.nit.local`]);

  // 5. IT Department Officer
  const otherDeptOfficerId = crypto.randomUUID();
  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'DEPARTMENT_OFFICER', 'Prof. IT Officer', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [otherDeptOfficerId, `officer.it.${uniqueSuffix}@nit.local`]);

  // Tokens
  studentToken = jwt.sign(
    { id: studentUserId, email: `rohan.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  student2Token = jwt.sign(
    { id: student2UserId, email: `ananya.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  otherDeptStudentToken = jwt.sign(
    { id: otherDeptStudentId, email: `vikram.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000002' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  noProfileStudentToken = jwt.sign(
    { id: noProfileStudentId, email: `ghost.${uniqueSuffix}@student.nit.local`, role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  deptOfficerToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000003', email: 'officer.cse@nit.local', role: 'DEPARTMENT_OFFICER', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  otherDeptOfficerToken = jwt.sign(
    { id: otherDeptOfficerId, email: `officer.it.${uniqueSuffix}@nit.local`, role: 'DEPARTMENT_OFFICER', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000002' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  registrarToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000002', email: 'registrar@nit.local', role: 'INSTITUTION_ADMIN', institutionId: 'a0000000-0000-0000-0000-000000000001' },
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

test('Step 4 Academic Correction Workflow Test Suite', async (t) => {
  let createdCorrectionId;
  let rejectionTestCorrectionId;

  // 1. Student submits correction with valid payload -> 201, PENDING_VERIFICATION
  await t.test('1. Student submits correction with valid payload -> 201, status PENDING_VERIFICATION', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Rohan K. Sharma',
        proposed_roll_number: `${initialRollNumber}-CORR`,
        proposed_course: 'Bachelor of Technology in Computer Science & Engineering',
        proposed_graduation_year: 2026,
        proposed_cgpa: 8.75,
        proposed_grade: 'First Class with Distinction',
        correction_reason: 'Updated middle initial and revised CGPA following semester re-evaluation.',
      }),
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.correction.status, 'PENDING_VERIFICATION');
    assert.strictEqual(data.correction.proposed_full_name, 'Rohan K. Sharma');
    assert.strictEqual(parseFloat(data.correction.proposed_cgpa), 8.75);
    createdCorrectionId = data.correction.id;
  });

  // 2. Student submits correction with missing required fields -> 400
  await t.test('2. Student submits correction with no changed fields -> 400 validation error', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta', // Same as current name, no fields changed
        correction_reason: 'Testing validation error',
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'NO_CHANGES_PROPOSED');
  });

  // 3. Student submits correction with invalid CGPA (> 10 or < 0) -> 400
  await t.test('3. Student submits correction with invalid CGPA (> 10) -> 400', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta Updated',
        proposed_roll_number: '2022-CSE-VALID',
        proposed_course: 'Bachelor of Technology in Computer Science',
        proposed_graduation_year: 2026,
        proposed_cgpa: 12.50, // Invalid CGPA
        correction_reason: 'Testing invalid CGPA',
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'INVALID_CGPA');
  });

  // 4. Student submits duplicate correction while one is pending -> 409 ACTIVE_CORRECTION_EXISTS
  await t.test('4. Student submits duplicate correction while one is pending -> 409 ACTIVE_CORRECTION_EXISTS', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Rohan Sharma Duplicate',
        proposed_roll_number: `${initialRollNumber}-DUP`,
        proposed_course: 'Bachelor of Technology in Computer Science',
        proposed_graduation_year: 2026,
        proposed_cgpa: 8.50,
        correction_reason: 'Second duplicate submission test',
      }),
    });

    assert.strictEqual(res.status, 409);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'ACTIVE_CORRECTION_EXISTS');
  });

  // 5. Non-student tries to submit correction -> 403 FORBIDDEN
  await t.test('5. Non-student tries to submit correction -> 403 FORBIDDEN', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deptOfficerToken}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Officer Edit',
        proposed_roll_number: '2022-CSE-000',
        proposed_course: 'B.Tech',
        proposed_graduation_year: 2026,
        proposed_cgpa: 9.0,
        correction_reason: 'Unauthorized submission attempt',
      }),
    });

    assert.strictEqual(res.status, 403);
  });

  // 6. Student without profile tries to submit correction -> 400 STUDENT_PROFILE_NOT_FOUND
  await t.test('6. Student without profile tries to submit correction -> 400 STUDENT_PROFILE_NOT_FOUND', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${noProfileStudentToken}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ghost User',
        proposed_roll_number: '2022-GHOST-001',
        proposed_course: 'B.Tech',
        proposed_graduation_year: 2026,
        proposed_cgpa: 8.0,
        correction_reason: 'No profile exists',
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'STUDENT_PROFILE_NOT_FOUND');
  });

  // 7. Department Officer views corrections for their department -> 200
  await t.test('7. Department Officer views corrections for their department -> 200', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(Array.isArray(data.corrections));
    const found = data.corrections.find((c) => c.id === createdCorrectionId);
    assert.ok(found, 'Created correction should be present in CSE officer list');
  });

  // 8. Department Officer from another department cannot see other dept corrections
  await t.test('8. Department Officer from another department filtered to own department', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      headers: { Authorization: `Bearer ${otherDeptOfficerToken}` },
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    const found = data.corrections.find((c) => c.id === createdCorrectionId);
    assert.strictEqual(found, undefined, 'ECE officer should not see CSE correction');
  });

  // Setup second correction for rejection tests
  await t.test('Setup: Student 2 submits correction for rejection test', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya S. Gupta',
        proposed_roll_number: '2022-CSE-REJ',
        proposed_course: 'Bachelor of Technology in Computer Science',
        proposed_graduation_year: 2026,
        proposed_cgpa: 9.15,
        correction_reason: 'Correction for rejection testing',
      }),
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    rejectionTestCorrectionId = data.correction.id;
  });

  // 9. Department Officer verifies pending correction -> 200, DEPARTMENT_VERIFIED
  await t.test('9. Department Officer verifies pending correction -> 200, status DEPARTMENT_VERIFIED', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections/${createdCorrectionId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.correction.status, 'DEPARTMENT_VERIFIED');
    assert.ok(data.correction.verified_at, 'verified_at timestamp must be set');
    assert.ok(data.correction.verified_by, 'verified_by must be set');
  });

  // 10. Department Officer verifies already verified correction -> 400 invalid state transition
  await t.test('10. Department Officer verifies already verified correction -> 400', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections/${createdCorrectionId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'INVALID_STATUS_TRANSITION');
  });

  // 11. Department Officer verifies non-existent correction -> 404
  await t.test('11. Department Officer verifies non-existent correction -> 404', async () => {
    const fakeId = crypto.randomUUID();
    const res = await fetch(`${baseUrl}/api/academic-corrections/${fakeId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    assert.strictEqual(res.status, 404);
  });

  // 12. Department Officer rejects pending correction with reason -> 200, REJECTED
  await t.test('12. Department Officer rejects pending correction with reason -> 200, status REJECTED', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections/${rejectionTestCorrectionId}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deptOfficerToken}`,
      },
      body: JSON.stringify({
        rejection_reason: 'Department grade sheet discrepancy. CGPA cannot be verified.',
      }),
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.correction.status, 'REJECTED');
    assert.strictEqual(data.correction.rejection_reason, 'Department grade sheet discrepancy. CGPA cannot be verified.');
  });

  // 13. Department Officer rejects without reason -> 400 validation error
  await t.test('13. Department Officer rejects without reason -> 400 validation error', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections/${createdCorrectionId}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deptOfficerToken}`,
      },
      body: JSON.stringify({}),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
  });

  // 14. Registrar views corrections for their institution -> 200
  await t.test('14. Registrar views corrections for their institution -> 200', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.corrections));
    const found = data.corrections.find((c) => c.id === createdCorrectionId);
    assert.ok(found, 'Registrar must be able to view institutional corrections');
  });

  // 15. Registrar approves department-verified correction -> 200, APPROVED
  // 16. Registrar approval updates student_profiles atomically
  // 17. Registrar approval updates users.full_name atomically
  // 18. Registrar approval logs audit logs
  await t.test('15-18. Registrar approves department-verified correction -> 200, atomic profile & user update, audit logging', async () => {
    const res = await fetch(`${baseUrl}/api/academic-corrections/${createdCorrectionId}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.correction.status, 'APPROVED');
    assert.ok(data.correction.approved_at, 'approved_at timestamp must be set');
    assert.ok(data.correction.approved_by, 'approved_by must be set');

    // Verify 16: student_profiles updated with derived timeline
    const profileRes = await db.query('SELECT * FROM student_profiles WHERE user_id = $1', [studentUserId]);
    const updatedProfile = profileRes.rows[0];
    assert.strictEqual(updatedProfile.roll_number, `${initialRollNumber}-CORR`);
    assert.strictEqual(updatedProfile.course, 'Bachelor of Technology in Computer Science & Engineering');
    assert.strictEqual(updatedProfile.graduation_year, 2026);
    assert.strictEqual(updatedProfile.admission_year, 2022); // Derived: 2026 - 4
    assert.strictEqual(parseFloat(updatedProfile.cgpa), 8.75);
    assert.strictEqual(updatedProfile.grade, 'First Class with Distinction');

    // Verify 17: users.full_name updated
    const userRes = await db.query('SELECT full_name FROM users WHERE id = $1', [studentUserId]);
    assert.strictEqual(userRes.rows[0].full_name, 'Rohan K. Sharma');

    // Verify 18: audit_logs created
    const auditRes = await db.query(
      `SELECT action, entity_type, entity_id FROM audit_logs WHERE entity_id = $1 OR entity_id = $2`,
      [createdCorrectionId, studentProfileId]
    );
    const actions = auditRes.rows.map((r) => r.action);
    assert.ok(actions.includes('ACADEMIC_CORRECTION_APPROVED'), 'ACADEMIC_CORRECTION_APPROVED must be logged');
    assert.ok(actions.includes('STUDENT_ACADEMIC_RECORD_UPDATED'), 'STUDENT_ACADEMIC_RECORD_UPDATED must be logged');
  });

  // 19. Registrar tries to approve PENDING_VERIFICATION correction -> 400 INVALID_STATUS_TRANSITION
  await t.test('19. Registrar tries to approve PENDING_VERIFICATION correction -> 400', async () => {
    // Student 2 creates a new correction (which is PENDING_VERIFICATION)
    const subRes = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta',
        proposed_roll_number: '2022-CSE-NEW2',
        proposed_course: 'Bachelor of Technology in Computer Science',
        proposed_graduation_year: 2026,
        proposed_cgpa: 9.00,
        correction_reason: 'Pending verification approval test',
      }),
    });
    assert.strictEqual(subRes.status, 201);
    const subData = await subRes.json();
    const unverifiedCorrectionId = subData.correction.id;

    // Registrar attempts approval before dept officer verification
    const appRes = await fetch(`${baseUrl}/api/academic-corrections/${unverifiedCorrectionId}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });

    assert.strictEqual(appRes.status, 400);
    const appData = await appRes.json();
    assert.strictEqual(appData.error.code, 'INVALID_STATUS_TRANSITION');
  });

  // 20. Registrar rejects department-verified correction with reason -> 200, REJECTED
  await t.test('20. Registrar rejects department-verified correction with reason -> 200', async () => {
    // Create new correction for student 2, verify it with dept officer, then reject by registrar
    const corrRes = await db.query(
      `SELECT id FROM academic_corrections WHERE user_id = $1 AND status = 'PENDING_VERIFICATION'`,
      [student2UserId]
    );
    const corrId = corrRes.rows[0].id;

    // Dept Officer verifies
    await fetch(`${baseUrl}/api/academic-corrections/${corrId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    // Registrar rejects
    const rejRes = await fetch(`${baseUrl}/api/academic-corrections/${corrId}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        rejection_reason: 'Executive registrar board denied the change.',
      }),
    });

    assert.strictEqual(rejRes.status, 200);
    const rejData = await rejRes.json();
    assert.strictEqual(rejData.correction.status, 'REJECTED');
  });

  // 21. Student creates certificate request when active correction is pending -> 409 CORRECTION_IN_PROGRESS
  await t.test('21. Student creates certificate request when active correction is pending -> 409', async () => {
    // Student 2 submits a pending correction
    await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta',
        proposed_roll_number: '2022-CSE-GATE1',
        proposed_course: 'Bachelor of Technology in Computer Science',
        proposed_graduation_year: 2026,
        proposed_cgpa: 9.00,
        correction_reason: 'Testing certificate request gating',
      }),
    });

    // Student 2 tries to create certificate request
    const reqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        certificate_type: 'BE_DEGREE',
        request_reason: 'Requesting degree certificate while correction is pending',
      }),
    });

    assert.strictEqual(reqRes.status, 409);
    const reqData = await reqRes.json();
    assert.strictEqual(reqData.error.code, 'CORRECTION_IN_PROGRESS');
  });

  // 22. Student creates certificate request when active correction is department-verified -> 409 CORRECTION_IN_PROGRESS
  await t.test('22. Student creates certificate request when active correction is department-verified -> 409', async () => {
    const corrRes = await db.query(
      `SELECT id FROM academic_corrections WHERE user_id = $1 AND status = 'PENDING_VERIFICATION'`,
      [student2UserId]
    );
    const corrId = corrRes.rows[0].id;

    // Dept officer verifies
    await fetch(`${baseUrl}/api/academic-corrections/${corrId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });

    // Student 2 tries to create certificate request
    const reqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        certificate_type: 'BE_DEGREE',
        request_reason: 'Requesting degree certificate while correction is dept-verified',
      }),
    });

    assert.strictEqual(reqRes.status, 409);
    const reqData = await reqRes.json();
    assert.strictEqual(reqData.error.code, 'CORRECTION_IN_PROGRESS');

    // Clean up student 2 correction by rejecting it so we can use student 2 in next tests
    await fetch(`${baseUrl}/api/academic-corrections/${corrId}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({ rejection_reason: 'Cleanup for next test' }),
    });
  });

  // 23. Student creates certificate request after certificate revocation WITHOUT approved correction -> 403
  await t.test('23. Student creates certificate request after certificate revocation WITHOUT approved correction -> 403', async () => {
    // Insert a revoked certificate and revoked request for otherDeptStudent
    const fakeCertId = crypto.randomUUID();
    const fakeRequestId = crypto.randomUUID();
    const uniqueRevCertCode = `CERT-REV-${Date.now().toString().slice(-6)}-${crypto.randomUUID().slice(0, 4)}`;

    await db.query(`
      INSERT INTO certificate_requests (id, student_id, department_id, status, requested_by, created_at, updated_at)
      VALUES ($1, $2, 'd0000000-0000-0000-0000-000000000002', 'REVOKED', $3, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day')
    `, [fakeRequestId, otherDeptProfileId, otherDeptStudentId]);

    await db.query(`
      INSERT INTO certificates (id, certificate_id, request_id, student_id, institution_id, certificate_type, student_name_snapshot, roll_number_snapshot, course_snapshot, department_snapshot, issuing_authority, certificate_hash, status, issued_at, revoked_at)
      VALUES ($1, $2, $3, $4, 'a0000000-0000-0000-0000-000000000001', 'BE_DEGREE', 'Vikram Sen', '2022-IT-TEST', 'Bachelor of Technology', 'Information Technology', 'National Institute of Technology', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'REVOKED', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day')
    `, [fakeCertId, uniqueRevCertCode, fakeRequestId, otherDeptProfileId]);

    // Student tries to request certificate without any approved correction
    const reqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherDeptStudentToken}`,
      },
      body: JSON.stringify({
        certificate_type: 'BE_DEGREE',
        request_reason: 'Trying to request after revocation without correction',
      }),
    });

    assert.strictEqual(reqRes.status, 403);
    const reqData = await reqRes.json();
    assert.strictEqual(reqData.error.code, 'REVOKED_CERTIFICATE_CORRECTION_REQUIRED');
  });

  // 24. Student creates certificate request after certificate revocation WITH approved correction -> 201
  await t.test('24. Student creates certificate request after revocation WITH approved correction -> 201', async () => {
    const uniqueFixedRoll = `2022-IT-${Date.now().toString().slice(-4)}-${crypto.randomUUID().slice(0, 4)}`;
    // Submit correction for otherDeptStudent
    const corrRes = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherDeptStudentToken}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Vikram Sen Corrected',
        proposed_roll_number: uniqueFixedRoll,
        proposed_course: 'Bachelor of Technology in Information Technology',
        proposed_graduation_year: 2026,
        proposed_cgpa: 8.20,
        correction_reason: 'Post-revocation remediation',
      }),
    });
    assert.strictEqual(corrRes.status, 201);
    const corrData = await corrRes.json();
    const otherCorrId = corrData.correction.id;

    // Dept officer verifies
    const verRes = await fetch(`${baseUrl}/api/academic-corrections/${otherCorrId}/verify`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${otherDeptOfficerToken}` },
    });
    assert.strictEqual(verRes.status, 200);

    // Registrar approves
    const appRes = await fetch(`${baseUrl}/api/academic-corrections/${otherCorrId}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(appRes.status, 200);

    // Now otherDeptStudent creates certificate request -> should succeed (201)
    const reqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherDeptStudentToken}`,
      },
      body: JSON.stringify({
        certificate_type: 'BE_DEGREE',
        request_reason: 'Requesting new degree certificate after approved academic correction',
      }),
    });

    assert.strictEqual(reqRes.status, 201);
    const reqData = await reqRes.json();
    assert.ok(reqData.request);
    assert.strictEqual(reqData.request.status, 'PENDING_VERIFICATION');
  });

  // 25. Full end-to-end lifecycle: submit correction -> dept verifies -> registrar approves -> profile updated -> student requests new cert -> dept verifies cert -> registrar approves -> certificate generated
  await t.test('25. Full end-to-end lifecycle: correction workflow to certificate conferral', async () => {
    // Step A: Primary student (Rohan) submits certificate request with newly corrected profile
    const certReqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        certificate_type: 'BE_DEGREE',
        request_reason: 'Final graduation degree conferral with updated credentials',
      }),
    });

    assert.strictEqual(certReqRes.status, 201);
    const certReqData = await certReqRes.json();
    const requestId = certReqData.request.id;

    // Step B: Department Officer verifies certificate request
    const verifyRes = await fetch(`${baseUrl}/api/certificate-requests/${requestId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });
    assert.strictEqual(verifyRes.status, 200);

    // Step C: Registrar approves certificate request
    const appRes = await fetch(`${baseUrl}/api/certificate-requests/${requestId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(appRes.status, 200);

    // Step D: Registrar generates certificate PDF
    const genRes = await fetch(`${baseUrl}/api/certificate-requests/${requestId}/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(genRes.status, 201);
    const genData = await genRes.json();
    assert.ok(genData.certificate);
    assert.ok(genData.certificate.certificate_id);
    assert.strictEqual(genData.certificate.student_name_snapshot, 'Rohan K. Sharma');
    assert.strictEqual(genData.certificate.roll_number_snapshot, `${initialRollNumber}-CORR`);
  });

  // 26. Student creates academic correction while active certificate request is in progress -> 409
  await t.test('26. Student creates academic correction while active certificate request exists -> 409 ACTIVE_CERTIFICATE_REQUEST_EXISTS', async () => {
    // Insert an active certificate request for student2
    const activeReqId = crypto.randomUUID();
    await db.query(`
      INSERT INTO certificate_requests (id, student_id, department_id, status, requested_by, created_at, updated_at)
      VALUES ($1, $2, 'd0000000-0000-0000-0000-000000000001', 'PENDING_VERIFICATION', $3, NOW(), NOW())
    `, [activeReqId, profile2Id, student2UserId]);

    const corrRes = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta Modified',
        correction_reason: 'Trying to submit correction while cert request is active',
      }),
    });

    assert.strictEqual(corrRes.status, 409);
    const corrData = await corrRes.json();
    assert.strictEqual(corrData.error.code, 'ACTIVE_CERTIFICATE_REQUEST_EXISTS');

    // Clean up active request by rejecting it
    await db.query(`
      UPDATE certificate_requests
      SET status = 'REJECTED', rejection_reason = 'Rejected for testing', updated_at = NOW()
      WHERE id = $1
    `, [activeReqId]);
  });

  // 27. Student creates academic correction when prior certificate request was REJECTED -> 201
  await t.test('27. Student creates academic correction when prior certificate request was REJECTED -> 201', async () => {
    // student2 now only has REJECTED certificate requests (terminal state)
    const corrRes = await fetch(`${baseUrl}/api/academic-corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({
        proposed_full_name: 'Ananya Gupta Revised',
        proposed_cgpa: 9.10,
        correction_reason: 'Submitting correction after certificate request rejection',
      }),
    });

    assert.strictEqual(corrRes.status, 201);
    const corrData = await corrRes.json();
    assert.ok(corrData.correction);
    assert.strictEqual(corrData.correction.status, 'PENDING_VERIFICATION');
    assert.strictEqual(corrData.correction.proposed_full_name, 'Ananya Gupta Revised');
  });
});
