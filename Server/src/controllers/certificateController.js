const path = require('path');
const certificateService = require('../services/certificateService');

const certificateController = {
  /**
   * POST /api/certificate-requests/:requestId/generate
   * Generate certificate for APPROVED request
   */
  async generateCertificate(req, res, next) {
    try {
      const { requestId } = req.params;
      const certificate = await certificateService.generateCertificate(
        req.user,
        requestId,
        req.ip
      );

      return res.status(201).json({
        message: 'Certificate generated successfully.',
        certificate,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificates/my
   * Get all certificates for authenticated student
   */
  async getMyCertificates(req, res, next) {
    try {
      const certificates = await certificateService.getMyCertificates(req.user);
      return res.status(200).json({
        certificates,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificates/public/verify/:certificateId
   * Public unauthenticated certificate verification
   */
  async verifyPublicCertificate(req, res, next) {
    try {
      const { certificateId } = req.params;
      const result = await certificateService.verifyPublicCertificate(certificateId);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificates/:certificateId
   * Get certificate metadata by ID
   */
  async getCertificateById(req, res, next) {
    try {
      const { certificateId } = req.params;
      const certificate = await certificateService.getCertificateById(req.user, certificateId);

      return res.status(200).json({
        certificate,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificates/:certificateId/download
   * Stream certificate PDF for authorized user
   */
  async downloadCertificate(req, res, next) {
    try {
      const { certificateId } = req.params;
      const { filePath, fileName, mimeType } = await certificateService.getCertificatePdfStream(
        req.user,
        certificateId
      );

      res.setHeader('Content-Type', mimeType || 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);

      return res.sendFile(path.resolve(filePath));
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/certificates/inspect
   * Global cryptographic PDF document inspection
   */
  async inspectCertificate(req, res, next) {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          error: {
            code: 'FILE_REQUIRED',
            message: 'A certificate PDF file is required for inspection.',
          },
        });
      }

      const result = await certificateService.inspectCertificate(
        req.file.buffer,
        req.file.originalname
      );

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/certificates/:certificateId/record-blockchain-tx
   * Record verified on-chain issuance transaction
   */
  async recordBlockchainTransaction(req, res, next) {
    const { certificateId } = req.params;
    const { transaction_hash, transactionHash } = req.body;
    const txHash = transactionHash || transaction_hash;
    const correlationId = `backend-ctrl-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash || 'NONE'}] START POST /api/certificates/:certificateId/record-blockchain-tx received`, {
      certificateId,
      transactionHashReceived: txHash,
      body: req.body,
      userId: req.user?.id,
      userRole: req.user?.role,
      userInstitutionId: req.user?.institutionId,
      clientIp: req.ip,
    });

    try {
      const result = await certificateService.recordBlockchainTransaction(
        req.user,
        certificateId,
        { transactionHash: txHash },
        req.ip
      );

      const responsePayload = {
        message: 'Blockchain transaction verified and recorded successfully.',
        ...result,
      };

      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash}] SUCCESS 200 HTTP Response:`, {
        certificateId: result.certificate?.certificate_id,
        certificateStatus: result.certificate?.status,
        txHash: result.transaction?.transaction_hash,
        txStatus: result.transaction?.status,
        blockNumber: result.transaction?.block_number,
      });

      return res.status(200).json(responsePayload);
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash || 'NONE'}] FAILURE in recordBlockchainTransaction controller:`, {
        status: err.status || 500,
        code: err.code,
        message: err.message,
      });
      next(err);
    }
  },

  /**
   * POST /api/certificates/:certificateId/record-revocation-tx
   * Record verified on-chain revocation transaction
   */
  async recordRevocationTransaction(req, res, next) {
    const { certificateId } = req.params;
    const { transaction_hash, transactionHash, revocation_reason, revocationReason } = req.body;
    const txHash = transactionHash || transaction_hash;
    const reason = revocationReason || revocation_reason;
    const correlationId = `backend-revoke-ctrl-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash || 'NONE'}] START POST /api/certificates/:certificateId/record-revocation-tx received`, {
      certificateId,
      transactionHashReceived: txHash,
      revocationReasonReceived: reason,
      body: req.body,
      userId: req.user?.id,
      userRole: req.user?.role,
      userInstitutionId: req.user?.institutionId,
      clientIp: req.ip,
    });

    try {
      const result = await certificateService.recordRevocationTransaction(
        req.user,
        certificateId,
        { transactionHash: txHash, revocationReason: reason },
        req.ip
      );

      const responsePayload = {
        message: 'Certificate revocation verified and recorded successfully.',
        ...result,
      };

      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash}] SUCCESS 200 HTTP Response:`, {
        certificateId: result.certificate?.certificate_id,
        certificateStatus: result.certificate?.status,
        txHash: result.transaction?.transaction_hash,
        txStatus: result.transaction?.status,
        blockNumber: result.transaction?.block_number,
      });

      return res.status(200).json(responsePayload);
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${txHash || 'NONE'}] FAILURE in recordRevocationTransaction controller:`, {
        status: err.status || 500,
        code: err.code,
        message: err.message,
      });
      next(err);
    }
  },
};

module.exports = certificateController;

