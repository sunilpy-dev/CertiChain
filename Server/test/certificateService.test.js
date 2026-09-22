const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const certificateService = require('../src/services/certificateService');
const blockchainService = require('../src/services/blockchainService');
const {
  certificateRepository,
  certificateRequestRepository,
  blockchainTransactionRepository,
  auditLogRepository,
} = require('../src/repositories');

let server;
let baseUrl;

// Tokens
let registrarToken;
let platformAdminToken;
let studentToken;
let otherInstAdminToken;

// Mock test IDs
const INST_ID_1 = 'a0000000-0000-0000-0000-000000000001';
const INST_ID_2 = 'a0000000-0000-0000-0000-000000000002';
const USER_REGISTRAR = 'f0000000-0000-0000-0000-000000000002';
const USER_PLATFORM_ADMIN = 'f0000000-0000-0000-0000-000000000001';
const USER_STUDENT = 'f0000000-0000-0000-0000-000000000004';
const USER_OTHER_REGISTRAR = 'f0000000-0000-0000-0000-000000000099';

const SAMPLE_TX_HASH = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  registrarToken = jwt.sign(
    { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 },
    config.jwt.secret
  );
  platformAdminToken = jwt.sign(
    { id: USER_PLATFORM_ADMIN, role: 'PLATFORM_ADMIN' },
    config.jwt.secret
  );
  studentToken = jwt.sign(
    { id: USER_STUDENT, role: 'STUDENT', institutionId: INST_ID_1 },
    config.jwt.secret
  );
  otherInstAdminToken = jwt.sign(
    { id: USER_OTHER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_2 },
    config.jwt.secret
  );
});

test.after(() => {
  if (server) server.close();
});

