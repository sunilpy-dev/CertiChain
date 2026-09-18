const db = require('../config/db');

const certificateRepository = {
  async findById(id) {
    if (!id || typeof id !== 'string') return null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) return null;
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByCertificateId(certificateId) {
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.certificate_id = $1;
    `;
    const { rows } = await db.query(query, [certificateId]);
    return rows[0] || null;
  },

  async findByHash(certificateHash) {
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.certificate_hash = $1;
    `;
    const { rows } = await db.query(query, [certificateHash]);
    return rows[0] || null;
  },

  async findByStudentId(studentId) {
    const query = `
      SELECT c.*, i.name AS institution_name
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.student_id = $1
      ORDER BY c.created_at DESC;
    `;
    const { rows } = await db.query(query, [studentId]);
    return rows;
  },

  async getNextCertificateId(year = new Date().getFullYear(), client = db) {
    const prefix = `CERT-${year}-`;
    const regexPattern = `^CERT-${year}-[0-9]{6}$`;
    const query = `
      SELECT certificate_id
      FROM certificates
      WHERE certificate_id ~ $1
      ORDER BY certificate_id DESC
      LIMIT 1
    `;
    const { rows } = await client.query(query, [regexPattern]);
    let nextSeq = 1;
    if (rows.length > 0) {
      const lastId = rows[0].certificate_id;
      const seqPart = lastId.replace(prefix, '');
      const num = parseInt(seqPart, 10);
      if (!isNaN(num)) {
        nextSeq = num + 1;
      }
    }
    return `${prefix}${String(nextSeq).padStart(6, '0')}`;
  },

  async create({
    certificate_id,
    request_id,
    institution_id,
    student_id,
    certificate_type,
    student_name_snapshot,
    roll_number_snapshot,
    course_snapshot,
    department_snapshot,
    graduation_year_snapshot,
    cgpa_snapshot,
    grade_snapshot,
    issuing_authority,
    issue_date,
    status = 'APPROVED',
    storage_key,
    mime_type = 'application/pdf',
    file_size_bytes,
    certificate_hash
  }, client = db) {
    const query = `
      INSERT INTO certificates (
        certificate_id, request_id, institution_id, student_id,
        certificate_type, student_name_snapshot, roll_number_snapshot,
        course_snapshot, department_snapshot, graduation_year_snapshot,
        cgpa_snapshot, grade_snapshot, issuing_authority, issue_date,
        status, storage_key, mime_type, file_size_bytes, certificate_hash
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      certificate_id,
      request_id || null,
      institution_id,
      student_id,
      certificate_type,
      student_name_snapshot,
      roll_number_snapshot,
      course_snapshot,
      department_snapshot,
      graduation_year_snapshot || null,
      cgpa_snapshot || null,
      grade_snapshot || null,
      issuing_authority,
      issue_date || null,
      status,
      storage_key || null,
      mime_type,
      file_size_bytes || null,
      certificate_hash || null
    ]);
    return rows[0];
  },

  async updateStatus(certificateId, { status, issued_at, revoked_at, revocation_reason }, client = db) {
    const query = `
      UPDATE certificates
      SET status = $2,
          issued_at = COALESCE($3, issued_at),
          revoked_at = COALESCE($4, revoked_at),
          revocation_reason = COALESCE($5, revocation_reason),
          updated_at = NOW()
      WHERE certificate_id = $1
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      certificateId,
      status,
      issued_at || null,
      revoked_at || null,
      revocation_reason || null
    ]);
    return rows[0] || null;
  }
};

module.exports = certificateRepository;
