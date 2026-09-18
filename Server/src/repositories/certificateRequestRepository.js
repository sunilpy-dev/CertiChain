const db = require('../config/db');

const certificateRequestRepository = {
  async findById(id) {
    const query = `
      SELECT cr.*, 
             sp.roll_number, sp.course, sp.cgpa, sp.grade, sp.institution_id,
             sp.admission_year, sp.graduation_year,
             u.full_name AS student_name, u.email AS student_email,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             COALESCE(c.id, cr.certificate_id) AS certificate_id,
             c.certificate_id AS issued_certificate_id,
             c.certificate_hash,
             c.status AS certificate_status,
             c.issued_at AS certificate_issued_at,
             c.created_at AS certificate_generated_at,
             bt.transaction_hash,
             bt.wallet_address AS issuer_wallet_address,
             bt.block_number,
             bt.status AS tx_status,
             bt.confirmed_at AS tx_confirmed_at,
             bt.created_at AS tx_created_at
      FROM certificate_requests cr
      JOIN student_profiles sp ON cr.student_id = sp.id
      JOIN users u ON sp.user_id = u.id
      JOIN departments d ON cr.department_id = d.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN certificates c ON (cr.certificate_id = c.id OR (cr.certificate_id IS NULL AND c.request_id = cr.id))
      LEFT JOIN blockchain_transactions bt ON (c.id = bt.certificate_id AND bt.status = 'CONFIRMED')
      WHERE cr.id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByStudentId(studentId) {
    const query = `
      SELECT cr.*, 
             sp.roll_number, sp.course, sp.cgpa, sp.grade, sp.institution_id,
             sp.admission_year, sp.graduation_year,
             u.full_name AS student_name, u.email AS student_email,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             COALESCE(c.id, cr.certificate_id) AS certificate_id,
             c.certificate_id AS issued_certificate_id,
             c.certificate_hash,
             c.status AS certificate_status,
             c.issued_at AS certificate_issued_at,
             c.created_at AS certificate_generated_at,
             bt.transaction_hash,
             bt.wallet_address AS issuer_wallet_address,
             bt.block_number,
             bt.status AS tx_status,
             bt.confirmed_at AS tx_confirmed_at,
             bt.created_at AS tx_created_at
      FROM certificate_requests cr
      JOIN student_profiles sp ON cr.student_id = sp.id
      JOIN users u ON sp.user_id = u.id
      JOIN departments d ON cr.department_id = d.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN certificates c ON (cr.certificate_id = c.id OR (cr.certificate_id IS NULL AND c.request_id = cr.id))
      LEFT JOIN blockchain_transactions bt ON (c.id = bt.certificate_id AND bt.status = 'CONFIRMED')
      WHERE cr.student_id = $1
      ORDER BY cr.created_at DESC;
    `;
    const { rows } = await db.query(query, [studentId]);
    return rows;
  },

  async findByDepartmentId(departmentId, status = null) {
    let query = `
      SELECT cr.*, 
             sp.roll_number, sp.course, sp.cgpa, sp.grade, sp.institution_id,
             sp.admission_year, sp.graduation_year,
             u.full_name AS student_name, u.email AS student_email,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             COALESCE(c.id, cr.certificate_id) AS certificate_id,
             c.certificate_id AS issued_certificate_id,
             c.certificate_hash,
             c.status AS certificate_status,
             c.issued_at AS certificate_issued_at,
             c.created_at AS certificate_generated_at,
             bt.transaction_hash,
             bt.wallet_address AS issuer_wallet_address,
             bt.block_number,
             bt.status AS tx_status,
             bt.confirmed_at AS tx_confirmed_at,
             bt.created_at AS tx_created_at
      FROM certificate_requests cr
      JOIN student_profiles sp ON cr.student_id = sp.id
      JOIN users u ON sp.user_id = u.id
      JOIN departments d ON cr.department_id = d.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN certificates c ON (cr.certificate_id = c.id OR (cr.certificate_id IS NULL AND c.request_id = cr.id))
      LEFT JOIN blockchain_transactions bt ON (c.id = bt.certificate_id AND bt.status = 'CONFIRMED')
      WHERE cr.department_id = $1
    `;
    const params = [departmentId];
    if (status) {
      query += ` AND cr.status = $2`;
      params.push(status);
    }
    query += ` ORDER BY cr.created_at DESC;`;

    const { rows } = await db.query(query, params);
    return rows;
  },

  async findByInstitutionId(institutionId, status = null) {
    let query = `
      SELECT cr.*, 
             sp.roll_number, sp.course, sp.cgpa, sp.grade, sp.institution_id,
             sp.admission_year, sp.graduation_year,
             u.full_name AS student_name, u.email AS student_email,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             COALESCE(c.id, cr.certificate_id) AS certificate_id,
             c.certificate_id AS issued_certificate_id,
             c.certificate_hash,
             c.status AS certificate_status,
             c.issued_at AS certificate_issued_at,
             c.created_at AS certificate_generated_at,
             bt.transaction_hash,
             bt.wallet_address AS issuer_wallet_address,
             bt.block_number,
             bt.status AS tx_status,
             bt.confirmed_at AS tx_confirmed_at,
             bt.created_at AS tx_created_at
      FROM certificate_requests cr
      JOIN student_profiles sp ON cr.student_id = sp.id
      JOIN users u ON sp.user_id = u.id
      JOIN departments d ON cr.department_id = d.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN certificates c ON (cr.certificate_id = c.id OR (cr.certificate_id IS NULL AND c.request_id = cr.id))
      LEFT JOIN blockchain_transactions bt ON (c.id = bt.certificate_id AND bt.status = 'CONFIRMED')
      WHERE sp.institution_id = $1
    `;
    const params = [institutionId];
    if (status) {
      query += ` AND cr.status = $2`;
      params.push(status);
    }
    query += ` ORDER BY cr.created_at DESC;`;

    const { rows } = await db.query(query, params);
    return rows;
  },

  async create({ student_id, department_id, requested_by, request_reason }) {
    const query = `
      INSERT INTO certificate_requests (student_id, department_id, requested_by, request_reason, status)
      VALUES ($1, $2, $3, $4, 'PENDING_VERIFICATION')
      RETURNING *;
    `;
    const { rows } = await db.query(query, [student_id, department_id, requested_by, request_reason || null]);
    return rows[0];
  },

  async updateStatus(id, { status, rejection_reason, verified_by, verified_at, approved_by, approved_at, certificate_id }, client = db) {
    const query = `
      UPDATE certificate_requests
      SET status = $2,
          rejection_reason = COALESCE($3, rejection_reason),
          verified_by = COALESCE($4, verified_by),
          verified_at = COALESCE($5, verified_at),
          approved_by = COALESCE($6, approved_by),
          approved_at = COALESCE($7, approved_at),
          certificate_id = COALESCE($8, certificate_id),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      id,
      status,
      rejection_reason || null,
      verified_by || null,
      verified_at || null,
      approved_by || null,
      approved_at || null,
      certificate_id || null
    ]);
    return rows[0] || null;
  }
};

module.exports = certificateRequestRepository;
