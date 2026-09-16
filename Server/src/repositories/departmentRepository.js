const db = require('../config/db');

const departmentRepository = {
  async findById(id) {
    const query = `
      SELECT id, institution_id, name, code, created_at, updated_at
      FROM departments
      WHERE id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByInstitutionId(institutionId) {
    const query = `
      SELECT id, institution_id, name, code, created_at, updated_at
      FROM departments
      WHERE institution_id = $1
      ORDER BY name ASC;
    `;
    const { rows } = await db.query(query, [institutionId]);
    return rows;
  },

  async findByCode(institutionId, code) {
    const query = `
      SELECT id, institution_id, name, code, created_at, updated_at
      FROM departments
      WHERE institution_id = $1 AND code = $2;
    `;
    const { rows } = await db.query(query, [institutionId, code]);
    return rows[0] || null;
  },

  async create({ institution_id, name, code }) {
    const query = `
      INSERT INTO departments (institution_id, name, code)
      VALUES ($1, $2, $3)
      RETURNING id, institution_id, name, code, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [institution_id, name, code]);
    return rows[0];
  }
};

module.exports = departmentRepository;
