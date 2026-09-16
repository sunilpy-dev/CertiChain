# CertiChain — Changelog

## 2026-09-16 — Phase 4: Certificate Request Workflow Completed

### Added
- **Student Profile API (`Server/src/controllers/studentController.js` & `Server/src/routes/students.js`):** Added `GET /api/students/me` returning full institutional academic profile and `PUT /api/students/me` rejecting mutation of authoritative academic records (CGPA, grade, graduation year, roll number) with `403 FORBIDDEN_ACADEMIC_MODIFICATION`.
- **Certificate Request Service & Controller (`Server/src/services/certificateRequestService.js`, `Server/src/controllers/certificateRequestController.js`, `Server/src/routes/certificateRequests.js`):**
  - `POST /api/certificate-requests`: Student submits request (initial status: `PENDING_VERIFICATION`).
  - `GET /api/certificate-requests`: Scoped listing (Student: own; Department Officer: department; Registrar: institution).
  - `GET /api/certificate-requests/:id`: Single request detail with student snapshot and access control.
  - `POST /api/certificate-requests/:id/verify`: Department Officer verifies academic eligibility (`PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED`).
  - `POST /api/certificate-requests/:id/reject`: Officer or Registrar rejects request with required reason (`REJECTED`).
  - `POST /api/certificate-requests/:id/approve`: Registrar approves verified request (`DEPARTMENT_VERIFIED` → `APPROVED`).
  - Integrated audit logging (`auditLogRepository`) tracking all status changes in `audit_logs`.
- **Automated Integration Tests (`Server/test/certificateRequests.test.js`):** 26 comprehensive automated tests covering request creation, department verification, registrar approval, rejection workflows, invalid state transitions, and audit logging. Total Server test suite: 59 / 59 passing.
- **Responsive Frontend Dashboards (`Client/src/`):**
  - Real authentication session integration via `/api/auth/login` and JWT storage.
  - `StudentPortal.jsx`: Academic record overview, request certificate submission modal, and status timeline portfolio.
  - `DepartmentOfficerPortal.jsx`: Department verification queue, student evaluation snapshot, verify and reject actions.
  - `RegistrarPortal.jsx`: Institutional approval queue, candidate academic review, approval and rejection actions.
  - UI design and status badges (`StatusBadge.jsx`, `Header.jsx`, `LoginForm.jsx`) styled in accordance with `Docs/UI/DESIGN.md`.

## 2026-09-16 — Phase 3: Authentication + RBAC Completed

### Added
- **Authentication Service (`Server/src/services/authService.js`):** Implemented password hashing/verification with bcryptjs, structured JWT token generation/validation, restricted public registration to Student accounts, safe profile retrieval (`getMe`), and authentication audit logging.
- **Authentication Middleware (`Server/src/middleware/auth.js`):** Implemented token verification (`authenticate`), role authorization (`authorize`), institution tenant isolation (`requireInstitutionScope`), and departmental isolation (`requireDepartmentScope`).
- **Auth Endpoints (`Server/src/controllers/authController.js` & `Server/src/routes/auth.js`):** Added `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me`.
- **Testing (`Server/test/auth.test.js` & `Server/test/rbac.test.js`):** Added 21 automated integration tests covering user registration, credential validation, token verification, RBAC permissions, and multi-tenant boundary checks (33/33 total Server tests passing).

## 2026-09-16 — Phase 2: Database + Backend Foundation Completed

### Added
- PostgreSQL schema (8 tables) applied to active database `certichain`.
- 8 database access repositories implemented with parameterized SQL queries.
- Database initialization and verification scripts.

## 2026-09-16 — Phase 1: Project Setup & Foundation Completed

### Added
- Express backend architecture, React 19/Tailwind v4 frontend shell, and Hardhat local smart contract environment.

## 2026-09-15 — Foundation

### Added
- Complete project specifications and governance documents.
