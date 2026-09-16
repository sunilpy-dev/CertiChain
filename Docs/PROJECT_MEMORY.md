# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

- **Previous Phase:** PHASE 2 — Database + Backend Foundation (Completed, Tag v0.2.0)
- **Completed Phase:** PHASE 3 — Authentication + RBAC (Completed & Verified)
- **Current Phase:** PHASE 4 — Certificate Request Workflow (Ready to begin)
- **Task Status:** Complete backend Authentication & Role-Based Access Control layer implemented with bcryptjs password hashing, JWT token service, `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, active account verification, role authorization, and cross-tenant boundary isolation.

## Completed Work

### Phase 0 — Foundation
- Established and locked all 18 specifications, PRD, RBAC, Blockchain, Security, and Architecture rules.

### Phase 1 — Project Setup
- Initialized React 19 + Vite + Tailwind CSS v4 in `Client/`.
- Initialized Node.js + Express backend foundation in `Server/`.
- Initialized Hardhat local workspace with `CertiChain.sol` (Solidity 0.8.28 + OpenZeppelin 5.x) in `Blockchain/`.
- Configured root `.gitignore` and `.env.example` templates.

### Phase 2 — Database + Backend Foundation
- Initialized active PostgreSQL database (`certichain`) with 8 tables (`institutions`, `departments`, `users`, `student_profiles`, `certificates`, `certificate_requests`, `blockchain_transactions`, `audit_logs`).
- Implemented 8 backend database repository models (`Server/src/repositories/`) using parameterized SQL queries with `pg`.
- Populated safe dummy academic seed data (`Database/seed.sql`).

### Phase 3 — Authentication + RBAC
1. **Authentication Service (`Server/src/services/authService.js`):**
   - Password hashing and verification using `bcryptjs` (salt rounds: 10).
   - JWT generation & verification using `jsonwebtoken` with structured claims (`id`, `email`, `role`, `institutionId`, `departmentId`).
   - Secure registration logic restricting public self-registration to `STUDENT` accounts only and blocking arbitrary privilege escalation.
   - Secure login logic with constant-time/generic error messages preventing user enumeration.
   - Safe profile extraction (`getMe`) ensuring `password_hash` is never exposed.
2. **Authentication & RBAC Middleware (`Server/src/middleware/auth.js`):**
   - `authenticate`: Extracts Bearer token, verifies signature & expiration, and verifies user is active in PostgreSQL.
   - `authorize(allowedRoles)`: Enforces role permissions across `PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, and `STUDENT`.
   - `requireInstitutionScope`: Enforces institutional boundary isolation, preventing cross-institution data access.
   - `requireDepartmentScope`: Enforces departmental boundary isolation, isolating Department Officers to assigned departments.
3. **Authentication Endpoints (`Server/src/routes/auth.js` & `Server/src/controllers/authController.js`):**
   - `POST /api/auth/register` (201 Created on success, 400 Validation Error, 403 Forbidden for privileged roles, 409 Conflict on duplicate email).
   - `POST /api/auth/login` (200 OK with token and safe user payload, 401 on invalid credentials or inactive account).
   - `GET /api/auth/me` (200 OK with safe user profile).
4. **Testing Suite:**
   - `Server/test/auth.test.js`: 11 integration tests covering registration, login, token verification, and security controls.
   - `Server/test/rbac.test.js`: 10 integration tests covering all 4 roles and institutional/departmental boundary isolation.
   - Total Server tests passing: 33 / 33. Smart contract tests: 4 / 4. Client build: passing.

## Locked Architectural Decisions

| ID | Decision |
|---|---|
| DEC-001 | PostgreSQL is the application database. |
| DEC-002 | Hardhat local Ethereum-compatible network is the MVP blockchain. |
| DEC-003 | MetaMask is used by the authorized institution issuer. |
| DEC-004 | ethers.js is used for blockchain interaction. |
| DEC-005 | Solidity + OpenZeppelin are used for the smart contract. |
| DEC-006 | Final certificate PDFs are stored on the local filesystem for MVP. |
| DEC-007 | SHA-256 is used as the certificate PDF integrity fingerprint. |
| DEC-008 | PDF files are never stored on-chain. |
| DEC-009 | QR contains a verification URL/Certificate ID. |
| DEC-010 | Public verification does not require login. |
| DEC-011 | PDF verification uses SHA-256 plus standardized field comparison where supported. |
| DEC-012 | OCR is not used. |
| DEC-013 | JPG/PNG certificate verification is not used. |
| DEC-014 | MVP primary certificate is B.E. Degree Certificate. |
| DEC-015 | Registrar/Institution Admin is the authorized certificate issuer. |
| DEC-016 | Department Officer verifies eligibility but cannot issue/revoke. |
| DEC-017 | Student cannot issue/revoke certificates. |
| DEC-018 | Issued certificates cannot be silently edited. |
| DEC-019 | Reissue/correction workflow is outside MVP. |
| DEC-020 | No paid cloud/API dependency is required for MVP. |

## Locked Certificate Lifecycle

`PENDING_VERIFICATION → DEPARTMENT_VERIFIED → PENDING_APPROVAL → APPROVED → ISSUING → ISSUED → REVOKED`

`REJECTED` can occur at applicable review stages.

## Locked Roles

- PLATFORM_ADMIN
- INSTITUTION_ADMIN
- DEPARTMENT_OFFICER
- STUDENT
- PUBLIC_VERIFIER

## Work That Must NOT Be Repeated

- Do NOT re-implement authentication endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
- Do NOT rewrite password verification or JWT signing logic.
- Do NOT weaken RBAC role and multi-tenant boundary checks.

## Next Phase & Task

- **Next Phase:** PHASE 4 — Certificate Request Workflow
- **Next Task:** Implement student certificate request submission (`POST /api/certificate-requests`), list requests by role (`GET /api/certificate-requests`), department officer eligibility review (`POST /api/certificate-requests/:id/verify`), registrar approval/rejection (`POST /api/certificate-requests/:id/approve`), and status transitions.
