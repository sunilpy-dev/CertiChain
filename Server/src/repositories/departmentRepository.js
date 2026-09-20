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
  },

  async findAllWithDetails(institutionId = null) {
    let query = `
      SELECT d.id, d.institution_id, d.name, d.code, d.created_at, d.updated_at,
             i.name AS institution_name, i.code AS institution_code,
             COUNT(DISTINCT sp.id) AS students_count,
             (
               SELECT u.full_name
               FROM users u
               WHERE u.department_id = d.id AND u.role = 'DEPARTMENT_OFFICER'
               LIMIT 1
             ) AS officer_name,
             (
               SELECT u.email
               FROM users u
               WHERE u.department_id = d.id AND u.role = 'DEPARTMENT_OFFICER'
               LIMIT 1
             ) AS officer_email
      FROM departments d
      JOIN institutions i ON d.institution_id = i.id
      LEFT JOIN student_profiles sp ON d.id = sp.department_id
    `;
    const params = [];
    if (institutionId) {
      query += ` WHERE d.institution_id = $1 `;
      params.push(institutionId);
    }
    query += `
      GROUP BY d.id, d.institution_id, d.name, d.code, d.created_at, d.updated_at, i.name, i.code
      ORDER BY i.name ASC, d.name ASC;
    `;
    const { rows } = await db.query(query, params);
    return rows;
  }
};

module.exports = departmentRepository;
