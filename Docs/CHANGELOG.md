# CertiChain — Changelog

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
