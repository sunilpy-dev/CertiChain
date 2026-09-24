const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { userRepository } = require('../repositories');

/**
 * Middleware: Verify JWT and attach authenticated active user to request
 */
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Authentication token required.',
      },
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret);

    // Verify user exists and remains active in database
    const dbUser = await userRepository.findById(decoded.id);
    if (!dbUser || !dbUser.is_active) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'User account not found or inactive.',
        },
      });
    }

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      institutionId: dbUser.institution_id,
      institutionName: dbUser.institution_name || null,
      institutionEmailDomain: dbUser.institution_email_domain || null,
      institutionWalletAddress: dbUser.institution_wallet_address || null,
      departmentId: dbUser.department_id,
      departmentName: dbUser.department_name || null,
      departmentCode: dbUser.department_code || null,
      fullName: dbUser.full_name,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: {
          code: 'EXPIRED_TOKEN',
          message: 'Authentication token has expired. Please log in again.',
        },
      });
    }

    return res.status(401).json({
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid authentication token.',
      },
    });
  }
};

/**
 * Middleware: Authorize specific role(s)
 */
const authorize = (allowedRoles = []) => {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'User authentication required.',
        },
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: `Forbidden: Role '${req.user.role}' is not authorized to access this resource.`,
        },
      });
    }

    next();
  };
};

/**
 * Middleware: Enforce institutional boundary isolation
 */
const requireInstitutionScope = (paramName = 'institutionId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
      });
    }

    // Platform Admin has cross-institution administrative access
    if (req.user.role === 'PLATFORM_ADMIN') {
      return next();
    }

    const targetInstitutionId = req.params[paramName] || req.body[paramName] || req.query[paramName];
    if (targetInstitutionId && targetInstitutionId !== req.user.institutionId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN_INSTITUTION_ACCESS',
          message: 'Access denied: You cannot access records from another institution.',
        },
      });
    }

    next();
  };
};

/**
 * Middleware: Enforce departmental boundary isolation
 */
const requireDepartmentScope = (paramName = 'departmentId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
      });
    }

    // Platform Admin and Institution Admin have oversight over all departments in scope
    if (req.user.role === 'PLATFORM_ADMIN' || req.user.role === 'INSTITUTION_ADMIN') {
      return next();
    }

    // Department Officer is strictly isolated to their own department
    if (req.user.role === 'DEPARTMENT_OFFICER') {
      const targetDepartmentId = req.params[paramName] || req.body[paramName] || req.query[paramName];
      if (targetDepartmentId && targetDepartmentId !== req.user.departmentId) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN_DEPARTMENT_ACCESS',
            message: 'Access denied: You cannot access records outside your assigned department.',
          },
        });
      }
    }

    next();
  };
};

module.exports = {
  authenticate,
  authorize,
  requireInstitutionScope,
  requireDepartmentScope,
};