test('certificateService.recordBlockchainTransaction Suite', async (t) => {
  const originalVerify = blockchainService.verifyCertificateIssuance;

  t.afterEach(() => {
    blockchainService.verifyCertificateIssuance = originalVerify;
  });

  await t.test('1. Rejects missing or empty transaction hash', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, 'CERT-2026-000001', {});
      },
      (err) => {
        assert.strictEqual(err.status, 400);
        assert.strictEqual(err.code, 'INVALID_TRANSACTION_HASH');
        return true;
      }
    );
  });

  await t.test('2. Rejects invalid format transaction hash', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, 'CERT-2026-000001', {
          transactionHash: '0xinvalid_hash',
        });
      },
      (err) => {
        assert.strictEqual(err.status, 400);
        assert.strictEqual(err.code, 'INVALID_TRANSACTION_HASH');
        return true;
      }
    );
  });

  await t.test('3. Rejects unauthorized role (e.g. STUDENT)', async () => {
    const user = { id: USER_STUDENT, role: 'STUDENT', institutionId: INST_ID_1 };
    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, 'CERT-2026-000001', {
          transactionHash: SAMPLE_TX_HASH,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 403);
        assert.strictEqual(err.code, 'FORBIDDEN_ROLE');
        return true;
      }
    );
  });

  await t.test('4. Rejects when certificate is not found', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, 'CERT-9999-999999', {
          transactionHash: SAMPLE_TX_HASH,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 404);
        assert.strictEqual(err.code, 'CERTIFICATE_NOT_FOUND');
        return true;
      }
    );
  });

  await t.test('5. Rejects institution boundary violation', async () => {
    const user = { id: USER_OTHER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_2 };
    const { rows } = await db.query(
      `SELECT * FROM certificates WHERE institution_id = $1 LIMIT 1;`,
      [INST_ID_1]
    );

    if (rows.length > 0) {
      const cert = rows[0];
      await assert.rejects(
        async () => {
          await certificateService.recordBlockchainTransaction(user, cert.certificate_id, {
            transactionHash: SAMPLE_TX_HASH,
          });
        },
        (err) => {
          assert.strictEqual(err.status, 403);
          assert.strictEqual(err.code, 'FORBIDDEN_INSTITUTION_ACCESS');
          return true;
        }
      );
    }
  });

  await t.test('6. Rejects certificate not eligible for issuance (e.g. status REVOKED)', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const tempCertId = `CERT-TEST-REVOKED-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    if (studentRes.rows.length > 0) {
      const studentId = studentRes.rows[0].id;
      await certificateRepository.create({
        certificate_id: tempCertId,
        institution_id: INST_ID_1,
        student_id: studentId,
        certificate_type: 'BE_DEGREE',
        student_name_snapshot: 'Test Student',
        roll_number_snapshot: '2022-TEST-001',
        course_snapshot: 'B.Tech',
        department_snapshot: 'CSE',
        issuing_authority: 'Registrar',
        status: 'REVOKED',
        certificate_hash: '1111111111111111111111111111111111111111111111111111111111111111',
      });

      await assert.rejects(
        async () => {
          await certificateService.recordBlockchainTransaction(user, tempCertId, {
            transactionHash: SAMPLE_TX_HASH,
          });
        },
        (err) => {
          assert.strictEqual(err.status, 400);
          assert.strictEqual(err.code, 'INVALID_CERTIFICATE_STATUS');
          return true;
        }
      );

      await db.query(`DELETE FROM certificates WHERE certificate_id = $1;`, [tempCertId]);
    }
  });

  await t.test('7. Propagates blockchain verification failure', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const tempCertId = `CERT-TEST-BCFAIL-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    await certificateRepository.create({
      certificate_id: tempCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Test Student',
      roll_number_snapshot: '2022-TEST-002',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '2222222222222222222222222222222222222222222222222222222222222222',
    });

    blockchainService.verifyCertificateIssuance = async () => {
      const error = new Error('Blockchain transaction reverted on-chain with status 0');
      error.status = 400;
      error.code = 'TRANSACTION_REVERTED';
      throw error;
    };

    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, tempCertId, {
          transactionHash: SAMPLE_TX_HASH,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 400);
        assert.strictEqual(err.code, 'TRANSACTION_REVERTED');
        return true;
      }
    );

    await db.query(`DELETE FROM certificates WHERE certificate_id = $1;`, [tempCertId]);
  });

  await t.test('8. Propagates hash mismatch failure', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const tempCertId = `CERT-TEST-HASHFAIL-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    await certificateRepository.create({
      certificate_id: tempCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Test Student',
      roll_number_snapshot: '2022-TEST-003',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '3333333333333333333333333333333333333333333333333333333333333333',
    });

    blockchainService.verifyCertificateIssuance = async () => {
      const error = new Error('Cryptographic certificate hash mismatch.');
      error.status = 400;
      error.code = 'CERTIFICATE_HASH_MISMATCH';
      throw error;
    };

    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, tempCertId, {
          transactionHash: SAMPLE_TX_HASH,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 400);
        assert.strictEqual(err.code, 'CERTIFICATE_HASH_MISMATCH');
        return true;
      }
    );

    await db.query(`DELETE FROM certificates WHERE certificate_id = $1;`, [tempCertId]);
  });

  await t.test('9. Propagates unauthorized issuer failure', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const tempCertId = `CERT-TEST-ISSUERFAIL-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    await certificateRepository.create({
      certificate_id: tempCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Test Student',
      roll_number_snapshot: '2022-TEST-004',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '4444444444444444444444444444444444444444444444444444444444444444',
    });

    blockchainService.verifyCertificateIssuance = async () => {
      const error = new Error('On-chain issuer wallet is not authorized.');
      error.status = 403;
      error.code = 'UNAUTHORIZED_ISSUER_WALLET';
      throw error;
    };

    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, tempCertId, {
          transactionHash: SAMPLE_TX_HASH,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 403);
        assert.strictEqual(err.code, 'UNAUTHORIZED_ISSUER_WALLET');
        return true;
      }
    );

    await db.query(`DELETE FROM certificates WHERE certificate_id = $1;`, [tempCertId]);
  });

  await t.test('10-14. Full Success: certificate, request, tx, and audit log transitions', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };

    const deptRes = await db.query(`SELECT id FROM departments WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentRes = await db.query(`SELECT id, user_id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const deptId = deptRes.rows[0].id;
    const studentId = studentRes.rows[0].id;
    const studentUserId = studentRes.rows[0].user_id;

    const reqRes = await db.query(`
      INSERT INTO certificate_requests (student_id, department_id, requested_by, status)
      VALUES ($1, $2, $3, 'APPROVED')
      RETURNING *;
    `, [studentId, deptId, studentUserId]);
    const testRequestId = reqRes.rows[0].id;

    const testCertId = `CERT-TEST-SUCC-${Date.now().toString().slice(-4)}`;
    const certHash = '5555555555555555555555555555555555555555555555555555555555555555';
    const certRow = await certificateRepository.create({
      certificate_id: testCertId,
      request_id: testRequestId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Success Student',
      roll_number_snapshot: '2022-TEST-005',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: certHash,
    });

    await certificateRequestRepository.updateStatus(testRequestId, {
      status: 'APPROVED',
      certificate_id: certRow.id,
    });

    const uniqueTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;

    blockchainService.verifyCertificateIssuance = async () => {
      return {
        verified: true,
        transaction: {
          transactionHash: uniqueTxHash,
          blockNumber: 42,
          blockHash: '0xblockhash',
          from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
          to: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
          status: 1,
          confirmations: 2,
        },
        onChainRecord: {
          certificateId: testCertId,
          certificateHash: `0x${certHash}`,
          normalizedHash: certHash,
          issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
          issuedAt: Math.floor(Date.now() / 1000),
          revokedAt: 0,
          status: 'ISSUED',
        },
        issuerAuthorization: {
          isAuthorized: true,
          role: 'OWNER',
        },
      };
    };

    const result = await certificateService.recordBlockchainTransaction(
      user,
      testCertId,
      { transactionHash: uniqueTxHash },
      '127.0.0.1'
    );

    assert.strictEqual(result.certificate.status, 'ISSUED');
    const updatedCert = await certificateRepository.findByCertificateId(testCertId);
    assert.strictEqual(updatedCert.status, 'ISSUED');
    assert.ok(updatedCert.issued_at);

    const updatedReq = await certificateRequestRepository.findById(testRequestId);
    assert.strictEqual(updatedReq.status, 'ISSUED');

    const txRecord = await blockchainTransactionRepository.findByTransactionHash(uniqueTxHash);
    assert.ok(txRecord);
    assert.strictEqual(txRecord.status, 'CONFIRMED');
    assert.strictEqual(txRecord.tx_type, 'ISSUE');
    assert.strictEqual(Number(txRecord.block_number), 42);

    const auditLogs = await auditLogRepository.findByEntity('CERTIFICATE', certRow.id);
    const issueLog = auditLogs.find((l) => l.action === 'CERTIFICATE_ISSUED_ON_BLOCKCHAIN');
    assert.ok(issueLog);
    assert.strictEqual(issueLog.actor_user_id, USER_REGISTRAR);

    const idempotentResult = await certificateService.recordBlockchainTransaction(
      user,
      testCertId,
      { transactionHash: uniqueTxHash },
      '127.0.0.1'
    );
    assert.strictEqual(idempotentResult.certificate.status, 'ISSUED');
    assert.strictEqual(idempotentResult.message, 'Certificate transaction already verified and recorded.');

    const otherCertId = `CERT-TEST-DIFF-${Date.now().toString().slice(-4)}`;
    await certificateRepository.create({
      certificate_id: otherCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Other Student',
      roll_number_snapshot: '2022-TEST-006',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: certHash,
    });

    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(user, otherCertId, {
          transactionHash: uniqueTxHash,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 409);
        assert.strictEqual(err.code, 'TRANSACTION_ALREADY_EXISTS');
        return true;
      }
    );

    await db.query(`DELETE FROM blockchain_transactions WHERE transaction_hash = $1;`, [uniqueTxHash]);
    await db.query(`DELETE FROM audit_logs WHERE entity_id = $1;`, [certRow.id]);
    await db.query(`DELETE FROM certificates WHERE certificate_id IN ($1, $2);`, [testCertId, otherCertId]);
    await db.query(`DELETE FROM certificate_requests WHERE id = $1;`, [testRequestId]);
  });

  await t.test('15. DB rollback on database failure', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };

    const testCertId = `CERT-TEST-ROLLBACK-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    const certRow = await certificateRepository.create({
      certificate_id: testCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Rollback Student',
      roll_number_snapshot: '2022-TEST-007',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '6666666666666666666666666666666666666666666666666666666666666666',
    });

    const uniqueTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;

    blockchainService.verifyCertificateIssuance = async () => {
      return {
        verified: true,
        transaction: {
          transactionHash: uniqueTxHash,
          blockNumber: 43,
          status: 1,
          confirmations: 1,
        },
        onChainRecord: {
          certificateId: testCertId,
          certificateHash: `0x6666666666666666666666666666666666666666666666666666666666666666`,
          issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
          status: 'ISSUED',
        },
        issuerAuthorization: { isAuthorized: true },
      };
    };

    const origAuditCreate = auditLogRepository.create;
    auditLogRepository.create = async () => {
      throw new Error('Forced audit log database error');
    };

    try {
      await assert.rejects(async () => {
        await certificateService.recordBlockchainTransaction(user, testCertId, {
          transactionHash: uniqueTxHash,
        });
      });

      const certAfter = await certificateRepository.findByCertificateId(testCertId);
      assert.strictEqual(certAfter.status, 'APPROVED');

      const txAfter = await blockchainTransactionRepository.findByTransactionHash(uniqueTxHash);
      assert.strictEqual(txAfter, null);
    } finally {
      auditLogRepository.create = origAuditCreate;
      await db.query(`DELETE FROM certificates WHERE certificate_id = $1;`, [testCertId]);
    }
  });

  await t.test('18. Existing repository callers still work without passing client', async () => {
    const testHash = `0x${crypto.randomBytes(32).toString('hex')}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    const tempCert = await certificateRepository.create({
      certificate_id: `CERT-REPO-TEST-${Date.now().toString().slice(-4)}`,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Repo Student',
      roll_number_snapshot: '2022-REPO-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '7777777777777777777777777777777777777777777777777777777777777777',
    });

    const tx = await blockchainTransactionRepository.create({
      certificate_id: tempCert.id,
      tx_type: 'ISSUE',
      transaction_hash: testHash,
      wallet_address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      block_number: 10,
      confirmations: 1,
      status: 'PENDING',
    });
    assert.ok(tx);
    assert.strictEqual(tx.transaction_hash, testHash);

    const updatedTx = await blockchainTransactionRepository.updateStatus(testHash, {
      status: 'CONFIRMED',
      block_number: 11,
    });
    assert.strictEqual(updatedTx.status, 'CONFIRMED');
    assert.strictEqual(Number(updatedTx.block_number), 11);

    const log = await auditLogRepository.create({
      actor_user_id: USER_REGISTRAR,
      institution_id: INST_ID_1,
      action: 'TEST_ACTION',
      entity_type: 'CERTIFICATE',
      entity_id: tempCert.id,
    });
    assert.ok(log);
    assert.strictEqual(log.action, 'TEST_ACTION');

    await db.query(`DELETE FROM audit_logs WHERE id = $1;`, [log.id]);
    await db.query(`DELETE FROM blockchain_transactions WHERE id = $1;`, [tx.id]);
    await db.query(`DELETE FROM certificates WHERE id = $1;`, [tempCert.id]);
  });
});

