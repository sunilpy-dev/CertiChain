const db = require('../config/db');
const {
  institutionRepository,
  userRepository,
  auditLogRepository,
} = require('../repositories');

const adminController = {
  /**
   * GET /api/admin/institutions
   * List all registered institutions on CertiChain
   */
  async getInstitutions(req, res, next) {
    try {
      const query = `
        SELECT i.*, 
               COUNT(DISTINCT d.id) AS departments_count,
               COUNT(DISTINCT u.id) AS users_count,
               COUNT(DISTINCT c.id) AS certificates_count
        FROM institutions i
        LEFT JOIN departments d ON i.id = d.institution_id
        LEFT JOIN users u ON i.id = u.institution_id
        LEFT JOIN certificates c ON i.id = c.institution_id
        GROUP BY i.id
        ORDER BY i.name ASC;
      `;
      const { rows } = await db.query(query);
      return res.status(200).json({ institutions: rows });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/admin/users
   * List all platform users with roles and affiliations
   */
  async getUsers(req, res, next) {
    try {
      const users = await userRepository.findAll();
      return res.status(200).json({
        users: users.map((u) => ({
          id: u.id,
          fullName: u.full_name,
          email: u.email,
          role: u.role,
          institutionId: u.institution_id,
          institutionName: u.institution_name,
          departmentId: u.department_id,
          departmentName: u.department_name,
          isActive: u.is_active,
          createdAt: u.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/admin/stats
   * System-wide overview and audit metrics
   */
  async getSystemStats(req, res, next) {
    try {
      const [instCount, userCount, certCount, reqCount, auditLogs] = await Promise.all([
        db.query('SELECT COUNT(*)::int AS count FROM institutions;'),
        db.query('SELECT COUNT(*)::int AS count FROM users;'),
        db.query('SELECT COUNT(*)::int AS count FROM certificates;'),
        db.query('SELECT COUNT(*)::int AS count FROM certificate_requests;'),
        db.query(`
          SELECT al.*, u.full_name AS actor_name, u.email AS actor_email, i.name AS institution_name
          FROM audit_logs al
          LEFT JOIN users u ON al.actor_user_id = u.id
          LEFT JOIN institutions i ON al.institution_id = i.id
          ORDER BY al.created_at DESC
          LIMIT 25;
        `),
      ]);

      return res.status(200).json({
        stats: {
          institutionsCount: instCount.rows[0].count,
          usersCount: userCount.rows[0].count,
          certificatesCount: certCount.rows[0].count,
          requestsCount: reqCount.rows[0].count,
        },
        recentAuditLogs: auditLogs.rows,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = adminController;
