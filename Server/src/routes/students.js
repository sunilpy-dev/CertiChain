const express = require('express');
const studentController = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All student routes require authentication and STUDENT role
router.use(authenticate);
router.use(authorize(['STUDENT']));

router.get('/me', studentController.getProfile);
router.put('/me', studentController.updateProfile);

module.exports = router;
