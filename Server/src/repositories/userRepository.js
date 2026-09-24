const db = require('../config/db');

const userRepository = {
  async findById(id) {
    const query = `
      SELECT u.id, u.institution_id, u.department_id, u.role, u.full_name, u.email, u.is_active, u.created_at, u.updated_at,
             i.name AS institution_name, i.email_domain AS institution_email_domain, i.wallet_address AS institution_wallet_address,
             d.name AS department_name, d.code AS department_code
      FROM users u
      LEFT JOIN institutions i ON u.institution_id = i.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByEmail(email) {
    const query = `
      SELECT u.id, u.institution_id, u.department_id, u.role, u.full_name, u.email, u.password_hash, u.is_active, u.created_at, u.updated_at,
             i.name AS institution_name, i.email_domain AS institution_email_domain, i.wallet_address AS institution_wallet_address,
             d.name AS department_name, d.code AS department_code
      FROM users u
      LEFT JOIN institutions i ON u.institution_id = i.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.email = $1;
    `;
    const { rows } = await db.query(query, [email]);
    return rows[0] || null;
  },

  async findByInstitutionId(institutionId) {
    const query = `
      SELECT u.id, u.institution_id, u.department_id, u.role, u.full_name, u.email, u.is_active, u.created_at, u.updated_at,
             d.name AS department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.institution_id = $1
      ORDER BY u.full_name ASC;
    `;
    const { rows } = await db.query(query, [institutionId]);
    return rows;
  },

  async create({ institution_id, department_id, role, full_name, email, password_hash, is_active = true }) {
    const query = `
      INSERT INTO users (institution_id, department_id, role, full_name, email, password_hash, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, institution_id, department_id, role, full_name, email, is_active, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [
      institution_id || null,
      department_id || null,
      role,
      full_name,
      email,
      password_hash,
      is_active
    ]);
    return rows[0];
  },

  async findAll() {
    const query = `
      SELECT u.id, u.institution_id, u.department_id, u.role, u.full_name, u.email, u.is_active, u.created_at, u.updated_at,
             i.name AS institution_name, d.name AS department_name
      FROM users u
      LEFT JOIN institutions i ON u.institution_id = i.id
      LEFT JOIN departments d ON u.department_id = d.id
      ORDER BY u.created_at DESC;
    `;
    const { rows } = await db.query(query);
    return rows;
  },

  async update(id, { full_name, department_id, is_active }) {
    const query = `
      UPDATE users
      SET full_name = COALESCE($2, full_name),
          department_id = COALESCE($3, department_id),
          is_active = COALESCE($4, is_active),
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, institution_id, department_id, role, full_name, email, is_active, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [id, full_name, department_id, is_active]);
    return rows[0] || null;
  }
};

module.exports = userRepository;
