const express = require('express');
const certificateRequestController = require('../controllers/certificateRequestController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All certificate request endpoints require active authenticated user
router.use(authenticate);

// Student creates certificate request
router.post(
  '/',
  authorize(['STUDENT']),
  certificateRequestController.createRequest
);

// List certificate requests (Role-filtered)
router.get(
  '/',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateRequestController.listRequests
);

// View single request details
router.get(
  '/:requestId',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateRequestController.getRequestById
);

// Department Officer verifies academic eligibility
router.post(
  '/:requestId/verify',
  authorize(['DEPARTMENT_OFFICER', 'PLATFORM_ADMIN']),
  certificateRequestController.verifyRequest
);

// Department Officer or Registrar rejects request
router.post(
  '/:requestId/reject',
  authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateRequestController.rejectRequest
);

// Registrar (Institution Admin) approves verified request
router.post(
  '/:requestId/approve',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  certificateRequestController.approveRequest
);

// Registrar (Institution Admin) generates certificate for APPROVED request
router.post(
  '/:requestId/generate',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  require('../controllers/certificateController').generateCertificate
);

module.exports = router;
