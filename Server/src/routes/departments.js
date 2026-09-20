const express = require('express');
const { departmentRepository } = require('../repositories');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

/**
 * GET /api/departments
 * List departments for current user's institution (or all for Platform Admin)
 */
router.get('/', async (req, res, next) => {
  try {
    let departments = [];
    if (req.user.role === 'PLATFORM_ADMIN') {
      const institutionId = req.query.institutionId;
      if (institutionId) {
        departments = await departmentRepository.findByInstitutionId(institutionId);
      } else {
        const { rows } = await require('../config/db').query(
          'SELECT d.*, i.name AS institution_name FROM departments d JOIN institutions i ON d.institution_id = i.id ORDER BY d.name ASC;'
        );
        departments = rows;
      }
    } else {
      // Tenant-scoped: strictly locked to caller's authenticated institution
      if (!req.user.institutionId) {
        return res.status(200).json({ departments: [] });
      }
      departments = await departmentRepository.findByInstitutionId(req.user.institutionId);
    }

    return res.status(200).json({ departments });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
