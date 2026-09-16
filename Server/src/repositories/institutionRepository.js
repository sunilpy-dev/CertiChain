const db = require('../config/db');

const institutionRepository = {
  async findById(id) {
    const query = `
      SELECT id, name, code, address, wallet_address, created_at, updated_at
      FROM institutions
      WHERE id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByCode(code) {
    const query = `
      SELECT id, name, code, address, wallet_address, created_at, updated_at
      FROM institutions
      WHERE code = $1;
    `;
    const { rows } = await db.query(query, [code]);
    return rows[0] || null;
  },

  async findAll() {
    const query = `
      SELECT id, name, code, address, wallet_address, created_at, updated_at
      FROM institutions
      ORDER BY name ASC;
    `;
    const { rows } = await db.query(query);
    return rows;
  },

  async create({ name, code, address, wallet_address }) {
    const query = `
      INSERT INTO institutions (name, code, address, wallet_address)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, code, address, wallet_address, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [name, code, address || null, wallet_address || null]);
    return rows[0];
  },

  async update(id, { name, address, wallet_address }) {
    const query = `
      UPDATE institutions
      SET name = COALESCE($2, name),
          address = COALESCE($3, address),
          wallet_address = COALESCE($4, wallet_address),
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, name, code, address, wallet_address, created_at, updated_at;
    `;
    const { rows } = await db.query(query, [id, name, address, wallet_address]);
    return rows[0] || null;
  }
};

module.exports = institutionRepository;
