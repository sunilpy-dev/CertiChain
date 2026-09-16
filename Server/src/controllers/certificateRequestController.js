const certificateRequestService = require('../services/certificateRequestService');

const certificateRequestController = {
  /**
   * POST /api/certificate-requests
   * Student submits a certificate request
   */
  async createRequest(req, res, next) {
    try {
      const { request_reason, certificate_type, requestReason, certificateType } = req.body;
      const created = await certificateRequestService.createRequest(
        req.user,
        {
          request_reason: request_reason || requestReason,
          certificate_type: certificate_type || certificateType,
        },
        req.ip
      );

      return res.status(201).json({
        message: 'Certificate request submitted successfully.',
        request: created,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificate-requests
   * List requests scoped to authenticated user role
   */
  async listRequests(req, res, next) {
    try {
      const { status, institutionId, departmentId } = req.query;
      const requests = await certificateRequestService.listRequests(req.user, {
        status,
        institutionId,
        departmentId,
      });

      return res.status(200).json({
        requests,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/certificate-requests/:requestId
   * View details of a specific certificate request
   */
  async getRequestById(req, res, next) {
    try {
      const { requestId } = req.params;
      const request = await certificateRequestService.getRequestById(req.user, requestId);

      return res.status(200).json({
        request,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/certificate-requests/:requestId/verify
   * Department Officer verifies academic eligibility
   */
  async verifyRequest(req, res, next) {
    try {
      const { requestId } = req.params;
      const verified = await certificateRequestService.verifyRequest(req.user, requestId, req.ip);

      return res.status(200).json({
        message: 'Certificate request verified successfully by Department Officer.',
        request: verified,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/certificate-requests/:requestId/reject
   * Department Officer or Registrar rejects request
   */
  async rejectRequest(req, res, next) {
    try {
      const { requestId } = req.params;
      const { reason } = req.body;
      const rejected = await certificateRequestService.rejectRequest(
        req.user,
        requestId,
        { reason },
        req.ip
      );

      return res.status(200).json({
        message: 'Certificate request rejected.',
        request: rejected,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/certificate-requests/:requestId/approve
   * Institution Admin (Registrar) approves verified request
   */
  async approveRequest(req, res, next) {
    try {
      const { requestId } = req.params;
      const approved = await certificateRequestService.approveRequest(req.user, requestId, req.ip);

      return res.status(200).json({
        message: 'Certificate request approved for issuance by Registrar.',
        request: approved,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = certificateRequestController;
