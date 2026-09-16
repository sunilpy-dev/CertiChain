const authService = require('../services/authService');

const authController = {
  /**
   * POST /api/auth/register
   */
  async register(req, res, next) {
    try {
      const { fullName, email, password, role, institutionId, departmentId, rollNumber, course } = req.body;
      const result = await authService.register({
        fullName,
        email,
        password,
        role,
        institutionId,
        departmentId,
        rollNumber,
        course,
      });

      res.status(201).json({
        message: 'Account registered successfully.',
        token: result.token,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/auth/login
   */
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress;

      const result = await authService.login({ email, password, ipAddress });

      res.status(200).json({
        message: 'Login successful.',
        token: result.token,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/auth/me
   */
  async getMe(req, res, next) {
    try {
      const user = await authService.getMe(req.user.id);
      res.status(200).json({
        user,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = authController;
