const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { userRepository, studentProfileRepository, auditLogRepository, institutionRepository } = require('../repositories');

const SALT_ROUNDS = 10;

const authService = {
  /**
   * Hash a plaintext password
   */
  async hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
  },

  /**
   * Compare a plaintext password with a hash
   */
  async comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
  },

  /**
   * Generate a signed JWT token
   */
  generateToken(user) {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      institutionId: user.institution_id || user.institutionId || null,
      departmentId: user.department_id || user.departmentId || null,
    };

    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });
  },

  /**
   * Register a new user (public registration is restricted to STUDENT role)
   */
  async register({ fullName, email, password, role = 'STUDENT', institutionId, departmentId, rollNumber, course }) {
    // 1. Validate required fields
    if (!fullName || !fullName.trim()) {
      const err = new Error('Full name is required.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    if (!email || !email.trim()) {
      const err = new Error('Email is required.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      const err = new Error('Invalid email address format.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    if (!password || password.length < 8) {
      const err = new Error('Password must be at least 8 characters long.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    // 2. Prevent arbitrary privilege escalation via public registration
    const normalizedRole = role.toUpperCase();
    if (normalizedRole !== 'STUDENT') {
      const err = new Error('Public registration is permitted for Student accounts only. Privileged roles require administrative onboarding.');
      err.statusCode = 403;
      err.code = 'PRIVILEGED_ROLE_FORBIDDEN';
      throw err;
    }

    // 2.1 Institutional Domain Enforcement
    if (institutionId) {
      const inst = await institutionRepository.findById(institutionId);
      if (inst) {
        if (!inst.email_domain) {
          const err = new Error(`Institution "${inst.name}" has no configured email domain.`);
          err.statusCode = 400;
          err.code = 'MISSING_INSTITUTION_DOMAIN';
          throw err;
        }
        const studentDomain = `student.${inst.email_domain.toLowerCase()}`;
        const expectedDomain = '@' + studentDomain;
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail.endsWith(expectedDomain)) {
          const err = new Error(`Email address does not match the institution student domain "${expectedDomain}".`);
          err.statusCode = 400;
          err.code = 'INVALID_EMAIL_DOMAIN';
          throw err;
        }
        const localPart = normalizedEmail.slice(0, -expectedDomain.length);
        if (!/^[a-zA-Z0-9._-]+$/.test(localPart)) {
          const err = new Error('Enter a valid institutional email address.');
          err.statusCode = 400;
          err.code = 'INVALID_EMAIL_FORMAT';
          throw err;
        }
      }
    }

    // 3. Check for existing user with same email
    const existingUser = await userRepository.findByEmail(email.trim().toLowerCase());
    if (existingUser) {
      const err = new Error('An account with this email address already exists.');
      err.statusCode = 409;
      err.code = 'EMAIL_ALREADY_EXISTS';
      throw err;
    }

    // 4. Hash password securely
    const passwordHash = await this.hashPassword(password);

    // 5. Create user record
    const createdUser = await userRepository.create({
      institution_id: institutionId || null,
      department_id: departmentId || null,
      role: 'STUDENT',
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      password_hash: passwordHash,
      is_active: true,
    });

    // 6. If student profile details provided, create profile
    if (institutionId && rollNumber && course) {
      await studentProfileRepository.create({
        user_id: createdUser.id,
        institution_id: institutionId,
        roll_number: rollNumber.trim(),
        course: course.trim(),
        department_id: departmentId || null,
      });
    }

    // 7. Audit log registration event
    await auditLogRepository.create({
      actor_user_id: createdUser.id,
      institution_id: institutionId || null,
      action: 'USER_REGISTERED',
      entity_type: 'USER',
      entity_id: createdUser.id,
      metadata: { role: 'STUDENT', email: createdUser.email },
    });

    // 8. Generate JWT
    const token = this.generateToken(createdUser);

    return {
      token,
      user: {
        id: createdUser.id,
        fullName: createdUser.full_name,
        email: createdUser.email,
        role: createdUser.role,
        institutionId: createdUser.institution_id,
        departmentId: createdUser.department_id,
      },
    };
  },

  /**
   * Authenticate an existing user
   */
  async login({ email, password, ipAddress }) {
    if (!email || !password) {
      const err = new Error('Email and password are required.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    const user = await userRepository.findByEmail(email.trim().toLowerCase());
    if (!user) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    if (!user.is_active) {
      const err = new Error('This account is inactive. Please contact the administrator.');
      err.statusCode = 401;
      err.code = 'ACCOUNT_INACTIVE';
      throw err;
    }

    const isMatch = await this.comparePassword(password, user.password_hash);
    if (!isMatch) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    // Log login audit event
    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institution_id,
      action: 'USER_LOGIN',
      entity_type: 'USER',
      entity_id: user.id,
      ip_address: ipAddress || null,
    });

    const token = this.generateToken(user);

    return {
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
        institutionId: user.institution_id,
        institutionName: user.institution_name || null,
        institutionEmailDomain: user.institution_email_domain || null,
        institutionWalletAddress: user.institution_wallet_address || null,
        departmentId: user.department_id,
        departmentName: user.department_name || null,
        departmentCode: user.department_code || null,
        isActive: user.is_active,
        createdAt: user.created_at,
      },
    };
  },

  /**
   * Get safe profile of currently authenticated user
   */
  async getMe(userId) {
    const user = await userRepository.findById(userId);
    if (!user || !user.is_active) {
      const err = new Error('User not found or inactive.');
      err.statusCode = 404;
      err.code = 'USER_NOT_FOUND';
      throw err;
    }

    return {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      institutionId: user.institution_id,
      institutionName: user.institution_name || null,
      institutionEmailDomain: user.institution_email_domain || null,
      institutionWalletAddress: user.institution_wallet_address || null,
      departmentId: user.department_id,
      departmentName: user.department_name || null,
      departmentCode: user.department_code || null,
      isActive: user.is_active,
      createdAt: user.created_at,
    };
  },
};

module.exports = authService;
