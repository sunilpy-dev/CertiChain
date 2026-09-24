const bcrypt = require('bcryptjs');
const { ethers } = require('ethers');
const db = require('../config/db');
const {
  institutionRepository,
  departmentRepository,
  userRepository,
  auditLogRepository,
} = require('../repositories');

const normalizeEmailDomain = (domain) => {
  if (!domain) return null;
  let d = domain.trim().toLowerCase();
  if (d.startsWith('@')) d = d.substring(1);
  return d;
};

const validateAndNormalizeWallet = (wallet) => {
  if (!wallet) return null;
  const trimmed = wallet.trim();
  if (!trimmed) return null;
  if (!ethers.isAddress(trimmed)) {
    const err = new Error('Invalid Ethereum wallet address format.');
    err.status = 400;
    err.code = 'INVALID_WALLET_ADDRESS';
    throw err;
  }
  return ethers.getAddress(trimmed);
};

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
   * POST /api/admin/institutions
   * Onboard / create a new educational institution
   */
  async createInstitution(req, res, next) {
    try {
      const { name, code, email_domain, emailDomain, address, wallet_address, walletAddress } = req.body;
      const sName = (name || '').trim();
      const sCode = (code || '').trim().toUpperCase();
      const rawDomain = email_domain !== undefined ? email_domain : emailDomain;
      const sDomain = normalizeEmailDomain(rawDomain);
      const sAddress = (address || '').trim();
      const rawWallet = wallet_address !== undefined ? wallet_address : walletAddress;

      if (!sName) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Institution name is required.' },
        });
      }

      if (!sCode) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Institution unique code is required.' },
        });
      }

      if (!sDomain) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Institution email domain is required (e.g. nit.local).' },
        });
      }

      const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
      if (!domainRegex.test(sDomain)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_EMAIL_DOMAIN',
            message: 'Institution email domain must be a valid domain with at least one extension (e.g. mu.edu.local or tsec.edu.local).',
          },
        });
      }

      const existingCode = await institutionRepository.findByCode(sCode);
      if (existingCode) {
        return res.status(409).json({
          error: { code: 'DUPLICATE_CODE', message: `An institution with code "${sCode}" already exists.` },
        });
      }

      let normalizedWallet = null;
      if (rawWallet && rawWallet.trim()) {
        normalizedWallet = validateAndNormalizeWallet(rawWallet);
        const { rows } = await db.query('SELECT id FROM institutions WHERE wallet_address = $1', [normalizedWallet]);
        if (rows.length > 0) {
          return res.status(409).json({
            error: { code: 'DUPLICATE_WALLET', message: 'An institution with this issuer wallet address already exists.' },
          });
        }
      }

      const created = await institutionRepository.create({
        name: sName,
        code: sCode,
        email_domain: sDomain,
        address: sAddress || null,
        wallet_address: normalizedWallet,
      });

      await auditLogRepository.create({
        actor_user_id: req.user.id,
        institution_id: created.id,
        action: 'INSTITUTION_CREATED',
        entity_type: 'INSTITUTION',
        entity_id: created.id,
        metadata: { name: sName, code: sCode, email_domain: sDomain, wallet_address: normalizedWallet, created_by: req.user.email },
        ip_address: req.ip || null,
      });

      return res.status(201).json({
        message: 'Institution onboarded successfully.',
        institution: created,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * PUT /api/admin/institutions/:id
   * Update institution details / configure or rotate issuer wallet / email domain
   */
  async updateInstitution(req, res, next) {
    try {
      const { id } = req.params;
      const { name, email_domain, emailDomain, address, wallet_address, walletAddress } = req.body;

      const inst = await institutionRepository.findById(id);
      if (!inst) {
        return res.status(404).json({
          error: { code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found.' },
        });
      }

      let normalizedWallet = undefined;
      const rawWallet = wallet_address !== undefined ? wallet_address : walletAddress;
      if (rawWallet !== undefined) {
        if (rawWallet === '' || rawWallet === null) {
          normalizedWallet = null;
        } else {
          normalizedWallet = validateAndNormalizeWallet(rawWallet);
          // Check uniqueness
          const { rows } = await db.query(
            'SELECT id FROM institutions WHERE wallet_address = $1 AND id != $2',
            [normalizedWallet, id]
          );
          if (rows.length > 0) {
            return res.status(409).json({
              error: {
                code: 'DUPLICATE_WALLET',
                message: 'Another institution with this issuer wallet address already exists.',
              },
            });
          }
        }
      }

      const rawDomain = email_domain !== undefined ? email_domain : emailDomain;
      const normalizedDomain = rawDomain !== undefined ? normalizeEmailDomain(rawDomain) : undefined;

      if (normalizedDomain !== undefined && normalizedDomain !== null) {
        const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
        if (!domainRegex.test(normalizedDomain)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_EMAIL_DOMAIN',
              message: 'Institution email domain must be a valid domain with at least one extension (e.g. mu.edu.local or tsec.edu.local).',
            },
          });
        }
      }

      const updated = await institutionRepository.update(id, {
        name: name !== undefined ? name.trim() : undefined,
        email_domain: normalizedDomain,
        address: address !== undefined ? address.trim() : undefined,
        wallet_address: normalizedWallet,
      });

      const isWalletRotated = rawWallet !== undefined && normalizedWallet !== inst.wallet_address;

      await auditLogRepository.create({
        actor_user_id: req.user.id,
        institution_id: id,
        action: isWalletRotated ? 'ISSUER_WALLET_ROTATED' : 'INSTITUTION_UPDATED',
        entity_type: 'INSTITUTION',
        entity_id: id,
        metadata: {
          previous_wallet: inst.wallet_address,
          new_wallet: normalizedWallet,
          updated_by: req.user.email,
        },
        ip_address: req.ip || null,
      });

      return res.status(200).json({
        message: isWalletRotated ? 'Institution issuer wallet rotated successfully.' : 'Institution updated successfully.',
        institution: updated,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/admin/departments
   * List all departments across institutions with student count and officer details
   */
  async getDepartments(req, res, next) {
    try {
      const { institutionId } = req.query;
      const departments = await departmentRepository.findAllWithDetails(institutionId || null);
      return res.status(200).json({ departments });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/admin/departments
   * Create a new department under an institution
   */
  async createDepartment(req, res, next) {
    try {
      const { institution_id, institutionId, name, code } = req.body;
      const targetInstitutionId = institution_id || institutionId;
      const sName = (name || '').trim();
      const sCode = (code || '').trim().toUpperCase();

      if (!targetInstitutionId) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Institution ID is required.' },
        });
      }

      if (!sName) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Department name is required.' },
        });
      }

      if (!sCode) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Department code (e.g. CSE, ECE) is required.' },
        });
      }

      // Check institution exists
      const inst = await institutionRepository.findById(targetInstitutionId);
      if (!inst) {
        return res.status(404).json({
          error: { code: 'INSTITUTION_NOT_FOUND', message: 'Specified institution does not exist.' },
        });
      }

      // Check unique (institution_id, code)
      const existingDept = await departmentRepository.findByCode(targetInstitutionId, sCode);
      if (existingDept) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_DEPARTMENT_CODE',
            message: `A department with code "${sCode}" already exists in ${inst.name}.`,
          },
        });
      }

      const created = await departmentRepository.create({
        institution_id: targetInstitutionId,
        name: sName,
        code: sCode,
      });

      await auditLogRepository.create({
        actor_user_id: req.user.id,
        institution_id: targetInstitutionId,
        action: 'DEPARTMENT_CREATED',
        entity_type: 'DEPARTMENT',
        entity_id: created.id,
        metadata: { name: sName, code: sCode, institution_name: inst.name, created_by: req.user.email },
        ip_address: req.ip || null,
      });

      return res.status(201).json({
        message: 'Academic department created successfully.',
        department: {
          ...created,
          institution_name: inst.name,
          institution_code: inst.code,
        },
      });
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
   * POST /api/admin/users
   * Provision Authority accounts (INSTITUTION_ADMIN / Registrar, DEPARTMENT_OFFICER, PLATFORM_ADMIN)
   */
  async provisionUser(req, res, next) {
    try {
      const {
        full_name,
        fullName,
        email,
        password,
        role,
        institution_id,
        institutionId,
        department_id,
        departmentId,
      } = req.body;

      const sFullName = (full_name || fullName || '').trim();
      const sEmail = (email || '').trim().toLowerCase();
      const rawPassword = (password || 'Password@123').trim();
      const sRole = (role || '').trim().toUpperCase();
      let targetInstitutionId = institution_id || institutionId || null;
      let targetDepartmentId = department_id || departmentId || null;

      // Validation
      if (!sFullName) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Full name is required.' },
        });
      }

      if (!sEmail) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Email address is required.' },
        });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(sEmail)) {
        return res.status(400).json({
          error: { code: 'INVALID_EMAIL_FORMAT', message: 'Enter a valid institutional email address.' },
        });
      }

      const validRoles = ['INSTITUTION_ADMIN', 'DEPARTMENT_OFFICER'];
      if (!validRoles.includes(sRole)) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: `Role must be one of: ${validRoles.join(', ')}. Platform Administrator provisioning is restricted.`,
          },
        });
      }

      if (rawPassword.length < 8) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters long.' },
        });
      }

      // Duplicate email check
      const existingUser = await userRepository.findByEmail(sEmail);
      if (existingUser) {
        return res.status(409).json({
          error: { code: 'DUPLICATE_EMAIL', message: 'An account with this email address already exists.' },
        });
      }

      // Role-specific Invariants and Domain Enforcement
      if (sRole === 'INSTITUTION_ADMIN') {
        if (!targetInstitutionId) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Institution ID is required for Institution Administrator / Registrar accounts.',
            },
          });
        }
        const inst = await institutionRepository.findById(targetInstitutionId);
        if (!inst) {
          return res.status(404).json({
            error: { code: 'INSTITUTION_NOT_FOUND', message: 'Specified institution does not exist.' },
          });
        }

        // Institutional Email Domain Enforcement
        if (!inst.email_domain) {
          return res.status(400).json({
            error: {
              code: 'MISSING_INSTITUTION_DOMAIN',
              message: `Institution "${inst.name}" does not have a configured email domain.`,
            },
          });
        }
        const expectedDomain = '@' + inst.email_domain.toLowerCase();
        if (!sEmail.endsWith(expectedDomain)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_EMAIL_DOMAIN',
              message: `Registrar email "${sEmail}" does not match the institution domain "${expectedDomain}".`,
            },
          });
        }
        const localPart = sEmail.slice(0, -expectedDomain.length);
        if (!/^[a-zA-Z0-9._-]+$/.test(localPart)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_EMAIL_FORMAT',
              message: 'Enter a valid institutional email address.',
            },
          });
        }

        // Registrar manages the whole institution -> department_id MUST be null
        targetDepartmentId = null;
      } else if (sRole === 'DEPARTMENT_OFFICER') {
        if (!targetInstitutionId) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Institution ID is required for Department Officer accounts.',
            },
          });
        }
        if (!targetDepartmentId) {
          return res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Department ID is required for Department Officer accounts.',
            },
          });
        }

        const inst = await institutionRepository.findById(targetInstitutionId);
        if (!inst) {
          return res.status(404).json({
            error: { code: 'INSTITUTION_NOT_FOUND', message: 'Specified institution does not exist.' },
          });
        }

        // Institutional Email Domain Enforcement
        if (!inst.email_domain) {
          return res.status(400).json({
            error: {
              code: 'MISSING_INSTITUTION_DOMAIN',
              message: `Institution "${inst.name}" does not have a configured email domain.`,
            },
          });
        }
        const deptExpectedDomain = '@' + inst.email_domain.toLowerCase();
        if (!sEmail.endsWith(deptExpectedDomain)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_EMAIL_DOMAIN',
              message: `Department Officer email "${sEmail}" does not match the institution domain "${deptExpectedDomain}".`,
            },
          });
        }
        const deptLocalPart = sEmail.slice(0, -deptExpectedDomain.length);
        if (!/^[a-zA-Z0-9._-]+$/.test(deptLocalPart)) {
          return res.status(400).json({
            error: {
              code: 'INVALID_EMAIL_FORMAT',
              message: 'Enter a valid institutional email address.',
            },
          });
        }

        const dept = await departmentRepository.findById(targetDepartmentId);
        if (!dept) {
          return res.status(404).json({
            error: { code: 'DEPARTMENT_NOT_FOUND', message: 'Specified department does not exist.' },
          });
        }

        // Cross-tenant verification: Department MUST belong to the specified institution
        if (dept.institution_id !== targetInstitutionId) {
          return res.status(400).json({
            error: {
              code: 'INVALID_DEPARTMENT_ASSIGNMENT',
              message: `Department "${dept.name}" does not belong to the selected institution "${inst.name}". Cross-tenant department assignment is prohibited.`,
            },
          });
        }
      }

      const passwordHash = await bcrypt.hash(rawPassword, 10);
      const createdUser = await userRepository.create({
        institution_id: targetInstitutionId,
        department_id: targetDepartmentId,
        role: sRole,
        full_name: sFullName,
        email: sEmail,
        password_hash: passwordHash,
        is_active: true,
      });

      await auditLogRepository.create({
        actor_user_id: req.user.id,
        institution_id: targetInstitutionId,
        action: 'AUTHORITY_PROVISIONED',
        entity_type: 'USER',
        entity_id: createdUser.id,
        metadata: {
          full_name: sFullName,
          email: sEmail,
          role: sRole,
          institution_id: targetInstitutionId,
          department_id: targetDepartmentId,
          provisioned_by: req.user.email,
        },
        ip_address: req.ip || null,
      });

      const userRecord = await userRepository.findById(createdUser.id);

      return res.status(201).json({
        message: `${sRole === 'INSTITUTION_ADMIN' ? 'Registrar' : sRole === 'DEPARTMENT_OFFICER' ? 'Department Officer' : 'Platform Administrator'} provisioned successfully.`,
        user: {
          id: userRecord.id,
          fullName: userRecord.full_name,
          email: userRecord.email,
          role: userRecord.role,
          institutionId: userRecord.institution_id,
          institutionName: userRecord.institution_name,
          departmentId: userRecord.department_id,
          departmentName: userRecord.department_name,
          isActive: userRecord.is_active,
          createdAt: userRecord.created_at,
        },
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
