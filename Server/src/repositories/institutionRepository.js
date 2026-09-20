const db = require('../config/db');

const institutionRepository = {
  async findById(id) {
    const query = `
      SELECT id, name, code, email_domain, address, wallet_address, created_at, updated_at
      FROM institutions
      WHERE id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByCode(code) {
    const query = `
      SELECT id, name, code, email_domain, address, wallet_address, created_at, updated_at
      FROM institutions
      WHERE code = $1;
    `;
    const { rows } = await db.query(query, [code]);
    return rows[0] || null;
  },

  async findAll() {
    const query = `
      SELECT id, name, code, email_domain, address, wallet_address, created_at, updated_at
      FROM institutions
      ORDER BY name ASC;
    `;
    const { rows } = await db.query(query);
    return rows;
  },

  async create({ name, code, email_domain, address, wallet_address }) {
    const query = `
      INSERT INTO institutions (name, code, email_domain, address, wallet_address)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, code, email_domain, address, wallet_address, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [
      name,
      code,
      email_domain || null,
      address || null,
      wallet_address || null,
    ]);
    return rows[0];
  },

  async update(id, { name, email_domain, address, wallet_address }) {
    const query = `
      UPDATE institutions
      SET name = COALESCE($2, name),
          email_domain = COALESCE($3, email_domain),
          address = COALESCE($4, address),
          wallet_address = COALESCE($5, wallet_address),
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, name, code, email_domain, address, wallet_address, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [id, name, email_domain, address, wallet_address]);
    return rows[0] || null;
  }
};

module.exports = institutionRepository;
