const bcrypt = require('bcryptjs');
const db = require('../config/db');
const {
  studentProfileRepository,
  userRepository,
  departmentRepository,
  institutionRepository,
  auditLogRepository,
} = require('../repositories');

const studentController = {
  /**
   * GET /api/students/me
   * Retrieve the current authenticated student's profile and academic record
   */
  async getProfile(req, res, next) {
    try {
      const profile = await studentProfileRepository.findByUserId(req.user.id);
      if (!profile) {
        return res.status(404).json({
          error: {
            code: 'PROFILE_NOT_FOUND',
            message: 'Student profile not found for the authenticated user.',
          },
        });
      }

      return res.status(200).json({
        profile: {
          id: profile.id,
          userId: profile.user_id,
          institutionId: profile.institution_id,
          institutionName: profile.institution_name,
          departmentId: profile.department_id,
          departmentName: profile.department_name,
          rollNumber: profile.roll_number,
          course: profile.course,
          admissionYear: profile.admission_year,
          graduationYear: profile.graduation_year,
          cgpa: profile.cgpa,
          grade: profile.grade,
          fullName: profile.full_name,
          email: profile.email,
          createdAt: profile.created_at,
          updatedAt: profile.updated_at,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * PUT /api/students/me
   * Update allowed student profile fields.
   * Authoritative academic fields (CGPA, grade, graduation year, roll number, department, institution)
   * are strictly protected and cannot be mutated by students.
   */
  async updateProfile(req, res, next) {
    try {
      const protectedFields = [
        'cgpa',
        'grade',
        'graduation_year',
        'graduationYear',
        'roll_number',
        'rollNumber',
        'department_id',
        'departmentId',
        'institution_id',
        'institutionId',
      ];
      const attemptedProtectedFields = protectedFields.filter((field) => req.body[field] !== undefined);

      if (attemptedProtectedFields.length > 0) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN_ACADEMIC_MODIFICATION',
            message: `Authoritative academic records (${attemptedProtectedFields.join(', ')}) are institutionally verified and cannot be modified by students.`,
          },
        });
      }

      const profile = await studentProfileRepository.findByUserId(req.user.id);
      if (!profile) {
        return res.status(404).json({
          error: {
            code: 'PROFILE_NOT_FOUND',
            message: 'Student profile not found for the authenticated user.',
          },
        });
      }

      // No mutable non-academic fields currently exposed to direct self-update
      return res.status(200).json({
        message: 'Profile verified. Authoritative academic records remain institutionally locked.',
        profile: {
          id: profile.id,
          userId: profile.user_id,
          institutionId: profile.institution_id,
          institutionName: profile.institution_name,
          departmentId: profile.department_id,
          departmentName: profile.department_name,
          rollNumber: profile.roll_number,
          course: profile.course,
          admissionYear: profile.admission_year,
          graduationYear: profile.graduation_year,
          cgpa: profile.cgpa,
          grade: profile.grade,
          fullName: profile.full_name,
          email: profile.email,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/students
   * List provisioned students according to caller's role scope
   */
  async listStudents(req, res, next) {
    try {
      let students = [];
      if (req.user.role === 'PLATFORM_ADMIN') {
        const { institutionId, departmentId } = req.query;
        if (institutionId && departmentId) {
          students = await studentProfileRepository.findByDepartmentId(institutionId, departmentId);
        } else if (institutionId) {
          students = await studentProfileRepository.findByInstitutionId(institutionId);
        } else {
          students = await studentProfileRepository.findAll();
        }
      } else if (req.user.role === 'INSTITUTION_ADMIN') {
        const { departmentId } = req.query;
        if (departmentId) {
          students = await studentProfileRepository.findByDepartmentId(req.user.institutionId, departmentId);
        } else {
          students = await studentProfileRepository.findByInstitutionId(req.user.institutionId);
        }
      } else if (req.user.role === 'DEPARTMENT_OFFICER') {
        // Department Officer: strictly scoped to own institution + assigned department
        students = await studentProfileRepository.findByDepartmentId(
          req.user.institutionId,
          req.user.departmentId
        );
      } else {
        return res.status(403).json({
          error: { code: 'FORBIDDEN', message: 'You do not have permission to list students.' },
        });
      }

      return res.status(200).json({
        students: students.map((sp) => ({
          id: sp.id,
          userId: sp.user_id,
          user_id: sp.user_id,
          institutionId: sp.institution_id,
          institution_id: sp.institution_id,
          institutionName: sp.institution_name,
          institution_name: sp.institution_name,
          departmentId: sp.department_id,
          department_id: sp.department_id,
          departmentName: sp.department_name,
          department_name: sp.department_name,
          departmentCode: sp.department_code,
          department_code: sp.department_code,
          rollNumber: sp.roll_number,
          roll_number: sp.roll_number,
          course: sp.course,
          admissionYear: sp.admission_year,
          admission_year: sp.admission_year,
          graduationYear: sp.graduation_year,
          graduation_year: sp.graduation_year,
          cgpa: sp.cgpa,
          grade: sp.grade,
          fullName: sp.full_name,
          full_name: sp.full_name,
          isActive: sp.is_active,
          is_active: sp.is_active,
          email: sp.email,
          createdAt: sp.created_at,
          created_at: sp.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/students
   * Provision a new student account + academic profile inside an institution
   * Authorized: PLATFORM_ADMIN (global), INSTITUTION_ADMIN (institution-wide), DEPARTMENT_OFFICER (department-locked)
   */
  async provisionStudent(req, res, next) {
    const client = await db.getClient();
    try {
      const {
        full_name,
        fullName,
        email,
        password,
        roll_number,
        rollNumber,
        course,
        department_id,
        departmentId,
        institution_id,
        institutionId,
        admission_year,
        admissionYear,
        graduation_year,
        graduationYear,
        cgpa,
        grade,
      } = req.body;

      const sFullName = (full_name || fullName || '').trim();
      const sEmail = (email || '').trim().toLowerCase();
      const sRollNumber = (roll_number || rollNumber || '').trim();
      const sCourse = (course || '').trim();
      let sDepartmentId = department_id || departmentId;
      const sAdmissionYear = parseInt(admission_year || admissionYear || 2022, 10);
      const sGraduationYear = parseInt(graduation_year || graduationYear || 2026, 10);
      const sCgpa = parseFloat(cgpa || 8.50);
      const sGrade = (grade || 'First Class with Distinction').trim();
      const rawPassword = (password || 'Password@123').trim();

      // 1. Role Scope & Boundary Enforcement
      let targetInstitutionId = req.user.institutionId;

      if (req.user.role === 'PLATFORM_ADMIN') {
        targetInstitutionId = institution_id || institutionId || targetInstitutionId;
      } else if (req.user.role === 'INSTITUTION_ADMIN') {
        targetInstitutionId = req.user.institutionId;
        const requestedInst = institution_id || institutionId;
        if (requestedInst && requestedInst !== req.user.institutionId) {
          return res.status(403).json({
            error: {
              code: 'FORBIDDEN_INSTITUTION_ACCESS',
              message: 'Registrars cannot provision students in another institution.',
            },
          });
        }
      } else if (req.user.role === 'DEPARTMENT_OFFICER') {
        targetInstitutionId = req.user.institutionId;
        const requestedInst = institution_id || institutionId;
        if (requestedInst && requestedInst !== req.user.institutionId) {
          return res.status(403).json({
            error: {
              code: 'FORBIDDEN_INSTITUTION_ACCESS',
              message: 'Department Officers cannot provision students in another institution.',
            },
          });
        }

        const requestedDept = department_id || departmentId;
        if (requestedDept && requestedDept !== req.user.departmentId) {
          return res.status(403).json({
            error: {
              code: 'FORBIDDEN_DEPARTMENT_ACCESS',
              message: 'Department Officers can only enroll students into their assigned department.',
            },
          });
        }
        // Force authoritative department ID from JWT
        sDepartmentId = req.user.departmentId;
      } else {
        return res.status(403).json({
          error: { code: 'FORBIDDEN', message: 'You do not have permission to provision students.' },
        });
      }

      if (!targetInstitutionId) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Target institution ID is required.',
          },
        });
      }

      // Basic Field Validation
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

      if (!sRollNumber) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'University roll number is required.' },
        });
      }

      if (!sCourse) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Degree program / course is required.' },
        });
      }

      if (!sDepartmentId) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Academic department ID is required.' },
        });
      }

      if (rawPassword.length < 8) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters long.' },
        });
      }

      if (sGraduationYear !== sAdmissionYear + 4) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: `Graduation year (${sGraduationYear}) must be exactly 4 years after admission year (${sAdmissionYear}) for Bachelor of Engineering programs (e.g., Admission: ${sAdmissionYear}, Graduation: ${sAdmissionYear + 4}).`,
          },
        });
      }

      if (isNaN(sCgpa) || sCgpa < 0 || sCgpa > 10) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'CGPA must be a valid number between 0.00 and 10.00.' },
        });
      }

      // Check if email already exists
      const existingUser = await userRepository.findByEmail(sEmail);
      if (existingUser) {
        return res.status(409).json({
          error: { code: 'DUPLICATE_EMAIL', message: 'An account with this email address already exists.' },
        });
      }

      // Verify Institution and Domain Enforcement
      const inst = await institutionRepository.findById(targetInstitutionId);
      if (!inst) {
        return res.status(404).json({
          error: { code: 'INSTITUTION_NOT_FOUND', message: 'Target institution does not exist.' },
        });
      }

      if (!inst.email_domain) {
        return res.status(400).json({
          error: {
            code: 'MISSING_INSTITUTION_DOMAIN',
            message: `Institution "${inst.name}" does not have a configured email domain.`,
          },
        });
      }
      const studentDomain = `student.${inst.email_domain.toLowerCase()}`;
      const expectedDomain = '@' + studentDomain;
      if (!sEmail.endsWith(expectedDomain)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_EMAIL_DOMAIN',
            message: `Student email "${sEmail}" does not match the required institutional student domain "${expectedDomain}".`,
          },
        });
      }
      const studentLocalPart = sEmail.slice(0, -expectedDomain.length);
      if (!/^[a-zA-Z0-9._-]+$/.test(studentLocalPart)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_EMAIL_FORMAT',
            message: 'Enter a valid institutional email address.',
          },
        });
      }

      // Check if roll number already exists in this institution
      const existingProfile = await studentProfileRepository.findByRollNumber(targetInstitutionId, sRollNumber);
      if (existingProfile) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_ROLL_NUMBER',
            message: 'A student with this roll number already exists in this institution.',
          },
        });
      }

      // Verify department belongs to the institution
      const dept = await departmentRepository.findById(sDepartmentId);
      if (!dept || dept.institution_id !== targetInstitutionId) {
        return res.status(400).json({
          error: {
            code: 'INVALID_DEPARTMENT',
            message: 'Selected department does not exist in the specified institution.',
          },
        });
      }

      // Department-Specific Roll Number Validation:
      // The roll number MUST contain the department code (e.g. 'CSE', 'ECE', 'ME')
      const expectedCode = dept.code.toUpperCase();
      const rollUpper = sRollNumber.toUpperCase();
      if (!rollUpper.includes(expectedCode)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_ROLL_NUMBER_FORMAT',
            message: `Roll number "${sRollNumber}" does not match the department code "${dept.code}". Expected format like "2022-${dept.code}-001".`,
          },
        });
      }

      // 2. Hash Password
      const passwordHash = await bcrypt.hash(rawPassword, 10);

      // 3. Database Transaction
      await client.query('BEGIN');

      const userQuery = `
        INSERT INTO users (institution_id, department_id, role, full_name, email, password_hash, is_active)
        VALUES ($1, $2, 'STUDENT', $3, $4, $5, true)
        RETURNING id, institution_id, department_id, role, full_name, email, is_active, created_at;
      `;
      const userRes = await client.query(userQuery, [
        targetInstitutionId,
        sDepartmentId,
        sFullName,
        sEmail,
        passwordHash,
      ]);
      const createdUser = userRes.rows[0];

      const profileQuery = `
        INSERT INTO student_profiles (
          user_id, institution_id, roll_number, course, department_id,
          admission_year, graduation_year, cgpa, grade
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *;
      `;
      const profileRes = await client.query(profileQuery, [
        createdUser.id,
        targetInstitutionId,
        sRollNumber,
        sCourse,
        sDepartmentId,
        sAdmissionYear,
        sGraduationYear,
        sCgpa,
        sGrade,
      ]);
      const createdProfile = profileRes.rows[0];

      // Audit log
      const auditQuery = `
        INSERT INTO audit_logs (actor_user_id, institution_id, action, entity_type, entity_id, metadata, ip_address)
        VALUES ($1, $2, 'STUDENT_PROVISIONED', 'USER', $3, $4, $5);
      `;
      await client.query(auditQuery, [
        req.user.id,
        targetInstitutionId,
        createdUser.id,
        JSON.stringify({
          roll_number: sRollNumber,
          email: sEmail,
          course: sCourse,
          department_id: sDepartmentId,
          department_code: dept.code,
          cgpa: sCgpa,
          grade: sGrade,
          provisioned_by: req.user.email,
        }),
        req.ip || null,
      ]);

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Student account and academic profile provisioned successfully.',
        student: {
          id: createdProfile.id,
          userId: createdUser.id,
          institutionId: targetInstitutionId,
          departmentId: sDepartmentId,
          departmentName: dept.name,
          departmentCode: dept.code,
          rollNumber: createdProfile.roll_number,
          course: createdProfile.course,
          admissionYear: createdProfile.admission_year,
          graduationYear: createdProfile.graduation_year,
          cgpa: createdProfile.cgpa,
          grade: createdProfile.grade,
          fullName: createdUser.full_name,
          email: createdUser.email,
          isActive: createdUser.is_active,
          createdAt: createdProfile.created_at,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      next(err);
    } finally {
      client.release();
    }
  },
};

module.exports = studentController;
