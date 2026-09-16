const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const {
  institutionRepository,
  departmentRepository,
  userRepository,
  studentProfileRepository,
  certificateRequestRepository,
  certificateRepository,
  blockchainTransactionRepository,
  auditLogRepository,
} = require('../src/repositories');

test('Database Repositories — Baseline Integration Test Suite', async (t) => {

  await t.test('1. institutionRepository should find seeded institution by code', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    assert.ok(inst, 'Seeded institution should exist');
    assert.strictEqual(inst.name, 'National Institute of Technology');
    assert.strictEqual(inst.code, 'NIT-001');
  });

  await t.test('2. departmentRepository should find seeded departments for institution', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const depts = await departmentRepository.findByInstitutionId(inst.id);
    assert.ok(depts.length >= 3, 'Should find at least 3 seeded departments');
    const cse = depts.find(d => d.code === 'CSE');
    assert.ok(cse, 'CSE department should exist');
  });

  await t.test('3. userRepository should find seeded users by email and verify password hash existence', async () => {
    const registrar = await userRepository.findByEmail('registrar@nit.local');
    assert.ok(registrar, 'Registrar user should exist');
    assert.strictEqual(registrar.role, 'INSTITUTION_ADMIN');
    const isBcrypt = registrar.password_hash.startsWith('$2a$') || registrar.password_hash.startsWith('$2b$');
    assert.ok(isBcrypt, 'Password must be stored as a bcrypt hash');
  });

  await t.test('4. studentProfileRepository should find seeded student by roll number', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const profile = await studentProfileRepository.findByRollNumber(inst.id, '2022-CSE-042');
    assert.ok(profile, 'Student profile should exist');
    assert.strictEqual(profile.roll_number, '2022-CSE-042');
    assert.strictEqual(profile.full_name, 'Aarav Kumar');
    assert.strictEqual(Number(profile.cgpa), 8.65);
  });

  await t.test('5. certificateRequestRepository should create and retrieve a certificate request', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const student = await studentProfileRepository.findByRollNumber(inst.id, '2022-CSE-042');
    const dept = await departmentRepository.findByCode(inst.id, 'CSE');

    const createdReq = await certificateRequestRepository.create({
      student_id: student.id,
      department_id: dept.id,
      requested_by: student.user_id,
      request_reason: 'Graduation Degree requirement'
    });

    assert.ok(createdReq.id, 'Request ID should be generated');
    assert.strictEqual(createdReq.status, 'PENDING_VERIFICATION');

    const fetched = await certificateRequestRepository.findById(createdReq.id);
    assert.strictEqual(fetched.student_name, 'Aarav Kumar');
    assert.strictEqual(fetched.department_name, 'Computer Engineering');
  });

  await t.test('6. certificateRepository should create, retrieve, and snapshot certificate data', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const student = await studentProfileRepository.findByRollNumber(inst.id, '2022-CSE-042');

    const testCertId = `CERT-2026-TEST-${crypto.randomBytes(4).toString('hex')}`;
    const testHash = crypto.randomBytes(32).toString('hex');

    const cert = await certificateRepository.create({
      certificate_id: testCertId,
      institution_id: inst.id,
      student_id: student.id,
      certificate_type: 'B.E. Degree Certificate',
      student_name_snapshot: student.full_name,
      roll_number_snapshot: student.roll_number,
      course_snapshot: student.course,
      department_snapshot: 'Computer Engineering',
      graduation_year_snapshot: 2026,
      cgpa_snapshot: 8.65,
      grade_snapshot: 'Distinction',
      issuing_authority: 'Registrar, NIT',
      certificate_hash: testHash,
      status: 'APPROVED'
    });

    assert.strictEqual(cert.certificate_id, testCertId);
    assert.strictEqual(cert.student_name_snapshot, 'Aarav Kumar');
    assert.strictEqual(cert.certificate_hash, testHash);

    const retrieved = await certificateRepository.findByCertificateId(testCertId);
    assert.strictEqual(retrieved.id, cert.id);
    assert.strictEqual(retrieved.institution_name, 'National Institute of Technology');
  });

  await t.test('7. blockchainTransactionRepository should track on-chain transaction metadata', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const student = await studentProfileRepository.findByRollNumber(inst.id, '2022-CSE-042');

    const testCertId = `CERT-TX-TEST-${crypto.randomBytes(4).toString('hex')}`;
    const cert = await certificateRepository.create({
      certificate_id: testCertId,
      institution_id: inst.id,
      student_id: student.id,
      certificate_type: 'B.E. Degree Certificate',
      student_name_snapshot: student.full_name,
      roll_number_snapshot: student.roll_number,
      course_snapshot: student.course,
      department_snapshot: 'Computer Engineering',
      issuing_authority: 'Registrar, NIT',
      status: 'APPROVED'
    });

    const txHash = `0x${crypto.randomBytes(32).toString('hex')}`;
    const tx = await blockchainTransactionRepository.create({
      certificate_id: cert.id,
      tx_type: 'ISSUE',
      transaction_hash: txHash,
      wallet_address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      status: 'PENDING'
    });

    assert.strictEqual(tx.transaction_hash, txHash);
    assert.strictEqual(tx.status, 'PENDING');

    const updated = await blockchainTransactionRepository.updateStatus(txHash, {
      status: 'CONFIRMED',
      block_number: 1042,
      confirmations: 1,
      confirmed_at: new Date()
    });

    assert.strictEqual(updated.status, 'CONFIRMED');
    assert.strictEqual(updated.block_number, '1042');
  });

  await t.test('8. auditLogRepository should log security and lifecycle events', async () => {
    const inst = await institutionRepository.findByCode('NIT-001');
    const user = await userRepository.findByEmail('registrar@nit.local');

    const logEntry = await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: inst.id,
      action: 'CERTIFICATE_APPROVED',
      entity_type: 'CERTIFICATE_REQUEST',
      entity_id: null,
      metadata: { note: 'Academic eligibility satisfied' }
    });

    assert.ok(logEntry.id, 'Audit entry ID generated');
    assert.strictEqual(logEntry.action, 'CERTIFICATE_APPROVED');
    assert.strictEqual(logEntry.entity_type, 'CERTIFICATE_REQUEST');
  });

});
