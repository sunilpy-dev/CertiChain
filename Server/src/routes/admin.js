const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All admin routes require authentication and PLATFORM_ADMIN role
router.use(authenticate);
router.use(authorize(['PLATFORM_ADMIN']));

router.get('/institutions', adminController.getInstitutions);
router.get('/users', adminController.getUsers);
router.get('/stats', adminController.getSystemStats);

module.exports = router;
