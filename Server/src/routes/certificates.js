const express = require('express');
const multer = require('multer');
const certificateController = require('../controllers/certificateController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Public / Global PDF Inspection Endpoint (Accessible to all roles and unauthenticated verifiers)
router.post('/inspect', upload.single('file'), certificateController.inspectCertificate);

// Public / Unauthenticated Certificate Verification Endpoint
router.get('/public/verify/:certificateId', certificateController.verifyPublicCertificate);

// All subsequent certificate endpoints require active authenticated user
router.use(authenticate);

// Student gets their own certificates
router.get(
  '/my',
  authorize(['STUDENT']),
  certificateController.getMyCertificates
);

// View certificate metadata
router.get(
  '/:certificateId',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateController.getCertificateById
);

// Download certificate PDF file
router.get(
  '/:certificateId/download',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateController.downloadCertificate
);

// Record and verify on-chain issuance transaction
router.post(
  '/:certificateId/record-blockchain-tx',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateController.recordBlockchainTransaction
);

// Record and verify on-chain revocation transaction
router.post(
  '/:certificateId/record-revocation-tx',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateController.recordRevocationTransaction
);

module.exports = router;

