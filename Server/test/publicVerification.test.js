const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const certificateService = require('../src/services/certificateService');
const blockchainService = require('../src/services/blockchainService');
const {
  certificateRepository,
  blockchainTransactionRepository,
} = require('../src/repositories');

let server;
let baseUrl;

const INST_ID = 'a0000000-0000-0000-0000-000000000001';
const KNOWN_ISSUER_WALLET = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Public Certificate Verification Suite (Phase 8)', async (t) => {
  const studentProfileRes = await db.query(
    'SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;',
    [INST_ID]
  );
  const studentId = studentProfileRes.rows[0]?.id;
  assert.ok(studentId, 'Seeded student profile must exist for test');

  // Setup test fixtures
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const issuedCertId = `CERT-PUB-ISSUED-${randomSuffix}`;
  const approvedOnlyCertId = `CERT-PUB-APPR-${randomSuffix}`;
  const revokedCertId = `CERT-PUB-REVOKED-${randomSuffix}`;
  const mismatchCertId = `CERT-PUB-MISMATCH-${randomSuffix}`;

  const validHash = crypto.createHash('sha256').update(`issued-${randomSuffix}`).digest('hex');
  const mismatchHash = crypto.createHash('sha256').update(`mismatch-db-${randomSuffix}`).digest('hex');

  // Insert test certificates into PostgreSQL
  const issuedCert = await certificateRepository.create({
    certificate_id: issuedCertId,
    institution_id: INST_ID,
    student_id: studentId,
    certificate_type: 'DEGREE',
    student_name_snapshot: 'Aarav Kumar',
    roll_number_snapshot: `CS-${randomSuffix}`,
    course_snapshot: 'Bachelor of Technology in Computer Science',
    department_snapshot: 'Department of Computer Science & Engineering',
    graduation_year_snapshot: 2026,
    cgpa_snapshot: 9.15,
    grade_snapshot: 'Distinction',
    issuing_authority: 'National Institute of Technology',
    issue_date: '2026-06-15',
    status: 'ISSUED',
    certificate_hash: validHash,
  });

  await blockchainTransactionRepository.create({
    certificate_id: issuedCert.id,
    tx_type: 'ISSUE',
    transaction_hash: `0x${crypto.randomBytes(32).toString('hex')}`,
    wallet_address: KNOWN_ISSUER_WALLET,
    block_number: 42,
    confirmations: 1,
    status: 'CONFIRMED',
  });

  await certificateRepository.create({
    certificate_id: approvedOnlyCertId,
    institution_id: INST_ID,
    student_id: studentId,
    certificate_type: 'DEGREE',
    student_name_snapshot: 'Sunil Bhagat',
    roll_number_snapshot: `EE-${randomSuffix}`,
    course_snapshot: 'Bachelor of Technology in Electrical Engineering',
    department_snapshot: 'Department of Electrical Engineering',
    graduation_year_snapshot: 2026,
    cgpa_snapshot: 8.45,
    grade_snapshot: 'First Class',
    issuing_authority: 'National Institute of Technology',
    issue_date: '2026-06-15',
    status: 'APPROVED',
    certificate_hash: validHash,
  });

  await certificateRepository.create({
    certificate_id: revokedCertId,
    institution_id: INST_ID,
    student_id: studentId,
    certificate_type: 'DEGREE',
    student_name_snapshot: 'Revoked Student',
    roll_number_snapshot: `ME-${randomSuffix}`,
    course_snapshot: 'Bachelor of Technology in Mechanical Engineering',
    department_snapshot: 'Department of Mechanical Engineering',
    graduation_year_snapshot: 2025,
    cgpa_snapshot: 7.20,
    grade_snapshot: 'Pass',
    issuing_authority: 'National Institute of Technology',
    issue_date: '2025-06-15',
    status: 'APPROVED',
    certificate_hash: validHash,
  });

  await certificateRepository.updateStatus(revokedCertId, {
    status: 'REVOKED',
    revoked_at: new Date(),
    revocation_reason: 'Degree invalidated due to honor code violation',
  });

  await certificateRepository.create({
    certificate_id: mismatchCertId,
    institution_id: INST_ID,
    student_id: studentId,
    certificate_type: 'DEGREE',
    student_name_snapshot: 'Mismatch Student',
    roll_number_snapshot: `IT-${randomSuffix}`,
    course_snapshot: 'Bachelor of Technology in Information Technology',
    department_snapshot: 'Department of Information Technology',
    graduation_year_snapshot: 2026,
    cgpa_snapshot: 8.00,
    grade_snapshot: 'First Class',
    issuing_authority: 'National Institute of Technology',
    issue_date: '2026-06-15',
    status: 'ISSUED',
    certificate_hash: mismatchHash,
  });

  // Mock blockchainService for deterministic testing
  const originalGetOnChain = blockchainService.getOnChainCertificate;
  const originalVerifyIssuer = blockchainService.verifyIssuerWallet;

  t.after(() => {
    blockchainService.getOnChainCertificate = originalGetOnChain;
    blockchainService.verifyIssuerWallet = originalVerifyIssuer;
  });

  blockchainService.getOnChainCertificate = async (certId) => {
    if (certId === issuedCertId) {
      return {
        certificateId: certId,
        certificateHash: `0x${validHash}`,
        issuerWallet: KNOWN_ISSUER_WALLET,
        issuedAt: Math.floor(Date.now() / 1000),
        revokedAt: 0,
        status: 1, // ISSUED
        statusName: 'ISSUED',
      };
    }
    if (certId === revokedCertId) {
      return {
        certificateId: certId,
        certificateHash: `0x${validHash}`,
        issuerWallet: KNOWN_ISSUER_WALLET,
        issuedAt: Math.floor(Date.now() / 1000) - 1000,
        revokedAt: Math.floor(Date.now() / 1000),
        status: 2, // REVOKED
        statusName: 'REVOKED',
      };
    }
    if (certId === mismatchCertId) {
      return {
        certificateId: certId,
        certificateHash: `0x${validHash}`, // different from mismatchHash
        issuerWallet: KNOWN_ISSUER_WALLET,
        issuedAt: Math.floor(Date.now() / 1000),
        revokedAt: 0,
        status: 1,
        statusName: 'ISSUED',
      };
    }
    // approvedOnly or not found on-chain
    return {
      certificateId: '',
      certificateHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      issuerWallet: '0x0000000000000000000000000000000000000000',
      issuedAt: 0,
      revokedAt: 0,
      status: 0, // NOT_FOUND
      statusName: 'NOT_FOUND',
    };
  };

  blockchainService.verifyIssuerWallet = async (wallet) => {
    if (wallet.toLowerCase() === KNOWN_ISSUER_WALLET.toLowerCase()) {
      return { isAuthorized: true, role: 'OWNER', ownerAddress: KNOWN_ISSUER_WALLET };
    }
    return { isAuthorized: false, role: 'UNAUTHORIZED', ownerAddress: KNOWN_ISSUER_WALLET };
  };

  await t.test('1. Unauthenticated public access succeeds for valid ISSUED certificate', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${issuedCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.certificateId, issuedCertId);
    assert.strictEqual(data.studentName, 'Aarav Kumar');
    assert.strictEqual(data.verdict, 'VERIFIED_ON_CHAIN');
    assert.strictEqual(data.blockchain.status, 'ISSUED');
    assert.strictEqual(data.blockchain.isHashMatch, true);
    assert.strictEqual(data.blockchain.isIssuerAuthorized, true);
    assert.ok(data.blockchain.transactionHash);
  });

  await t.test('2. Response strictly excludes sensitive internal fields', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${issuedCertId}`);
    const data = await res.json();

    assert.strictEqual(data.student_id, undefined);
    assert.strictEqual(data.request_id, undefined);
    assert.strictEqual(data.institution_id, undefined);
    assert.strictEqual(data.storage_key, undefined);
    assert.strictEqual(data.actor_user_id, undefined);
    assert.strictEqual(data.email, undefined);
    assert.strictEqual(data.password, undefined);
    assert.strictEqual(data.ip_address, undefined);
    assert.strictEqual(data.id, undefined);
  });

  await t.test('3. Returns 404 CERTIFICATE_NOT_FOUND for non-existent certificate ID', async () => {
    const nonExistentId = 'CERT-2026-999999';
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${nonExistentId}`);
    assert.strictEqual(res.status, 404);
    const data = await res.json();
    assert.strictEqual(data.error.code, 'CERTIFICATE_NOT_FOUND');
    assert.ok(data.error.message.includes(nonExistentId));
  });

  await t.test('4. Correctly distinguishes APPROVED certificate not yet on blockchain', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${approvedOnlyCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.certificateId, approvedOnlyCertId);
    assert.strictEqual(data.studentName, 'Sunil Bhagat');
    assert.strictEqual(data.verdict, 'BLOCKCHAIN_RECORD_NOT_FOUND');
    assert.strictEqual(data.status, 'APPROVED');
    assert.strictEqual(data.blockchain.status, 'NOT_FOUND');
  });

  await t.test('5. Correctly flags REVOKED certificate', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${revokedCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.certificateId, revokedCertId);
    assert.strictEqual(data.verdict, 'REVOKED');
    assert.ok(data.revocationReason);
  });

  await t.test('6. Correctly flags INTEGRITY_MISMATCH when on-chain hash != DB hash', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${mismatchCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.certificateId, mismatchCertId);
    assert.strictEqual(data.verdict, 'INTEGRITY_MISMATCH');
    assert.strictEqual(data.blockchain.isHashMatch, false);
  });

  await t.test('7. Exact ID isolation: CERT-A returns only CERT-A, CERT-B returns only CERT-B', async () => {
    const resA = await fetch(`${baseUrl}/api/certificates/public/verify/${issuedCertId}`);
    const dataA = await resA.json();

    const resB = await fetch(`${baseUrl}/api/certificates/public/verify/${approvedOnlyCertId}`);
    const dataB = await resB.json();

    assert.strictEqual(dataA.certificateId, issuedCertId);
    assert.strictEqual(dataA.studentName, 'Aarav Kumar');

    assert.strictEqual(dataB.certificateId, approvedOnlyCertId);
    assert.strictEqual(dataB.studentName, 'Sunil Bhagat');

    assert.notStrictEqual(dataA.studentName, dataB.studentName);
  });

  await t.test('8. Distinguishes blockchain RPC unavailable from record not found', async () => {
    blockchainService.getOnChainCertificate = async () => {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:8545');
      err.code = 'ECONNREFUSED';
      throw err;
    };

    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${issuedCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.certificateId, issuedCertId);
    assert.strictEqual(data.verdict, 'BLOCKCHAIN_UNAVAILABLE');
    assert.strictEqual(data.blockchain.status, 'BLOCKCHAIN_UNAVAILABLE');
    assert.strictEqual(data.blockchain.onChainHash, null);
  });

  await t.test('9. onChainIssuedAt and onChainRevokedAt are null when Solidity timestamp is 0', async () => {
    blockchainService.getOnChainCertificate = async () => ({
      id: approvedOnlyCertId,
      certificateHash: `0x${validHash}`,
      issuerWallet: KNOWN_ISSUER_WALLET,
      issuedAt: 0,
      revokedAt: 0,
      status: 0, // NOT_FOUND
      statusName: 'NOT_FOUND',
    });

    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${approvedOnlyCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.blockchain.onChainIssuedAt, null);
    assert.strictEqual(data.blockchain.onChainRevokedAt, null);
  });

  await t.test('10. onChainIssuedAt returns accurate ISO date when Solidity timestamp > 0', async () => {
    const testEpoch = 1775000000;
    blockchainService.getOnChainCertificate = async () => ({
      id: issuedCertId,
      certificateHash: `0x${validHash}`,
      issuerWallet: KNOWN_ISSUER_WALLET,
      issuedAt: testEpoch,
      revokedAt: 0,
      status: 1, // ISSUED
      statusName: 'ISSUED',
    });

    const res = await fetch(`${baseUrl}/api/certificates/public/verify/${issuedCertId}`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();

    assert.strictEqual(data.blockchain.onChainIssuedAt, new Date(testEpoch * 1000).toISOString());
    assert.strictEqual(data.blockchain.onChainRevokedAt, null);
  });
});
