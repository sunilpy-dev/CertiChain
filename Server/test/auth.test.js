const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const { userRepository } = require('../src/repositories');

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(() => {
  if (server) server.close();
});

test('Authentication & User Management Integration Suite', async (t) => {

  const testEmail = `student.test.${Date.now()}@example.com`;
  let studentToken = '';

  await t.test('1. Registration — Should successfully register a new student account', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Student',
        email: testEmail,
        password: 'Password123!',
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.ok(body.token, 'Token must be returned');
    assert.ok(body.user, 'User object must be returned');
    assert.strictEqual(body.user.email, testEmail);
    assert.strictEqual(body.user.role, 'STUDENT');
    assert.strictEqual(body.user.password_hash, undefined, 'Password hash must never be returned');

    studentToken = body.token;

    // Verify in database that password was hashed
    const dbUser = await userRepository.findByEmail(testEmail);
    const isBcrypt = dbUser.password_hash.startsWith('$2a$') || dbUser.password_hash.startsWith('$2b$');
    assert.ok(isBcrypt, 'Password must be stored as bcrypt hash');
    assert.notStrictEqual(dbUser.password_hash, 'Password123!', 'Plaintext password must not be stored');
  });

  await t.test('2. Registration — Should reject duplicate email with 409 Conflict', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Duplicate Student',
        email: testEmail,
        password: 'Password123!',
      }),
    });

    assert.strictEqual(res.status, 409);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  await t.test('3. Registration — Should reject short password (< 8 chars)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Short Pass',
        email: `shortpass.${Date.now()}@example.com`,
        password: '123',
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
  });

  await t.test('4. Registration — Should reject privileged role self-registration with 403 Forbidden', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Attacker Admin',
        email: `fakeadmin.${Date.now()}@example.com`,
        password: 'Password123!',
        role: 'INSTITUTION_ADMIN',
      }),
    });

    assert.strictEqual(res.status, 403);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'PRIVILEGED_ROLE_FORBIDDEN');
  });

  await t.test('5. Login — Should successfully log in with valid credentials', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'registrar@nit.local',
        password: 'Password@123',
      }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(body.token);
    assert.strictEqual(body.user.role, 'INSTITUTION_ADMIN');
    assert.strictEqual(body.user.email, 'registrar@nit.local');
    assert.strictEqual(body.user.password_hash, undefined);

    const decoded = jwt.verify(body.token, config.jwt.secret);
    assert.strictEqual(decoded.role, 'INSTITUTION_ADMIN');
    assert.strictEqual(decoded.email, 'registrar@nit.local');
  });

  await t.test('6. Login — Should reject wrong password with 401 Invalid Credentials', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'registrar@nit.local',
        password: 'WrongPassword!',
      }),
    });

    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_CREDENTIALS');
  });

  await t.test('7. Login — Should reject non-existent user with 401 Invalid Credentials', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nonexistent@example.com',
        password: 'Password123!',
      }),
    });

    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_CREDENTIALS');
  });

  await t.test('8. /api/auth/me — Should return safe profile for authenticated user', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(body.user);
    assert.strictEqual(body.user.email, testEmail);
    assert.strictEqual(body.user.role, 'STUDENT');
    assert.strictEqual(body.user.password_hash, undefined);
  });

  await t.test('9. /api/auth/me — Should reject missing token with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'UNAUTHENTICATED');
  });

  await t.test('10. /api/auth/me — Should reject tampered/invalid token with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer fake.invalid.token' },
    });

    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_TOKEN');
  });

  await t.test('11. /api/auth/me — Should reject expired token with 401 EXPIRED_TOKEN', async () => {
    const expiredToken = jwt.sign(
      { id: 'f0000000-0000-0000-0000-000000000004', email: 'aarav.kumar@student.nit.local', role: 'STUDENT' },
      config.jwt.secret,
      { expiresIn: '-1s' }
    );

    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });

    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'EXPIRED_TOKEN');
  });

});
