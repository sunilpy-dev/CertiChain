const academicCorrectionService = require('../services/academicCorrectionService');

const academicCorrectionController = {
  /**
   * POST /api/academic-corrections
   * Student submits an academic correction request
   */
  async createCorrection(req, res, next) {
    try {
      const created = await academicCorrectionService.createCorrection(
        req.user,
        req.body,
        req.ip
      );

      return res.status(201).json({
        success: true,
        message: 'Academic correction request submitted successfully.',
        correction: created,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/academic-corrections
   * List academic corrections based on role scope
   */
  async listCorrections(req, res, next) {
    try {
      const { status, institutionId, departmentId } = req.query;
      const corrections = await academicCorrectionService.listCorrections(req.user, {
        status,
        institutionId,
        departmentId,
      });

      return res.status(200).json({
        success: true,
        corrections,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/academic-corrections/:id
   * View details of a specific correction request
   */
  async getCorrectionById(req, res, next) {
    try {
      const { id } = req.params;
      const correction = await academicCorrectionService.getCorrectionById(req.user, id);

      return res.status(200).json({
        success: true,
        correction,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/academic-corrections/:id/verify
   * Department Officer verifies academic correction request
   */
  async verifyCorrection(req, res, next) {
    try {
      const { id } = req.params;
      const verified = await academicCorrectionService.verifyCorrection(req.user, id, req.ip);

      return res.status(200).json({
        success: true,
        message: 'Academic correction verified successfully by Department Officer.',
        correction: verified,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/academic-corrections/:id/reject
   * Department Officer or Registrar rejects correction request
   */
  async rejectCorrection(req, res, next) {
    try {
      const { id } = req.params;
      const rejected = await academicCorrectionService.rejectCorrection(
        req.user,
        id,
        req.body,
        req.ip
      );

      return res.status(200).json({
        success: true,
        message: 'Academic correction rejected.',
        correction: rejected,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/academic-corrections/:id/approve
   * Registrar approves correction and atomically updates student record
   */
  async approveCorrection(req, res, next) {
    try {
      const { id } = req.params;
      const approved = await academicCorrectionService.approveCorrection(req.user, id, req.ip);

      return res.status(200).json({
        success: true,
        message: 'Academic correction approved and authoritative student record updated successfully by Registrar.',
        correction: approved,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = academicCorrectionController;
