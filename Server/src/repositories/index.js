const institutionRepository = require('./institutionRepository');
const departmentRepository = require('./departmentRepository');
const userRepository = require('./userRepository');
const studentProfileRepository = require('./studentProfileRepository');
const certificateRequestRepository = require('./certificateRequestRepository');
const certificateRepository = require('./certificateRepository');
const blockchainTransactionRepository = require('./blockchainTransactionRepository');
const auditLogRepository = require('./auditLogRepository');
const academicCorrectionRepository = require('./academicCorrectionRepository');

module.exports = {
  institutionRepository,
  departmentRepository,
  userRepository,
  studentProfileRepository,
  certificateRequestRepository,
  certificateRepository,
  blockchainTransactionRepository,
  auditLogRepository,
  academicCorrectionRepository,
};
