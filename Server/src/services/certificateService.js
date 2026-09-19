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

    if (certificate.status === 'ISSUED') {
      const txs = await blockchainTransactionRepository.findByCertificateId(certificate.id);
      const latestConfirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && tx.tx_type === 'ISSUE') || txs?.[0];

      if (latestConfirmedTx) {
        certificate.blockchain = {
          status: latestConfirmedTx.status,
          network: 'Hardhat Local',
          chainId: blockchainService.expectedChainId || 31337,
          contractAddress: blockchainService.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
          transactionHash: latestConfirmedTx.transaction_hash,
          blockNumber: latestConfirmedTx.block_number ? Number(latestConfirmedTx.block_number) : null,
          confirmations: latestConfirmedTx.confirmations !== null && latestConfirmedTx.confirmations !== undefined ? Number(latestConfirmedTx.confirmations) : 1,
          walletAddress: latestConfirmedTx.wallet_address,
          confirmedAt: latestConfirmedTx.confirmed_at || latestConfirmedTx.created_at,
        };
      } else {
        certificate.blockchain = null;
      }
    } else {
      certificate.blockchain = null;
    }

    return certificate;
  },

  /**
   * Public unauthenticated verification of an academic certificate
   * Queries PostgreSQL record + live on-chain smart contract record + cryptographic hash verification
   * @param {string} certificateIdentifier - Certificate ID (e.g., CERT-2026-000001) or UUID
   * @returns {Promise<object>} Public sanitized certificate verification payload
   */
  async verifyPublicCertificate(certificateIdentifier) {
    if (!certificateIdentifier || typeof certificateIdentifier !== 'string' || !certificateIdentifier.trim()) {
      const error = new Error('A valid, non-empty certificate identifier is required for public verification.');
      error.status = 400;
      error.code = 'INVALID_CERTIFICATE_ID';
      throw error;
    }

    const trimmedId = certificateIdentifier.trim();

    // 1. Query PostgreSQL
    let certificate = await certificateRepository.findByCertificateId(trimmedId);
    if (!certificate) {
      certificate = await certificateRepository.findById(trimmedId);
    }

    if (!certificate) {
      const error = new Error(`Certificate with identifier '${trimmedId}' was not found in the official CertiChain registry.`);
      error.status = 404;
      error.code = 'CERTIFICATE_NOT_FOUND';
      throw error;
    }

    // 2. Query DB blockchain transaction record
    const txs = await blockchainTransactionRepository.findByCertificateId(certificate.id);
    const confirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && tx.tx_type === 'ISSUE') || txs?.[0] || null;

    // 3. Query live smart contract record
    let onChainRecord = null;
    try {
      onChainRecord = await blockchainService.getOnChainCertificate(certificate.certificate_id);
    } catch {
      onChainRecord = null;
    }

    // 4. Compare hashes
    let hashComparison = { matches: false, onChainNormalized: '', dbNormalized: '' };
    if (onChainRecord && onChainRecord.certificateHash && onChainRecord.status !== 0) {
      try {
        hashComparison = blockchainService.compareCertificateHashes(
          onChainRecord.certificateHash,
          certificate.certificate_hash
        );
      } catch {
        hashComparison = { matches: false, onChainNormalized: '', dbNormalized: '' };
      }
    }

    // 5. Verify issuer authorization
    let issuerAuth = { isAuthorized: false, role: 'UNKNOWN', ownerAddress: null };
    if (onChainRecord && onChainRecord.issuerWallet && onChainRecord.status !== 0) {
      try {
        issuerAuth = await blockchainService.verifyIssuerWallet(onChainRecord.issuerWallet);
      } catch (err) {
        issuerAuth = { isAuthorized: false, role: 'ERROR', error: err.message };
      }
    }

    // 6. Evaluate authoritative verdict
    let verdict = 'NOT_FOUND';
    let statusMessage = '';

    if (certificate.status === 'REVOKED' || (onChainRecord && onChainRecord.status === 2)) {
      verdict = 'REVOKED';
      statusMessage = 'Certificate has been revoked by the issuing authority and is no longer active.';
    } else if (onChainRecord && onChainRecord.status === 1) {
      if (!hashComparison.matches) {
        verdict = 'INTEGRITY_MISMATCH';
        statusMessage = 'Cryptographic integrity mismatch: Registered on-chain hash does not match the authoritative certificate hash.';
      } else if (!issuerAuth.isAuthorized) {
        verdict = 'UNAUTHORIZED_ISSUER';
        statusMessage = 'On-chain certificate was registered by an unauthorized issuer wallet.';
      } else {
        verdict = 'VERIFIED_ON_CHAIN';
        statusMessage = 'Certificate is authentic, intact, and confirmed on the blockchain ledger.';
      }
    } else if (onChainRecord && onChainRecord.status === 0) {
      verdict = 'BLOCKCHAIN_RECORD_NOT_FOUND';
      statusMessage = certificate.status === 'APPROVED'
        ? 'Certificate is approved but pending on-chain blockchain registration.'
        : 'Certificate was not found on the blockchain ledger.';
    } else {
      verdict = 'BLOCKCHAIN_RECORD_NOT_FOUND';
      statusMessage = 'Certificate blockchain verification record could not be retrieved from the network.';
    }

    // 7. Return sanitized public response (Strictly exclude sensitive IDs & internal metadata)
    return {
      certificateId: certificate.certificate_id,
      studentName: certificate.student_name_snapshot,
      rollNumber: certificate.roll_number_snapshot,
      course: certificate.course_snapshot,
      department: certificate.department_snapshot,
      institution: certificate.institution_name,
      issuingAuthority: certificate.issuing_authority,
      cgpa: certificate.cgpa_snapshot,
      grade: certificate.grade_snapshot,
      graduationYear: certificate.graduation_year_snapshot,
      issueDate: certificate.issue_date,
      status: certificate.status,
      certificateHash: certificate.certificate_hash ? `0x${certificate.certificate_hash.toLowerCase()}` : null,
      issuedAt: certificate.issued_at,
      revokedAt: certificate.revoked_at,
      revocationReason: certificate.revocation_reason,
      verdict,
      statusMessage,
      blockchain: {
        status: onChainRecord ? onChainRecord.statusName : 'NOT_FOUND',
        statusCode: onChainRecord ? onChainRecord.status : 0,
        network: 'Hardhat Local',
        chainId: blockchainService.expectedChainId || 31337,
        contractAddress: blockchainService.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        transactionHash: confirmedTx?.transaction_hash || null,
        blockNumber: confirmedTx?.block_number ? Number(confirmedTx.block_number) : null,
        confirmations: confirmedTx?.confirmations !== null && confirmedTx?.confirmations !== undefined ? Number(confirmedTx.confirmations) : (confirmedTx ? 1 : 0),
        issuerWallet: onChainRecord?.issuerWallet || certificate.institution_wallet || null,
        isIssuerAuthorized: issuerAuth.isAuthorized,
        issuerRole: issuerAuth.role,
        onChainHash: onChainRecord?.certificateHash || null,
        isHashMatch: hashComparison.matches,
        onChainIssuedAt: onChainRecord?.issuedAt ? new Date(onChainRecord.issuedAt * 1000).toISOString() : null,
        onChainRevokedAt: onChainRecord?.revokedAt ? new Date(onChainRecord.revokedAt * 1000).toISOString() : null,
        confirmedAt: confirmedTx?.confirmed_at || confirmedTx?.created_at || null,
      },
    };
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

    const certificates = await certificateRepository.findByStudentId(studentProfile.id);
    for (const cert of certificates) {
      if (cert.status === 'ISSUED') {
        const txs = await blockchainTransactionRepository.findByCertificateId(cert.id);
        const latestConfirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && tx.tx_type === 'ISSUE') || txs?.[0];
        if (latestConfirmedTx) {
          cert.blockchain = {
            status: latestConfirmedTx.status,
            network: 'Hardhat Local',
            chainId: blockchainService.expectedChainId || 31337,
            contractAddress: blockchainService.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
            transactionHash: latestConfirmedTx.transaction_hash,
            blockNumber: latestConfirmedTx.block_number ? Number(latestConfirmedTx.block_number) : null,
            confirmations: latestConfirmedTx.confirmations !== null && latestConfirmedTx.confirmations !== undefined ? Number(latestConfirmedTx.confirmations) : 1,
            walletAddress: latestConfirmedTx.wallet_address,
            confirmedAt: latestConfirmedTx.confirmed_at || latestConfirmedTx.created_at,
          };
        } else {
          cert.blockchain = null;
        }
      } else {
        cert.blockchain = null;
      }
    }

    return certificates;
  },

  /**
   * Prepare physical PDF stream for authorized download
   */
  async getCertificatePdfStream(user, certificateIdentifier) {
    const certificate = await this.getCertificateById(user, certificateIdentifier);

    // Blockchain issuance gating: Student can ONLY download official PDF if certificate is ISSUED
    if (user.role === 'STUDENT' && certificate.status !== 'ISSUED') {
      const error = new Error(
        'Certificate has not been issued on the blockchain yet. Official download will become available once blockchain registration is confirmed.'
      );
      error.status = 403;
      error.code = 'FORBIDDEN_DOWNLOAD_UNISSUED';
      throw error;
    }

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
    const { transactionHash, transaction_hash } = payload;
    const txHash = transactionHash || transaction_hash;
    const correlationId = `backend-svc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${txHash || 'NONE'}] START certificateService.recordBlockchainTransaction()`, {
      certificateIdentifier,
      payload,
      userId: user?.id,
      userRole: user?.role,
      userInstitutionId: user?.institutionId,
      ipAddress,
    });

    // 1. Validate transaction hash
    if (!txHash || typeof txHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(txHash.trim())) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${txHash || 'NONE'}] FAILURE Invalid transaction hash validation`, {
        txHash,
      });
      const error = new Error('A valid 66-character Ethereum transaction hash (0x...) is required.');
      error.status = 400;
      error.code = 'INVALID_TRANSACTION_HASH';
      throw error;
    }

    const trimmedTxHash = txHash.trim();

    // 2. Authorization check: Only Institution Admin or Platform Admin
    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${trimmedTxHash}] FAILURE Forbidden user role: ${user.role}`);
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
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${trimmedTxHash}] FAILURE Certificate not found in database`);
      const error = new Error('Certificate not found.');
      error.status = 404;
      error.code = 'CERTIFICATE_NOT_FOUND';
      throw error;
    }

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] Found certificate in database:`, {
      id: certificate.id,
      certificate_id: certificate.certificate_id,
      status: certificate.status,
      institution_id: certificate.institution_id,
      institution_wallet: certificate.institution_wallet,
      certificate_hash: certificate.certificate_hash,
      request_id: certificate.request_id,
    });

    // 4. Institution scope check
    if (user.role === 'INSTITUTION_ADMIN' && certificate.institution_id !== user.institutionId) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE Institution mismatch (cert institution: ${certificate.institution_id}, user institution: ${user.institutionId})`);
      const error = new Error('Access denied: Certificate does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    // 5. Check if transaction hash already recorded (idempotency / conflict check)
    const existingTx = await blockchainTransactionRepository.findByTransactionHash(trimmedTxHash);
    if (existingTx) {
      if (existingTx.certificate_id !== certificate.id) {
        console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE Transaction hash already associated with different cert: ${existingTx.certificate_id}`);
        const error = new Error('Transaction hash is already associated with a different certificate.');
        error.status = 409;
        error.code = 'TRANSACTION_ALREADY_EXISTS';
        throw error;
      }

      if (existingTx.status === 'CONFIRMED' && certificate.status === 'ISSUED') {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] IDEMPOTENT return: already CONFIRMED and ISSUED`);
        return {
          certificate,
          transaction: existingTx,
          message: 'Certificate transaction already verified and recorded.',
        };
      }
    }

    // 6. Eligibility check: certificate must be APPROVED before blockchain issuance
    if (certificate.status !== 'APPROVED') {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE Invalid certificate status: ${certificate.status} (expected APPROVED)`);
      const error = new Error(
        `Cannot record blockchain transaction for certificate with status '${certificate.status}'. Expected 'APPROVED'.`
      );
      error.status = 400;
      error.code = 'INVALID_CERTIFICATE_STATUS';
      throw error;
    }

    // 7. Blockchain verification via blockchainService
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] START blockchainService.verifyCertificateIssuance()`, {
      transactionHash: trimmedTxHash,
      certificateId: certificate.certificate_id,
      expectedCertificateHash: certificate.certificate_hash,
      allowedIssuerWallet: certificate.institution_wallet,
    });

    const verification = await blockchainService.verifyCertificateIssuance({
      transactionHash: trimmedTxHash,
      certificateId: certificate.certificate_id,
      expectedCertificateHash: certificate.certificate_hash,
      allowedIssuerWallet: certificate.institution_wallet,
    });

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] SUCCESS blockchainService.verifyCertificateIssuance() result:`, {
      receiptStatus: verification.transaction?.status,
      blockNumber: verification.transaction?.blockNumber,
      blockHash: verification.transaction?.blockHash,
      from: verification.transaction?.from,
      to: verification.transaction?.to,
      contractAddress: verification.contractAddress,
      onChainRecordFound: !!verification.onChainRecord,
      onChainIssuerWallet: verification.onChainRecord?.issuerWallet,
    });

    // 8. Database transaction for atomic consistency
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] START DB transaction BEGIN`);
    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      // Create blockchain_transactions record
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 1: inserting blockchain_transactions record`);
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
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 1 SUCCESS: inserted blockchain_transactions ID ${recordedTx?.id}`);

      // Update certificate status to ISSUED
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 2: updating certificates status to ISSUED`);
      const updatedCertificate = await certificateRepository.updateStatus(
        certificate.certificate_id,
        {
          status: 'ISSUED',
          issued_at: certificate.issued_at || new Date(),
        },
        client
      );
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 2 SUCCESS: certificates status updated to ISSUED`);

      // Update linked certificate request status to ISSUED
      if (certificate.request_id) {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 3: updating certificate_requests ${certificate.request_id} status to ISSUED`);
        await certificateRequestRepository.updateStatus(
          certificate.request_id,
          {
            status: 'ISSUED',
          },
          client
        );
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 3 SUCCESS: certificate_requests status updated to ISSUED`);
      }

      // Record audit event
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 4: creating audit_log entry`);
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
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 4 SUCCESS: audit_log entry created`);

      await client.query('COMMIT');
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] SUCCESS DB transaction COMMIT finished`);

      return {
        certificate: updatedCertificate || certificate,
        transaction: recordedTx,
        blockchainVerification: verification,
      };
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE in DB transaction, executing ROLLBACK:`, {
        error: err.message,
        code: err.code,
        stack: err.stack,
      });
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

module.exports = certificateService;
