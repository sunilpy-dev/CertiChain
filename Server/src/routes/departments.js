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
    const institutionId = req.user.institutionId || req.query.institutionId;
    let departments = [];
    if (institutionId) {
      departments = await departmentRepository.findByInstitutionId(institutionId);
    } else {
      const { rows } = await require('../config/db').query(
        'SELECT d.*, i.name AS institution_name FROM departments d JOIN institutions i ON d.institution_id = i.id ORDER BY d.name ASC;'
      );
      departments = rows;
    }

    return res.status(200).json({ departments });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
