const db = require('../config/db');

const auditLogRepository = {
  async create({ actor_user_id, institution_id, action, entity_type, entity_id, metadata, ip_address }, client = db) {
    const query = `
      INSERT INTO audit_logs (
        actor_user_id, institution_id, action, entity_type, entity_id, metadata, ip_address
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      actor_user_id || null,
      institution_id || null,
      action,
      entity_type,
      entity_id || null,
      metadata ? JSON.stringify(metadata) : null,
      ip_address || null
    ]);
    return rows[0];
  },

  async findByEntity(entityType, entityId) {
    const query = `
      SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
      FROM audit_logs al
      LEFT JOIN users u ON al.actor_user_id = u.id
      WHERE al.entity_type = $1 AND al.entity_id = $2
      ORDER BY al.created_at DESC;
    `;
    const { rows } = await db.query(query, [entityType, entityId]);
    return rows;
  },

  async findByInstitutionId(institutionId, limit = 50, offset = 0) {
    const query = `
      SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
      FROM audit_logs al
      LEFT JOIN users u ON al.actor_user_id = u.id
      WHERE al.institution_id = $1
      ORDER BY al.created_at DESC
      LIMIT $2 OFFSET $3;
    `;
    const { rows } = await db.query(query, [institutionId, limit, offset]);
    return rows;
  },

  async findAll(limit = 50, offset = 0) {
    const query = `
      SELECT al.*, u.full_name AS actor_name, u.email AS actor_email, i.name AS institution_name
      FROM audit_logs al
      LEFT JOIN users u ON al.actor_user_id = u.id
      LEFT JOIN institutions i ON al.institution_id = i.id
      ORDER BY al.created_at DESC
      LIMIT $1 OFFSET $2;
    `;
    const { rows } = await db.query(query, [limit, offset]);
    return rows;
  }
};

module.exports = auditLogRepository;
