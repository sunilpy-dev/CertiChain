const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');

let server;
let baseUrl;

// Seeded / standard IDs for testing
const NIT_INST_ID = 'a0000000-0000-0000-0000-000000000001';
const CSE_DEPT_ID = 'd0000000-0000-0000-0000-000000000001';
const ECE_DEPT_ID = 'd0000000-0000-0000-0000-000000000002';
const FOREIGN_INST_ID = 'a0000000-0000-0000-0000-000000000999';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(() => {
  if (server) server.close();
});

test('Phase 10 — Multi-Tenant Institutional RBAC, Department Scoping & Authority Suite', async (t) => {
  // Generate Tokens for all 4 roles
  const platformAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000001',
      email: 'admin@certichain.local',
      role: 'PLATFORM_ADMIN',
    },
    config.jwt.secret
  );

  const registrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000002',
      email: 'registrar@nit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: NIT_INST_ID,
    },
    config.jwt.secret
  );

  const cseOfficerToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000003',
      email: 'officer.cse@nit.local',
      role: 'DEPARTMENT_OFFICER',
      institutionId: NIT_INST_ID,
      departmentId: CSE_DEPT_ID,
    },
    config.jwt.secret
  );

  const studentToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000004',
      email: 'aarav.kumar@student.nit.local',
      role: 'STUDENT',
      institutionId: NIT_INST_ID,
      departmentId: CSE_DEPT_ID,
    },
    config.jwt.secret
  );

  // 1. Platform Admin — Institution Creation & Management
  await t.test('1. Platform Admin can create and onboard new institution', async () => {
    const code = `TEST-INST-${Date.now()}`;
    const randomHex = Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const wallet = `0x${randomHex}`;
    const res = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Test Technological University',
        code,
        email_domain: 'test-inst.local',
        address: 'Test City, Campus 1',
        wallet_address: wallet,
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.institution.code, code);
  });

  // 2. Platform Admin — Department Management
  await t.test('2. Platform Admin can create a new academic department under an institution', async () => {
    const deptCode = `DEPT-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    const res = await fetch(`${baseUrl}/api/admin/departments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        institutionId: NIT_INST_ID,
        name: 'Artificial Intelligence & Data Science',
        code: deptCode,
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.department.code, deptCode);
  });

  // 3. Platform Admin — Reject Duplicate Department Code in Same Institution
  await t.test('3. Platform Admin is prevented from creating duplicate department code in same institution', async () => {
    const res = await fetch(`${baseUrl}/api/admin/departments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        institutionId: NIT_INST_ID,
        name: 'Computer Engineering Duplicate',
        code: 'CSE', // already exists in NIT
      }),
    });

    assert.strictEqual(res.status, 409);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'DUPLICATE_DEPARTMENT_CODE');
  });

  // 4. Platform Admin — Provision Registrar Authority
  await t.test('4. Platform Admin can provision an Institution Administrator / Registrar', async () => {
    const email = `reg.test.${Date.now()}@nit.local`;
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Dr. Test Registrar',
        email,
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: NIT_INST_ID,
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.user.role, 'INSTITUTION_ADMIN');
    assert.strictEqual(body.user.institutionId, NIT_INST_ID);
    assert.strictEqual(body.user.departmentId, null); // Registrar manages all departments
  });

  // 5. Platform Admin — Provision Department Officer
  await t.test('5. Platform Admin can provision a Department Officer with explicit institution + department', async () => {
    const email = `officer.test.${Date.now()}@nit.local`;
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Prof. Test Officer',
        email,
        password: 'Password@123',
        role: 'DEPARTMENT_OFFICER',
        institutionId: NIT_INST_ID,
        departmentId: CSE_DEPT_ID,
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.user.role, 'DEPARTMENT_OFFICER');
    assert.strictEqual(body.user.institutionId, NIT_INST_ID);
    assert.strictEqual(body.user.departmentId, CSE_DEPT_ID);
  });

  // 6. Security Invariant — Cross-tenant Department Assignment Rejection
  await t.test('6. Authority provisioning rejects cross-tenant department assignment', async () => {
    // Attempt to assign NIT Department (CSE) to a user in a different institution
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Hacker Officer',
        email: `cross.tenant.${Date.now()}@other.local`,
        password: 'Password@123',
        role: 'DEPARTMENT_OFFICER',
        institutionId: FOREIGN_INST_ID, // Non-existent or other institution
        departmentId: CSE_DEPT_ID, // belongs to NIT
      }),
    });

    assert.ok(res.status === 400 || res.status === 404);
  });

  // 7. Department Officer — Can Enroll Student into Own Department
  await t.test('7. Department Officer can enroll student into own assigned department with valid roll number', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const email = `student.${Date.now()}@student.nit.local`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Test CSE Student',
        email,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 9.15,
        grade: 'First Class with Distinction',
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.student.departmentId, CSE_DEPT_ID);
    assert.strictEqual(body.student.rollNumber, roll);
  });

  // 8. Department Officer — Cannot Manipulate Department ID in Payload
  await t.test('8. Department Officer attempting to specify another department ID is rejected', async () => {
    const roll = `2022-ECE-${Math.floor(1000 + Math.random() * 9000)}`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Malicious Attempt',
        email: `malicious.${Date.now()}@student.nit.local`,
        departmentId: ECE_DEPT_ID, // Attempting to provision for ECE while being CSE officer
        rollNumber: roll,
        course: 'Bachelor of Technology in Electronics Engineering',
      }),
    });

    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN_DEPARTMENT_ACCESS');
  });

  // 9. Department Officer — Cannot Manipulate Institution ID in Payload
  await t.test('9. Department Officer attempting to specify another institution ID is rejected', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Malicious Inst Attempt',
        email: `malicious.inst.${Date.now()}@student.nit.local`,
        institutionId: 'a0000000-0000-0000-0000-000000000999',
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });

    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');
  });

  // 10. Department-Specific Roll Number Validation (CSE dept rejecting ECE roll number)
  await t.test('10. Roll number validation rejects mismatched department code (e.g. ECE roll in CSE dept)', async () => {
    const invalidRoll = `2022-ECE-099`; // ECE code for a CSE department provisioning
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Wrong Dept Roll Student',
        email: `wrong.roll.${Date.now()}@student.nit.local`,
        rollNumber: invalidRoll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_ROLL_NUMBER_FORMAT');
  });

  // 11. Duplicate Roll Number Rejection
  await t.test('11. Duplicate roll number in same institution is rejected with 409', async () => {
    // First, create a valid student
    const roll = `2022-CSE-DUP${Math.floor(100 + Math.random() * 900)}`;
    await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Original Student',
        email: `dup1.${Date.now()}@student.nit.local`,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });

    // Attempt second enrollment with exact same roll number
    const res2 = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Duplicate Student',
        email: `dup2.${Date.now()}@student.nit.local`,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });

    assert.strictEqual(res2.status, 409);
    const body2 = await res2.json();
    assert.strictEqual(body2.error.code, 'DUPLICATE_ROLL_NUMBER');
  });

  // 12. Registrar — Can Enroll Students Across Departments in Own Institution
  await t.test('12. Registrar can enroll students across multiple departments in own institution', async () => {
    // Registrar enrolling in IT department (code: IT)
    const itDeptId = 'd0000000-0000-0000-0000-000000000002';
    const itRoll = `2022-IT-${Math.floor(1000 + Math.random() * 9000)}`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        fullName: 'Registrar Enrolled IT Student',
        email: `it.reg.${Date.now()}@student.nit.local`,
        departmentId: itDeptId,
        rollNumber: itRoll,
        course: 'Bachelor of Technology in Information Technology',
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.student.departmentId, itDeptId);
    assert.strictEqual(body.student.rollNumber, itRoll);
  });

  // 13. Registrar — Cannot Enroll in Another Institution
  await t.test('13. Registrar cannot provision students in another institution', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        fullName: 'Foreign Inst Student',
        email: `foreign.reg.${Date.now()}@other.local`,
        institutionId: 'a0000000-0000-0000-0000-000000000999',
        departmentId: CSE_DEPT_ID,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });

    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');
  });

  // 14. Department Officer — Student Listing Scoped Exclusively to Own Department
  await t.test('14. Department Officer GET /api/students returns only students in assigned department', async () => {
    const res = await fetch(`${baseUrl}/api/students`, {
      headers: { Authorization: `Bearer ${cseOfficerToken}` },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.students));
    // Verify EVERY student in list belongs to CSE_DEPT_ID
    for (const student of body.students) {
      assert.strictEqual(student.departmentId, CSE_DEPT_ID);
      assert.strictEqual(student.institutionId, NIT_INST_ID);
    }
  });

  // 15. Registrar — Student Listing Scoped to Institution
  await t.test('15. Registrar GET /api/students returns students across all departments in own institution', async () => {
    const res = await fetch(`${baseUrl}/api/students`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.students));
    for (const student of body.students) {
      assert.strictEqual(student.institutionId, NIT_INST_ID);
    }
  });

  // 16. Student — Forbidden from Accessing Student Listing or Provisioning
  await t.test('16. Student role is forbidden from listing or provisioning students', async () => {
    const resList = await fetch(`${baseUrl}/api/students`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(resList.status, 403);

    const resProv = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ fullName: 'Self Enroll' }),
    });
    assert.strictEqual(resProv.status, 403);
  });
});
