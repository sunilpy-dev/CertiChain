const express = require('express');
const academicCorrectionController = require('../controllers/academicCorrectionController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All correction endpoints require active authenticated user
router.use(authenticate);

// Student creates correction request
router.post(
  '/',
  authorize(['STUDENT']),
  academicCorrectionController.createCorrection
);

// List corrections (Role-filtered)
router.get(
  '/',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.listCorrections
);

// View single correction details
router.get(
  '/:id',
  authorize(['STUDENT', 'DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.getCorrectionById
);

// Department Officer verifies academic evidence
router.post(
  '/:id/verify',
  authorize(['DEPARTMENT_OFFICER', 'PLATFORM_ADMIN']),
  academicCorrectionController.verifyCorrection
);
router.put(
  '/:id/verify',
  authorize(['DEPARTMENT_OFFICER', 'PLATFORM_ADMIN']),
  academicCorrectionController.verifyCorrection
);

// Department Officer or Registrar rejects correction request
router.post(
  '/:id/reject',
  authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.rejectCorrection
);
router.put(
  '/:id/reject',
  authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.rejectCorrection
);

// Registrar (Institution Admin) approves verified correction and applies updates
router.post(
  '/:id/approve',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.approveCorrection
);
router.put(
  '/:id/approve',
  authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']),
  academicCorrectionController.approveCorrection
);

module.exports = router;
