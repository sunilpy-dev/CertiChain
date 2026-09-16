const { studentProfileRepository } = require('../repositories');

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
      const protectedFields = ['cgpa', 'grade', 'graduation_year', 'graduationYear', 'roll_number', 'rollNumber', 'department_id', 'departmentId', 'institution_id', 'institutionId'];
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

      // No mutable non-academic fields currently exposed to direct self-update in Phase 4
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
};

module.exports = studentController;
