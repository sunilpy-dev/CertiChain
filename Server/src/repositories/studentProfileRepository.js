const db = require('../config/db');

const studentProfileRepository = {
  async findById(id) {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, d.name AS department_name, i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      WHERE sp.id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByUserId(userId) {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, d.name AS department_name, i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      WHERE sp.user_id = $1;
    `;
    const { rows } = await db.query(query, [userId]);
    return rows[0] || null;
  },

  async findByRollNumber(institutionId, rollNumber) {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, d.name AS department_name, i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      WHERE sp.institution_id = $1 AND sp.roll_number = $2;
    `;
    const { rows } = await db.query(query, [institutionId, rollNumber]);
    return rows[0] || null;
  },

  async create({ user_id, institution_id, roll_number, course, department_id, admission_year, graduation_year, cgpa, grade }) {
    const query = `
      INSERT INTO student_profiles (
        user_id, institution_id, roll_number, course, department_id,
        admission_year, graduation_year, cgpa, grade
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;
    const { rows } = await db.query(query, [
      user_id,
      institution_id,
      roll_number,
      course,
      department_id || null,
      admission_year || null,
      graduation_year || null,
      cgpa || null,
      grade || null
    ]);
    return rows[0];
  },

  async update(id, { course, department_id, graduation_year, cgpa, grade }) {
    const query = `
      UPDATE student_profiles
      SET course = COALESCE($2, course),
          department_id = COALESCE($3, department_id),
          graduation_year = COALESCE($4, graduation_year),
          cgpa = COALESCE($5, cgpa),
          grade = COALESCE($6, grade),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;
    const { rows } = await db.query(query, [id, course, department_id, graduation_year, cgpa, grade]);
    return rows[0] || null;
  },

  async findByInstitutionId(institutionId) {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, u.is_active,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      WHERE sp.institution_id = $1
      ORDER BY sp.roll_number ASC;
    `;
    const { rows } = await db.query(query, [institutionId]);
    return rows;
  },

  async findByDepartmentId(institutionId, departmentId) {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, u.is_active,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      WHERE sp.institution_id = $1 AND sp.department_id = $2
      ORDER BY sp.roll_number ASC;
    `;
    const { rows } = await db.query(query, [institutionId, departmentId]);
    return rows;
  },

  async findAll() {
    const query = `
      SELECT sp.id, sp.user_id, sp.institution_id, sp.roll_number, sp.course, sp.department_id,
             sp.admission_year, sp.graduation_year, sp.cgpa, sp.grade, sp.created_at, sp.updated_at,
             u.full_name, u.email, u.is_active,
             d.name AS department_name, d.code AS department_code,
             i.name AS institution_name
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      JOIN institutions i ON sp.institution_id = i.id
      LEFT JOIN departments d ON sp.department_id = d.id
      ORDER BY i.name ASC, sp.roll_number ASC;
    `;
    const { rows } = await db.query(query);
    return rows;
  }
};

module.exports = studentProfileRepository;
