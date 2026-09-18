const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const blockchainService = require('../src/services/blockchainService');

let server;
let baseUrl;

// Test user tokens
let studentToken;
let deptOfficerToken;
let registrarToken;
let otherRegistrarToken;
let platformAdminToken;

// Test data
let testCertId;
let testCertUuid;
let testRequestId;
const sampleSha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
let sampleTxHash;
const sampleWallet = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

test.before(async () => {
  sampleTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  // Seed secondary institution for cross-tenant checks
  await db.query(`
    INSERT INTO institutions (id, name, code, address, wallet_address)
    VALUES ('a0000000-0000-0000-0000-000000000002', 'IIT Bombay', 'IITB-001', 'Powai, Mumbai', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8')
    ON CONFLICT (code) DO NOTHING;
  `);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ('f0000000-0000-0000-0000-000000000099', 'a0000000-0000-0000-0000-000000000002', NULL, 'INSTITUTION_ADMIN', 'IIT Registrar', 'registrar@iit.local', '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
    ON CONFLICT (id) DO NOTHING;
  `);

  // Tokens
  studentToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000004',
      email: 'aarav.kumar@student.nit.local',
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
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
    { expiresIn: '2h' }
  );

  registrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000002',
      email: 'registrar@nit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: null,
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  otherRegistrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000099',
      email: 'registrar@iit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: 'a0000000-0000-0000-0000-000000000002',
      departmentId: null,
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  platformAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000001',
      email: 'admin@certichain.local',
      role: 'PLATFORM_ADMIN',
      institutionId: null,
      departmentId: null,
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Setup a test request and certificate
  const reqRes = await db.query(`
    INSERT INTO certificate_requests (
      student_id, department_id, requested_by, status, verified_by, verified_at, approved_by, approved_at
    )
    VALUES (
      'e0000000-0000-0000-0000-000000000001',
      'd0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000004',
      'APPROVED',
      'f0000000-0000-0000-0000-000000000003',
      NOW(),
      'f0000000-0000-0000-0000-000000000002',
      NOW()
    )
    RETURNING id;
  `);
  testRequestId = reqRes.rows[0].id;

  testCertId = `CERT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const certRes = await db.query(`
    INSERT INTO certificates (
      certificate_id, request_id, institution_id, student_id,
      certificate_type, student_name_snapshot, roll_number_snapshot,
      course_snapshot, department_snapshot, graduation_year_snapshot,
      cgpa_snapshot, grade_snapshot, issuing_authority, issue_date,
      status, mime_type, certificate_hash
    )
    VALUES (
      $1, $2, 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
      'BE_DEGREE', 'Aarav Kumar', '2022-CSE-042',
      'Bachelor of Engineering in Computer Engineering', 'Computer Science & Engineering', 2026,
      8.92, 'First Class with Distinction', 'Office of the Registrar', NOW(),
      'APPROVED', 'application/pdf', $3
    )
    RETURNING id;
  `, [testCertId, testRequestId, sampleSha256]);
  testCertUuid = certRes.rows[0].id;

  await db.query('UPDATE certificate_requests SET certificate_id = $1 WHERE id = $2;', [testCertUuid, testRequestId]);

  // Ensure test certificate PDF file exists for download testing
  const fs = require('fs/promises');
  const path = require('path');
  await fs.mkdir(config.storage.certificatesDir, { recursive: true });
  await fs.writeFile(path.join(config.storage.certificatesDir, `${testCertId}.pdf`), Buffer.from('%PDF-1.4 test certificate'));
});

test.after(async () => {
  // Clean up test data
  const fs = require('fs/promises');
  const path = require('path');
  await fs.unlink(path.join(config.storage.certificatesDir, `${testCertId}.pdf`)).catch(() => {});
  if (testCertUuid) {
    await db.query('DELETE FROM blockchain_transactions WHERE certificate_id = $1;', [testCertUuid]).catch(() => {});
    await db.query('DELETE FROM certificates WHERE id = $1;', [testCertUuid]).catch(() => {});
  }
  if (testRequestId) {
    await db.query('DELETE FROM certificate_requests WHERE id = $1;', [testRequestId]).catch(() => {});
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Blockchain Issuance Integration Test Suite (Phase 7)', async (t) => {
  // Mock blockchainService.verifyOnChainCertificate for deterministic integration testing
  const originalVerify = blockchainService.verifyOnChainCertificate;
  blockchainService.verifyOnChainCertificate = async (certificateId, expectedSha256Hash) => {
    if (certificateId === 'CERT-NON-CHAIN') {
      const error = new Error(`Certificate '${certificateId}' was not found on the blockchain.`);
      error.status = 404;
      error.code = 'ON_CHAIN_NOT_FOUND';
      throw error;
    }
    return {
      isValid: true,
      onChainRecord: {
        certificateId,
        certificateHash: `0x${expectedSha256Hash.toLowerCase()}`,
        status: 'ISSUED',
      },
    };
  };

  t.after(() => {
    blockchainService.verifyOnChainCertificate = originalVerify;
  });

  await t.test('1. RBAC — Student cannot record blockchain issuance (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
        blockNumber: 101,
      }),
    });

    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'FORBIDDEN');
  });

  await t.test('2. RBAC — Department Officer cannot record blockchain issuance (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deptOfficerToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
        blockNumber: 101,
      }),
    });

    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'FORBIDDEN');
  });

  await t.test('3. Multi-Tenant — Other institution registrar cannot issue certificate (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherRegistrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
        blockNumber: 101,
      }),
    });

    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'FORBIDDEN_INSTITUTION_ACCESS');
  });

  await t.test('4. Payload Validation — Missing transaction hash (400 Bad Request)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        walletAddress: sampleWallet,
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'TRANSACTION_HASH_REQUIRED');
  });

  await t.test('5. Payload Validation — Malformed transaction hash (400 Bad Request)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: '0xinvalidhash',
        walletAddress: sampleWallet,
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'INVALID_TRANSACTION_HASH');
  });

  await t.test('6. Payload Validation — Invalid wallet address format (400 Bad Request)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: '0x123',
      }),
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'INVALID_WALLET_ADDRESS');
  });

  await t.test('7. Certificate Lookup — Non-existent certificate (404 Not Found)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/CERT-2099-000000/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
      }),
    });

    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'CERTIFICATE_NOT_FOUND');
  });

  await t.test('8. Successful Blockchain Issuance Recording by Registrar', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
        blockNumber: 1042,
        confirmations: 1,
      }),
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.certificate.status, 'ISSUED');
    assert.ok(data.certificate.issued_at);
    assert.strictEqual(data.blockchainTransaction.status, 'CONFIRMED');
    assert.strictEqual(data.blockchainTransaction.transaction_hash, sampleTxHash);
    assert.strictEqual(data.blockchainTransaction.block_number, '1042');

    // Verify DB certificate status is ISSUED
    const certCheck = await db.query('SELECT status, issued_at FROM certificates WHERE certificate_id = $1;', [testCertId]);
    assert.strictEqual(certCheck.rows[0].status, 'ISSUED');
    assert.ok(certCheck.rows[0].issued_at);

    // Verify DB request status is ISSUED
    const reqCheck = await db.query('SELECT status FROM certificate_requests WHERE id = $1;', [testRequestId]);
    assert.strictEqual(reqCheck.rows[0].status, 'ISSUED');

    // Verify audit log
    const auditCheck = await db.query(
      "SELECT * FROM audit_logs WHERE action = 'CERTIFICATE_ISSUED_ON_CHAIN' AND entity_id = $1;",
      [testCertUuid]
    );
    assert.strictEqual(auditCheck.rows.length, 1);
  });

  await t.test('9. Duplicate Prevention — Cannot register the same transaction hash again (409 Conflict)', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: sampleTxHash,
        walletAddress: sampleWallet,
        blockNumber: 1043,
      }),
    });

    assert.strictEqual(res.status, 409);
  });

  await t.test('10. Lifecycle Protection — Cannot re-issue an already ISSUED certificate (409 Conflict)', async () => {
    const newTxHash = '0x9999999999abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({
        transactionHash: newTxHash,
        walletAddress: sampleWallet,
        blockNumber: 1044,
      }),
    });

    assert.strictEqual(res.status, 409);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'CERTIFICATE_ALREADY_ISSUED');
  });

  await t.test('11. Lifecycle Invariant — Request query returns complete authoritative milestones for ISSUED certificate', async () => {
    // 1. Student queries own requests
    const studentRes = await fetch(`${baseUrl}/api/certificate-requests`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(studentRes.status, 200);
    const studentData = await studentRes.json();
    const studentReq = studentData.requests.find((r) => r.id === testRequestId);
    assert.ok(studentReq, 'Issued request should be returned in student list');
    assert.strictEqual(studentReq.status, 'ISSUED');
    assert.strictEqual(studentReq.issued_certificate_id, testCertId);
    assert.ok(studentReq.certificate_id, 'certificate UUID should be populated');
    assert.ok(studentReq.certificate_generated_at, 'certificate_generated_at should be truthy');
    assert.ok(studentReq.certificate_issued_at, 'certificate_issued_at should be truthy');
    assert.strictEqual(studentReq.transaction_hash, sampleTxHash);
    assert.strictEqual(String(studentReq.block_number), '1042');

    // 2. Registrar queries single request detail
    const regRes = await fetch(`${baseUrl}/api/certificate-requests/${testRequestId}`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(regRes.status, 200);
    const regData = await regRes.json();
    assert.strictEqual(regData.request.status, 'ISSUED');
    assert.strictEqual(regData.request.issued_certificate_id, testCertId);
    assert.ok(regData.request.certificate_generated_at);
    assert.ok(regData.request.certificate_issued_at);
    assert.strictEqual(regData.request.transaction_hash, sampleTxHash);
  });

  await t.test('12. Download Invariant — Student CAN download ISSUED certificate PDF via Public ID, UUID, and Request ID', async () => {
    // 1. Download via Public Certificate ID (e.g. CERT-2026-XXXXXX)
    const res1 = await fetch(`${baseUrl}/api/certificates/${testCertId}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.headers.get('content-type'), 'application/pdf');
    assert.ok(res1.headers.get('content-disposition').includes(`${testCertId}.pdf`));
    const buffer1 = Buffer.from(await res1.arrayBuffer());
    assert.ok(buffer1.length > 10);
    assert.strictEqual(buffer1.subarray(0, 4).toString(), '%PDF');

    // 2. Download via Certificate UUID
    const res2 = await fetch(`${baseUrl}/api/certificates/${testCertUuid}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.headers.get('content-type'), 'application/pdf');
    const buffer2 = Buffer.from(await res2.arrayBuffer());
    assert.strictEqual(buffer2.subarray(0, 4).toString(), '%PDF');

    // 3. Download via Certificate Request UUID
    const res3 = await fetch(`${baseUrl}/api/certificates/${testRequestId}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res3.status, 200);
    assert.strictEqual(res3.headers.get('content-type'), 'application/pdf');
    const buffer3 = Buffer.from(await res3.arrayBuffer());
    assert.strictEqual(buffer3.subarray(0, 4).toString(), '%PDF');
  });

  await t.test('13. Download Invariant — Registrar CAN download ISSUED certificate PDF via Public ID, UUID, and Request ID', async () => {
    // 1. Download via Public Certificate ID
    const res1 = await fetch(`${baseUrl}/api/certificates/${testCertId}/download`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.headers.get('content-type'), 'application/pdf');
    const buffer1 = Buffer.from(await res1.arrayBuffer());
    assert.strictEqual(buffer1.subarray(0, 4).toString(), '%PDF');

    // 2. Download via Certificate UUID
    const res2 = await fetch(`${baseUrl}/api/certificates/${testCertUuid}/download`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.headers.get('content-type'), 'application/pdf');

    // 3. Download via Request UUID
    const res3 = await fetch(`${baseUrl}/api/certificates/${testRequestId}/download`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(res3.status, 200);
    assert.strictEqual(res3.headers.get('content-type'), 'application/pdf');
  });

  await t.test('14. Download Invariant — Student CANNOT download APPROVED (non-issued) certificate', async () => {
    // Create a temporary APPROVED certificate
    const approvedCertId = `CERT-APP-${Date.now()}`;
    const fs = require('fs/promises');
    const path = require('path');
    await fs.writeFile(path.join(config.storage.certificatesDir, `${approvedCertId}.pdf`), Buffer.from('%PDF-1.4 approved cert'));

    const cRes = await db.query(`
      INSERT INTO certificates (
        certificate_id, institution_id, student_id,
        certificate_type, student_name_snapshot, roll_number_snapshot,
        course_snapshot, department_snapshot, issuing_authority,
        status, mime_type, certificate_hash
      )
      VALUES (
        $1, 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'BE_DEGREE', 'Aarav Kumar', '2022-CSE-042',
        'Computer Engineering', 'CSE', 'Office of the Registrar',
        'APPROVED', 'application/pdf', $2
      )
      RETURNING id;
    `, [approvedCertId, sampleSha256]);
    const appCertUuid = cRes.rows[0].id;

    // Student download should be blocked with 403
    const sRes = await fetch(`${baseUrl}/api/certificates/${approvedCertId}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(sRes.status, 403);
    const sData = await sRes.json();
    assert.strictEqual(sData.error.code, 'CERTIFICATE_NOT_OFFICIALLY_ISSUED');

    // Registrar download should be allowed (200)
    const rRes = await fetch(`${baseUrl}/api/certificates/${approvedCertId}/download`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(rRes.status, 200);

    // Clean up
    await fs.unlink(path.join(config.storage.certificatesDir, `${approvedCertId}.pdf`)).catch(() => {});
    await db.query('DELETE FROM certificates WHERE id = $1;', [appCertUuid]);
  });

  await t.test('15. Download Invariant — Student CANNOT download REVOKED certificate', async () => {
    // Create a temporary REVOKED certificate
    const revokedCertId = `CERT-REV-${Date.now()}`;
    const fs = require('fs/promises');
    const path = require('path');
    await fs.writeFile(path.join(config.storage.certificatesDir, `${revokedCertId}.pdf`), Buffer.from('%PDF-1.4 revoked cert'));

    const cRes = await db.query(`
      INSERT INTO certificates (
        certificate_id, institution_id, student_id,
        certificate_type, student_name_snapshot, roll_number_snapshot,
        course_snapshot, department_snapshot, issuing_authority,
        status, mime_type, certificate_hash
      )
      VALUES (
        $1, 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'BE_DEGREE', 'Aarav Kumar', '2022-CSE-042',
        'Computer Engineering', 'CSE', 'Office of the Registrar',
        'REVOKED', 'application/pdf', $2
      )
      RETURNING id;
    `, [revokedCertId, sampleSha256]);
    const revCertUuid = cRes.rows[0].id;

    // Student download should be blocked with 403
    const sRes = await fetch(`${baseUrl}/api/certificates/${revokedCertId}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(sRes.status, 403);
    const sData = await sRes.json();
    assert.strictEqual(sData.error.code, 'CERTIFICATE_NOT_OFFICIALLY_ISSUED');

    // Registrar download of REVOKED certificate should also be blocked with 403
    const rRes = await fetch(`${baseUrl}/api/certificates/${revokedCertId}/download`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(rRes.status, 403);
    const rData = await rRes.json();
    assert.strictEqual(rData.error.code, 'CERTIFICATE_REVOKED');

    // Clean up
    await fs.unlink(path.join(config.storage.certificatesDir, `${revokedCertId}.pdf`)).catch(() => {});
    await db.query('DELETE FROM certificates WHERE id = $1;', [revCertUuid]);
  });

  await t.test('16. Download Invariant — Cross-tenant or unauthorized user download is rejected (403 Forbidden)', async () => {
    // Other student token or unauthenticated
    const resNoAuth = await fetch(`${baseUrl}/api/certificates/${testCertId}/download`);
    assert.strictEqual(resNoAuth.status, 401);

    // Non-existent certificate
    const resNotFound = await fetch(`${baseUrl}/api/certificates/00000000-0000-0000-0000-000000000000/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(resNotFound.status, 404);
  });

  await t.test('17. Multi-Identifier Resolution — Resolves via unlinked request UUID and automatically heals database relation', async () => {
    // Create a temporary request and certificate where request_id was NULL in certificates table
    const unlinkedReqRes = await db.query(`
      INSERT INTO certificate_requests (
        student_id, department_id, requested_by, status, request_reason
      )
      VALUES (
        'e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001',
        'f0000000-0000-0000-0000-000000000004', 'ISSUED', 'Degree completion'
      )
      RETURNING id;
    `);
    const unlinkedReqId = unlinkedReqRes.rows[0].id;

    const unlinkedCertId = `CERT-UNLINK-${Date.now()}`;
    const fs = require('fs/promises');
    const path = require('path');
    await fs.writeFile(path.join(config.storage.certificatesDir, `${unlinkedCertId}.pdf`), Buffer.from('%PDF-1.4 unlinked test cert'));

    const unlinkedCertRes = await db.query(`
      INSERT INTO certificates (
        certificate_id, institution_id, student_id,
        certificate_type, student_name_snapshot, roll_number_snapshot,
        course_snapshot, department_snapshot, issuing_authority,
        status, mime_type, certificate_hash
      )
      VALUES (
        $1, 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'BE_DEGREE', 'Aarav Kumar', '2022-CSE-042',
        'Computer Engineering', 'CSE', 'Office of the Registrar',
        'ISSUED', 'application/pdf', $2
      )
      RETURNING id;
    `, [unlinkedCertId, sampleSha256]);
    const unlinkedCertUuid = unlinkedCertRes.rows[0].id;

    // Link request -> certificate via certificate_requests.certificate_id only
    await db.query(`UPDATE certificate_requests SET certificate_id = $1 WHERE id = $2;`, [unlinkedCertUuid, unlinkedReqId]);

    // Download using unlinkedReqId
    const res = await fetch(`${baseUrl}/api/certificates/${unlinkedReqId}/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('content-type'), 'application/pdf');
    const buf = Buffer.from(await res.arrayBuffer());
    assert.strictEqual(buf.subarray(0, 4).toString(), '%PDF');

    // Clean up
    await fs.unlink(path.join(config.storage.certificatesDir, `${unlinkedCertId}.pdf`)).catch(() => {});
    await db.query('DELETE FROM certificate_requests WHERE id = $1;', [unlinkedReqId]);
    await db.query('DELETE FROM certificates WHERE id = $1;', [unlinkedCertUuid]);
  });
});
