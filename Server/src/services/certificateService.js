const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const config = require('../config/env');
const db = require('../config/db');
const {
  certificateRepository,
  certificateRequestRepository,
  studentProfileRepository,
  blockchainTransactionRepository,
  auditLogRepository,
} = require('../repositories');
const certificatePdfService = require('./certificatePdfService');
const blockchainService = require('./blockchainService');

const certificateService = {
  /**
   * Generate standardized certificate from an APPROVED request
   */
  async generateCertificate(user, requestId, ipAddress = null) {
    // 1. Authorization check: Only Institution Admin or Platform Admin
    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Institution Admins (Registrars) can generate certificates.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    // 2. Fetch certificate request with full student, department, institution joins
    const request = await certificateRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error('Certificate request not found.');
      error.status = 404;
      error.code = 'REQUEST_NOT_FOUND';
      throw error;
    }

    // 3. Institution scope check
    if (user.role === 'INSTITUTION_ADMIN' && request.institution_id !== user.institutionId) {
      const error = new Error('Access denied: Request does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    // 4. State validation: Must be APPROVED
    if (request.status !== 'APPROVED') {
      const error = new Error(
        `Cannot generate certificate for request with status '${request.status}'. Expected 'APPROVED'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_FOR_GENERATION';
      throw error;
    }

    // 5. Verify certificate has not already been generated
    if (request.certificate_id || request.issued_certificate_id) {
      const error = new Error('Certificate has already been generated for this request.');
      error.status = 409;
      error.code = 'CERTIFICATE_ALREADY_GENERATED';
      throw error;
    }

    // Check DB table directly to guard against edge cases
    const existingCheck = await db.query(
      'SELECT id, certificate_id FROM certificates WHERE request_id = $1;',
      [requestId]
    );
    if (existingCheck.rows.length > 0) {
      const error = new Error('Certificate has already been generated for this request.');
      error.status = 409;
      error.code = 'CERTIFICATE_ALREADY_GENERATED';
      throw error;
    }

    // 6. Ensure local storage directory exists
    await fs.mkdir(config.storage.certificatesDir, { recursive: true });

    // 7. Database transaction for atomic uniqueness and persistence
    const client = await db.getClient();
    let fileWritten = false;
    let filePath = null;

    try {
      await client.query('BEGIN');

      // Generate next unique Certificate ID in sequence: CERT-YYYY-NNNNNN
      const currentYear = new Date().getFullYear();
      const certificateId = await certificateRepository.getNextCertificateId(currentYear, client);

      // Construct canonical public verification URL for QR payload
      const verificationUrl = `${config.clientUrl}/verify/${certificateId}`;

      // Render standardized PDF document
      const issueDate = new Date();
      const pdfBytes = await certificatePdfService.generateCertificatePdf({
        certificateId,
        studentName: request.student_name,
        rollNumber: request.roll_number,
        course: request.course,
        departmentName: request.department_name,
        institutionName: request.institution_name || 'National Institute of Technology',
        admissionYear: request.admission_year || 2022,
        graduationYear: request.graduation_year || 2026,
        cgpa: request.cgpa,
        grade: request.grade,
        issueDate,
        issuingAuthority: 'Office of the Registrar',
        verificationUrl,
      });

      // Calculate SHA-256 over exact finalized PDF bytes
      const certificateHash = crypto
        .createHash('sha256')
        .update(pdfBytes)
        .digest('hex');

      // Local storage path
      const fileName = `${certificateId}.pdf`;
      filePath = path.join(config.storage.certificatesDir, fileName);
      const storageKey = `certificates/${fileName}`;

      // Write exact finalized PDF bytes to local disk storage
      await fs.writeFile(filePath, pdfBytes);
      fileWritten = true;

      // Insert frozen snapshot record into certificates table
      const newCertificate = await certificateRepository.create(
        {
          certificate_id: certificateId,
          request_id: requestId,
          institution_id: request.institution_id,
          student_id: request.student_id,
          certificate_type: 'BE_DEGREE',
          student_name_snapshot: request.student_name,
          roll_number_snapshot: request.roll_number,
          course_snapshot: request.course,
          department_snapshot: request.department_name,
          graduation_year_snapshot: request.graduation_year || 2026,
          cgpa_snapshot: request.cgpa,
          grade_snapshot: request.grade,
          issuing_authority: 'Office of the Registrar',
          issue_date: issueDate,
          status: 'APPROVED',
          storage_key: storageKey,
          mime_type: 'application/pdf',
          file_size_bytes: pdfBytes.length,
          certificate_hash: certificateHash,
        },
        client
      );

      // Link certificate to request
      await certificateRequestRepository.updateStatus(
        requestId,
        {
          status: 'APPROVED',
          certificate_id: newCertificate.id,
        },
        client
      );

      // Audit event
      await auditLogRepository.create(
        {
          actor_user_id: user.id,
          institution_id: request.institution_id,
          action: 'CERTIFICATE_GENERATED',
          entity_type: 'CERTIFICATE',
          entity_id: newCertificate.id,
          metadata: {
            certificate_id: certificateId,
            request_id: requestId,
            student_id: request.student_id,
            roll_number: request.roll_number,
            certificate_hash: certificateHash,
            file_size_bytes: pdfBytes.length,
            storage_key: storageKey,
          },
          ip_address: ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return newCertificate;
    } catch (err) {
      await client.query('ROLLBACK');
      // Rollback filesystem if file was written before DB failure
      if (fileWritten && filePath) {
        await fs.unlink(filePath).catch(() => {});
      }
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Get certificate by Certificate ID or UUID
   */
  async getCertificateById(user, certificateIdentifier) {
    let certificate = await certificateRepository.findByCertificateId(certificateIdentifier);
    if (!certificate) {
      certificate = await certificateRepository.findById(certificateIdentifier);
    }

    if (!certificate) {
      const error = new Error('Certificate not found.');
      error.status = 404;
      error.code = 'CERTIFICATE_NOT_FOUND';
      throw error;
    }

    // Role-based boundary enforcement
    if (user.role === 'STUDENT') {
      const studentProfile = await studentProfileRepository.findByUserId(user.id);
      if (!studentProfile || certificate.student_id !== studentProfile.id) {
        const error = new Error('Access denied: You can only view your own certificates.');
        error.status = 403;
        error.code = 'FORBIDDEN_RESOURCE_ACCESS';
        throw error;
      }
    } else if (user.role === 'DEPARTMENT_OFFICER' || user.role === 'INSTITUTION_ADMIN') {
      if (certificate.institution_id !== user.institutionId) {
        const error = new Error('Access denied: Certificate does not belong to your institution.');
        error.status = 403;
        error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
        throw error;
      }
    }

    return certificate;
  },

  /**
   * List certificates belonging to authenticated student
   */
  async getMyCertificates(user) {
    if (user.role !== 'STUDENT') {
      const error = new Error('Only students can access their personal certificate portfolio.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    const studentProfile = await studentProfileRepository.findByUserId(user.id);
    if (!studentProfile) {
      return [];
    }

    return await certificateRepository.findByStudentId(studentProfile.id);
  },

  /**
   * Prepare physical PDF stream for authorized download
   */
  async getCertificatePdfStream(user, certificateIdentifier) {
    const certificate = await this.getCertificateById(user, certificateIdentifier);

    const fileName = `${certificate.certificate_id}.pdf`;
    const filePath = path.join(config.storage.certificatesDir, fileName);

    try {
      await fs.access(filePath);
    } catch {
      const error = new Error('Physical certificate PDF file not found on server storage.');
      error.status = 404;
      error.code = 'CERTIFICATE_FILE_NOT_FOUND';
      throw error;
    }

    return {
      filePath,
      fileName,
      mimeType: certificate.mime_type || 'application/pdf',
      fileSizeBytes: certificate.file_size_bytes,
      certificate,
    };
  },

  /**
   * Inspect uploaded certificate PDF file bytes
   */
  async inspectCertificate(fileBuffer, fileName = 'certificate.pdf') {
    if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
      const error = new Error('Invalid or missing PDF file buffer.');
      error.status = 400;
      error.code = 'INVALID_FILE';
      throw error;
    }

    // 1. Compute exact SHA-256 hash of uploaded raw PDF bytes
    const documentHash = crypto
      .createHash('sha256')
      .update(fileBuffer)
      .digest('hex')
      .toLowerCase();

    // 2. Parse text content from PDF with pdf-parse
    let parsedText = '';
    try {
      const pdfParse = require('pdf-parse');
      const parsed = await pdfParse(fileBuffer);
      parsedText = parsed.text || '';
    } catch (parseErr) {
      parsedText = '';
    }

    // Extract potential identifiers using regex
    const certIdMatch = parsedText.match(/CERT-\d{4}-\d{6}/i);
    const rollNoMatch = parsedText.match(/\b\d{4}-[A-Z]{2,5}-\d{2,4}\b/i) || parsedText.match(/Roll\s*(?:Number|No\.?)?:?\s*([A-Za-z0-9-]+)/i);
    const cgpaMatch = parsedText.match(/(\d+\.\d{2})\s*(?:CGPA|\/|out of|\b)/i) || parsedText.match(/CGPA:?\s*(\d+\.\d{2})/i);
    const nameMatch = parsedText.match(/certif(?:y|ies)\s+that\s+([A-Za-z\s.]+?)(?:\s+has|\s+bearing|\s+Roll|\n|$)/i);

    const extractedCertId = certIdMatch ? certIdMatch[0].toUpperCase() : null;
    const extractedRollNo = rollNoMatch ? (rollNoMatch[1] || rollNoMatch[0]).trim() : null;
    const extractedCgpa = cgpaMatch ? (cgpaMatch[1] || cgpaMatch[0]).trim() : null;
    const extractedName = nameMatch ? nameMatch[1].trim() : null;

    // 3. Check exact hash in database
    const exactMatchCert = await certificateRepository.findByHash(documentHash);

    if (exactMatchCert) {
      return {
        isMatch: true,
        status: 'VERIFIED',
        documentHash: `0x${documentHash}`,
        onChainHash: `0x${exactMatchCert.certificate_hash.toLowerCase()}`,
        studentName: exactMatchCert.student_name_snapshot,
        rollNumber: exactMatchCert.roll_number_snapshot,
        course: exactMatchCert.course_snapshot,
        institution: exactMatchCert.institution_name,
        department: exactMatchCert.department_snapshot,
        cgpa: exactMatchCert.cgpa_snapshot,
        grade: exactMatchCert.grade_snapshot,
        graduationYear: exactMatchCert.graduation_year_snapshot,
        certificateId: exactMatchCert.certificate_id,
        issueDate: exactMatchCert.issue_date,
        canonicalRecord: {
          studentName: exactMatchCert.student_name_snapshot,
          rollNumber: exactMatchCert.roll_number_snapshot,
          course: exactMatchCert.course_snapshot,
          institution: exactMatchCert.institution_name,
          cgpa: exactMatchCert.cgpa_snapshot,
          grade: exactMatchCert.grade_snapshot,
          graduationYear: exactMatchCert.graduation_year_snapshot,
          certificateId: exactMatchCert.certificate_id,
          hash: `0x${exactMatchCert.certificate_hash.toLowerCase()}`,
        },
      };
    }

    // 4. If exact hash did not match, check if we can locate canonical record by extracted Certificate ID or Roll Number
    let canonicalCert = null;
    if (extractedCertId) {
      canonicalCert = await certificateRepository.findByCertificateId(extractedCertId);
    }
    if (!canonicalCert && extractedRollNo) {
      const studentProfile = await db.query(
        'SELECT id FROM student_profiles WHERE roll_number = $1;',
        [extractedRollNo]
      );
      if (studentProfile.rows.length > 0) {
        const certs = await certificateRepository.findByStudentId(studentProfile.rows[0].id);
        if (certs.length > 0) canonicalCert = certs[0];
      }
    }

    if (canonicalCert) {
      return {
        isMatch: false,
        status: 'TAMPERED',
        documentHash: `0x${documentHash}`,
        onChainHash: `0x${canonicalCert.certificate_hash.toLowerCase()}`,
        studentName: extractedName || canonicalCert.student_name_snapshot,
        rollNumber: extractedRollNo || canonicalCert.roll_number_snapshot,
        course: canonicalCert.course_snapshot,
        institution: canonicalCert.institution_name,
        department: canonicalCert.department_snapshot,
        cgpa: extractedCgpa || canonicalCert.cgpa_snapshot,
        onChainCgpa: canonicalCert.cgpa_snapshot,
        grade: canonicalCert.grade_snapshot,
        graduationYear: canonicalCert.graduation_year_snapshot,
        certificateId: canonicalCert.certificate_id,
        tamperedFields: extractedCgpa && String(extractedCgpa) !== String(canonicalCert.cgpa_snapshot) ? ['cgpa'] : ['documentHash'],
        canonicalRecord: {
          studentName: canonicalCert.student_name_snapshot,
          rollNumber: canonicalCert.roll_number_snapshot,
          course: canonicalCert.course_snapshot,
          institution: canonicalCert.institution_name,
          cgpa: canonicalCert.cgpa_snapshot,
          grade: canonicalCert.grade_snapshot,
          graduationYear: canonicalCert.graduation_year_snapshot,
          certificateId: canonicalCert.certificate_id,
          hash: `0x${canonicalCert.certificate_hash.toLowerCase()}`,
        },
      };
    }

    // 5. Unregistered / Unknown document
    return {
      isMatch: false,
      status: 'UNREGISTERED',
      documentHash: `0x${documentHash}`,
      onChainHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      studentName: extractedName || 'Unregistered Document',
      rollNumber: extractedRollNo || 'UNKNOWN',
      course: 'Unregistered Document',
      institution: 'Unverified / Unknown',
      cgpa: extractedCgpa || '—',
      message: 'Document cryptographic hash was not found in the official CertiChain registry.',
    };
  },

  /**
   * Verify and record a confirmed on-chain certificate issuance transaction
   * @param {object} user - Authenticated user context
   * @param {string} certificateIdentifier - Certificate ID (CERT-YYYY-NNNNNN) or UUID
   * @param {object} payload - { transactionHash }
   * @param {string} [ipAddress] - Client IP address
   */
  async recordBlockchainTransaction(user, certificateIdentifier, payload = {}, ipAddress = null) {
    // 1. Validate transaction hash
    const { transactionHash, transaction_hash } = payload;
    const txHash = transactionHash || transaction_hash;

    if (!txHash || typeof txHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(txHash.trim())) {
      const error = new Error('A valid 66-character Ethereum transaction hash (0x...) is required.');
      error.status = 400;
      error.code = 'INVALID_TRANSACTION_HASH';
      throw error;
    }

    const trimmedTxHash = txHash.trim();

    // 2. Authorization check: Only Institution Admin or Platform Admin
    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Institution Admins (Registrars) and Platform Admins can record blockchain transactions.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    // 3. Resolve certificate by ID or UUID
    let certificate = await certificateRepository.findByCertificateId(certificateIdentifier);
    if (!certificate) {
      certificate = await certificateRepository.findById(certificateIdentifier);
    }

    if (!certificate) {
      const error = new Error('Certificate not found.');
      error.status = 404;
      error.code = 'CERTIFICATE_NOT_FOUND';
      throw error;
    }

    // 4. Institution scope check
    if (user.role === 'INSTITUTION_ADMIN' && certificate.institution_id !== user.institutionId) {
      const error = new Error('Access denied: Certificate does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    // 5. Check if transaction hash already recorded (idempotency / conflict check)
    const existingTx = await blockchainTransactionRepository.findByTransactionHash(trimmedTxHash);
    if (existingTx) {
      if (existingTx.certificate_id !== certificate.id) {
        const error = new Error('Transaction hash is already associated with a different certificate.');
        error.status = 409;
        error.code = 'TRANSACTION_ALREADY_EXISTS';
        throw error;
      }

      if (existingTx.status === 'CONFIRMED' && certificate.status === 'ISSUED') {
        return {
          certificate,
          transaction: existingTx,
          message: 'Certificate transaction already verified and recorded.',
        };
      }
    }

    // 6. Eligibility check: certificate must be APPROVED before blockchain issuance
    if (certificate.status !== 'APPROVED') {
      const error = new Error(
        `Cannot record blockchain transaction for certificate with status '${certificate.status}'. Expected 'APPROVED'.`
      );
      error.status = 400;
      error.code = 'INVALID_CERTIFICATE_STATUS';
      throw error;
    }

    // 7. Blockchain verification via blockchainService
    const verification = await blockchainService.verifyCertificateIssuance({
      transactionHash: trimmedTxHash,
      certificateId: certificate.certificate_id,
      expectedCertificateHash: certificate.certificate_hash,
      allowedIssuerWallet: certificate.institution_wallet,
    });

    // 8. Database transaction for atomic consistency
    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      // Create blockchain_transactions record
      const recordedTx = await blockchainTransactionRepository.create(
        {
          certificate_id: certificate.id,
          tx_type: 'ISSUE',
          transaction_hash: verification.transaction.transactionHash,
          wallet_address: verification.transaction.from || verification.onChainRecord.issuerWallet,
          block_number: verification.transaction.blockNumber,
          confirmations: verification.transaction.confirmations || 1,
          status: 'CONFIRMED',
          error_message: null,
        },
        client
      );

      // Update certificate status to ISSUED
      const updatedCertificate = await certificateRepository.updateStatus(
        certificate.certificate_id,
        {
          status: 'ISSUED',
          issued_at: certificate.issued_at || new Date(),
        },
        client
      );

      // Update linked certificate request status to ISSUED
      if (certificate.request_id) {
        await certificateRequestRepository.updateStatus(
          certificate.request_id,
          {
            status: 'ISSUED',
          },
          client
        );
      }

      // Record audit event
      await auditLogRepository.create(
        {
          actor_user_id: user.id,
          institution_id: certificate.institution_id,
          action: 'CERTIFICATE_ISSUED_ON_BLOCKCHAIN',
          entity_type: 'CERTIFICATE',
          entity_id: certificate.id,
          metadata: {
            certificate_id: certificate.certificate_id,
            request_id: certificate.request_id,
            transaction_hash: verification.transaction.transactionHash,
            block_number: verification.transaction.blockNumber,
            block_hash: verification.transaction.blockHash,
            issuer_wallet: verification.onChainRecord.issuerWallet,
            signer_address: verification.transaction.from,
            confirmations: verification.transaction.confirmations,
          },
          ip_address: ipAddress,
        },
        client
      );

      await client.query('COMMIT');

      return {
        certificate: updatedCertificate || certificate,
        transaction: recordedTx,
        blockchainVerification: verification,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

module.exports = certificateService;
