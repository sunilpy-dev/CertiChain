const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const jwt = require('jsonwebtoken');
const { PDFDocument } = require('pdf-lib');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const blockchainService = require('../src/services/blockchainService');

let server;
let baseUrl;

// Seeded users and tokens
let studentToken;
let student2Token;
let student3Token;
let deptOfficerToken;
let registrarToken;
let platformAdminToken;
let otherInstAdminToken;
let testRollNumber1;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  // Ensure secondary institution, admin and student 2 exist in DB for test suite
  await db.query(`
    INSERT INTO institutions (id, name, code, address, wallet_address)
    VALUES ('a0000000-0000-0000-0000-000000000002', 'IIT Bombay', 'IITB-001', 'Powai, Mumbai', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8')
    ON CONFLICT (code) DO NOTHING;
  `);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ('f0000000-0000-0000-0000-000000000099', 'a0000000-0000-0000-0000-000000000002', NULL, 'INSTITUTION_ADMIN', 'IIT Registrar', 'registrar@iit.local', '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
    ON CONFLICT (email) DO NOTHING;
  `);

  const uniqueSuffix = Date.now().toString().slice(-6);
  const testStudentId1 = crypto.randomUUID();
  const testStudentId2 = crypto.randomUUID();
  const testStudentId3 = crypto.randomUUID();
  const testProfileId1 = crypto.randomUUID();
  const testProfileId2 = crypto.randomUUID();
  const testProfileId3 = crypto.randomUUID();
  testRollNumber1 = `2022-CSE-G1-${uniqueSuffix}`;

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Aarav Kumar', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [testStudentId1, `aarav.gen.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.65, 'Distinction')
  `, [testProfileId1, testStudentId1, `2022-CSE-G1-${uniqueSuffix}`]);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Priya Patel', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [testStudentId2, `priya.gen.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 9.10, 'Distinction')
  `, [testProfileId2, testStudentId2, `2022-CSE-G2-${uniqueSuffix}`]);

  await db.query(`
    INSERT INTO users (id, institution_id, department_id, role, full_name, email, password_hash, is_active)
    VALUES ($1, 'a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'STUDENT', 'Rahul Sharma', $2, '$2b$10$bHbkmHdz/ojWgPpk9/vUk.E5y8n.uqajGq0rNIJQFxuaz/GvfQuNu', true)
  `, [testStudentId3, `rahul.gen.${uniqueSuffix}@student.nit.local`]);

  await db.query(`
    INSERT INTO student_profiles (id, user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade)
    VALUES ($1, $2, 'a0000000-0000-0000-0000-000000000001', $3, 'Bachelor of Engineering in Computer Engineering', 'd0000000-0000-0000-0000-000000000001', 2022, 2026, 8.20, 'First Class')
  `, [testProfileId3, testStudentId3, `2022-CSE-G3-${uniqueSuffix}`]);

  // Seeded Student 1 (Aarav Kumar - NIT)
  studentToken = jwt.sign(
    {
      id: testStudentId1,
      email: `aarav.gen.${uniqueSuffix}@student.nit.local`,
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Seeded Student 2 (Priya Patel - NIT)
  student2Token = jwt.sign(
    {
      id: testStudentId2,
      email: `priya.gen.${uniqueSuffix}@student.nit.local`,
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Seeded Student 3 (Rahul Sharma - NIT)
  student3Token = jwt.sign(
    {
      id: testStudentId3,
      email: `rahul.gen.${uniqueSuffix}@student.nit.local`,
      role: 'STUDENT',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
      departmentId: 'd0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Seeded Department Officer (NIT CSE)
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

  // Seeded Institution Admin / Registrar (NIT)
  registrarToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000002',
      email: 'registrar@nit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: 'a0000000-0000-0000-0000-000000000001',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Seeded Platform Admin
  platformAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000001',
      email: 'admin@certichain.local',
      role: 'PLATFORM_ADMIN',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );

  // Institution Admin for a different institution (e.g., IIT)
  otherInstAdminToken = jwt.sign(
    {
      id: 'f0000000-0000-0000-0000-000000000099',
      email: 'registrar@iit.local',
      role: 'INSTITUTION_ADMIN',
      institutionId: 'a0000000-0000-0000-0000-000000000002',
    },
    config.jwt.secret,
    { expiresIn: '2h' }
  );
});

test.after(async () => {
  if (server) server.close();
});

test('Certificate Generation and PDF Issuance Integration Suite (Phase 5)', async (t) => {
  let approvedRequestId;
  let pendingRequestId;
  let rejectedRequestId;
  let generatedCertificateId;
  let generatedCertificateUUID;
  let generatedCertHash;

  // Setup: Create requests in various statuses for testing
  await t.test('0. Test Setup — Create prerequisite requests', async () => {
    // 1. Create a request that will be approved
    const res1 = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        request_reason: 'Graduation degree requirement test',
        certificate_type: 'BE_DEGREE',
      }),
    });
    const data1 = await res1.json();
    assert.strictEqual(res1.status, 201);
    approvedRequestId = data1.request.id;

    // Verify it with Dept Officer
    const vRes = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${deptOfficerToken}` },
    });
    assert.strictEqual(vRes.status, 200);

    // Approve it with Registrar
    const aRes = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.strictEqual(aRes.status, 200);

    // 2. Create a request left in PENDING_VERIFICATION
    const res2 = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student2Token}`,
      },
      body: JSON.stringify({ request_reason: 'Pending request test' }),
    });
    const data2 = await res2.json();
    assert.strictEqual(res2.status, 201);
    pendingRequestId = data2.request.id;

    // 3. Create a request that gets REJECTED
    const res3 = await fetch(`${baseUrl}/api/certificate-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student3Token}`,
      },
      body: JSON.stringify({ request_reason: 'Rejection test' }),
    });
    const data3 = await res3.json();
    assert.strictEqual(res3.status, 201);
    rejectedRequestId = data3.request.id;

    await fetch(`${baseUrl}/api/certificate-requests/${rejectedRequestId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deptOfficerToken}`,
      },
      body: JSON.stringify({ reason: 'Course incomplete.' }),
    });
  });

  // 1. Authorization & Role Checks on Generation
  await t.test('1. Authorization checks for certificate generation', async (st) => {
    await st.test('STUDENT cannot generate certificate (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('DEPARTMENT_OFFICER cannot generate certificate (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${deptOfficerToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('Institution Admin of DIFFERENT institution cannot generate (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${otherInstAdminToken}` },
      });
      assert.strictEqual(res.status, 403);
    });
  });

  // 2. State Validations before Generation
  await t.test('2. Lifecycle status enforcement for generation', async (st) => {
    await st.test('Cannot generate certificate from PENDING_VERIFICATION (400 Bad Request)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${pendingRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'INVALID_STATUS_FOR_GENERATION');
    });

    await st.test('Cannot generate certificate from REJECTED request (400 Bad Request)', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/${rejectedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'INVALID_STATUS_FOR_GENERATION');
    });

    await st.test('Missing request ID returns 404', async () => {
      const res = await fetch(`${baseUrl}/api/certificate-requests/00000000-0000-0000-0000-000000000000/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 404);
    });
  });

  // 3. Successful Generation & Structure Verification
  await t.test('3. Successful Certificate Generation from APPROVED request', async (st) => {
    let res;
    let data;

    await st.test('Authorized Registrar generates certificate (201 Created)', async () => {
      res = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      data = await res.json();

      assert.strictEqual(res.status, 201);
      assert.ok(data.certificate, 'Response contains certificate payload');
      generatedCertificateId = data.certificate.certificate_id;
      generatedCertificateUUID = data.certificate.id;
      generatedCertHash = data.certificate.certificate_hash;
    });

    await st.test('Certificate ID matches format CERT-YYYY-NNNNNN', async () => {
      const currentYear = new Date().getFullYear();
      const regex = new RegExp(`^CERT-${currentYear}-\\d{6}$`);
      assert.match(generatedCertificateId, regex);
    });

    await st.test('Certificate status is APPROVED', async () => {
      assert.strictEqual(data.certificate.status, 'APPROVED');
    });

    await st.test('All authoritative student snapshots are correctly frozen in DB', async () => {
      assert.strictEqual(data.certificate.student_name_snapshot, 'Aarav Kumar');
      assert.strictEqual(data.certificate.roll_number_snapshot, testRollNumber1);
      assert.strictEqual(data.certificate.course_snapshot, 'Bachelor of Engineering in Computer Engineering');
      assert.strictEqual(data.certificate.department_snapshot, 'Computer Engineering');
      assert.strictEqual(data.certificate.graduation_year_snapshot, 2026);
      assert.strictEqual(data.certificate.cgpa_snapshot, '8.65');
      assert.strictEqual(data.certificate.grade_snapshot, 'Distinction');
    });

    await st.test('Certificate SHA-256 hash is 64 hex characters', async () => {
      assert.match(generatedCertHash, /^[a-f0-9]{64}$/);
    });

    await st.test('MIME type and file_size_bytes are recorded', async () => {
      assert.strictEqual(data.certificate.mime_type, 'application/pdf');
      assert.ok(data.certificate.file_size_bytes > 1000, 'File size is greater than 1KB');
    });

    await st.test('Request in DB now links to certificate_id and remains APPROVED', async () => {
      const checkRes = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}`, {
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      const checkData = await checkRes.json();
      assert.strictEqual(checkData.request.status, 'APPROVED');
      assert.strictEqual(checkData.request.certificate_id, generatedCertificateUUID);
    });

    await st.test('Cannot generate twice for the same request (409 Conflict)', async () => {
      const dupRes = await fetch(`${baseUrl}/api/certificate-requests/${approvedRequestId}/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(dupRes.status, 409);
      const dupData = await dupRes.json();
      assert.strictEqual(dupData.error.code, 'CERTIFICATE_ALREADY_GENERATED');
    });
  });

  // 4. Physical PDF & QR Integrity on Storage
  await t.test('4. Physical PDF and SHA-256 byte integrity verification', async (st) => {
    const expectedFilePath = path.join(config.storage.certificatesDir, `${generatedCertificateId}.pdf`);

    await st.test('Physical PDF file exists on server disk storage', async () => {
      const stat = await fs.stat(expectedFilePath);
      assert.ok(stat.isFile(), 'Stored path is a regular file');
    });

    await st.test('Raw PDF bytes SHA-256 matches database certificate_hash exactly', async () => {
      const fileBytes = await fs.readFile(expectedFilePath);
      const calculatedHash = crypto.createHash('sha256').update(fileBytes).digest('hex');
      assert.strictEqual(calculatedHash, generatedCertHash);
    });

    await st.test('Generated PDF is a valid PDF document with valid dimensions and metadata', async () => {
      const fileBytes = await fs.readFile(expectedFilePath);
      // Verify standard PDF header magic bytes
      const header = fileBytes.subarray(0, 5).toString('ascii');
      assert.strictEqual(header, '%PDF-', 'File starts with standard PDF magic bytes');

      // Verify PDF parses cleanly with PDFDocument
      const loadedDoc = await PDFDocument.load(fileBytes);
      assert.strictEqual(loadedDoc.getPageCount(), 1, 'Certificate contains exactly 1 page');
      const firstPage = loadedDoc.getPages()[0];
      const { width, height } = firstPage.getSize();
      // Standard A4 Landscape is ~841.89 x ~595.28
      assert.ok(Math.abs(width - 841.89) < 1, 'Width matches A4 landscape');
      assert.ok(Math.abs(height - 595.28) < 1, 'Height matches A4 landscape');
    });
  });

  // 5. Audit Logging Verification
  await t.test('5. Audit Logging for CERTIFICATE_GENERATED', async () => {
    const { rows } = await db.query(
      `SELECT * FROM audit_logs WHERE action = 'CERTIFICATE_GENERATED' AND entity_id = $1;`,
      [generatedCertificateUUID]
    );
    assert.ok(rows.length >= 1, 'Audit log event exists for certificate generation');
    const log = rows[0];
    assert.strictEqual(log.entity_type, 'CERTIFICATE');
    assert.strictEqual(log.metadata.certificate_id, generatedCertificateId);
    assert.strictEqual(log.metadata.certificate_hash, generatedCertHash);
  });

  // 6. Certificate Queries & Retrieval APIs
  await t.test('6. Certificate Retrieval & Scoped Queries', async (st) => {
    await st.test('Student can list own generated certificates (GET /api/certificates/my)', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/my`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.certificates));
      assert.ok(data.certificates.some((c) => c.certificate_id === generatedCertificateId));
    });

    await st.test('Another student cannot see this certificate in their list', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/my`, {
        headers: { Authorization: `Bearer ${student2Token}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(!data.certificates.some((c) => c.certificate_id === generatedCertificateId));
    });

    await st.test('Get certificate by ID (GET /api/certificates/:id)', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.certificate.certificate_id, generatedCertificateId);
    });

    await st.test('Unrelated student cannot view certificate by ID (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}`, {
        headers: { Authorization: `Bearer ${student2Token}` },
      });
      assert.strictEqual(res.status, 403);
    });
  });

  // 7. Secure PDF Download Endpoint
  await t.test('7. Secure PDF Download Stream (/api/certificates/:id/download)', async (st) => {
    await st.test('Student owner is gated (403 FORBIDDEN_DOWNLOAD_UNISSUED) when certificate is only APPROVED', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}/download`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 403);
      const data = await res.json();
      assert.strictEqual(data.error.code, 'FORBIDDEN_DOWNLOAD_UNISSUED');
    });

    await st.test('Authorized Institution Admin can preview/download APPROVED certificate PDF', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}/download`, {
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 200);
    });

    await st.test('Authorized student owner can download PDF once certificate status is ISSUED', async () => {
      // Simulate blockchain confirmation promoting certificate to ISSUED
      await db.query(
        "UPDATE certificates SET status = 'ISSUED', issued_at = NOW() WHERE certificate_id = $1;",
        [generatedCertificateId]
      );

      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}/download`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers.get('content-type'), 'application/pdf');
      assert.ok(res.headers.get('content-disposition').includes(generatedCertificateId));

      const arrayBuffer = await res.arrayBuffer();
      const downloadedBuffer = Buffer.from(arrayBuffer);
      const downloadHash = crypto.createHash('sha256').update(downloadedBuffer).digest('hex');
      assert.strictEqual(downloadHash, generatedCertHash, 'Downloaded file bytes match exact SHA-256');
    });

    await st.test('Unauthorized institution admin cannot download PDF (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}/download`, {
        headers: { Authorization: `Bearer ${otherInstAdminToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await st.test('Non-existent certificate ID download returns 404', async () => {
      const res = await fetch(`${baseUrl}/api/certificates/CERT-2099-999999/download`, {
        headers: { Authorization: `Bearer ${registrarToken}` },
      });
      assert.strictEqual(res.status, 404);
    });
  });

  // 8. Cryptographic PDF Document Inspection (/api/certificates/inspect)
  await t.test('8. Cryptographic PDF Document Inspection (/api/certificates/inspect)', async (st) => {
    const originalGetOnChain = blockchainService.getOnChainCertificate;
    const originalVerifyIssuer = blockchainService.verifyIssuerWallet;

    st.afterEach(() => {
      blockchainService.getOnChainCertificate = originalGetOnChain;
      blockchainService.verifyIssuerWallet = originalVerifyIssuer;
    });

    await st.test('Inspect authentic certificate PDF returns 200 VERIFIED match', async () => {
      blockchainService.getOnChainCertificate = async (certId) => ({
        certificateId: certId,
        certificateHash: `0x${generatedCertHash.toLowerCase()}`,
        issuerWallet: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        issuedAt: Math.floor(Date.now() / 1000),
        revokedAt: 0,
        status: 1,
        statusName: 'ISSUED',
      });

      blockchainService.verifyIssuerWallet = async () => ({
        isAuthorized: true,
        role: 'AUTHORIZED_ISSUER',
        ownerAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      });

      // Download generated PDF to inspect
      const downloadRes = await fetch(`${baseUrl}/api/certificates/${generatedCertificateId}/download`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      const arrayBuffer = await downloadRes.arrayBuffer();
      const pdfBlob = new Blob([arrayBuffer], { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('file', pdfBlob, `${generatedCertificateId}.pdf`);

      // Public call (no auth token required)
      const inspectRes = await fetch(`${baseUrl}/api/certificates/inspect`, {
        method: 'POST',
        body: formData,
      });

      assert.strictEqual(inspectRes.status, 200);
      const data = await inspectRes.json();
      assert.strictEqual(data.isMatch, true);
      assert.strictEqual(data.status, 'VERIFIED');
      assert.strictEqual(data.certificateId, generatedCertificateId);
      assert.ok(data.documentHash.toLowerCase().includes(generatedCertHash.toLowerCase()));
      assert.ok(data.onChainHash.toLowerCase().includes(generatedCertHash.toLowerCase()));
    });

    await st.test('Inspect missing file returns 400 FILE_REQUIRED', async () => {
      const inspectRes = await fetch(`${baseUrl}/api/certificates/inspect`, {
        method: 'POST',
      });
      assert.strictEqual(inspectRes.status, 400);
      const data = await inspectRes.json();
      assert.strictEqual(data.error.code, 'FILE_REQUIRED');
    });

    await st.test('Inspect unregistered dummy PDF returns 200 UNREGISTERED', async () => {
      const dummyPdfDoc = await PDFDocument.create();
      dummyPdfDoc.addPage([400, 400]);
      const dummyBytes = await dummyPdfDoc.save();
      const dummyBlob = new Blob([dummyBytes], { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('file', dummyBlob, 'unregistered.pdf');

      const inspectRes = await fetch(`${baseUrl}/api/certificates/inspect`, {
        method: 'POST',
        body: formData,
      });

      assert.strictEqual(inspectRes.status, 200);
      const data = await inspectRes.json();
      assert.strictEqual(data.isMatch, false);
      assert.strictEqual(data.status, 'UNREGISTERED');
      assert.ok(data.documentHash.startsWith('0x'));
    });
  });
});
