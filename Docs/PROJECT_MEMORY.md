# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

- **Previous Phase:** PHASE 1 — Project Setup & Foundation (Completed)
- **Completed Phase:** PHASE 2 — Database + Backend Foundation (Completed)
- **Current Phase:** PHASE 3 — Authentication + RBAC (Ready to begin)
- **Task Status:** Database schema initialized in PostgreSQL, seed data populated, 8 repository models implemented with parameterized queries, health & integration tests 100% passing.

## Completed Work

### Phase 0 — Foundation
- Established and locked all 18 specifications, PRD, RBAC, Blockchain, Security, and Architecture rules.

### Phase 1 — Project Setup
- Initialized React 19 + Vite + Tailwind CSS v4 in `Client/`.
- Initialized Node.js + Express backend foundation in `Server/`.
- Initialized Hardhat local workspace with `CertiChain.sol` (Solidity 0.8.28 + OpenZeppelin 5.x) in `Blockchain/`.
- Configured root `.gitignore` and `.env.example` templates.

### Phase 2 — Database + Backend Foundation
1. **PostgreSQL Database Initialized:**
   - Applied `Database/schema.sql` creating 8 core relational tables (`institutions`, `departments`, `users`, `student_profiles`, `certificates`, `certificate_requests`, `blockchain_transactions`, `audit_logs`), ENUM types, UUID PKs, foreign-key relationships, and indexes.
   - Populated initial development seed data (`Database/seed.sql`) containing institution, 3 departments, and 4 role accounts with bcrypt password hashes.
   - Created database initialization script `Server/src/scripts/initDb.js` and verification utility `Server/src/scripts/verifyDb.js`.
2. **Backend Repository Layer (`Server/src/repositories/`):**
   - `institutionRepository`: CRUD and lookup by code/id.
   - `departmentRepository`: CRUD and lookup by institution/code.
   - `userRepository`: CRUD and lookup by email/institution.
   - `studentProfileRepository`: CRUD and student lookup by user_id/roll_number.
   - `certificateRequestRepository`: Request management and role-scoped query methods.
   - `certificateRepository`: Certificate metadata, snapshot storage, hash lookup, and status update.
   - `blockchainTransactionRepository`: On-chain transaction status tracking and confirmation storage.
   - `auditLogRepository`: System and user action audit logging.
3. **Verification & Tests:**
   - Automated test suite `Server/test/database.test.js` executed 8 comprehensive repository integration tests (all passed).
   - `/api/health` test updated and verified `database: "connected"` (passed).
   - Smart contract tests `Blockchain/test/CertiChain.test.js` verified (4/4 passed).
   - Frontend build `Client/` verified (`vite build` succeeded with zero errors).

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

- Do NOT re-create database tables or drop tables.
- Do NOT re-initialize repository models in `Server/src/repositories/`.
- Do NOT alter the database schema without documented requirement.

## Next Phase & Task

- **Next Phase:** PHASE 3 — Authentication + RBAC
- **Next Task:** Implement user registration/login endpoints, JWT token generation/validation service, password verification with bcrypt, and role authorization middlewares.
