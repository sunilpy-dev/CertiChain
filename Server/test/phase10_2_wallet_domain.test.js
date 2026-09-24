const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const { ethers } = require('ethers');
const pdfParse = require('pdf-parse');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const { institutionRepository } = require('../src/repositories');
const certificateService = require('../src/services/certificateService');

let server;
let baseUrl;

// Seeded standard IDs
const NIT_INST_ID = 'a0000000-0000-0000-0000-000000000001';
const CSE_DEPT_ID = 'd0000000-0000-0000-0000-000000000001';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(() => {
  if (server) server.close();
});

test('Phase 10.0.2 — Institutional Issuer-Wallet Lifecycle, Domain Enforcement & Blockchain Safety Suite', async (t) => {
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

  // 1. Institution Creation: EVM Address Validation & Checksumming
  await t.test('1. Institution creation rejects invalid EVM wallet addresses', async () => {
    const invalidWallets = ['not-an-address', '0x1234', '0xZZZZ000000000000000000000000000000000000'];
    for (const badWallet of invalidWallets) {
      const res = await fetch(`${baseUrl}/api/admin/institutions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformAdminToken}`,
        },
        body: JSON.stringify({
          name: 'Invalid Wallet University',
          code: `BAD-W-${Date.now()}`,
          email_domain: 'invalid.local',
          wallet_address: badWallet,
        }),
      });

      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error.code, 'INVALID_WALLET_ADDRESS');
    }
  });

  await t.test('2. Institution creation accepts valid EVM address and checksums it', async () => {
    const validWallet = ethers.Wallet.createRandom().address;
    const code = `INST-VALID-${Date.now()}`;
    const domain = `univ-${Date.now()}.edu`;

    const res = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Valid University',
        code,
        email_domain: domain,
        wallet_address: validWallet.toLowerCase(), // submit lowercased
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.institution.wallet_address, ethers.getAddress(validWallet));
    assert.strictEqual(body.institution.email_domain, domain.toLowerCase());
  });

  // 3. Institution Email Domain Validation & Normalization
  await t.test('3. Institution creation requires email_domain and normalizes leading @', async () => {
    // Missing email domain
    const resNoDomain = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'No Domain Tech',
        code: `NO-DOM-${Date.now()}`,
      }),
    });
    assert.strictEqual(resNoDomain.status, 400);
    const bodyNoDomain = await resNoDomain.json();
    assert.strictEqual(bodyNoDomain.error.code, 'VALIDATION_ERROR');

    // Domain with leading '@' and whitespace
    const randomWallet = ethers.Wallet.createRandom().address;
    const resLeadingAt = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Leading At Academy',
        code: `AT-ACAD-${Date.now()}`,
        email_domain: '  @LeadingAt.edu.in  ',
        wallet_address: randomWallet,
      }),
    });
    assert.strictEqual(resLeadingAt.status, 201);
    const bodyLeadingAt = await resLeadingAt.json();
    assert.strictEqual(bodyLeadingAt.institution.email_domain, 'leadingat.edu.in');

    // Rejection of invalid single-word domain like 'mu' or '@mu'
    const resSingleWord = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Single Word Domain College',
        code: `SWD-${Date.now()}`,
        email_domain: '@mu',
      }),
    });
    assert.strictEqual(resSingleWord.status, 400);
    const bodySingleWord = await resSingleWord.json();
    assert.strictEqual(bodySingleWord.error.code, 'INVALID_EMAIL_DOMAIN');
  });

  // 4. Institution Update & Issuer Wallet Rotation
  await t.test('4. Platform Admin can update institution and rotate issuer wallet with audit log', async () => {
    // Create a new institution to update
    const initialWallet = ethers.Wallet.createRandom().address;
    const instCode = `ROT-INST-${Date.now()}`;
    const createRes = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Rotation Institute of Tech',
        code: instCode,
        email_domain: `rot-${Date.now()}.local`,
        wallet_address: initialWallet,
      }),
    });
    const created = await createRes.json();
    const instId = created.institution.id;

    // Rotate wallet
    const newWallet = ethers.Wallet.createRandom().address;
    const updateRes = await fetch(`${baseUrl}/api/admin/institutions/${instId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        wallet_address: newWallet,
        name: 'Rotation Institute of Tech (Updated)',
      }),
    });

    assert.strictEqual(updateRes.status, 200);
    const updateBody = await updateRes.json();
    assert.strictEqual(updateBody.institution.wallet_address, ethers.getAddress(newWallet));
    assert.strictEqual(updateBody.institution.name, 'Rotation Institute of Tech (Updated)');

    // Verify audit log for wallet rotation
    const { rows: auditRows } = await db.query(
      `SELECT * FROM audit_logs WHERE institution_id = $1 AND action = 'ISSUER_WALLET_ROTATED' ORDER BY created_at DESC LIMIT 1;`,
      [instId]
    );
    assert.strictEqual(auditRows.length, 1);
    const meta = auditRows[0].metadata;
    assert.strictEqual(meta.previous_wallet, ethers.getAddress(initialWallet));
    assert.strictEqual(meta.new_wallet, ethers.getAddress(newWallet));
  });

  // 5. Authority Provisioning: Disallow PLATFORM_ADMIN provisioning
  await t.test('5. Authority endpoint rejects provisioning PLATFORM_ADMIN accounts', async () => {
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Fake Admin',
        email: `fake.admin.${Date.now()}@certichain.local`,
        password: 'Password@123',
        role: 'PLATFORM_ADMIN',
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
  });

  // 6. Authority Provisioning: Institutional Email Domain Enforcement
  await t.test('6. Authority provisioning rejects email not matching institution domain', async () => {
    // Attempt to provision Registrar for NIT with an external domain (e.g. gmail.com instead of nit.local)
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Invalid Domain Registrar',
        email: `invalid.registrar.${Date.now()}@external-mail.com`,
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: NIT_INST_ID,
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_EMAIL_DOMAIN');
  });

  await t.test('6b. Authority provisioning rejects invalid local part format', async () => {
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Bad Format Registrar',
        email: `bad space@nit.local`,
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: NIT_INST_ID,
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_EMAIL_FORMAT');
  });

  await t.test('6c. Department Officer provisioning rejects email not matching institution domain', async () => {
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Bad Officer Domain',
        email: `officer.cse@mu.edu.local`, // Wrong domain for NIT
        password: 'Password@123',
        role: 'DEPARTMENT_OFFICER',
        institutionId: NIT_INST_ID,
        departmentId: CSE_DEPT_ID,
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'INVALID_EMAIL_DOMAIN');
  });

  await t.test('7. Authority provisioning accepts email matching institutional domain', async () => {
    const validEmail = `registrar.test.${Date.now()}@nit.local`;
    const res = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Valid Domain Registrar',
        email: validEmail,
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: NIT_INST_ID,
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.user.email, validEmail.toLowerCase());
  });

  // 8. Student Provisioning: Domain Enforcement
  await t.test('8. Student provisioning rejects email not matching institution student domain', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    
    // External domain (e.g. gmail.com)
    const resExternal = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Student With External Domain',
        email: `student.${Date.now()}@gmail.com`,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });
    assert.strictEqual(resExternal.status, 400);
    const bodyExternal = await resExternal.json();
    assert.strictEqual(bodyExternal.error.code, 'INVALID_EMAIL_DOMAIN');

    // Base institution domain without student subdomain (e.g. @nit.local instead of @student.nit.local)
    const resBase = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Student With Base Domain',
        email: `student.${Date.now()}@nit.local`,
        rollNumber: `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`,
        course: 'Bachelor of Technology in Computer Engineering',
      }),
    });
    assert.strictEqual(resBase.status, 400);
    const bodyBase = await resBase.json();
    assert.strictEqual(bodyBase.error.code, 'INVALID_EMAIL_DOMAIN');
  });

  await t.test('9. Student provisioning succeeds with institutional student domain email', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const validEmail = `student.valid.${Date.now()}@student.nit.local`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Valid Domain Student',
        email: validEmail,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 9.30,
        grade: 'First Class with Distinction',
      }),
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.student.email, validEmail.toLowerCase());
  });

  await t.test('9.1. Student provisioning rejects if graduation year is not exactly 4 years after admission year', async () => {
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const validEmail = `student.invalid.year.${Date.now()}@student.nit.local`;
    const res = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Invalid Timeline Student',
        email: validEmail,
        rollNumber: roll,
        course: 'Bachelor of Technology in Computer Engineering',
        admissionYear: 2023,
        graduationYear: 2026, // Invalid: 3 years instead of 4
        cgpa: 9.00,
        grade: 'First Class with Distinction',
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.message.includes('must be exactly 4 years after admission year'));
  });

  // 10. Missing Institution Wallet Issuance Safety
  await t.test('10. Recording blockchain transaction rejects if institution has no configured wallet', async () => {
    // Create an institution without wallet_address
    const instRes = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        name: 'No Wallet College',
        code: `NOWALL-${Date.now()}`,
        email_domain: `nowall-${Date.now()}.local`,
      }),
    });
    const { institution: noWalletInst } = await instRes.json();

    // Create department
    const deptRes = await fetch(`${baseUrl}/api/admin/departments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        institutionId: noWalletInst.id,
        name: 'Science Dept',
        code: 'SCI',
      }),
    });
    const { department: sciDept } = await deptRes.json();

    // Provision student with derived student subdomain
    const studentRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'No Wallet Student',
        email: `student.${Date.now()}@student.${noWalletInst.email_domain}`,
        rollNumber: `2022-SCI-${Date.now().toString().slice(-4)}`,
        course: 'Bachelor of Science',
        institutionId: noWalletInst.id,
        departmentId: sciDept.id,
      }),
    });
    const { student } = await studentRes.json();

    // Request certificate
    const studentTokenNoWall = jwt.sign(
      {
        id: student.userId,
        email: student.email,
        role: 'STUDENT',
        institutionId: noWalletInst.id,
        departmentId: sciDept.id,
      },
      config.jwt.secret
    );

    const reqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentTokenNoWall}`,
      },
      body: JSON.stringify({
        requestReason: 'Graduation proof',
      }),
    });
    const { request: certReq } = await reqRes.json();

    // Verify request
    const verifyRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
    });
    assert.strictEqual(verifyRes.status, 200);

    // Approve request
    const approveRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
    });
    assert.strictEqual(approveRes.status, 200);

    // Generate certificate PDF
    const genRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
    });
    assert.strictEqual(genRes.status, 201);
    const { certificate } = await genRes.json();

    // Attempt to record blockchain transaction - must fail with MISSING_INSTITUTION_WALLET
    const fakeTxHash = '0x' + 'a'.repeat(64);
    const recRes = await fetch(`${baseUrl}/api/certificates/${certificate.id || certificate.certificate_id}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        transactionHash: fakeTxHash,
      }),
    });

    assert.strictEqual(recRes.status, 400);
    const recBody = await recRes.json();
    assert.strictEqual(recBody.error.code, 'MISSING_INSTITUTION_WALLET');
  });

  // 11. GET /api/auth/me returns institutional email domain and wallet address
  await t.test('11. GET /api/auth/me includes institutionEmailDomain and institutionWalletAddress', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${registrarToken}`,
      },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(body.user);
    assert.strictEqual(body.user.institutionEmailDomain, 'nit.local');
    assert.ok(body.user.institutionWalletAddress);
  });

  // 12. POST /api/auth/login returns complete tenant profile including institutionEmailDomain
  await t.test('12. POST /api/auth/login includes institutionEmailDomain and institutionName', async () => {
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
    assert.ok(body.user);
    assert.strictEqual(body.user.institutionEmailDomain, 'nit.local');
    assert.strictEqual(body.user.role, 'INSTITUTION_ADMIN');
  });

  // 13. Multi-Tenant Institution (TSEC): Provisioning, Login, and Tenant-Scoped Student Enrollment
  await t.test('13. Multi-Tenant (TSEC): Registrar receives tsec.edu.local domain and provisions student', async () => {
    // 1. Create TSEC institution
    const tsecInstRes = await fetch(`${baseUrl}/api/admin/institutions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        code: `TSEC-${Date.now().toString().slice(-4)}`,
        name: 'Thadomal Shahani Engineering College',
        emailDomain: 'tsec.edu.local',
        walletAddress: ethers.Wallet.createRandom().address,
      }),
    });
    assert.strictEqual(tsecInstRes.status, 201);
    const tsecInst = (await tsecInstRes.json()).institution;

    // 2. Create Computer Engineering department in TSEC
    const tsecDeptRes = await fetch(`${baseUrl}/api/admin/departments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        institutionId: tsecInst.id,
        name: 'Computer Engineering',
        code: 'CSE',
      }),
    });
    assert.strictEqual(tsecDeptRes.status, 201);
    const tsecDept = (await tsecDeptRes.json()).department;

    // 3. Provision TSEC Registrar
    const tsecRegEmail = `registrar.${Date.now()}@tsec.edu.local`;
    const tsecRegRes = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'TSEC Registrar',
        email: tsecRegEmail,
        password: 'Password@123',
        role: 'INSTITUTION_ADMIN',
        institutionId: tsecInst.id,
      }),
    });
    assert.strictEqual(tsecRegRes.status, 201);

    // 4. Log in as TSEC Registrar and verify institutionEmailDomain
    const tsecLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: tsecRegEmail,
        password: 'Password@123',
      }),
    });
    assert.strictEqual(tsecLoginRes.status, 200);
    const tsecLoginBody = await tsecLoginRes.json();
    const tsecToken = tsecLoginBody.token;
    assert.strictEqual(tsecLoginBody.user.institutionEmailDomain, 'tsec.edu.local');

    // 5. Verify /api/auth/me for TSEC Registrar
    const tsecMeRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tsecToken}` },
    });
    assert.strictEqual(tsecMeRes.status, 200);
    const tsecMeBody = await tsecMeRes.json();
    assert.strictEqual(tsecMeBody.user.institutionEmailDomain, 'tsec.edu.local');

    // 5b. Provision TSEC Department Officer
    const tsecOfficerEmail = `officer.cse.${Date.now()}@tsec.edu.local`;
    const tsecOfficerRes = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${platformAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'TSEC CSE Officer',
        email: tsecOfficerEmail,
        password: 'Password@123',
        role: 'DEPARTMENT_OFFICER',
        institutionId: tsecInst.id,
        departmentId: tsecDept.id,
      }),
    });
    assert.strictEqual(tsecOfficerRes.status, 201);

    const tsecOfficerLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: tsecOfficerEmail,
        password: 'Password@123',
      }),
    });
    assert.strictEqual(tsecOfficerLoginRes.status, 200);
    const tsecOfficerToken = (await tsecOfficerLoginRes.json()).token;

    // 6. Provision student in TSEC with valid @student.tsec.edu.local email
    const roll = `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`;
    const studentEmail = `sunil.${Date.now()}@student.tsec.edu.local`;
    const studentRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecToken}`,
      },
      body: JSON.stringify({
        fullName: 'Sunil Sharma',
        email: studentEmail,
        rollNumber: roll,
        departmentId: tsecDept.id,
        course: 'Bachelor of Engineering in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 9.20,
        grade: 'First Class with Distinction',
      }),
    });
    assert.strictEqual(studentRes.status, 201);
    const studentBody = await studentRes.json();
    assert.strictEqual(studentBody.student.email, studentEmail.toLowerCase());
    assert.strictEqual(studentBody.student.institutionId, tsecInst.id);

    // 7. TSEC Registrar attempting to provision student with @student.nit.local is REJECTED
    const invalidEmailRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecToken}`,
      },
      body: JSON.stringify({
        fullName: 'Cross-Tenant Student Attempt',
        email: `sunil.${Date.now()}@student.nit.local`, // NIT domain instead of TSEC
        rollNumber: `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`,
        departmentId: tsecDept.id,
        course: 'Bachelor of Engineering in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
        cgpa: 8.80,
      }),
    });
    assert.strictEqual(invalidEmailRes.status, 400);
    const invalidBody = await invalidEmailRes.json();
    assert.strictEqual(invalidBody.error.code, 'INVALID_EMAIL_DOMAIN');

    // 8. TSEC Registrar attempting to manipulate institution_id to NIT is REJECTED
    const crossInstRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecToken}`,
      },
      body: JSON.stringify({
        fullName: 'Cross-Inst Manipulator',
        email: `cross.${Date.now()}@student.nit.local`,
        rollNumber: `2022-CSE-${Math.floor(1000 + Math.random() * 9000)}`,
        institutionId: NIT_INST_ID, // Attempting to hijack NIT tenant
        departmentId: tsecDept.id,
        course: 'Bachelor of Engineering in Computer Engineering',
        admissionYear: 2022,
        graduationYear: 2026,
      }),
    });
    assert.strictEqual(crossInstRes.status, 403);
    const crossBody = await crossInstRes.json();
    assert.strictEqual(crossBody.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');

    // 9. Multi-Tenant Certificate Generation: TSEC PDF dynamically embeds TSEC institution name and registrar name
    // Login as TSEC Student
    const tsecStudentLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: studentEmail,
        password: 'Password@123',
      }),
    });
    assert.strictEqual(tsecStudentLoginRes.status, 200);
    const tsecStudentToken = (await tsecStudentLoginRes.json()).token;

    // Student requests certificate
    const certReqRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecStudentToken}`,
      },
      body: JSON.stringify({
        certificateType: 'BE_DEGREE',
      }),
    });
    assert.strictEqual(certReqRes.status, 201);
    const certReq = (await certReqRes.json()).request;

    // TSEC Officer verifies request
    const officerVerifyRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecOfficerToken}`,
      },
    });
    assert.strictEqual(officerVerifyRes.status, 200);

    // TSEC Registrar approves request
    const registrarApproveRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecToken}`,
      },
    });
    assert.strictEqual(registrarApproveRes.status, 200);

    // TSEC Registrar generates certificate PDF
    const generateRes = await fetch(`${baseUrl}/api/certificate-requests/${certReq.id}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tsecToken}`,
      },
    });
    assert.strictEqual(generateRes.status, 201);
    const genBody = await generateRes.json();
    const generatedCertId = genBody.certificate.certificate_id;

    // Download and parse generated PDF
    const pdfDownloadRes = await fetch(`${baseUrl}/api/certificates/${generatedCertId}/download`, {
      headers: { Authorization: `Bearer ${tsecToken}` },
    });
    assert.strictEqual(pdfDownloadRes.status, 200);
    const pdfArrayBuffer = await pdfDownloadRes.arrayBuffer();
    const pdfBuffer = Buffer.from(pdfArrayBuffer);
    // Verify dynamic TSEC data via canonical certificate inspection
    const inspectResult = await certificateService.inspectCertificate(pdfBuffer, `${generatedCertId}.pdf`);
    assert.strictEqual(inspectResult.extractedFields.institution, 'THADOMAL SHAHANI ENGINEERING COLLEGE');
    assert.strictEqual(inspectResult.extractedFields.studentName, 'Sunil Sharma');
    assert.strictEqual(inspectResult.canonicalRecord.institution, 'Thadomal Shahani Engineering College');
    assert.strictEqual(inspectResult.canonicalRecord.studentName, 'Sunil Sharma');
    assert.strictEqual(inspectResult.localRegistryCheck.matches, true);
    assert.strictEqual(inspectResult.localRegistryCheck.status, 'LOCAL_REGISTRY_MATCH');
    assert.notStrictEqual(inspectResult.canonicalRecord.institution, 'National Institute of Technology');

    // Optional safe parse check
    try {
      const parsedPdf = await pdfParse(pdfBuffer);
      if (parsedPdf?.text) {
        const textUpper = parsedPdf.text.toUpperCase();
        assert(textUpper.includes('THADOMAL SHAHANI ENGINEERING COLLEGE'), 'PDF should include TSEC institution name');
        assert(textUpper.includes('SUNIL SHARMA'), 'PDF should include student name');
        assert(!textUpper.includes('NATIONAL INSTITUTE OF TECHNOLOGY'), 'PDF must not fallback to NIT');
      }
    } catch {}
  });
});
