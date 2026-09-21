const db = require('../config/db');

const blockchainTransactionRepository = {
  async findById(id) {
    const query = `
      SELECT * FROM blockchain_transactions WHERE id = $1;
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0] || null;
  },

  async findByCertificateId(certificateId) {
    const query = `
      SELECT * FROM blockchain_transactions
      WHERE certificate_id = $1
      ORDER BY created_at DESC;
    `;
    const { rows } = await db.query(query, [certificateId]);
    return rows;
  },

  async findByTransactionHash(txHash) {
    const query = `
      SELECT * FROM blockchain_transactions
      WHERE transaction_hash = $1;
    `;
    const { rows } = await db.query(query, [txHash]);
    return rows[0] || null;
  },

  async create({ certificate_id, tx_type, transaction_hash, wallet_address, block_number, confirmations = 0, status = 'PENDING', error_message, confirmed_at }, client = db) {
    const finalConfirmedAt = confirmed_at !== undefined ? confirmed_at : (status === 'CONFIRMED' ? new Date() : null);
    const query = `
      INSERT INTO blockchain_transactions (
        certificate_id, tx_type, transaction_hash, wallet_address,
        block_number, confirmations, status, error_message, confirmed_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      certificate_id,
      tx_type,
      transaction_hash,
      wallet_address,
      block_number || null,
      confirmations,
      status,
      error_message || null,
      finalConfirmedAt
    ]);
    return rows[0];
  },

  async updateStatus(transactionHash, { status, block_number, confirmations, error_message, confirmed_at }, client = db) {
    const query = `
      UPDATE blockchain_transactions
      SET status = $2,
          block_number = COALESCE($3, block_number),
          confirmations = COALESCE($4, confirmations),
          error_message = COALESCE($5, error_message),
          confirmed_at = COALESCE($6, confirmed_at)
      WHERE transaction_hash = $1
      RETURNING *;
    `;
    const { rows } = await client.query(query, [
      transactionHash,
      status,
      block_number || null,
      confirmations || null,
      error_message || null,
      confirmed_at || null
    ]);
    return rows[0] || null;
  }
};

module.exports = blockchainTransactionRepository;
