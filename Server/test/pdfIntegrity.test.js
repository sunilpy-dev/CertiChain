const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config/env');
const db = require('../src/config/db');
const certificateService = require('../src/services/certificateService');
const certificatePdfService = require('../src/services/certificatePdfService');
const blockchainService = require('../src/services/blockchainService');
const {
  certificateRepository,
  blockchainTransactionRepository,
} = require('../src/repositories');

let server;
let baseUrl;

const INST_ID_1 = 'a0000000-0000-0000-0000-000000000001';
const USER_STUDENT = 'f0000000-0000-0000-0000-000000000004';
const WALLET_ISSUER = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://localhost:${port}`;
});

test.after(() => {
  if (server) server.close();
});

test('Phase 9: PDF Integrity Verification Suite (certificateService.inspectCertificate & /api/certificates/inspect)', async (t) => {
  const originalGetOnChain = blockchainService.getOnChainCertificate;
  const originalVerifyIssuer = blockchainService.verifyIssuerWallet;

  t.afterEach(() => {
    blockchainService.getOnChainCertificate = originalGetOnChain;
    blockchainService.verifyIssuerWallet = originalVerifyIssuer;
  });

  // Setup canonical reference certificate: Certificate-2022-CSE-042 (Aarav Kumar, 2022-CSE-042, CGPA 8.65)
  const uniqueCertId = `CERT-2026-${Math.floor(100000 + Math.random() * 900000)}`;
  const studentProfileRes = await db.query(
    `SELECT id FROM student_profiles WHERE user_id = $1;`,
    [USER_STUDENT]
  );
  const studentId = studentProfileRes.rows[0].id;

  // Generate canonical PDF bytes
  const canonicalPdfBytes = await certificatePdfService.generateCertificatePdf({
    certificateId: uniqueCertId,
    studentName: 'Aarav Kumar',
    rollNumber: '2022-CSE-042',
    course: 'Bachelor of Engineering in Computer Engineering',
    departmentName: 'Computer Engineering',
    institutionName: 'National Institute of Technology',
    admissionYear: 2022,
    graduationYear: 2026,
    cgpa: '8.65',
    grade: 'DISTINCTION',
    issueDate: new Date('2026-09-19'),
    issuingAuthority: 'Office of the Registrar',
    verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
  });

  const canonicalHash = crypto
    .createHash('sha256')
    .update(canonicalPdfBytes)
    .digest('hex');

  const dbCert = await certificateRepository.create({
    certificate_id: uniqueCertId,
    institution_id: INST_ID_1,
    student_id: studentId,
    certificate_type: 'BE_DEGREE',
    student_name_snapshot: 'Aarav Kumar',
    roll_number_snapshot: '2022-CSE-042',
    course_snapshot: 'Bachelor of Engineering in Computer Engineering',
    department_snapshot: 'Computer Engineering',
    graduation_year_snapshot: 2026,
    cgpa_snapshot: '8.65',
    grade_snapshot: 'DISTINCTION',
    issuing_authority: 'Office of the Registrar',
    issue_date: new Date('2026-09-19'),
    status: 'ISSUED',
    certificate_hash: canonicalHash,
    storage_key: `certificates/${uniqueCertId}.pdf`,
    mime_type: 'application/pdf',
    file_size_bytes: canonicalPdfBytes.length,
  });

  const dbTx = await blockchainTransactionRepository.create({
    certificate_id: dbCert.id,
    tx_type: 'ISSUE',
    transaction_hash: `0x${crypto.randomBytes(32).toString('hex')}`,
    wallet_address: WALLET_ISSUER,
    block_number: 142,
    confirmations: 3,
    status: 'CONFIRMED',
    error_message: null,
  });

  t.after(async () => {
    if (dbTx) await db.query(`DELETE FROM blockchain_transactions WHERE id = $1;`, [dbTx.id]);
    if (dbCert) await db.query(`DELETE FROM certificates WHERE id = $1;`, [dbCert.id]);
  });

  await t.test('1. Exact canonical PDF + blockchain ISSUED + matching hash -> VERIFIED', async () => {
    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(canonicalPdfBytes, 'degree.pdf');

    assert.strictEqual(result.isMatch, true);
    assert.strictEqual(result.status, 'VERIFIED');
    assert.strictEqual(result.certificateId, uniqueCertId);
    assert.strictEqual(result.isHashMatch, true);
    assert.strictEqual(result.tamperedFields.length, 0);
    assert.ok(result.fieldComparison);
    assert.strictEqual(result.fieldComparison.studentName.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.studentName.uploaded, 'Aarav Kumar');
    assert.strictEqual(result.fieldComparison.rollNumber.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.rollNumber.uploaded, '2022-CSE-042');
    assert.strictEqual(result.fieldComparison.course.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.department.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.cgpa.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.cohort.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.graduationYear.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.institution.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.issueDate.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.issuingAuthority.status, 'MATCH');
    assert.ok(result.blockchain);
    assert.strictEqual(result.blockchain.status, 'ISSUED');
  });

  await t.test('2. Exact PDF exists in PostgreSQL but blockchain record NOT_FOUND -> UNREGISTERED', async () => {
    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      issuerWallet: '0x0000000000000000000000000000000000000000',
      issuedAt: 0,
      revokedAt: 0,
      status: 0,
      statusName: 'NOT_FOUND',
    });

    const result = await certificateService.inspectCertificate(canonicalPdfBytes, 'degree.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'UNREGISTERED');
    assert.strictEqual(result.isHashMatch, false);
    assert.strictEqual(result.onChainHash, null);
  });

  await t.test('3. PDF hash differs from on-chain hash -> TAMPERED', async () => {
    const tamperedBytes = Buffer.concat([canonicalPdfBytes, Buffer.from('\n% TAMPERED_PAYLOAD\n')]);

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(tamperedBytes, 'tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.isHashMatch, false);
    assert.ok(result.tamperedFields.includes('documentHash'));
  });

  await t.test('4. Student name modified in PDF (Aarav Bhagat vs Aarav Kumar) -> studentName = MISMATCH', async () => {
    const nameTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Bhagat', // Tampered full name
      rollNumber: '2022-CSE-042',
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2022,
      graduationYear: 2026,
      cgpa: '8.65',
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-19'),
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(nameTamperedPdf, 'name_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.ok(result.fieldComparison);
    assert.strictEqual(result.fieldComparison.studentName.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.studentName.uploaded, 'Aarav Bhagat');
    assert.strictEqual(result.fieldComparison.studentName.canonical, 'Aarav Kumar');
    assert.strictEqual(result.studentName, 'Aarav Bhagat');
    assert.ok(!result.studentName.includes('(Modified)'), 'Must never append (Modified)');
    assert.ok(!result.studentName.includes('(Tampered)'), 'Must never append (Tampered)');
  });

  await t.test('5. Roll number modified in PDF (2022-CSE-043 vs 2022-CSE-042) -> rollNumber = MISMATCH', async () => {
    const rollTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Kumar',
      rollNumber: '2022-CSE-043', // Tampered roll number
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2022,
      graduationYear: 2026,
      cgpa: '8.65',
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-19'),
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(rollTamperedPdf, 'roll_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.rollNumber.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.rollNumber.uploaded, '2022-CSE-043');
    assert.strictEqual(result.fieldComparison.rollNumber.canonical, '2022-CSE-042');
  });

  await t.test('6. CGPA modified in PDF (8.69 vs 8.65) -> cgpa = MISMATCH', async () => {
    const cgpaTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Kumar',
      rollNumber: '2022-CSE-042',
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2022,
      graduationYear: 2026,
      cgpa: '8.69', // Tampered CGPA
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-19'),
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(cgpaTamperedPdf, 'cgpa_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.cgpa.status, 'MISMATCH');
    assert.ok(result.fieldComparison.cgpa.uploaded.includes('8.69'));
    assert.strictEqual(result.fieldComparison.cgpa.canonical, '8.65');
  });

  await t.test('7. Cohort modified in PDF (2023 – 2027 vs 2022 – 2026) -> cohort & graduationYear = MISMATCH', async () => {
    const cohortTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Kumar',
      rollNumber: '2022-CSE-042',
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2023, // Tampered
      graduationYear: 2027, // Tampered
      cgpa: '8.65',
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-19'),
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(cohortTamperedPdf, 'cohort_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.cohort.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.cohort.uploaded, '2023 – 2027');
    assert.strictEqual(result.fieldComparison.cohort.canonical, '2022 – 2026');
    assert.strictEqual(result.fieldComparison.graduationYear.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.graduationYear.uploaded, '2027');
  });

  await t.test('8. Cohort modified variant (2022 – 2027 vs 2022 – 2026) -> cohort = MISMATCH', async () => {
    const cohortTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Kumar',
      rollNumber: '2022-CSE-042',
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2022,
      graduationYear: 2027, // Tampered end year
      cgpa: '8.65',
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-19'),
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(cohortTamperedPdf, 'cohort_tampered_2.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.cohort.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.cohort.uploaded, '2022 – 2027');
    assert.strictEqual(result.fieldComparison.cohort.canonical, '2022 – 2026');
  });

  await t.test('9. Issue Date modified in PDF (September 20, 2026 vs September 19, 2026) -> issueDate = MISMATCH', async () => {
    const dateTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Kumar',
      rollNumber: '2022-CSE-042',
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2022,
      graduationYear: 2026,
      cgpa: '8.65',
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-20'), // Tampered date
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(dateTamperedPdf, 'date_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.issueDate.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.issueDate.uploaded, 'September 20, 2026');
    assert.strictEqual(result.fieldComparison.issueDate.canonical, 'September 19, 2026');
  });

  await t.test('10. Multiple simultaneous modifications -> all modified fields independently report MISMATCH', async () => {
    const multiTamperedPdf = await certificatePdfService.generateCertificatePdf({
      certificateId: uniqueCertId,
      studentName: 'Aarav Bhagat', // Tampered
      rollNumber: '2022-CSE-043', // Tampered
      course: 'Bachelor of Engineering in Computer Engineering',
      departmentName: 'Computer Engineering',
      institutionName: 'National Institute of Technology',
      admissionYear: 2023, // Tampered
      graduationYear: 2027, // Tampered
      cgpa: '8.69', // Tampered
      grade: 'DISTINCTION',
      issueDate: new Date('2026-09-20'), // Tampered
      issuingAuthority: 'Office of the Registrar',
      verificationUrl: `http://localhost:5173/verify/${uniqueCertId}`,
    });

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(multiTamperedPdf, 'multi_tampered.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.fieldComparison.studentName.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.rollNumber.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.cgpa.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.cohort.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.graduationYear.status, 'MISMATCH');
    assert.strictEqual(result.fieldComparison.issueDate.status, 'MISMATCH');
    // Non-tampered fields remain MATCH
    assert.strictEqual(result.fieldComparison.course.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.department.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.institution.status, 'MATCH');
    assert.strictEqual(result.fieldComparison.issuingAuthority.status, 'MATCH');
  });

  await t.test('11. Extraction failure: never populates uploaded with canonical fallback', async () => {
    const { PDFDocument, StandardFonts } = require('pdf-lib');
    const minDoc = await PDFDocument.create();
    const minPage = minDoc.addPage([500, 300]);
    const font = await minDoc.embedFont(StandardFonts.Helvetica);
    minPage.drawText(`Certificate Serial ID: ${uniqueCertId}`, { x: 50, y: 150, size: 12, font });
    const minBytes = await minDoc.save();

    const result = await certificateService.inspectCertificate(Buffer.from(minBytes), 'min.pdf');

    assert.strictEqual(result.extractedFields.studentName, null);
    assert.strictEqual(result.studentName, null);
    assert.strictEqual(result.fieldComparison.studentName.uploaded, null);
    assert.strictEqual(result.fieldComparison.studentName.status, 'NOT_EXTRACTED');
    assert.strictEqual(result.fieldComparison.studentName.canonical, 'Aarav Kumar');
    assert.notStrictEqual(result.fieldComparison.studentName.uploaded, 'Aarav Kumar');
  });

  await t.test('12. Blockchain unavailable: Mock RPC failure -> status = BLOCKCHAIN_UNAVAILABLE', async () => {
    blockchainService.getOnChainCertificate = async () => {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:8545');
      err.code = 'ECONNREFUSED';
      throw err;
    };

    const result = await certificateService.inspectCertificate(canonicalPdfBytes, 'rpc_error.pdf');

    assert.strictEqual(result.isMatch, false, 'Must never be VERIFIED when blockchain is unavailable');
    assert.strictEqual(result.status, 'BLOCKCHAIN_UNAVAILABLE');
    assert.ok(result.localRegistryCheck);
    assert.strictEqual(result.localRegistryCheck.status, 'LOCAL_REGISTRY_MATCH');
    assert.strictEqual(result.localRegistryCheck.matches, true);
    assert.strictEqual(result.onChainHash, null, 'Must never produce zero hash');
    assert.strictEqual(result.blockchain.status, 'BLOCKCHAIN_UNAVAILABLE');
  });

  await t.test('13. Zero hash protection: never produces 0x000000... as legitimate blockchain metadata', async () => {
    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      issuerWallet: '0x0000000000000000000000000000000000000000',
      issuedAt: 0,
      revokedAt: 0,
      status: 0,
      statusName: 'NOT_FOUND',
    });

    const result = await certificateService.inspectCertificate(canonicalPdfBytes, 'zero_hash_test.pdf');

    assert.strictEqual(result.onChainHash, null);
    assert.strictEqual(result.blockchain.onChainHash, null);
    assert.notStrictEqual(result.onChainHash, '0x0000000000000000000000000000000000000000000000000000000000000000');
  });

  await t.test('14. Revoked blockchain certificate -> REVOKED', async () => {
    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000) - 86400,
      revokedAt: Math.floor(Date.now() / 1000),
      status: 2,
      statusName: 'REVOKED',
    });

    const result = await certificateService.inspectCertificate(canonicalPdfBytes, 'revoked.pdf');

    assert.strictEqual(result.isMatch, false);
    assert.strictEqual(result.status, 'REVOKED');
  });

  await t.test('15. Privacy test: Response strictly excludes sensitive internal columns', async () => {
    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const pdfBlob = new Blob([canonicalPdfBytes], { type: 'application/pdf' });
    const formData = new FormData();
    formData.append('file', pdfBlob, 'degree.pdf');

    const res = await fetch(`${baseUrl}/api/certificates/inspect`, {
      method: 'POST',
      body: formData,
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();

    assert.strictEqual(body.id, undefined, 'Internal certificate UUID must not be exposed');
    assert.strictEqual(body.student_id, undefined, 'Internal student UUID must not be exposed');
    assert.strictEqual(body.institution_id, undefined, 'Internal institution UUID must not be exposed');
    assert.strictEqual(body.request_id, undefined, 'Internal request UUID must not be exposed');
    assert.strictEqual(body.storage_key, undefined, 'Internal storage path must not be exposed');
    assert.strictEqual(body.password, undefined, 'Password must not be exposed');
  });

  await t.test('16. Specimen PDF Certificate-2022-CSE-043.pdf: Exact field reconstruction & tamper detection', async () => {
    const fs = require('fs');
    const path = require('path');
    const specimenPath = path.join(__dirname, '../storage/certificates/Certificate-2022-CSE-043.pdf');
    if (!fs.existsSync(specimenPath)) {
      return; // Skip if storage was cleaned by prior test suite
    }
    const specimenBytes = fs.readFileSync(specimenPath);

    const specimenHash = crypto
      .createHash('sha256')
      .update(specimenBytes)
      .digest('hex')
      .toLowerCase();

    assert.strictEqual(
      specimenHash,
      'c33fe34aa07b2388fbb41e9fd5ab3654c5268203cdb6573099959837952aa526',
      'Specimen PDF must maintain authentic frozen SHA-256 hash'
    );

    blockchainService.getOnChainCertificate = async (certId) => ({
      certificateId: certId,
      certificateHash: `0x${canonicalHash.toLowerCase()}`,
      issuerWallet: WALLET_ISSUER,
      issuedAt: Math.floor(Date.now() / 1000),
      revokedAt: 0,
      status: 1,
      statusName: 'ISSUED',
    });

    blockchainService.verifyIssuerWallet = async () => ({
      isAuthorized: true,
      role: 'AUTHORIZED_ISSUER',
      ownerAddress: WALLET_ISSUER,
    });

    const result = await certificateService.inspectCertificate(specimenBytes, 'Certificate-2022-CSE-043.pdf');

    // Asserts on exact reconstructed values from the PDF stream
    assert.strictEqual(result.extractedFields.studentName, 'Aarav Bhagat');
    assert.strictEqual(result.studentName, 'Aarav Bhagat');
    assert.strictEqual(result.extractedFields.rollNumber, '2022-CSE-043');
    assert.strictEqual(result.rollNumber, '2022-CSE-043');
    assert.strictEqual(result.extractedFields.cgpa, '8.69 CGPA');
    assert.ok(result.cgpa.includes('8.69'));
    assert.strictEqual(result.extractedFields.cohort, '2023 – 2027');
    assert.strictEqual(result.cohort, '2023 – 2027');
    assert.strictEqual(result.extractedFields.graduationYear, '2027');
    assert.strictEqual(result.graduationYear, '2027');
    assert.strictEqual(result.extractedFields.issueDate, 'September 18, 2026');
    assert.strictEqual(result.extractedFields.certificateId, 'CERT-2026-000001');
    assert.strictEqual(result.extractedFields.institution, 'NATIONAL INSTITUTE OF TECHNOLOGY');
    assert.strictEqual(result.extractedFields.course, 'Bachelor of Engineering in Computer Engineering');
    assert.strictEqual(result.extractedFields.department, 'Computer Engineering');
    assert.strictEqual(result.extractedFields.issuingAuthority, 'Office of the Registrar');

    // Forensic tamper detection
    assert.strictEqual(result.status, 'TAMPERED');
    assert.strictEqual(result.isMatch, false);
  });
});
