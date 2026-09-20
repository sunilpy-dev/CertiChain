const express = require('express');
const studentController = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Student self routes
router.get('/me', authorize(['STUDENT']), studentController.getProfile);
router.put('/me', authorize(['STUDENT']), studentController.updateProfile);

// Administrative provisioning and list routes
router.get('/', authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']), studentController.listStudents);
router.post('/', authorize(['DEPARTMENT_OFFICER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN']), studentController.provisionStudent);

module.exports = router;
