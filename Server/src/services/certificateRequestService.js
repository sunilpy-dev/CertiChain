const {
  certificateRequestRepository,
  studentProfileRepository,
  auditLogRepository,
} = require('../repositories');

const certificateRequestService = {
  /**
   * Submit a new certificate request (Student only)
   */
  async createRequest(user, { request_reason, certificate_type }, ipAddress = null) {
    const studentProfile = await studentProfileRepository.findByUserId(user.id);
    if (!studentProfile) {
      const error = new Error('Student profile not found. Complete profile setup before submitting request.');
      error.status = 400;
      error.code = 'STUDENT_PROFILE_NOT_FOUND';
      throw error;
    }

    if (!studentProfile.department_id) {
      const error = new Error('Student must be assigned to an academic department before submitting a request.');
      error.status = 400;
      error.code = 'STUDENT_DEPARTMENT_UNASSIGNED';
      throw error;
    }

    // Check for existing active (non-rejected) requests for this student
    const existingRequests = await certificateRequestRepository.findByStudentId(studentProfile.id);
    const activeRequest = existingRequests.find((r) => r.status !== 'REJECTED');

    if (activeRequest) {
      let message;
      let code;
      switch (activeRequest.status) {
        case 'PENDING_VERIFICATION':
          message = 'You already have an active degree certificate request currently awaiting department verification.';
          code = 'EXISTING_REQUEST_PENDING_VERIFICATION';
          break;
        case 'DEPARTMENT_VERIFIED':
          message = 'Your degree certificate request has been verified by your department and is awaiting executive registrar approval.';
          code = 'EXISTING_REQUEST_DEPARTMENT_VERIFIED';
          break;
        case 'APPROVED':
          message = 'Your degree certificate request is approved and is currently awaiting final cryptographic blockchain registration.';
          code = 'EXISTING_REQUEST_APPROVED';
          break;
        case 'ISSUED':
          message = 'Your official degree certificate has already been issued on the blockchain. You cannot submit another request.';
          code = 'CERTIFICATE_ALREADY_ISSUED';
          break;
        default:
          message = `You already have an active certificate request in progress (Status: ${activeRequest.status}).`;
          code = 'ACTIVE_REQUEST_EXISTS';
          break;
      }
      const error = new Error(message);
      error.status = 409;
      error.code = code;
      throw error;
    }

    const newRequest = await certificateRequestRepository.create({
      student_id: studentProfile.id,
      department_id: studentProfile.department_id,
      requested_by: user.id,
      request_reason: request_reason || null,
    });

    // Write audit log
    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId,
      action: 'CERTIFICATE_REQUESTED',
      entity_type: 'CERTIFICATE_REQUEST',
      entity_id: newRequest.id,
      metadata: {
        student_id: studentProfile.id,
        department_id: studentProfile.department_id,
        roll_number: studentProfile.roll_number,
        certificate_type: certificate_type || 'BE_DEGREE',
        request_reason: request_reason || null,
      },
      ip_address: ipAddress,
    });

    return newRequest;
  },

  /**
   * List certificate requests based on caller's role and boundary
   */
  async listRequests(user, filters = {}) {
    const { status } = filters;

    switch (user.role) {
      case 'STUDENT': {
        const studentProfile = await studentProfileRepository.findByUserId(user.id);
        if (!studentProfile) {
          return [];
        }
        return await certificateRequestRepository.findByStudentId(studentProfile.id);
      }

      case 'DEPARTMENT_OFFICER': {
        return await certificateRequestRepository.findByDepartmentId(user.departmentId, status || null);
      }

      case 'INSTITUTION_ADMIN': {
        return await certificateRequestRepository.findByInstitutionId(user.institutionId, status || null);
      }

      case 'PLATFORM_ADMIN': {
        if (filters.institutionId) {
          return await certificateRequestRepository.findByInstitutionId(filters.institutionId, status || null);
        }
        if (filters.departmentId) {
          return await certificateRequestRepository.findByDepartmentId(filters.departmentId, status || null);
        }
        // If no filter, return from seed institution
        return await certificateRequestRepository.findByInstitutionId(
          filters.institutionId || 'a0000000-0000-0000-0000-000000000001',
          status || null
        );
      }

      default: {
        const error = new Error(`Role '${user.role}' is not authorized to list certificate requests.`);
        error.status = 403;
        error.code = 'FORBIDDEN';
        throw error;
      }
    }
  },

  /**
   * Get single certificate request by ID with role-based access validation
   */
  async getRequestById(user, requestId) {
    const request = await certificateRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error('Certificate request not found.');
      error.status = 404;
      error.code = 'REQUEST_NOT_FOUND';
      throw error;
    }

    // Role-based boundary enforcement
    if (user.role === 'STUDENT' && request.requested_by !== user.id) {
      const error = new Error('Access denied: You can only view your own certificate requests.');
      error.status = 403;
      error.code = 'FORBIDDEN_RESOURCE_ACCESS';
      throw error;
    }

    if (user.role === 'DEPARTMENT_OFFICER' && request.department_id !== user.departmentId) {
      const error = new Error('Access denied: Request does not belong to your assigned department.');
      error.status = 403;
      error.code = 'FORBIDDEN_DEPARTMENT_ACCESS';
      throw error;
    }

    if (user.role === 'INSTITUTION_ADMIN' && request.institution_id !== user.institutionId) {
      const error = new Error('Access denied: Request does not belong to your institution.');
      error.status = 403;
      error.code = 'FORBIDDEN_INSTITUTION_ACCESS';
      throw error;
    }

    return request;
  },

  /**
   * Department Officer verifies academic eligibility
   * Transition: PENDING_VERIFICATION -> DEPARTMENT_VERIFIED
   */
  async verifyRequest(user, requestId, ipAddress = null) {
    const request = await this.getRequestById(user, requestId);

    if (user.role !== 'DEPARTMENT_OFFICER' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Department Officers can perform department academic verification.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    if (request.status !== 'PENDING_VERIFICATION') {
      const error = new Error(
        `Cannot verify request with status '${request.status}'. Expected 'PENDING_VERIFICATION'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const verifiedAt = new Date();
    const updated = await certificateRequestRepository.updateStatus(requestId, {
      status: 'DEPARTMENT_VERIFIED',
      verified_by: user.id,
      verified_at: verifiedAt,
    });

    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId || request.institution_id,
      action: 'CERTIFICATE_REQUEST_VERIFIED',
      entity_type: 'CERTIFICATE_REQUEST',
      entity_id: requestId,
      metadata: {
        previous_status: 'PENDING_VERIFICATION',
        new_status: 'DEPARTMENT_VERIFIED',
        verified_by: user.id,
        verified_at: verifiedAt.toISOString(),
      },
      ip_address: ipAddress,
    });

    return updated;
  },

  /**
   * Reject request with mandatory reason
   * Transition: -> REJECTED
   */
  async rejectRequest(user, requestId, { reason }, ipAddress = null) {
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      const error = new Error('A non-empty rejection reason is required.');
      error.status = 400;
      error.code = 'MISSING_REJECTION_REASON';
      throw error;
    }

    const request = await this.getRequestById(user, requestId);

    // Validate if current status allows rejection
    if (['REJECTED', 'APPROVED', 'ISSUING', 'ISSUED', 'REVOKED'].includes(request.status)) {
      const error = new Error(
        `Cannot reject certificate request with current status '${request.status}'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    // Role-specific transition rules
    if (user.role === 'DEPARTMENT_OFFICER' && request.status !== 'PENDING_VERIFICATION') {
      const error = new Error(
        `Department Officers can only reject requests in 'PENDING_VERIFICATION' status.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const trimmedReason = reason.trim();
    const updated = await certificateRequestRepository.updateStatus(requestId, {
      status: 'REJECTED',
      rejection_reason: trimmedReason,
    });

    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId || request.institution_id,
      action: 'CERTIFICATE_REQUEST_REJECTED',
      entity_type: 'CERTIFICATE_REQUEST',
      entity_id: requestId,
      metadata: {
        previous_status: request.status,
        new_status: 'REJECTED',
        rejection_reason: trimmedReason,
        rejected_by: user.id,
      },
      ip_address: ipAddress,
    });

    return updated;
  },

  /**
   * Institution Admin (Registrar) approves verified request
   * Transition: DEPARTMENT_VERIFIED / PENDING_APPROVAL -> APPROVED
   */
  async approveRequest(user, requestId, ipAddress = null) {
    const request = await this.getRequestById(user, requestId);

    if (user.role !== 'INSTITUTION_ADMIN' && user.role !== 'PLATFORM_ADMIN') {
      const error = new Error('Only Institution Admins (Registrars) can approve certificate requests.');
      error.status = 403;
      error.code = 'FORBIDDEN_ROLE';
      throw error;
    }

    if (request.status === 'PENDING_VERIFICATION') {
      const error = new Error(
        'Request must be verified by the Department Officer before Registrar approval.'
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    if (request.status !== 'DEPARTMENT_VERIFIED' && request.status !== 'PENDING_APPROVAL') {
      const error = new Error(
        `Cannot approve request with current status '${request.status}'. Expected 'DEPARTMENT_VERIFIED'.`
      );
      error.status = 400;
      error.code = 'INVALID_STATUS_TRANSITION';
      throw error;
    }

    const approvedAt = new Date();
    const updated = await certificateRequestRepository.updateStatus(requestId, {
      status: 'APPROVED',
      approved_by: user.id,
      approved_at: approvedAt,
    });

    await auditLogRepository.create({
      actor_user_id: user.id,
      institution_id: user.institutionId || request.institution_id,
      action: 'CERTIFICATE_REQUEST_APPROVED',
      entity_type: 'CERTIFICATE_REQUEST',
      entity_id: requestId,
      metadata: {
        previous_status: request.status,
        new_status: 'APPROVED',
        approved_by: user.id,
        approved_at: approvedAt.toISOString(),
      },
      ip_address: ipAddress,
    });

    return updated;
  },
};

module.exports = certificateRequestService;
