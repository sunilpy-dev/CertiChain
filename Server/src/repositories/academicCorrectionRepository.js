const db = require('../config/db');

const academicCorrectionRepository = {
  async findById(id, client = db) {
    const query = `
      SELECT ac.*,
             u.full_name AS student_name, u.full_name AS current_full_name, u.email AS student_email,
             sp.roll_number AS roll_number, sp.roll_number AS current_roll_number, sp.course AS current_course,
             sp.admission_year AS current_admission_year, sp.graduation_year AS current_graduation_year,
             sp.cgpa AS current_cgpa, sp.grade AS current_grade,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             v.full_name AS verified_by_name,
             a.full_name AS approved_by_name
      FROM academic_corrections ac
      JOIN student_profiles sp ON ac.student_id = sp.id
      JOIN users u ON ac.user_id = u.id
      JOIN institutions i ON ac.institution_id = i.id
      JOIN departments d ON ac.department_id = d.id
      LEFT JOIN users v ON ac.verified_by = v.id
      LEFT JOIN users a ON ac.approved_by = a.id
      WHERE ac.id = $1;
    `;
    const { rows } = await client.query(query, [id]);
    return rows[0] || null;
  },

  async findByStudentId(studentId) {
    const query = `
      SELECT ac.*,
             u.full_name AS student_name, u.full_name AS current_full_name, u.email AS student_email,
             sp.roll_number AS roll_number, sp.roll_number AS current_roll_number, sp.course AS current_course,
             sp.admission_year AS current_admission_year, sp.graduation_year AS current_graduation_year,
             sp.cgpa AS current_cgpa, sp.grade AS current_grade,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             v.full_name AS verified_by_name,
             a.full_name AS approved_by_name
      FROM academic_corrections ac
      JOIN student_profiles sp ON ac.student_id = sp.id
      JOIN users u ON ac.user_id = u.id
      JOIN institutions i ON ac.institution_id = i.id
      JOIN departments d ON ac.department_id = d.id
      LEFT JOIN users v ON ac.verified_by = v.id
      LEFT JOIN users a ON ac.approved_by = a.id
      WHERE ac.student_id = $1
      ORDER BY ac.created_at DESC;
    `;
    const { rows } = await db.query(query, [studentId]);
    return rows;
  },

  async findByDepartmentId(departmentId, status = null) {
    let query = `
      SELECT ac.*,
             u.full_name AS student_name, u.full_name AS current_full_name, u.email AS student_email,
             sp.roll_number AS roll_number, sp.roll_number AS current_roll_number, sp.course AS current_course,
             sp.admission_year AS current_admission_year, sp.graduation_year AS current_graduation_year,
             sp.cgpa AS current_cgpa, sp.grade AS current_grade,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             v.full_name AS verified_by_name,
             a.full_name AS approved_by_name
      FROM academic_corrections ac
      JOIN student_profiles sp ON ac.student_id = sp.id
      JOIN users u ON ac.user_id = u.id
      JOIN institutions i ON ac.institution_id = i.id
      JOIN departments d ON ac.department_id = d.id
      LEFT JOIN users v ON ac.verified_by = v.id
      LEFT JOIN users a ON ac.approved_by = a.id
      WHERE ac.department_id = $1
    `;
    const params = [departmentId];
    if (status && status !== 'ALL') {
      params.push(status);
      query += ` AND ac.status = $${params.length}`;
    }
    query += ` ORDER BY ac.created_at DESC;`;

    const { rows } = await db.query(query, params);
    return rows;
  },

  async findByInstitutionId(institutionId, status = null) {
    let query = `
      SELECT ac.*,
             u.full_name AS student_name, u.full_name AS current_full_name, u.email AS student_email,
             sp.roll_number AS roll_number, sp.roll_number AS current_roll_number, sp.course AS current_course,
             sp.admission_year AS current_admission_year, sp.graduation_year AS current_graduation_year,
             sp.cgpa AS current_cgpa, sp.grade AS current_grade,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name,
             v.full_name AS verified_by_name,
             a.full_name AS approved_by_name
      FROM academic_corrections ac
      JOIN student_profiles sp ON ac.student_id = sp.id
      JOIN users u ON ac.user_id = u.id
      JOIN institutions i ON ac.institution_id = i.id
      JOIN departments d ON ac.department_id = d.id
      LEFT JOIN users v ON ac.verified_by = v.id
      LEFT JOIN users a ON ac.approved_by = a.id
      WHERE ac.institution_id = $1
    `;
    const params = [institutionId];
    if (status && status !== 'ALL') {
      params.push(status);
      query += ` AND ac.status = $${params.length}`;
    }
    query += ` ORDER BY ac.created_at DESC;`;

    const { rows } = await db.query(query, params);
    return rows;
  },

  async create({
    student_id,
    user_id,
    institution_id,
    department_id,
    proposed_full_name,
    proposed_roll_number,
    proposed_course,
    proposed_graduation_year,
    proposed_cgpa,
    proposed_grade,
    correction_reason,
  }, client = db) {
    const query = `
      INSERT INTO academic_corrections (
        student_id, user_id, institution_id, department_id,
        proposed_full_name, proposed_roll_number, proposed_course,
        proposed_graduation_year, proposed_cgpa, proposed_grade,
        correction_reason, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'PENDING_VERIFICATION')
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      student_id,
      user_id,
      institution_id,
      department_id,
      proposed_full_name || null,
      proposed_roll_number || null,
      proposed_course || null,
      proposed_graduation_year || null,
      proposed_cgpa !== undefined && proposed_cgpa !== null ? proposed_cgpa : null,
      proposed_grade || null,
      correction_reason,
    ]);
    return rows[0];
  },

  async updateStatus(id, { status, rejection_reason, verified_by, verified_at, approved_by, approved_at }, client = db) {
    const query = `
      UPDATE academic_corrections
      SET status = COALESCE($2, status),
          rejection_reason = COALESCE($3, rejection_reason),
          verified_by = COALESCE($4, verified_by),
          verified_at = COALESCE($5, verified_at),
          approved_by = COALESCE($6, approved_by),
          approved_at = COALESCE($7, approved_at),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      id,
      status || null,
      rejection_reason || null,
      verified_by || null,
      verified_at || null,
      approved_by || null,
      approved_at || null,
    ]);
    return rows[0] || null;
  }
};

module.exports = academicCorrectionRepository;
