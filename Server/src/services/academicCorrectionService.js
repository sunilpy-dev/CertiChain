const db = require('../config/db');
const {
  academicCorrectionRepository,
  studentProfileRepository,
  userRepository,
  departmentRepository,
  certificateRequestRepository,
  auditLogRepository,
} = require('../repositories');

const academicCorrectionService = {
  /**
   * Student submits an academic correction request
   */
  async createCorrection(user, payload = {}, ipAddress = null) {
    if (user.role !== 'STUDENT') {
      const error = new Error('Only students can submit academic correction requests.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    const studentProfile = await studentProfileRepository.findByUserId(user.id);
    if (!studentProfile) {
      const error = new Error('Student profile not found. Complete profile setup before submitting correction.');
      error.status = 400;
      error.code = 'STUDENT_PROFILE_NOT_FOUND';
      throw error;
    }

    if (!studentProfile.department_id) {
      const error = new Error('Student must be assigned to an academic department before submitting a correction.');
      error.status = 400;
      error.code = 'STUDENT_DEPARTMENT_UNASSIGNED';
      throw error;
    }

    // 1. Check for active correction requests (single active constraint)
    const existingCorrections = await academicCorrectionRepository.findByStudentId(studentProfile.id);
    const activeCorrection = existingCorrections.find((c) =>
      ['PENDING_VERIFICATION', 'DEPARTMENT_VERIFIED'].includes(c.status)
    );

    if (activeCorrection) {
      const error = new Error(
        `An active academic correction request is already in progress (Status: ${activeCorrection.status}). You cannot submit another correction until the current request is resolved.`
      );
      error.status = 409;
      error.code = 'ACTIVE_CORRECTION_EXISTS';
      error.activeCorrection = {
        id: activeCorrection.id,
        status: activeCorrection.status,
        created_at: activeCorrection.created_at,
      };
      throw error;
    }

    // 1b. Check if an active certificate request is actively progressing through the issuance workflow
    const existingRequests = await certificateRequestRepository.findByStudentId(studentProfile.id);
    const activeCertReq = existingRequests.find((r) =>
      ['PENDING_VERIFICATION', 'DEPARTMENT_VERIFIED', 'PENDING_APPROVAL', 'APPROVED', 'ISSUING'].includes(r.status)
    );

    if (activeCertReq) {
      const error = new Error(
        `A certificate request is currently in progress (Status: ${activeCertReq.status}). You cannot submit an academic correction until the certificate request is resolved or revoked.`
      );
      error.status = 409;
      error.code = 'ACTIVE_CERTIFICATE_REQUEST_EXISTS';
      error.activeRequest = {
        id: activeCertReq.id,
        status: activeCertReq.status,
        created_at: activeCertReq.created_at,
      };
      throw error;
    }

    // 2. Validate correction reason
    const {
      proposed_full_name,
      proposedFullName,
      proposed_roll_number,
      proposedRollNumber,
      proposed_course,
      proposedCourse,
      proposed_graduation_year,
      proposedGraduationYear,
      proposed_cgpa,
      proposedCgpa,
      proposed_grade,
      proposedGrade,
      correction_reason,
      correctionReason,
    } = payload;

    const reason = (correction_reason || correctionReason || '').trim();
    if (!reason) {
      const error = new Error('A non-empty correction reason explaining the discrepancy is required.');
      error.status = 400;
      error.code = 'MISSING_CORRECTION_REASON';
      throw error;
    }

    const pFullName = (proposed_full_name !== undefined ? proposed_full_name : proposedFullName)?.trim();
    const pRollNumber = (proposed_roll_number !== undefined ? proposed_roll_number : proposedRollNumber)?.trim();
    const pCourse = (proposed_course !== undefined ? proposed_course : proposedCourse)?.trim();
    const pGraduationYear = (proposed_graduation_year !== undefined ? proposed_graduation_year : proposedGraduationYear);
    const pCgpa = (proposed_cgpa !== undefined ? proposed_cgpa : proposedCgpa);
    const pGrade = (proposed_grade !== undefined ? proposed_grade : proposedGrade)?.trim();

    // 3. Department Roll Number format validation if roll number change proposed
    if (pRollNumber && pRollNumber !== studentProfile.roll_number) {
      const dept = await departmentRepository.findById(studentProfile.department_id);
      if (dept && dept.code) {
        const expectedCode = dept.code.toUpperCase();
        if (!pRollNumber.toUpperCase().includes(expectedCode)) {
          const error = new Error(
            `Proposed roll number "${pRollNumber}" does not contain the assigned department code "${dept.code}". Expected format like "2022-${dept.code}-001".`
          );
          error.status = 400;
          error.code = 'INVALID_ROLL_NUMBER_FORMAT';
          throw error;
        }
      }
    }

    // 4. Graduation year validation
    if (pGraduationYear !== undefined && pGraduationYear !== null && pGraduationYear !== '') {
      const gradYearNum = parseInt(pGraduationYear, 10);
      if (isNaN(gradYearNum) || (studentProfile.admission_year && gradYearNum < studentProfile.admission_year)) {
        const error = new Error('Graduation year cannot be earlier than admission year.');
        error.status = 400;
        error.code = 'INVALID_GRADUATION_YEAR';
        throw error;
      }
    }

    // 5. CGPA validation
    if (pCgpa !== undefined && pCgpa !== null && pCgpa !== '') {
      const cgpaNum = parseFloat(pCgpa);
      if (isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
        const error = new Error('CGPA must be a valid number between 0.00 and 10.00.');
        error.status = 400;
        error.code = 'INVALID_CGPA';
        throw error;
      }
    }

    // 6. Ensure at least one actual field is being changed
    let hasChanges = false;
    if (pFullName && pFullName !== studentProfile.full_name) hasChanges = true;
    if (pRollNumber && pRollNumber !== studentProfile.roll_number) hasChanges = true;
    if (pCourse && pCourse !== studentProfile.course) hasChanges = true;
    if (pGraduationYear && parseInt(pGraduationYear, 10) !== studentProfile.graduation_year) hasChanges = true;
    if (pCgpa !== undefined && pCgpa !== null && pCgpa !== '' && parseFloat(pCgpa) !== parseFloat(studentProfile.cgpa)) hasChanges = true;
    if (pGrade && pGrade !== studentProfile.grade) hasChanges = true;

    if (!hasChanges) {
      const error = new Error(
        'At least one academic field (Name, Roll Number, Course, Graduation Year, CGPA, or Grade) must be modified from your current record.'
      );
      error.status = 400;
      error.code = 'NO_CHANGES_PROPOSED';
      throw error;
    }

    // 7. Insert correction record
    const created = await academicCorrectionRepository.create({
      student_id: studentProfile.id,
      user_id: user.id,
      institution_id: studentProfile.institution_id,
      department_id: studentProfile.department_id,
      proposed_full_name: pFullName || null,
      proposed_roll_number: pRollNumber || null,
      proposed_course: pCourse || null,
      proposed_graduation_year: pGraduationYear ? parseInt(pGraduationYear, 10) : null,
      proposed_cgpa: (pCgpa !== undefined && pCgpa !== null && pCgpa !== '') ? parseFloat(pCgpa) : null,
      proposed_grade: pGrade || null,
      correction_reason: reason,
    });

    // 8. Create audit log
    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: studentProfile.institution_id,
      action: 'ACADEMIC_CORRECTION_REQUESTED',
      entity_type: 'ACADEMIC_CORRECTION',
      entity_id: created.id,
      metadata: {
        student_id: studentProfile.id,
        roll_number: studentProfile.roll_number,
        proposed_full_name: pFullName || null,
        proposed_roll_number: pRollNumber || null,
        proposed_course: pCourse || null,
        proposed_graduation_year: pGraduationYear || null,
        proposed_cgpa: pCgpa || null,
        proposed_grade: pGrade || null,
        correction_reason: reason,
      },
      ip_address: ipAddress,
    });

    return await academicCorrectionRepository.findById(created.id);
  },

  /**
   * List academic corrections based on caller's role
   */
  async listCorrections(user, filters = {}) {
    const { status } = filters;

    switch (user.role) {
      case 'STUDENT': {
        const studentProfile = await studentProfileRepository.findByUserId(user.id);
        if (!studentProfile) return [];
        return await academicCorrectionRepository.findByStudentId(studentProfile.id);
      }

      case 'DEPARTMENT_OFFICER': {
        return await academicCorrectionRepository.findByDepartmentId(user.departmentId, status || null);
      }

      case 'INSTITUTION_ADMIN': {
        return await academicCorrectionRepository.findByInstitutionId(user.institutionId, status || null);
      }

      case 'PLATFORM_ADMIN': {
        if (filters.institutionId) {
          return await academicCorrectionRepository.findByInstitutionId(filters.institutionId, status || null);
        }
        if (filters.departmentId) {
          return await academicCorrectionRepository.findByDepartmentId(filters.departmentId, status || null);
        }
        return await academicCorrectionRepository.findByInstitutionId(
          filters.institutionId || 'a0000000-0000-0000-0000-000000000001',
          status || null
        );
      }

      default: {
        const error = new Error(`Role '${user.role}' is not authorized to list academic corrections.`);
        error.status = 403;
        error.code = 'FORBIDDEN';
        throw error;
      }
    }
  },

  /**
   * Get single academic correction by ID with RBAC boundary checks
   */
  async getCorrectionById(user, correctionId) {
    const correction = await academicCorrectionRepository.findById(correctionId);
    if (!correction) {
      const error = new Error('Academic correction request not found.');
      error.status = 404;
      error.code = 'CORRECTION_NOT_FOUND';
      throw error;
    }

    if (user.role === 'STUDENT' && correction.user_id !== user.id) {
      const error = new Error('Access denied: You can only view your own correction requests.');
      error.status = 403;
      error.code = 'FORBIDDEN_RESOURCE_ACCESS';
      throw error;
    }

    if (user.role === 'DEPARTMENT_OFFICER' && correction.department_id !== user.departmentId) {
      const error = new Error('Access denied: Correction does not belong to your assigned department.');
      error.status = 403;
      error.code = 'FORBIDDEN_DEPARTMENT_ACCESS';
      throw error;
    }

    if (user.role === 'INSTITUTION_ADMIN' && correction.institution_id !== user.institutionId) {
      const error = new Error('Access denied: Correction does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    return correction;
  },

  /**
   * Department Officer verifies academic eligibility / evidence
   * Transition: PENDING_VERIFICATION -> DEPARTMENT_VERIFIED
   */
  async verifyCorrection(user, correctionId, ipAddress = null) {
    const correction = await this.getCorrectionById(user, correctionId);

    if (user.role !== 'DEPARTMENT_OFFICER' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Department Officers can perform department academic verification.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    if (correction.status !== 'PENDING_VERIFICATION') {
      const error = new Error(
        `Cannot verify correction with status '${correction.status}'. Expected 'PENDING_VERIFICATION'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const verifiedAt = new Date();
    await academicCorrectionRepository.updateStatus(correctionId, {
      status: 'DEPARTMENT_VERIFIED',
      verified_by: user.id,
      verified_at: verifiedAt,
    });

    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId || correction.institution_id,
      action: 'ACADEMIC_CORRECTION_VERIFIED',
      entity_type: 'ACADEMIC_CORRECTION',
      entity_id: correctionId,
      metadata: {
        previous_status: 'PENDING_VERIFICATION',
        new_status: 'DEPARTMENT_VERIFIED',
        verified_by: user.id,
        verified_at: verifiedAt.toISOString(),
      },
      ip_address: ipAddress,
    });

    return await academicCorrectionRepository.findById(correctionId);
  },

  /**
   * Department Officer or Registrar rejects correction with mandatory reason
   * Transition: -> REJECTED
   */
  async rejectCorrection(user, correctionId, payload = {}, ipAddress = null) {
    const rawReason = payload.rejection_reason || payload.reason || payload.rejectionReason;
    if (!rawReason || typeof rawReason !== 'string' || !rawReason.trim()) {
      const error = new Error('A non-empty rejection reason is required.');
      error.status = 400;
      error.code = 'VALIDATION_ERROR';
      throw error;
    }

    const reason = rawReason.trim();
    const correction = await this.getCorrectionById(user, correctionId);

    if (['REJECTED', 'APPROVED'].includes(correction.status)) {
      const error = new Error(
        `Cannot reject academic correction with current status '${correction.status}'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    if (user.role === 'DEPARTMENT_OFFICER' && correction.status !== 'PENDING_VERIFICATION') {
      const error = new Error(
        `Department Officers can only reject correction requests in 'PENDING_VERIFICATION' status.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const trimmedReason = reason.trim();
    await academicCorrectionRepository.updateStatus(correctionId, {
      status: 'REJECTED',
      rejection_reason: trimmedReason,
    });

    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId || correction.institution_id,
      action: 'ACADEMIC_CORRECTION_REJECTED',
      entity_type: 'ACADEMIC_CORRECTION',
      entity_id: correctionId,
      metadata: {
        previous_status: correction.status,
        new_status: 'REJECTED',
        rejection_reason: trimmedReason,
        rejected_by: user.id,
      },
      ip_address: ipAddress,
    });

    return await academicCorrectionRepository.findById(correctionId);
  },

  /**
   * Institution Admin (Registrar) approves verified correction and atomically updates authoritative records
   * Transition: DEPARTMENT_VERIFIED -> APPROVED
   */
  async approveCorrection(user, correctionId, ipAddress = null) {
    const correction = await this.getCorrectionById(user, correctionId);

    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Institution Admins (Registrars) can approve academic corrections.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    if (correction.status === 'PENDING_VERIFICATION') {
      const error = new Error(
        'Correction must be verified by the Department Officer before Registrar approval.'
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    if (correction.status !== 'DEPARTMENT_VERIFIED') {
      const error = new Error(
        `Cannot approve correction with current status '${correction.status}'. Expected 'DEPARTMENT_VERIFIED'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      // 1. Fetch current student profile and user
      const studentProfile = await studentProfileRepository.findById(correction.student_id);
      if (!studentProfile) {
        throw new Error('Student profile not found.');
      }

      // 2. Capture BEFORE snapshot for audit logging
      const beforeSnapshot = {
        fullName: studentProfile.full_name,
        rollNumber: studentProfile.roll_number,
        course: studentProfile.course,
        graduationYear: studentProfile.graduation_year,
        admissionYear: studentProfile.admission_year,
        cgpa: studentProfile.cgpa ? parseFloat(studentProfile.cgpa) : null,
        grade: studentProfile.grade,
      };

      // 3. Prepare AFTER fields
      const updatedFullName = correction.proposed_full_name || studentProfile.full_name;
      const updatedRollNumber = correction.proposed_roll_number || studentProfile.roll_number;
      const updatedCourse = correction.proposed_course || studentProfile.course;
      const updatedGraduationYear = correction.proposed_graduation_year || studentProfile.graduation_year;
      const derivedAdmissionYear = updatedGraduationYear ? (parseInt(updatedGraduationYear, 10) - 4) : studentProfile.admission_year;
      const updatedCgpa = correction.proposed_cgpa !== null && correction.proposed_cgpa !== undefined
        ? parseFloat(correction.proposed_cgpa)
        : (studentProfile.cgpa ? parseFloat(studentProfile.cgpa) : null);
      const updatedGrade = correction.proposed_grade || studentProfile.grade;

      // 4. If full_name is changed, update users table
      if (correction.proposed_full_name && correction.proposed_full_name !== studentProfile.full_name) {
        await client.query(
          `UPDATE users SET full_name = $1, updated_at = NOW() WHERE id = $2;`,
          [correction.proposed_full_name, correction.user_id]
        );
      }

      // 5. Update student_profiles table with derived cohort admission_year
      await client.query(
        `UPDATE student_profiles
         SET roll_number = $1,
             course = $2,
             graduation_year = $3,
             admission_year = $4,
             cgpa = $5,
             grade = $6,
             updated_at = NOW()
         WHERE id = $7;`,
        [
          updatedRollNumber,
          updatedCourse,
          updatedGraduationYear,
          derivedAdmissionYear,
          updatedCgpa,
          updatedGrade,
          correction.student_id,
        ]
      );

      // 6. Update academic_corrections record to APPROVED
      const approvedAt = new Date();
      await client.query(
        `UPDATE academic_corrections
         SET status = 'APPROVED',
             approved_by = $1,
             approved_at = $2,
             updated_at = NOW()
         WHERE id = $3;`,
        [user.id, approvedAt, correctionId]
      );

      // 7. Audit log: ACADEMIC_CORRECTION_APPROVED
      const afterSnapshot = {
        fullName: updatedFullName,
        rollNumber: updatedRollNumber,
        course: updatedCourse,
        graduationYear: updatedGraduationYear,
        admissionYear: derivedAdmissionYear,
        cgpa: updatedCgpa,
        grade: updatedGrade,
      };

      await auditLogRepository.create(
        {
          actor_user_id: user.id,
          institution_id: user.institutionId || correction.institution_id,
          action: 'ACADEMIC_CORRECTION_APPROVED',
          entity_type: 'ACADEMIC_CORRECTION',
          entity_id: correctionId,
          metadata: {
            correction_id: correctionId,
            student_id: correction.student_id,
            approved_by: user.id,
            approved_at: approvedAt.toISOString(),
          },
          ip_address: ipAddress,
        },
        client
      );

      // 8. Audit log: STUDENT_ACADEMIC_RECORD_UPDATED
      await auditLogRepository.create(
        {
          actor_user_id: user.id,
          institution_id: user.institutionId || correction.institution_id,
          action: 'STUDENT_ACADEMIC_RECORD_UPDATED',
          entity_type: 'STUDENT_PROFILE',
          entity_id: correction.student_id,
          metadata: {
            correction_id: correctionId,
            before: beforeSnapshot,
            after: afterSnapshot,
            updated_by: user.id,
          },
          ip_address: ipAddress,
        },
        client
      );

      await client.query('COMMIT');

      return await academicCorrectionRepository.findById(correctionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

module.exports = academicCorrectionService;
