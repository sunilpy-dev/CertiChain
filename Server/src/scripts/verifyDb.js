const db = require('../config/db');

async function verifyDb() {
  const tablesRes = await db.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);
  console.log('Created Tables:', tablesRes.rows.map(r => r.table_name));

  const counts = await Promise.all([
    db.query('SELECT count(*) FROM institutions'),
    db.query('SELECT count(*) FROM departments'),
    db.query('SELECT count(*) FROM users'),
    db.query('SELECT count(*) FROM student_profiles'),
    db.query('SELECT count(*) FROM certificates'),
    db.query('SELECT count(*) FROM certificate_requests'),
    db.query('SELECT count(*) FROM blockchain_transactions'),
    db.query('SELECT count(*) FROM audit_logs')
  ]);

  console.log('Row Counts:');
  console.log(' - institutions:', counts[0].rows[0].count);
  console.log(' - departments:', counts[1].rows[0].count);
  console.log(' - users:', counts[2].rows[0].count);
  console.log(' - student_profiles:', counts[3].rows[0].count);
  console.log(' - certificates:', counts[4].rows[0].count);
  console.log(' - certificate_requests:', counts[5].rows[0].count);
  console.log(' - blockchain_transactions:', counts[6].rows[0].count);
  console.log(' - audit_logs:', counts[7].rows[0].count);

  process.exit(0);
}

verifyDb().catch(e => { console.error(e); process.exit(1); });