test('HTTP Route POST /api/certificates/:certificateId/record-blockchain-tx Suite', async (t) => {
  const originalVerify = blockchainService.verifyCertificateIssuance;

  t.afterEach(() => {
    blockchainService.verifyCertificateIssuance = originalVerify;
  });

  await t.test('Rejects unauthenticated request with 401', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/CERT-2026-000001/record-blockchain-tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionHash: SAMPLE_TX_HASH }),
    });
    assert.strictEqual(res.status, 401);
  });

  await t.test('Rejects STUDENT token with 403', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/CERT-2026-000001/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ transactionHash: SAMPLE_TX_HASH }),
    });
    assert.strictEqual(res.status, 403);
  });

  await t.test('Accepts snake_case transaction_hash from valid registrar', async () => {
    const testCertId = `CERT-TEST-HTTP-${Date.now().toString().slice(-4)}`;
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    const studentId = studentRes.rows[0].id;

    const certRow = await certificateRepository.create({
      certificate_id: testCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'HTTP Test Student',
      roll_number_snapshot: '2022-HTTP-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '8888888888888888888888888888888888888888888888888888888888888888',
    });

    const uniqueTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;

    blockchainService.verifyCertificateIssuance = async () => {
      return {
        verified: true,
        transaction: {
          transactionHash: uniqueTxHash,
          blockNumber: 50,
          status: 1,
          confirmations: 1,
          from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        },
        onChainRecord: {
          certificateId: testCertId,
          certificateHash: '0x8888888888888888888888888888888888888888888888888888888888888888',
          issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
          status: 'ISSUED',
        },
        issuerAuthorization: { isAuthorized: true },
      };
    };

    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}/record-blockchain-tx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${registrarToken}`,
      },
      body: JSON.stringify({ transaction_hash: uniqueTxHash }),
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.certificate.status, 'ISSUED');
    assert.strictEqual(data.transaction.transaction_hash, uniqueTxHash);

    await db.query(`DELETE FROM blockchain_transactions WHERE transaction_hash = $1;`, [uniqueTxHash]);
    await db.query(`DELETE FROM audit_logs WHERE entity_id = $1;`, [certRow.id]);
    await db.query(`DELETE FROM certificates WHERE id = $1;`, [certRow.id]);
  });
});

test('getCertificateById Blockchain Transparency Suite (Phase 7 Step 5)', async (t) => {
  const testCertId = `CERT-TEST-TX-${Date.now().toString().slice(-4)}`;
  const nonIssuedCertId = `CERT-TEST-NI-${Date.now().toString().slice(-4)}`;
  const uniqueTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;
  let studentId;
  let certRow;
  let nonIssuedCertRow;

  t.before(async () => {
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    studentId = studentRes.rows[0].id;

    // 1. Create ISSUED certificate with blockchain transaction
    certRow = await certificateRepository.create({
      certificate_id: testCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Blockchain Test Student',
      roll_number_snapshot: '2022-BT-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'ISSUED',
      certificate_hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      issued_at: new Date(),
    });

    await blockchainTransactionRepository.create({
      certificate_id: certRow.id,
      tx_type: 'ISSUE',
      transaction_hash: uniqueTxHash,
      wallet_address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      block_number: 142,
      confirmations: 2,
      status: 'CONFIRMED',
      error_message: null,
    });

    // 2. Create APPROVED (non-ISSUED) certificate without blockchain transaction
    nonIssuedCertRow = await certificateRepository.create({
      certificate_id: nonIssuedCertId,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Non-Issued Test Student',
      roll_number_snapshot: '2022-NI-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    });
  });

  t.after(async () => {
    await db.query(`DELETE FROM blockchain_transactions WHERE transaction_hash = $1;`, [uniqueTxHash]);
    if (certRow) await db.query(`DELETE FROM certificates WHERE id = $1;`, [certRow.id]);
    if (nonIssuedCertRow) await db.query(`DELETE FROM certificates WHERE id = $1;`, [nonIssuedCertRow.id]);
  });

  await t.test('1. ISSUED certificate returns complete blockchain metadata object', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const cert = await certificateService.getCertificateById(user, testCertId);

    assert.ok(cert.blockchain, 'certificate.blockchain should exist');
    assert.strictEqual(cert.blockchain.status, 'CONFIRMED');
    assert.strictEqual(cert.blockchain.transactionHash, uniqueTxHash);
    assert.strictEqual(cert.blockchain.blockNumber, 142);
    assert.strictEqual(cert.blockchain.confirmations, 2);
    assert.strictEqual(cert.blockchain.walletAddress, '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
    assert.strictEqual(cert.blockchain.chainId, 31337);
    assert.strictEqual(cert.blockchain.network, 'Hardhat Local');
    assert.ok(cert.blockchain.contractAddress, 'contractAddress should exist');
    assert.ok(cert.blockchain.confirmedAt, 'confirmedAt should exist');
  });

  await t.test('2. Non-ISSUED certificate returns blockchain: null', async () => {
    const user = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };
    const cert = await certificateService.getCertificateById(user, nonIssuedCertId);

    assert.strictEqual(cert.status, 'APPROVED');
    assert.strictEqual(cert.blockchain, null);
  });

  await t.test('3. Student can retrieve their own ISSUED certificate with blockchain metadata', async () => {
    const stuRes = await db.query('SELECT user_id FROM student_profiles WHERE id = $1', [studentId]);
    const user = { id: stuRes.rows[0].user_id, role: 'STUDENT', institutionId: INST_ID_1 };
    const cert = await certificateService.getCertificateById(user, testCertId);

    assert.strictEqual(cert.certificate_id, testCertId);
    assert.ok(cert.blockchain);
    assert.strictEqual(cert.blockchain.transactionHash, uniqueTxHash);
  });

  await t.test('4. Cross-institution admin is blocked by RBAC boundary', async () => {
    const otherAdmin = { id: USER_OTHER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_2 };
    await assert.rejects(
      async () => {
        await certificateService.getCertificateById(otherAdmin, testCertId);
      },
      (err) => {
        assert.strictEqual(err.status, 403);
        assert.strictEqual(err.code, 'FORBIDDEN_INSTITUTION_ACCESS');
        return true;
      }
    );
  });

  await t.test('5. GET /api/certificates/:id HTTP endpoint returns blockchain object', async () => {
    const res = await fetch(`${baseUrl}/api/certificates/${testCertId}`, {
      headers: {
        Authorization: `Bearer ${registrarToken}`,
      },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(body.certificate.blockchain);
    assert.strictEqual(body.certificate.blockchain.transactionHash, uniqueTxHash);
    assert.strictEqual(body.certificate.blockchain.blockNumber, 142);
  });
});

test('certificateService.getCertificatePdfStream Blockchain Gating Suite', async (t) => {
  const studentUser = { id: USER_STUDENT, role: 'STUDENT', institutionId: INST_ID_1 };
  const registrarUser = { id: USER_REGISTRAR, role: 'INSTITUTION_ADMIN', institutionId: INST_ID_1 };

  const testGatedCertId = `CERT-GATE-${Date.now()}`;
  let certApproved;
  let certIssued;

  t.before(async () => {
    const studentProfileRes = await db.query(
      `SELECT id FROM student_profiles WHERE user_id = $1;`,
      [USER_STUDENT]
    );
    const studentId = studentProfileRes.rows[0].id;

    certApproved = await certificateRepository.create({
      certificate_id: `${testGatedCertId}-APP`,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Gated Test Student',
      roll_number_snapshot: '2022-GATE-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    });

    certIssued = await certificateRepository.create({
      certificate_id: `${testGatedCertId}-ISS`,
      institution_id: INST_ID_1,
      student_id: studentId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Gated Test Student',
      roll_number_snapshot: '2022-GATE-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      issuing_authority: 'Registrar',
      status: 'ISSUED',
      certificate_hash: 'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
      issued_at: new Date(),
    });
  });

  t.after(async () => {
    if (certApproved) await db.query(`DELETE FROM certificates WHERE id = $1;`, [certApproved.id]);
    if (certIssued) await db.query(`DELETE FROM certificates WHERE id = $1;`, [certIssued.id]);
  });

  await t.test('1. Student cannot download unissued APPROVED certificate (403 FORBIDDEN_DOWNLOAD_UNISSUED)', async () => {
    await assert.rejects(
      async () => {
        await certificateService.getCertificatePdfStream(studentUser, certApproved.certificate_id);
      },
      (err) => {
        assert.strictEqual(err.status, 403);
        assert.strictEqual(err.code, 'FORBIDDEN_DOWNLOAD_UNISSUED');
        return true;
      }
    );
  });

  await t.test('2. Registrar is not blocked by student issuance gate when inspecting APPROVED certificate', async () => {
    await assert.rejects(
      async () => {
        await certificateService.getCertificatePdfStream(registrarUser, certApproved.certificate_id);
      },
      (err) => {
        assert.strictEqual(err.status, 404);
        assert.strictEqual(err.code, 'CERTIFICATE_FILE_NOT_FOUND');
        return true;
      }
    );
  });

  await t.test('3. Student downloading ISSUED certificate passes status check (reaches file check)', async () => {
    await assert.rejects(
      async () => {
        await certificateService.getCertificatePdfStream(studentUser, certIssued.certificate_id);
      },
      (err) => {
        assert.strictEqual(err.status, 404);
        assert.strictEqual(err.code, 'CERTIFICATE_FILE_NOT_FOUND');
        return true;
      }
    );
  });
});

test('Replacement Certificate Lifecycle & Conflicting Active Certificate Gating Suite', async (t) => {
  const originalVerify = blockchainService.verifyCertificateIssuance;
  let studentProfileId;
  let oldCert;
  let replacementCert;

  t.before(async () => {
    const studentRes = await db.query(`SELECT id FROM student_profiles WHERE institution_id = $1 LIMIT 1;`, [INST_ID_1]);
    studentProfileId = studentRes.rows[0].id;

    // Create an old active ISSUED certificate
    oldCert = await certificateRepository.create({
      certificate_id: `CERT-OLD-${Date.now().toString().slice(-4)}`,
      institution_id: INST_ID_1,
      student_id: studentProfileId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'Old Student Snapshot',
      roll_number_snapshot: '2022-OLD-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      graduation_year_snapshot: 2026,
      cgpa_snapshot: 8.00,
      issuing_authority: 'Registrar',
      status: 'ISSUED',
      certificate_hash: '1111111111111111111111111111111111111111111111111111111111111111',
      issued_at: new Date(),
    });

    // Create a new replacement APPROVED certificate for the same student
    replacementCert = await certificateRepository.create({
      certificate_id: `CERT-NEW-${Date.now().toString().slice(-4)}`,
      institution_id: INST_ID_1,
      student_id: studentProfileId,
      certificate_type: 'BE_DEGREE',
      student_name_snapshot: 'New Student Snapshot',
      roll_number_snapshot: '2022-NEW-001',
      course_snapshot: 'B.Tech',
      department_snapshot: 'CSE',
      graduation_year_snapshot: 2026,
      cgpa_snapshot: 8.75,
      issuing_authority: 'Registrar',
      status: 'APPROVED',
      certificate_hash: '2222222222222222222222222222222222222222222222222222222222222222',
    });
  });

  t.after(async () => {
    blockchainService.verifyCertificateIssuance = originalVerify;
    if (replacementCert) await db.query(`DELETE FROM certificates WHERE id = $1;`, [replacementCert.id]);
    if (oldCert) await db.query(`DELETE FROM certificates WHERE id = $1;`, [oldCert.id]);
  });

  await t.test('1. Replacement certificate cannot be issued while previous certificate is ISSUED (409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED)', async () => {
    const uniqueTx = `0x${crypto.randomBytes(32).toString('hex')}`;
    blockchainService.verifyCertificateIssuance = async () => ({
      verified: true,
      transaction: { transactionHash: uniqueTx, blockNumber: 1, status: 1, confirmations: 1, from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' },
      onChainRecord: { certificateId: replacementCert.certificate_id, certificateHash: '0x2222222222222222222222222222222222222222222222222222222222222222', issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266', status: 'ISSUED' },
      issuerAuthorization: { isAuthorized: true },
    });

    const registrarUser = {
      id: USER_REGISTRAR,
      role: 'INSTITUTION_ADMIN',
      institutionId: INST_ID_1,
    };

    await assert.rejects(
      async () => {
        await certificateService.recordBlockchainTransaction(registrarUser, replacementCert.certificate_id, {
          transactionHash: uniqueTx,
        });
      },
      (err) => {
        assert.strictEqual(err.status, 409);
        assert.strictEqual(err.code, 'PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED');
        return true;
      }
    );
  });

  await t.test('2. Once previous certificate is marked REVOKED, replacement certificate issuance succeeds', async () => {
    // Mark old certificate as REVOKED
    await db.query(`UPDATE certificates SET status = 'REVOKED', revoked_at = NOW() WHERE id = $1;`, [oldCert.id]);

    const uniqueTx = `0x${crypto.randomBytes(32).toString('hex')}`;
    blockchainService.verifyCertificateIssuance = async () => ({
      verified: true,
      transaction: { transactionHash: uniqueTx, blockNumber: 2, status: 1, confirmations: 1, from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' },
      onChainRecord: { certificateId: replacementCert.certificate_id, certificateHash: '0x2222222222222222222222222222222222222222222222222222222222222222', issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266', status: 'ISSUED' },
      issuerAuthorization: { isAuthorized: true },
    });

    const registrarUser = {
      id: USER_REGISTRAR,
      role: 'INSTITUTION_ADMIN',
      institutionId: INST_ID_1,
    };

    const result = await certificateService.recordBlockchainTransaction(registrarUser, replacementCert.certificate_id, {
      transactionHash: uniqueTx,
    });

    assert.ok(result);
    assert.strictEqual(result.certificate.status, 'ISSUED');
  });
});

