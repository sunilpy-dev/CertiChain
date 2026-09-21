const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const { ethers } = require('ethers');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const { institutionRepository, certificateRepository, auditLogRepository } = require('../src/repositories');
const blockchainService = require('../src/services/blockchainService');

let server;
let baseUrl;

// Seeded standard IDs
const NIT_INST_ID = 'a0000000-0000-0000-0000-000000000001';
const OTHER_INST_ID = 'a0000000-0000-0000-0000-000000000002';
const CSE_DEPT_ID = 'd0000000-0000-0000-0000-000000000001';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  // Ensure secondary institution and admin exist in DB for test
  await db.query(`
    INSERT INTO institutions (id, name, code, address, wallet_address, email_domain)
    VALUES ('a0000000-0000-0000-0000-000000000002', 'IIT Bombay', 'IITB-001', 'Powai, Mumbai', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8', 'iit.local')
    ON CONFLICT (code) DO NOTHING;
  `);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ('f0000000-0000-0000-0000-000000000099', 'a0000000-0000-0000-0000-000000000002', NULL, 'INSTITUTION_ADMIN', 'IIT Registrar', 'registrar@iit.local', '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
    ON CONFLICT (id) DO NOTHING;
  `);
});

test.after(() => {
  if (server) server.close();
});

test('Phase 10 — Certificate Revocation End-to-End Suite', async (t) => {
  const platformAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000001',
      email: 'admin@certichain.local',
      role: 'PLATFORM_ADMIN',
    },
    config.jwt.secret
  );

  const nitRegistrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000002',
      email: 'registrar@nit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: NIT_INST_ID,
    },
    config.jwt.secret
  );

  const otherRegistrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000099',
      email: 'registrar@iit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: OTHER_INST_ID,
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

  // Query seeded student profile for NIT
  const studentProfileRes = await db.query(
    'SELECT id, user_id FROM student_profiles WHERE institution_id = $1 LIMIT 1;',
    [NIT_INST_ID]
  );
  const studentId = studentProfileRes.rows[0]?.id;
  const studentUserId = studentProfileRes.rows[0]?.user_id || 'f0000000-0000-0000-0000-000000000004';
  assert.ok(studentId, 'Seeded student profile must exist for test');

  const studentToken = jwt.sign(
    {
      id: studentUserId,
      email: 'student@student.nit.local',
      role: 'STUDENT',
      institutionId: NIT_INST_ID,
    },
    config.jwt.secret
  );

  // Fetch NIT institution wallet address
  const nitInst = await institutionRepository.findById(NIT_INST_ID);
  const nitWallet = nitInst?.wallet_address || '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';

  // Seed a test certificate in ISSUED status
  const testCertId = `CERT-REVOKE-${Date.now()}`;
  const testCertHash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';

  const seededCert = await certificateRepository.create({
    certificate_id: testCertId,
    institution_id: NIT_INST_ID,
    student_id: studentId,
    certificate_type: 'DEGREE',
    student_name_snapshot: 'Sunil Sharma',
    roll_number_snapshot: '2022BCSE001',
    course_snapshot: 'Bachelor of Technology in Computer Science',
    department_snapshot: 'Computer Science and Engineering',
    graduation_year_snapshot: 2026,
    cgpa_snapshot: 9.10,
    grade_snapshot: 'First Class with Distinction',
    issuing_authority: 'Office of the Registrar, NIT',
    issue_date: new Date(),
    status: 'ISSUED',
    storage_key: `certificates/${testCertId}.pdf`,
    certificate_hash: testCertHash,
  });
  assert.ok(seededCert);

  // Setup blockchainService mock for the test
  const validRevokeTx = ethers.hexlify(ethers.randomBytes(32));
  const secondRevokeTx = ethers.hexlify(ethers.randomBytes(32));

  const originalVerifyReceipt = blockchainService.verifyTransactionReceipt.bind(blockchainService);
  const originalGetOnChain = blockchainService.getOnChainCertificate.bind(blockchainService);
  const originalVerifyIssuer = blockchainService.verifyIssuerWallet.bind(blockchainService);

  blockchainService.verifyTransactionReceipt = async (txHash) => {
    return {
      transactionHash: txHash,
      blockNumber: 200,
      blockHash: '0xblock200',
      from: nitWallet,
      to: blockchainService.contractAddress,
      status: 'CONFIRMED',
      confirmations: 2,
    };
  };

  blockchainService.getOnChainCertificate = async (certId) => {
    if (certId === testCertId) {
      return {
        certificateId: testCertId,
        certificateHash: `0x${testCertHash}`,
        issuerWallet: nitWallet,
        issuedAt: 1700000000,
        revokedAt: 1700009999,
        status: 2,
        statusName: 'REVOKED',
      };
    }
    return originalGetOnChain(certId);
  };

  blockchainService.verifyIssuerWallet = async (wallet) => {
    if (wallet.toLowerCase() === nitWallet.toLowerCase()) {
      return { isAuthorized: true, role: 'AUTHORIZED_ISSUER', ownerAddress: nitWallet };
    }
    return originalVerifyIssuer(wallet);
  };

  t.after(() => {
    blockchainService.verifyTransactionReceipt = originalVerifyReceipt;
    blockchainService.getOnChainCertificate = originalGetOnChain;
    blockchainService.verifyIssuerWallet = originalVerifyIssuer;
  });

  // 1. RBAC: Unauthorized roles cannot record revocation
  await t.test('1. Role Authorization: Non-admins cannot record revocation', async () => {
    // Student rejected
    const studentRes = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
        revocationReason: 'Academic misconduct confirmed by disciplinary committee.',
      }),
    });
    assert.strictEqual(studentRes.status, 403);

    // Department Officer rejected
    const deptRes = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseOfficerToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
        revocationReason: 'Academic misconduct confirmed by disciplinary committee.',
      }),
    });
    assert.strictEqual(deptRes.status, 403);
  });

  // 2. Validation: Revocation reason is strictly required and minimum 10 characters
  await t.test('2. Revocation Reason validation: Requires non-empty min 10 chars', async () => {
    // Missing reason
    const resNoReason = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nitRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
      }),
    });
    assert.strictEqual(resNoReason.status, 400);
    const bodyNoReason = await resNoReason.json();
    assert.strictEqual(bodyNoReason.error.code, 'INVALID_REVOCATION_REASON');

    // Too short reason
    const resShortReason = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nitRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
        revocationReason: 'Bad grade',
      }),
    });
    assert.strictEqual(resShortReason.status, 400);
    const bodyShortReason = await resShortReason.json();
    assert.strictEqual(bodyShortReason.error.code, 'INVALID_REVOCATION_REASON');
  });

  // 3. Multi-Tenant Scoping: Registrar from another institution cannot revoke
  await t.test('3. Multi-Tenant Isolation: Other institution registrar rejected', async () => {
    const resOther = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
        revocationReason: 'Academic misconduct confirmed by disciplinary committee.',
      }),
    });
    assert.strictEqual(resOther.status, 403);
    const bodyOther = await resOther.json();
    assert.strictEqual(bodyOther.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');
  });

  // 4. Successful Revocation Flow
  await t.test('4. Successful Revocation: Updates status to REVOKED, stores reason & logs audit', async () => {
    const revokeReason = 'Administrative degree re-issuance due to grade correction';

    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nitRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: validRevokeTx,
        revocationReason: revokeReason,
      }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.certificate.status, 'REVOKED');
    assert.strictEqual(body.certificate.revocation_reason, revokeReason);
    assert.ok(body.certificate.revoked_at);
    assert.strictEqual(body.transaction.transaction_hash, validRevokeTx);
    assert.strictEqual(body.transaction.tx_type, 'REVOKE');

    // Verify in database
    const dbCert = await certificateRepository.findByCertificateId(testCertId);
    assert.strictEqual(dbCert.status, 'REVOKED');
    assert.strictEqual(dbCert.revocation_reason, revokeReason);
    assert.ok(dbCert.revoked_at);

    // Verify blockchain_transactions record
    const txRes = await db.query(
      `SELECT * FROM blockchain_transactions WHERE certificate_id = $1 AND tx_type = 'REVOKE'`,
      [seededCert.id]
    );
    assert.strictEqual(txRes.rows.length, 1);
    assert.strictEqual(txRes.rows[0].transaction_hash, validRevokeTx);

    // Verify audit_logs record
    const auditRes = await db.query(
      `SELECT * FROM audit_logs WHERE action = 'CERTIFICATE_REVOKED' AND entity_id = $1`,
      [seededCert.id]
    );
    assert.strictEqual(auditRes.rows.length, 1);
    assert.strictEqual(auditRes.rows[0].institution_id, NIT_INST_ID);
    assert.strictEqual(auditRes.rows[0].metadata.revocation_reason, revokeReason);
    assert.strictEqual(auditRes.rows[0].metadata.transaction_hash, validRevokeTx);
  });

  // 5. Double Revocation: Cannot revoke an already revoked certificate
  await t.test('5. Double Revocation Prevention: Cannot re-revoke', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-revocation-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nitRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: secondRevokeTx,
        revocationReason: 'Second attempt to revoke already revoked certificate.',
      }),
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.error.code, 'CERTIFICATE_ALREADY_REVOKED');
  });

  // 6. Public Verification reflects REVOKED status and reason while preserving traceability
  await t.test('6. Public Verification: Returns REVOKED verdict with reason and metadata', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${testCertId}`);
    assert.strictEqual(res.status, 200);
    const body = await res.json();

    assert.strictEqual(body.verdict, 'REVOKED');
    assert.strictEqual(body.certificateId, testCertId);
    assert.strictEqual(body.revocationReason, 'Administrative degree re-issuance due to grade correction');
    assert.ok(body.revokedAt);
    assert.strictEqual(body.studentName, 'Sunil Sharma');
    assert.ok(body.course);
  });
});
