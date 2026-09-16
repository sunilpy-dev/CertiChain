const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const http = require('http');
const jwt = require('jsonwebtoken');
const config = require('../src/config/env');
const { authenticate, authorize, requireInstitutionScope, requireDepartmentScope } = require('../src/middleware/auth');
const { errorHandler } = require('../src/middleware/errorHandler');

// Create test app with protected routes for each role and boundary
const testApp = express();
testApp.use(express.json());

// Role-protected endpoints
testApp.get('/api/test/platform-only', authenticate, authorize(['PLATFORM_ADMIN']), (req, res) => {
  res.json({ message: 'Platform Admin Access Granted' });
});

testApp.get('/api/test/institution-admin-only', authenticate, authorize(['INSTITUTION_ADMIN']), (req, res) => {
  res.json({ message: 'Institution Admin Access Granted' });
});

testApp.get('/api/test/department-officer-only', authenticate, authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN']), (req, res) => {
  res.json({ message: 'Department Review Access Granted' });
});

testApp.get('/api/test/student-only', authenticate, authorize(['STUDENT']), (req, res) => {
  res.json({ message: 'Student Access Granted' });
});

// Boundary-protected endpoints
testApp.get('/api/test/institutions/:institutionId/data', authenticate, authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']), requireInstitutionScope('institutionId'), (req, res) => {
  res.json({ message: `Institution ${req.params.institutionId} Data Accessed` });
});

testApp.get('/api/test/departments/:departmentId/data', authenticate, authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']), requireDepartmentScope('departmentId'), (req, res) => {
  res.json({ message: `Department ${req.params.departmentId} Data Accessed` });
});

testApp.use(errorHandler);

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(testApp);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(() => {
  if (server) server.close();
});

test('RBAC & Multi-Tenant Boundary Enforcement Suite', async (t) => {

  const platformAdminToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000001', role: 'PLATFORM_ADMIN' },
    config.jwt.secret
  );

  const institutionAdminToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000002', role: 'INSTITUTION_ADMIN', institutionId: 'a0000000-0000-0000-0000-000000000001' },
    config.jwt.secret
  );

  const deptOfficerToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000003', role: 'DEPARTMENT_OFFICER', institutionId: 'a0000000-0000-0000-0000-000000000001', departmentId: 'd0000000-0000-0000-0000-000000000001' },
    config.jwt.secret
  );

  const studentToken = jwt.sign(
    { id: 'f0000000-0000-0000-0000-000000000004', role: 'STUDENT', institutionId: 'a0000000-0000-0000-0000-000000000001' },
    config.jwt.secret
  );

  await t.test('1. Role Check — Platform Admin can access platform-level routes', async () => {
    const res = await fetch(`${baseUrl}/api/test/platform-only`, {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.strictEqual(res.status, 200);
  });

  await t.test('2. Role Check — Institution Admin cannot access platform-admin-only routes', async () => {
    const res = await fetch(`${baseUrl}/api/test/platform-only`, {
      headers: { Authorization: `Bearer ${institutionAdminToken}` },
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN');
  });

  await t.test('3. Role Check — Student cannot access institution admin routes', async () => {
    const res = await fetch(`${baseUrl}/api/test/institution-admin-only`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN');
  });

  await t.test('4. Role Check — Student cannot access department officer routes', async () => {
    const res = await fetch(`${baseUrl}/api/test/department-officer-only`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN');
  });

  await t.test('5. Role Check — Department Officer can access department verification routes', async () => {
    const res = await fetch(`${baseUrl}/api/test/department-officer-only`, {
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });
    assert.strictEqual(res.status, 200);
  });

  await t.test('6. Boundary Check — Institution Admin can access data in their own institution', async () => {
    const res = await fetch(`${baseUrl}/api/test/institutions/a0000000-0000-0000-0000-000000000001/data`, {
      headers: { Authorization: `Bearer ${institutionAdminToken}` },
    });
    assert.strictEqual(res.status, 200);
  });

  await t.test('7. Boundary Check — Institution Admin CANNOT access data of another institution', async () => {
    const foreignInstitutionId = 'a0000000-0000-0000-0000-000000000999';
    const res = await fetch(`${baseUrl}/api/test/institutions/${foreignInstitutionId}/data`, {
      headers: { Authorization: `Bearer ${institutionAdminToken}` },
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');
  });

  await t.test('8. Boundary Check — Platform Admin CAN access across institutions', async () => {
    const foreignInstitutionId = 'a0000000-0000-0000-0000-000000000999';
    const res = await fetch(`${baseUrl}/api/test/institutions/${foreignInstitutionId}/data`, {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.strictEqual(res.status, 200);
  });

  await t.test('9. Boundary Check — Department Officer can access their assigned department', async () => {
    const res = await fetch(`${baseUrl}/api/test/departments/d0000000-0000-0000-0000-000000000001/data`, {
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });
    assert.strictEqual(res.status, 200);
  });

  await t.test('10. Boundary Check — Department Officer CANNOT access another department in same institution', async () => {
    const otherDepartmentId = 'd0000000-0000-0000-0000-000000000002'; // IT department
    const res = await fetch(`${baseUrl}/api/test/departments/${otherDepartmentId}/data`, {
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });
    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'FORBIDDEN_DEPARTMENT_ACCESS');
  });

});
