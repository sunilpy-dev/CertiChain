const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const config = require('../config/env');
const db = require('../config/db');
const {
  certificateRepository,
  certificateRequestRepository,
  studentProfileRepository,
  userRepository,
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

      // Fetch current authoritative student profile and user
      const studentProfile = await studentProfileRepository.findById(request.student_id);
      const studentUser = studentProfile ? await userRepository.findById(studentProfile.user_id) : null;

      const studentName = studentUser?.full_name || request.student_name;
      const rollNumber = studentProfile?.roll_number || request.roll_number;
      const course = studentProfile?.course || request.course;
      let institutionName = request.institution_name;
      if (!institutionName && request.institution_id) {
        const instRec = await institutionRepository.findById(request.institution_id);
        institutionName = instRec?.name;
      }
      if (!institutionName) {
        institutionName = 'National Institute of Technology';
      }

      let registrarName = request.approved_by_name;
      if (!registrarName && user && user.role === 'INSTITUTION_ADMIN' && user.fullName) {
        registrarName = user.fullName;
      }
      if (!registrarName && request.institution_id) {
        const instUsers = await userRepository.findByInstitutionId(request.institution_id);
        const regUser = instUsers.find((u) => u.role === 'INSTITUTION_ADMIN');
        if (regUser) {
          registrarName = regUser.full_name;
        }
      }
      if (!registrarName) {
        registrarName = 'Dr. Rajesh K. Verma';
      }

      const graduationYear = studentProfile?.graduation_year || request.graduation_year || 2026;
      const admissionYear = studentProfile?.admission_year || (graduationYear - 4);
      const cgpa = studentProfile?.cgpa || request.cgpa;
      const grade = studentProfile?.grade || request.grade;
      const departmentName = request.department_name || studentProfile?.department_name || request.department || 'Computer Engineering';

      // Render standardized PDF document
      const issueDate = new Date();
      const pdfBytes = await certificatePdfService.generateCertificatePdf({
        certificateId,
        studentName,
        rollNumber,
        course,
        departmentName,
        institutionName,
        admissionYear,
        graduationYear,
        cgpa,
        grade,
        issueDate,
        issuingAuthority: 'Office of the Registrar',
        registrarName,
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
          student_name_snapshot: studentName,
          roll_number_snapshot: rollNumber,
          course_snapshot: course,
          department_snapshot: departmentName,
          graduation_year_snapshot: graduationYear,
          cgpa_snapshot: cgpa,
          grade_snapshot: grade,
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

    if (certificate.status === 'ISSUED' || certificate.status === 'REVOKED') {
      const txs = await blockchainTransactionRepository.findByCertificateId(certificate.id);
      const latestConfirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && (certificate.status === 'REVOKED' ? tx.tx_type === 'REVOKE' : tx.tx_type === 'ISSUE')) || txs?.[0];

      if (latestConfirmedTx) {
        certificate.blockchain = {
          status: latestConfirmedTx.status,
          txType: latestConfirmedTx.tx_type,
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
    let rpcError = null;
    try {
      onChainRecord = await blockchainService.getOnChainCertificate(certificate.certificate_id);
    } catch (err) {
      rpcError = err;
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
    } else if (rpcError && !onChainRecord) {
      verdict = 'BLOCKCHAIN_UNAVAILABLE';
      statusMessage = 'The blockchain verification network is currently unavailable. The certificate record was found in the local registry, but live on-chain verification could not be completed.';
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
      statusMessage = 'Certificate was not found on the blockchain ledger.';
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
        status: rpcError ? 'BLOCKCHAIN_UNAVAILABLE' : (onChainRecord ? onChainRecord.statusName : 'NOT_FOUND'),
        statusCode: rpcError ? null : (onChainRecord ? onChainRecord.status : 0),
        network: 'Hardhat Local',
        chainId: blockchainService.expectedChainId || 31337,
        contractAddress: blockchainService.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        transactionHash: confirmedTx?.transaction_hash || null,
        blockNumber: confirmedTx?.block_number ? Number(confirmedTx.block_number) : null,
        confirmations: confirmedTx?.confirmations !== null && confirmedTx?.confirmations !== undefined ? Number(confirmedTx.confirmations) : (confirmedTx ? 1 : 0),
        issuerWallet: onChainRecord?.issuerWallet || certificate.institution_wallet || null,
        isIssuerAuthorized: issuerAuth.isAuthorized,
        issuerRole: issuerAuth.role,
        onChainHash: (onChainRecord && onChainRecord.certificateHash && onChainRecord.status !== 0) ? onChainRecord.certificateHash : null,
        isHashMatch: hashComparison.matches,
        onChainIssuedAt: (onChainRecord?.issuedAt && Number(onChainRecord.issuedAt) > 0) ? new Date(Number(onChainRecord.issuedAt) * 1000).toISOString() : null,
        onChainRevokedAt: (onChainRecord?.revokedAt && Number(onChainRecord.revokedAt) > 0) ? new Date(Number(onChainRecord.revokedAt) * 1000).toISOString() : null,
        confirmedAt: confirmedTx?.confirmed_at || confirmedTx?.created_at || null,
        error: rpcError?.code || null,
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
      if (cert.status === 'ISSUED' || cert.status === 'REVOKED') {
        const txs = await blockchainTransactionRepository.findByCertificateId(cert.id);
        const latestConfirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && (cert.status === 'REVOKED' ? tx.tx_type === 'REVOKE' : tx.tx_type === 'ISSUE')) || txs?.[0];
        if (latestConfirmedTx) {
          cert.blockchain = {
            status: latestConfirmedTx.status,
            txType: latestConfirmedTx.tx_type,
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
   * Computes SHA-256 over raw uploaded buffer, extracts fields without canonical fallbacks,
   * retrieves canonical DB record, queries live CertiChain smart contract for on-chain status,
   * performs field-level comparison (with text/cohort/date normalization), and returns structured comparison & technical proof.
   * @param {Buffer} fileBuffer - Raw uploaded PDF file bytes
   * @param {string} [fileName] - Original uploaded filename
   * @returns {Promise<object>} Inspection analysis payload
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

    // 2. Parse CMaps and decode PDF content streams with accurate coordinate tracking
    const zlib = require('zlib');
    const str = fileBuffer.toString('binary');
    const cmaps = {};

    const extractCmapsFromContent = (content) => {
      // Parse bfchar entries: beginbfchar ... <codeHex> <unicodeHex> ... endbfchar
      const bfcharBlockRegex = /beginbfchar([\s\S]*?)endbfchar/g;
      let blockMatch;
      while ((blockMatch = bfcharBlockRegex.exec(content)) !== null) {
        const bfcharRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
        let bfc;
        while ((bfc = bfcharRegex.exec(blockMatch[1])) !== null) {
          const code = parseInt(bfc[1], 16);
          const unicodeChar = String.fromCharCode(parseInt(bfc[2], 16));
          cmaps[code] = unicodeChar;
        }
      }
      // Parse bfrange entries: beginbfrange ... <startHex> <endHex> <startUnicodeHex> ... endbfrange
      const bfrangeBlockRegex = /beginbfrange([\s\S]*?)endbfrange/g;
      let rangeBlockMatch;
      while ((rangeBlockMatch = bfrangeBlockRegex.exec(content)) !== null) {
        const bfrangeRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
        let bfr;
        while ((bfr = bfrangeRegex.exec(rangeBlockMatch[1])) !== null) {
          const start = parseInt(bfr[1], 16);
          const end = parseInt(bfr[2], 16);
          let uniStart = parseInt(bfr[3], 16);
          for (let c = start; c <= end; c++) {
            cmaps[c] = String.fromCharCode(uniStart++);
          }
        }
      }
    };

    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let sMatch;
    const contentStreams = [];

    while ((sMatch = streamRegex.exec(str)) !== null) {
      const raw = Buffer.from(sMatch[1], 'binary');
      let decomp = null;
      try {
        decomp = zlib.inflateSync(raw).toString('binary');
      } catch {
        try {
          decomp = zlib.inflateRawSync(raw).toString('binary');
        } catch {
          decomp = raw.toString('binary');
        }
      }
      if (decomp) {
        if (decomp.includes('begincmap')) {
          extractCmapsFromContent(decomp);
        }
        if (decomp.includes('BT') || decomp.includes('Tj') || decomp.includes('TJ')) {
          contentStreams.push(decomp);
        }
      }
    }

    const decodePdfChars = (rawStr) => {
      let result = '';
      for (let i = 0; i < rawStr.length; i++) {
        const code = rawStr.charCodeAt(i);
        // Check 2-byte CID if high byte was 0
        if (code === 0 && i + 1 < rawStr.length) {
          const nextCode = rawStr.charCodeAt(i + 1);
          if (cmaps[nextCode] !== undefined) {
            result += cmaps[nextCode];
            i++;
            continue;
          }
        }
        if (code === 0x95) {
          result += ' • ';
        } else if (code === 0x96) {
          result += ' – ';
        } else if (code === 0x97) {
          result += ' — ';
        } else if (code >= 32 && code <= 126) {
          result += String.fromCharCode(code);
        } else if (code >= 160 && code <= 255) {
          result += String.fromCharCode(code);
        } else if (cmaps[code] !== undefined) {
          result += cmaps[code];
        }
      }
      return result;
    };

    // 3. Reconstruct text items with coordinate tracking from content streams
    const textItems = []; // { x, y, text, fontSize }

    for (const content of contentStreams) {
      let currentX = 0, currentY = 0;
      let lineStartX = 0, lineStartY = 0;
      let currentFontSize = 12;

      const opRegex = /(?:\/([A-Za-z0-9_.-]+)\s+([\d.]+)\s+Tf)|(?:([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+Tm)|(?:([\d.-]+)\s+([\d.-]+)\s+Td)|(?:([\d.-]+)\s+([\d.-]+)\s+TD)|(?:T\*)|(?:\(((?:\\\\|\\\(|\\\)|[^)])*)\)\s*Tj)|(?:<([0-9a-fA-F]+)>\s*Tj)|(?:\[([\s\S]*?)\]\s*TJ)/g;

      let op;
      while ((op = opRegex.exec(content)) !== null) {
        if (op[1] && op[2]) {
          currentFontSize = parseFloat(op[2]);
        } else if (op[3]) {
          const e = parseFloat(op[7]);
          const f = parseFloat(op[8]);
          currentX = e;
          currentY = f;
          lineStartX = e;
          lineStartY = f;
        } else if (op[9]) {
          currentX = lineStartX + parseFloat(op[9]);
          currentY = lineStartY + parseFloat(op[10]);
          lineStartX = currentX;
          lineStartY = currentY;
        } else if (op[11]) {
          currentX = lineStartX + parseFloat(op[11]);
          currentY = lineStartY + parseFloat(op[12]);
          lineStartX = currentX;
          lineStartY = currentY;
        } else if (op[0].trim() === 'T*') {
          currentX = lineStartX;
          currentY = lineStartY - currentFontSize * 1.2;
          lineStartY = currentY;
        } else if (op[13] !== undefined) {
          const raw = op[13].replace(/\\([()\\])/g, '$1');
          const decoded = decodePdfChars(raw);
          if (decoded) {
            textItems.push({ x: currentX, y: currentY, text: decoded, fontSize: currentFontSize });
          }
        } else if (op[14] !== undefined) {
          const hexStr = op[14];
          let raw = '';
          for (let i = 0; i < hexStr.length; i += 2) {
            raw += String.fromCharCode(parseInt(hexStr.substr(i, 2), 16));
          }
          const decoded = decodePdfChars(raw);
          if (decoded) {
            textItems.push({ x: currentX, y: currentY, text: decoded, fontSize: currentFontSize });
          }
        } else if (op[15] !== undefined) {
          const inner = op[15];
          const elemRegex = /(?:\(((?:\\\\|\\\(|\\\)|[^)])*)\))|(?:<([0-9a-fA-F]+)>)|(?:([-\d.]+))/g;
          let elem;
          let tjStr = '';
          while ((elem = elemRegex.exec(inner)) !== null) {
            if (elem[1] !== undefined) {
              tjStr += decodePdfChars(elem[1].replace(/\\([()\\])/g, '$1'));
            } else if (elem[2] !== undefined) {
              const hexStr = elem[2];
              let raw = '';
              for (let i = 0; i < hexStr.length; i += 2) {
                raw += String.fromCharCode(parseInt(hexStr.substr(i, 2), 16));
              }
              tjStr += decodePdfChars(raw);
            } else if (elem[3] !== undefined) {
              const shift = parseFloat(elem[3]);
              if (shift < -200) {
                tjStr += ' ';
              }
            }
          }
          if (tjStr.trim()) {
            textItems.push({ x: currentX, y: currentY, text: tjStr, fontSize: currentFontSize });
          }
        }
      }
    }

    // Group items by Y coordinate into logical lines
    const lineBuckets = [];
    for (const item of textItems) {
      let bucket = lineBuckets.find((b) => Math.abs(b.y - item.y) <= 3.5);
      if (!bucket) {
        bucket = { y: item.y, items: [] };
        lineBuckets.push(bucket);
      }
      bucket.items.push(item);
    }

    // Sort lines top to bottom (descending Y)
    lineBuckets.sort((a, b) => b.y - a.y);

    let combinedLines = lineBuckets.map((b) => {
      b.items.sort((a, b) => a.x - b.x);
      let lineText = '';
      for (let i = 0; i < b.items.length; i++) {
        lineText += b.items[i].text;
      }
      return lineText.replace(/\s+/g, ' ').trim();
    }).filter(Boolean);

    let parsedText = '';
    // Safe pdf-parse integration for uncorrupted / standard PDF structures
    try {
      const pdfParse = require('pdf-parse');
      const parsed = await pdfParse(fileBuffer);
      if (parsed?.text) {
        parsedText = parsed.text;
        const parseLines = parsedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        combinedLines = [...combinedLines, ...parseLines];
      }
    } catch {}

    const lines = combinedLines;
    const fullText = (combinedLines.join('\n') + '\n' + parsedText).trim();

    // 4. Extract identifiers and fields strictly from uploaded document
    // Certificate ID
    const certIdMatch = fullText.match(/CERT-\d{4}-\d{6}/i);
    const extractedCertId = certIdMatch ? certIdMatch[0].toUpperCase() : null;

    // Student Name
    let extractedName = null;
    const preambleIdx = lines.findIndex((l) => /This\s+is\s+to\s+certify\s+that/i.test(l));
    if (preambleIdx !== -1 && lines[preambleIdx + 1]) {
      const candidateLine = lines[preambleIdx + 1].trim();
      if (!/^(?:University\s+)?Roll|having|prescribed|admitted/i.test(candidateLine)) {
        extractedName = candidateLine;
      }
    }
    if (!extractedName) {
      const nameMatch =
        fullText.match(/This\s+is\s+to\s+certify\s+that\s*[\r\n]+\s*([^\r\n]+?)(?=\s*[\r\n]+\s*(?:University\s+)?Roll|\s*[\r\n]+\s*having|\s*$)/i) ||
        fullText.match(/This\s+is\s+to\s+certify\s+that\s*[\r\n]+\s*([^\r\n]+)/i) ||
        fullText.match(/certif(?:y|ies)\s+that\s*[\r\n]+\s*([^\r\n]+)/i) ||
        fullText.match(/certif(?:y|ies)\s+that\s+([A-Za-z\s.'-]+?)(?=\s+(?:bearing|having|with\s+roll|prescribed|University\s+Roll|Roll\s+No)|\s*[\r\n])/i);
      if (nameMatch) {
        extractedName = nameMatch[1].replace(/\s+/g, ' ').trim();
      }
    }
    if (extractedName) {
      extractedName = extractedName.replace(/^["'\s]+|["'\s]+$/g, '').replace(/\s+/g, ' ').trim();
      if (extractedName.length < 2 || /^(?:This|Certificate|Official|Degree|University)/i.test(extractedName)) {
        extractedName = null;
      }
    }

    // Roll Number
    let extractedRollNo = null;
    const rollNoMatch =
      fullText.match(/University\s*Roll\s*Number:\s*([A-Za-z0-9-]+)/i) ||
      fullText.match(/Roll\s*(?:Number|No\.?)?:?\s*([A-Za-z0-9-]+)/i) ||
      fullText.match(/\b\d{4}-[A-Z0-9]{2,6}-\d{2,4}\b/i);
    if (rollNoMatch) {
      extractedRollNo = (rollNoMatch[1] || rollNoMatch[0]).trim();
    }

    // Course Name
    let extractedCourse = null;
    const degreeIdx = lines.findIndex((l) => /admitted\s+to\s+the\s+degree\s+of/i.test(l) || /degree\s+of/i.test(l));
    if (degreeIdx !== -1 && lines[degreeIdx + 1] && !/Academic\s+Evaluation/i.test(lines[degreeIdx + 1])) {
      extractedCourse = lines[degreeIdx + 1].trim();
    }
    if (!extractedCourse) {
      const courseMatch =
        fullText.match(/admitted\s+to\s+the\s+degree\s+of\s*[\r\n]+\s*([^\r\n]+)/i) ||
        fullText.match(/degree\s+of\s*[\r\n]+\s*([^\r\n]+)/i) ||
        fullText.match(/(Bachelor\s+of\s+[A-Za-z\s]+|Master\s+of\s+[A-Za-z\s]+|Doctor\s+of\s+[A-Za-z\s]+|B\.E\.\s+[A-Za-z\s]+|B\.Tech\s+[A-Za-z\s]+)/i);
      if (courseMatch) extractedCourse = courseMatch[1].replace(/\s+/g, ' ').trim();
    }

    // Department Name
    let extractedDepartment = null;
    const deptMatch =
      fullText.match(/prescribed\s+by\s+the\s+([^,]+?)(?:,\s*has|\s*department|\n|$)/i) ||
      fullText.match(/Department\s+of\s+([A-Za-z\s]+?)(?:,|\n|$)/i);
    if (deptMatch) {
      extractedDepartment = deptMatch[1].replace(/\s+/g, ' ').trim();
    }

    // CGPA
    let extractedCgpa = null;
    const cgpaMatch =
      fullText.match(/Academic\s+Evaluation:\s*(\d+(?:\.\d+)?)\s*CGPA/i) ||
      fullText.match(/(\d+\.\d{1,2})\s*CGPA/i) ||
      fullText.match(/CGPA:?\s*(\d+(?:\.\d+)?)/i) ||
      fullText.match(/(\d+\.\d{2})\s*(?:out of|\/|\b)/i);
    if (cgpaMatch) {
      const rawCgpaNum = (cgpaMatch[1] || cgpaMatch[0]).trim();
      extractedCgpa = rawCgpaNum.includes('CGPA') ? rawCgpaNum : `${rawCgpaNum} CGPA`;
    }

    // Cohort (Full range e.g. "2022 – 2026", "2023 – 2027", "2022 – 2027")
    let extractedCohort = null;
    const cohortMatch =
      fullText.match(/Cohort:\s*(\d{4}\s*[-–—]\s*\d{4})/i) ||
      fullText.match(/Cohort:?\s*(\d{4}\s*[-–—]\s*\d{4})/i);
    if (cohortMatch) {
      extractedCohort = cohortMatch[1].replace(/\s*[-–—]\s*/, ' – ').replace(/\s+/g, ' ').trim();
    }

    // Graduation Year (end year of cohort or explicit)
    let extractedGradYear = null;
    const gradYearMatch =
      fullText.match(/Graduation\s*Year:?\s*(\d{4})/i) ||
      fullText.match(/Cohort:\s*\d{4}\s*[-–—]\s*(\d{4})/i) ||
      fullText.match(/Cohort:?\s*\d{4}\s*[-–—]\s*(\d{4})/i) ||
      (extractedCohort ? extractedCohort.match(/\b(\d{4})$/)?.[1] : null);
    if (gradYearMatch) {
      extractedGradYear = (typeof gradYearMatch === 'string' ? gradYearMatch : gradYearMatch[1]).trim();
    }

    // Institution
    let extractedInstitution = null;
    const instMatch =
      fullText.match(/^([A-Z\s]+)\n\s*AUTONOMOUS UNIVERSITY REGISTRY/im) ||
      fullText.match(/([A-Z\s]{4,})\n\s*AUTONOMOUS UNIVERSITY REGISTRY/i);
    if (instMatch) {
      extractedInstitution = instMatch[1].replace(/\s+/g, ' ').trim();
    } else if (lines.length > 0 && /INSTITUTE|UNIVERSITY|COLLEGE/i.test(lines[0])) {
      extractedInstitution = lines[0].replace(/\s+/g, ' ').trim();
    }

    // Date of Issue
    let extractedIssueDate = null;
    const dateMatch =
      fullText.match(/Date\s+of\s+Issue:\s*([A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|[^\r\n,]+,?\s*\d{4}|[^\r\n]+)/i);
    if (dateMatch) {
      extractedIssueDate = dateMatch[1].replace(/\s+/g, ' ').trim();
    }
    if (!extractedIssueDate) {
      const dateLine = lines.find((l) => /Date\s+of\s+Issue:/i.test(l));
      if (dateLine) {
        extractedIssueDate = dateLine.replace(/Date\s+of\s+Issue:\s*/i, '').replace(/\s+/g, ' ').trim();
      }
    }

    // Issuing Authority
    let extractedAuthority = null;
    const authMatch =
      fullText.match(/Office\s+of\s+the\s+Registrar/i) ||
      fullText.match(/Controller\s+of\s+Examinations/i) ||
      fullText.match(/(?:[A-Za-z'-]+\s+)?Registrar/i) ||
      fullText.match(/Dean(?:\s+of\s+[A-Za-z\s]+)?/i);
    if (authMatch) {
      extractedAuthority = authMatch[0].replace(/\s+/g, ' ').trim();
    } else {
      const authIdx = lines.findIndex((l) => /Date\s+of\s+Issue:/i.test(l));
      if (authIdx !== -1 && lines[authIdx - 1]) {
        extractedAuthority = lines[authIdx - 1].replace(/\s+/g, ' ').trim();
      }
    }

    const extractedFields = {
      certificateId: extractedCertId,
      studentName: extractedName,
      rollNumber: extractedRollNo,
      course: extractedCourse,
      department: extractedDepartment,
      cgpa: extractedCgpa,
      cohort: extractedCohort,
      graduationYear: extractedGradYear,
      institution: extractedInstitution,
      issueDate: extractedIssueDate,
      issuingAuthority: extractedAuthority,
    };

    // 5. Locate canonical certificate record in PostgreSQL
    let canonicalCert = await certificateRepository.findByHash(documentHash);

    if (!canonicalCert && extractedCertId) {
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

    // 6. If no certificate found in database at all
    if (!canonicalCert) {
      return {
        isMatch: false,
        status: 'UNREGISTERED',
        documentHash: `0x${documentHash}`,
        onChainHash: null,
        isHashMatch: false,
        tamperedFields: [],
        fieldComparison: null,
        studentName: extractedName,
        rollNumber: extractedRollNo,
        course: extractedCourse,
        department: extractedDepartment,
        institution: extractedInstitution,
        cgpa: extractedCgpa,
        cohort: extractedCohort,
        graduationYear: extractedGradYear,
        certificateId: extractedCertId,
        issueDate: extractedIssueDate,
        issuingAuthority: extractedAuthority,
        grade: null,
        message: 'Document cryptographic hash and serial ID were not found in the official CertiChain registry.',
        extractedFields,
        canonicalRecord: null,
        blockchain: null,
      };
    }

    // 7. Normalization helpers for comparison
    const normalizeText = (val) => {
      if (!val) return '';
      return String(val).trim().replace(/\s+/g, ' ').toLowerCase();
    };

    const normalizeCohort = (val) => {
      if (!val) return '';
      return String(val).replace(/[-–—]/g, '-').replace(/\s+/g, '').trim();
    };

    const normalizeDate = (val) => {
      if (!val) return null;
      const d = val instanceof Date ? val : new Date(val);
      if (isNaN(d.getTime())) return null;
      return d.toISOString().slice(0, 10);
    };

    const formatDisplayDate = (val) => {
      if (!val) return null;
      const d = val instanceof Date ? val : new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const canonicalCohort = canonicalCert.admission_year_snapshot && canonicalCert.graduation_year_snapshot
      ? `${canonicalCert.admission_year_snapshot} – ${canonicalCert.graduation_year_snapshot}`
      : (canonicalCert.graduation_year_snapshot ? `${canonicalCert.graduation_year_snapshot - 4} – ${canonicalCert.graduation_year_snapshot}` : null);

    const compareField = (uploadedVal, canonicalVal, type = 'text') => {
      if (uploadedVal === null || uploadedVal === undefined || uploadedVal === '') {
        return {
          uploaded: null,
          canonical: canonicalVal || null,
          status: 'NOT_EXTRACTED',
        };
      }

      if (canonicalVal === null || canonicalVal === undefined || canonicalVal === '') {
        return {
          uploaded: uploadedVal,
          canonical: null,
          status: 'NOT_EXTRACTED',
        };
      }

      let matches = false;
      if (type === 'numeric') {
        const uNum = parseFloat(uploadedVal);
        const cNum = parseFloat(canonicalVal);
        matches = !isNaN(uNum) && !isNaN(cNum) ? Math.abs(uNum - cNum) < 0.001 : normalizeText(uploadedVal) === normalizeText(canonicalVal);
      } else if (type === 'cohort') {
        matches = normalizeCohort(uploadedVal) === normalizeCohort(canonicalVal);
      } else if (type === 'date') {
        const uDate = normalizeDate(uploadedVal);
        const cDate = normalizeDate(canonicalVal);
        matches = uDate && cDate ? uDate === cDate : normalizeText(uploadedVal) === normalizeText(canonicalVal);
      } else {
        matches = normalizeText(uploadedVal) === normalizeText(canonicalVal);
      }

      return {
        uploaded: uploadedVal,
        canonical: canonicalVal,
        status: matches ? 'MATCH' : 'MISMATCH',
      };
    };

    // 8. Construct structured field-level comparison
    const fieldComparison = {
      certificateId: compareField(extractedFields.certificateId, canonicalCert.certificate_id),
      studentName: compareField(extractedFields.studentName, canonicalCert.student_name_snapshot),
      rollNumber: compareField(extractedFields.rollNumber, canonicalCert.roll_number_snapshot),
      course: compareField(extractedFields.course, canonicalCert.course_snapshot),
      department: compareField(extractedFields.department, canonicalCert.department_snapshot),
      cgpa: compareField(extractedFields.cgpa, canonicalCert.cgpa_snapshot, 'numeric'),
      cohort: compareField(extractedFields.cohort, canonicalCohort, 'cohort'),
      graduationYear: compareField(extractedFields.graduationYear, canonicalCert.graduation_year_snapshot ? String(canonicalCert.graduation_year_snapshot) : null),
      institution: compareField(extractedFields.institution, canonicalCert.institution_name),
      issueDate: compareField(extractedFields.issueDate, canonicalCert.issue_date ? formatDisplayDate(canonicalCert.issue_date) : null, 'date'),
      issuingAuthority: compareField(extractedFields.issuingAuthority, canonicalCert.issuing_authority),
    };

    const tamperedFields = Object.keys(fieldComparison).filter(
      (key) => fieldComparison[key].status === 'MISMATCH'
    );

    // 9. Query DB blockchain transaction record
    const txs = await blockchainTransactionRepository.findByCertificateId(canonicalCert.id);
    const confirmedTx = txs?.find((tx) => tx.status === 'CONFIRMED' && tx.tx_type === 'ISSUE') || txs?.[0] || null;

    // 10. Query live smart contract record via blockchainService
    let onChainRecord = null;
    let rpcError = null;
    try {
      onChainRecord = await blockchainService.getOnChainCertificate(canonicalCert.certificate_id);
    } catch (err) {
      rpcError = err;
      onChainRecord = null;
    }

    // 11. Verify Issuer authorization if on-chain record exists
    let issuerAuth = { isAuthorized: false, role: 'UNKNOWN', ownerAddress: null };
    if (onChainRecord && onChainRecord.issuerWallet && onChainRecord.status !== 0) {
      try {
        issuerAuth = await blockchainService.verifyIssuerWallet(onChainRecord.issuerWallet);
      } catch (err) {
        issuerAuth = { isAuthorized: false, role: 'ERROR', error: err.message };
      }
    }

    // 12. Compare uploaded document hash against actual on-chain hash
    let hashComparison = { matches: false, onChainNormalized: '', dbNormalized: '' };
    if (onChainRecord && onChainRecord.certificateHash && onChainRecord.status !== 0) {
      try {
        hashComparison = blockchainService.compareCertificateHashes(
          onChainRecord.certificateHash,
          documentHash
        );
      } catch {
        hashComparison = { matches: false, onChainNormalized: '', dbNormalized: '' };
      }
    }

    // Local registry hash check
    const isLocalHashMatch = canonicalCert.certificate_hash
      ? documentHash === canonicalCert.certificate_hash.toLowerCase().replace(/^0x/, '')
      : false;
    const isLocalRecordMatch = isLocalHashMatch && tamperedFields.length === 0;

    // 13. Deterministic Verdict Logic
    let status = 'UNREGISTERED';
    let isMatch = false;
    let message = '';

    if (rpcError && !onChainRecord) {
      status = 'BLOCKCHAIN_UNAVAILABLE';
      isMatch = false;
      message = 'The blockchain verification network is currently unavailable. The certificate registry was found locally, but live on-chain verification could not be completed.';
    } else if (canonicalCert.status === 'REVOKED' || (onChainRecord && onChainRecord.status === 2)) {
      status = 'REVOKED';
      isMatch = false;
      message = 'Certificate has been revoked by the issuing authority and is no longer active.';
    } else if (onChainRecord && onChainRecord.status === 1) {
      // On-chain status is ISSUED
      if (!hashComparison.matches) {
        status = 'TAMPERED';
        isMatch = false;
        message = 'Critical Security Alert: Document cryptographic SHA-256 hash does not match the immutable smart contract anchor.';
        if (!tamperedFields.includes('documentHash')) {
          tamperedFields.unshift('documentHash');
        }
      } else if (!issuerAuth.isAuthorized) {
        status = 'TAMPERED';
        isMatch = false;
        message = 'On-chain certificate was registered by an unauthorized issuer wallet.';
      } else if (tamperedFields.length > 0) {
        status = 'TAMPERED';
        isMatch = false;
        message = 'Extracted document attributes do not match the official canonical snapshot.';
      } else {
        status = 'VERIFIED';
        isMatch = true;
        message = 'Document matches on-chain smart contract anchor and canonical records (100% Integrity Match).';
      }
    } else {
      // On-chain status is 0 (NOT_FOUND) or unissued
      status = 'UNREGISTERED';
      isMatch = false;
      message = canonicalCert.status === 'APPROVED'
        ? 'Certificate is approved in university records but pending live on-chain blockchain registration.'
        : 'Certificate was not found on the blockchain ledger.';
    }

    // 14. Build clean, sanitized response payload (Strictly exclude sensitive internal UUIDs, DB paths, credentials)
    return {
      isMatch,
      status,
      documentHash: `0x${documentHash}`,
      onChainHash: (onChainRecord && onChainRecord.certificateHash && onChainRecord.status !== 0) ? onChainRecord.certificateHash : null,
      isHashMatch: hashComparison.matches,
      tamperedFields,
      fieldComparison,
      extractedFields,
      studentName: extractedFields.studentName,
      rollNumber: extractedFields.rollNumber,
      course: extractedFields.course,
      department: extractedFields.department,
      institution: extractedFields.institution,
      cgpa: extractedFields.cgpa,
      cohort: extractedFields.cohort,
      graduationYear: extractedFields.graduationYear,
      certificateId: extractedFields.certificateId || canonicalCert.certificate_id,
      issueDate: extractedFields.issueDate,
      issuingAuthority: extractedFields.issuingAuthority,
      grade: canonicalCert.grade_snapshot,
      message,
      localRegistryCheck: {
        matches: isLocalRecordMatch,
        hashMatches: isLocalHashMatch,
        status: isLocalRecordMatch ? 'LOCAL_REGISTRY_MATCH' : 'LOCAL_REGISTRY_MISMATCH',
      },
      canonicalRecord: {
        certificateId: canonicalCert.certificate_id,
        studentName: canonicalCert.student_name_snapshot,
        rollNumber: canonicalCert.roll_number_snapshot,
        course: canonicalCert.course_snapshot,
        department: canonicalCert.department_snapshot,
        institution: canonicalCert.institution_name,
        cgpa: canonicalCert.cgpa_snapshot,
        grade: canonicalCert.grade_snapshot,
        cohort: canonicalCohort,
        graduationYear: canonicalCert.graduation_year_snapshot ? String(canonicalCert.graduation_year_snapshot) : null,
        issueDate: canonicalCert.issue_date ? formatDisplayDate(canonicalCert.issue_date) : null,
        issuingAuthority: canonicalCert.issuing_authority,
        hash: canonicalCert.certificate_hash ? `0x${canonicalCert.certificate_hash.toLowerCase()}` : null,
      },
      blockchain: {
        status: rpcError ? 'BLOCKCHAIN_UNAVAILABLE' : (onChainRecord ? onChainRecord.statusName : 'NOT_FOUND'),
        statusCode: rpcError ? null : (onChainRecord ? onChainRecord.status : 0),
        network: 'Hardhat Local',
        chainId: blockchainService.expectedChainId || 31337,
        contractAddress: blockchainService.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        transactionHash: confirmedTx?.transaction_hash || null,
        blockNumber: confirmedTx?.block_number ? Number(confirmedTx.block_number) : null,
        confirmations: confirmedTx?.confirmations !== null && confirmedTx?.confirmations !== undefined ? Number(confirmedTx.confirmations) : (confirmedTx ? 1 : 0),
        issuerWallet: onChainRecord?.issuerWallet || canonicalCert.institution_wallet || null,
        isIssuerAuthorized: issuerAuth.isAuthorized,
        issuerRole: issuerAuth.role,
        onChainHash: (onChainRecord && onChainRecord.certificateHash && onChainRecord.status !== 0) ? onChainRecord.certificateHash : null,
        isHashMatch: hashComparison.matches,
        issuedAt: (onChainRecord?.issuedAt && Number(onChainRecord.issuedAt) > 0) ? new Date(Number(onChainRecord.issuedAt) * 1000).toISOString() : null,
        revokedAt: (onChainRecord?.revokedAt && Number(onChainRecord.revokedAt) > 0) ? new Date(Number(onChainRecord.revokedAt) * 1000).toISOString() : null,
        confirmedAt: confirmedTx?.confirmed_at || confirmedTx?.created_at || null,
        error: rpcError?.code || null,
      },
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

    // 6.05 Replacement Certificate Sequence Gating:
    // Check if the student already has another active ISSUED certificate
    const existingStudentCerts = await certificateRepository.findByStudentId(certificate.student_id);
    const activeConflictingCert = existingStudentCerts.find(
      (c) => c.id !== certificate.id && c.status === 'ISSUED'
    );
    if (activeConflictingCert) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}] FAILURE Active conflicting certificate found: ${activeConflictingCert.certificate_id}`);
      const error = new Error(
        `A previously issued active certificate (${activeConflictingCert.certificate_id}) exists for this student. The previous certificate must be revoked on-chain before a replacement certificate can be issued.`
      );
      error.status = 409;
      error.code = 'PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED';
      error.conflictingCertificateId = activeConflictingCert.certificate_id;
      throw error;
    }

    // 6.1 Issuer Wallet Configuration check: Institution must have a configured issuer wallet
    if (!certificate.institution_wallet || !certificate.institution_wallet.trim()) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}] FAILURE Missing institution issuer wallet`);
      const error = new Error(
        'The institution associated with this certificate has no configured issuer wallet. Please configure the institution issuer wallet before blockchain registration.'
      );
      error.status = 400;
      error.code = 'MISSING_INSTITUTION_WALLET';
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
      const issuanceDate = (verification.onChainRecord?.issuedAt && Number(verification.onChainRecord.issuedAt) > 0)
        ? new Date(Number(verification.onChainRecord.issuedAt) * 1000)
        : (certificate.issued_at || new Date());
      const updatedCertificate = await certificateRepository.updateStatus(
        certificate.certificate_id,
        {
          status: 'ISSUED',
          issued_at: issuanceDate,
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

  /**
   * Verify and record a confirmed on-chain certificate revocation transaction
   * @param {object} user - Authenticated user context
   * @param {string} certificateIdentifier - Certificate ID (CERT-YYYY-NNNNNN) or UUID
   * @param {object} payload - { transactionHash, revocationReason }
   * @param {string} [ipAddress] - Client IP address
   */
  async recordRevocationTransaction(user, certificateIdentifier, payload = {}, ipAddress = null) {
    const { transactionHash, transaction_hash, revocationReason, revocation_reason } = payload;
    const txHash = transactionHash || transaction_hash;
    const reason = revocationReason || revocation_reason;
    const correlationId = `backend-revoke-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${txHash || 'NONE'}] START certificateService.recordRevocationTransaction()`, {
      certificateIdentifier,
      payload,
      userId: user?.id,
      userRole: user?.role,
      userInstitutionId: user?.institutionId,
      ipAddress,
    });

    // 1. Validate transaction hash
    if (!txHash || typeof txHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(txHash.trim())) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${txHash || 'NONE'}] FAILURE Invalid transaction hash validation`);
      const error = new Error('A valid 66-character Ethereum transaction hash (0x...) is required.');
      error.status = 400;
      error.code = 'INVALID_TRANSACTION_HASH';
      throw error;
    }

    // 2. Validate revocation reason (must be non-empty string of at least 10 chars)
    if (!reason || typeof reason !== 'string' || reason.trim().length < 10) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}] FAILURE Invalid revocation reason length`);
      const error = new Error('A valid revocation reason of at least 10 characters is required.');
      error.status = 400;
      error.code = 'INVALID_REVOCATION_REASON';
      throw error;
    }

    const trimmedTxHash = txHash.trim();
    const trimmedReason = reason.trim();

    // 3. Authorization check: Only Institution Admin (Registrar) or Platform Admin
    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateIdentifier}][TX:${trimmedTxHash}] FAILURE Forbidden user role: ${user.role}`);
      const error = new Error('Only Institution Admins (Registrars) and Platform Admins can record certificate revocations.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    // 4. Resolve certificate by ID or UUID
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

    // 5. Institution scope / tenant isolation check
    if (user.role === 'INSTITUTION_ADMIN' && certificate.institution_id !== user.institutionId) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE Institution mismatch (cert institution: ${certificate.institution_id}, user institution: ${user.institutionId})`);
      const error = new Error('Access denied: Certificate does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    // 6. Certificate status eligibility checks
    if (certificate.status === 'REVOKED') {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}] FAILURE Certificate already revoked`);
      const error = new Error('Certificate has already been revoked.');
      error.status = 400;
      error.code = 'CERTIFICATE_ALREADY_REVOKED';
      throw error;
    }

    if (certificate.status !== 'ISSUED') {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}] FAILURE Invalid certificate status: ${certificate.status} (expected ISSUED)`);
      const error = new Error(
        `Cannot record blockchain revocation for certificate with status '${certificate.status}'. Expected 'ISSUED'.`
      );
      error.status = 400;
      error.code = 'INVALID_CERTIFICATE_STATUS';
      throw error;
    }

    // 7. Institution issuer wallet check
    if (!certificate.institution_wallet || !certificate.institution_wallet.trim()) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}] FAILURE Missing institution issuer wallet`);
      const error = new Error(
        'The institution associated with this certificate has no configured issuer wallet. Please configure the institution issuer wallet before blockchain operations.'
      );
      error.status = 400;
      error.code = 'MISSING_INSTITUTION_WALLET';
      throw error;
    }

    // 8. Idempotency / conflict check on transaction hash
    const existingTx = await blockchainTransactionRepository.findByTransactionHash(trimmedTxHash);
    if (existingTx) {
      if (existingTx.certificate_id !== certificate.id) {
        console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] FAILURE Transaction hash already associated with different cert: ${existingTx.certificate_id}`);
        const error = new Error('Transaction hash is already associated with a different certificate.');
        error.status = 409;
        error.code = 'TRANSACTION_ALREADY_EXISTS';
        throw error;
      }

      if (existingTx.status === 'CONFIRMED' && certificate.status === 'REVOKED') {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] IDEMPOTENT return: already CONFIRMED and REVOKED`);
        return {
          certificate,
          transaction: existingTx,
          message: 'Certificate revocation already verified and recorded.',
        };
      }
    }

    // 9. Independent on-chain blockchain verification
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] START blockchainService.verifyCertificateRevocation()`, {
      transactionHash: trimmedTxHash,
      certificateId: certificate.certificate_id,
      allowedIssuerWallet: certificate.institution_wallet,
    });

    const verification = await blockchainService.verifyCertificateRevocation({
      transactionHash: trimmedTxHash,
      certificateId: certificate.certificate_id,
      allowedIssuerWallet: certificate.institution_wallet,
    });

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] SUCCESS blockchainService.verifyCertificateRevocation() result:`, {
      receiptStatus: verification.transaction?.status,
      blockNumber: verification.transaction?.blockNumber,
      from: verification.transaction?.from,
      onChainStatus: verification.onChainRecord?.status,
      onChainRevokedAt: verification.onChainRecord?.revokedAt,
    });

    // 10. Database transaction for atomic consistency
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] START DB transaction BEGIN`);
    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      // Create blockchain_transactions record with tx_type = REVOKE
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 1: inserting blockchain_transactions record (REVOKE)`);
      const recordedTx = await blockchainTransactionRepository.create(
        {
          certificate_id: certificate.id,
          tx_type: 'REVOKE',
          transaction_hash: verification.transaction.transactionHash,
          wallet_address: verification.transaction.from || certificate.institution_wallet,
          block_number: verification.transaction.blockNumber,
          confirmations: verification.transaction.confirmations || 1,
          status: 'CONFIRMED',
          error_message: null,
        },
        client
      );

      // Update certificate status to REVOKED, store revocation_reason and revoked_at
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 2: updating certificates status to REVOKED`);
      const revocationDate = (verification.onChainRecord?.revokedAt && Number(verification.onChainRecord.revokedAt) > 0)
        ? new Date(Number(verification.onChainRecord.revokedAt) * 1000)
        : new Date();

      const updatedCertificate = await certificateRepository.updateStatus(
        certificate.certificate_id,
        {
          status: 'REVOKED',
          revoked_at: revocationDate,
          revocation_reason: trimmedReason,
        },
        client
      );

      // Update linked certificate request status to REVOKED
      if (certificate.request_id) {
        console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 3: updating certificate_requests ${certificate.request_id} status to REVOKED`);
        await certificateRequestRepository.updateStatus(
          certificate.request_id,
          {
            status: 'REVOKED',
          },
          client
        );
      }

      // Record audit event
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] DB MUTATION 4: creating audit_log entry (CERTIFICATE_REVOKED)`);
      await auditLogRepository.create(
        {
          actor_user_id: user.id,
          institution_id: certificate.institution_id,
          action: 'CERTIFICATE_REVOKED',
          entity_type: 'CERTIFICATE',
          entity_id: certificate.id,
          metadata: {
            certificate_id: certificate.certificate_id,
            request_id: certificate.request_id,
            transaction_hash: verification.transaction.transactionHash,
            revocation_reason: trimmedReason,
            revoker_user_id: user.id,
            revoker_role: user.role,
            revoker_wallet: verification.transaction.from || certificate.institution_wallet,
            block_number: verification.transaction.blockNumber,
            block_hash: verification.transaction.blockHash,
            revoked_at: verification.onChainRecord.revokedAt,
          },
          ip_address: ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificate.certificate_id}][TX:${trimmedTxHash}] SUCCESS DB transaction COMMIT finished`);

      return {
        certificate: updatedCertificate || certificate,
        transaction: recordedTx,
        blockchainVerification: verification,
        message: 'Certificate revocation verified and recorded successfully.',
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

