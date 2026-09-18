const db = require('../config/db');

const certificateRepository = {
  async findById(id) {
    if (!id || typeof id !== 'string') return null;
    const cleanId = id.trim();
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.id::text = $1;
    `;
    const { rows } = await db.query(query, [cleanId]);
    return rows[0] || null;
  },

  async findByCertificateId(certificateId) {
    if (!certificateId || typeof certificateId !== 'string') return null;
    const cleanId = certificateId.trim();
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      WHERE c.certificate_id = $1;
    `;
    const { rows } = await db.query(query, [cleanId]);
    return rows[0] || null;
  },

  async findByRequestId(requestId) {
    if (!requestId || typeof requestId !== 'string') return null;
    const cleanId = requestId.trim();
    const query = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      LEFT JOIN certificate_requests cr ON (cr.certificate_id = c.id OR c.request_id = cr.id)
      WHERE c.request_id::text = $1 OR cr.id::text = $1
      ORDER BY c.created_at DESC
      LIMIT 1;
    `;
    const { rows } = await db.query(query, [cleanId]);
    return rows[0] || null;
  },

  /**
   * Authoritative multi-identifier certificate resolver
   * Resolves:
   * 1. Public Certificate ID (e.g. CERT-YYYY-000001)
   * 2. Certificate UUID (certificates.id)
   * 3. Request UUID (certificate_requests.id via certificates.request_id OR certificate_requests.certificate_id)
   * 4. Fallback student relationship healing for legacy/unlinked rows
   */
  async resolveCertificate(identifier) {
    if (!identifier || typeof identifier !== 'string') return null;
    const cleanId = identifier.trim();
    if (!cleanId) return null;

    // 1. Direct multi-identifier lookup
    const primaryQuery = `
      SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
      FROM certificates c
      JOIN institutions i ON c.institution_id = i.id
      LEFT JOIN certificate_requests cr ON (cr.certificate_id = c.id OR c.request_id = cr.id)
      WHERE c.certificate_id = $1
         OR c.id::text = $1
         OR c.request_id::text = $1
         OR cr.id::text = $1
      ORDER BY c.created_at DESC
      LIMIT 1;
    `;
    const { rows } = await db.query(primaryQuery, [cleanId]);
    if (rows.length > 0) {
      return rows[0];
    }

    // 2. Fallback: If identifier is a request UUID in certificate_requests
    const reqLookupQuery = `
      SELECT cr.id AS req_id, cr.student_id, cr.certificate_id AS cr_cert_id
      FROM certificate_requests cr
      WHERE cr.id::text = $1;
    `;
    const reqResult = await db.query(reqLookupQuery, [cleanId]);
    if (reqResult.rows.length > 0) {
      const { req_id, student_id, cr_cert_id } = reqResult.rows[0];

      if (cr_cert_id) {
        const certById = await this.findById(cr_cert_id);
        if (certById) return certById;
      }

      if (student_id) {
        const studentCertQuery = `
          SELECT c.*, i.name AS institution_name, i.wallet_address AS institution_wallet
          FROM certificates c
          JOIN institutions i ON c.institution_id = i.id
          WHERE c.student_id = $1
          ORDER BY c.created_at DESC
          LIMIT 1;
        `;
        const studentCertRows = await db.query(studentCertQuery, [student_id]);
        if (studentCertRows.rows.length > 0) {
          const cert = studentCertRows.rows[0];
          try {
            await db.query(
              `UPDATE certificates SET request_id = $1 WHERE id = $2 AND request_id IS NULL;`,
              [req_id, cert.id]
            );
            await db.query(
              `UPDATE certificate_requests SET certificate_id = $1 WHERE id = $2 AND certificate_id IS NULL;`,
              [cert.id, req_id]
            );
          } catch (_) {}
          return cert;
        }
      }
    }

    return null;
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
