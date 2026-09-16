const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    const result = await db.query('SELECT NOW()');
    if (result.rows.length > 0) {
      dbStatus = 'connected';
    }
  } catch (err) {
    dbStatus = `unavailable (${err.message})`;
  }

  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'certichain-server',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus,
  });
});

module.exports = router;
