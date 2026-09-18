# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

- **Previous Phase:** PHASE 5 — Certificate Generation + QR & PHASE 6 — Smart Contract (Completed & Verified)
- **Completed Phase:** PHASE 7 — Application ↔ Blockchain Integration (Completed & Verified)
- **Current Phase:** PHASE 8 — Public Verification & QR Scanner (Ready to begin)
- **Task Status:** Application ↔ Blockchain Integration complete end-to-end: Smart contract edge-case unit tests (11/11 passing), read-only backend JSON-RPC service (`blockchainService.js`), secure non-custodial browser signing with MetaMask (`web3Service.js`), atomic transactional sync endpoint (`POST /api/certificates/:certificateId/record-blockchain-tx`) updating `certificates.status` & `certificate_requests.status` to `ISSUED` and inserting `blockchain_transactions`, audit logging (`CERTIFICATE_ISSUED_ON_CHAIN`), comprehensive 4-step interactive issuance modal in Registrar Portal, 108/108 server tests passing, and client build 0 errors.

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
3. **Testing Suite:** Total Server tests passing: 33 / 33. Smart contract tests: 4 / 4. Client build: passing.

### Phase 4 — Certificate Request Workflow
1. **Student Profile & Academic Record Protection (`Server/src/controllers/studentController.js` & `Server/src/routes/students.js`):**
   - `GET /api/students/me`: Returns complete academic profile with verified roll number, course, department, institution, CGPA, and grade snapshot.
   - `PUT /api/students/me`: Strictly enforces institutional data immutability, rejecting attempts to mutate CGPA, grade, graduation year, or roll number with `403 FORBIDDEN_ACADEMIC_MODIFICATION`.
2. **Certificate Request Lifecycle Engine (`Server/src/services/certificateRequestService.js`, `Server/src/controllers/certificateRequestController.js`, `Server/src/routes/certificateRequests.js`):**
   - `POST /api/certificate-requests`: Student submits request (Status: `PENDING_VERIFICATION`).
   - `GET /api/certificate-requests`: Role-aware queries (Student: own requests; Dept Officer: assigned department; Registrar: institution queue; Platform Admin: global).
   - `GET /api/certificate-requests/:id`: Access-controlled single request detail.
   - `POST /api/certificate-requests/:id/verify`: Department Officer verifies academic eligibility (`PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED`).
   - `POST /api/certificate-requests/:id/reject`: Officer or Registrar rejects request with mandatory reason (`REJECTED`).
   - `POST /api/certificate-requests/:id/approve`: Registrar approves verified request (`DEPARTMENT_VERIFIED` / `PENDING_APPROVAL` → `APPROVED`).
   - Audit logging for every state transition to `audit_logs`.
3. **Frontend Workspaces & UI Refinement (`Client/src/`):**
   - Implemented dedicated split-screen login page, responsive header, collapsible sidebar, and full-featured portals for Student, Department Officer, and Registrar.
   - Built dedicated views: `PublicVerificationView.jsx` and `PdfInspectorView.jsx`.

### Phase 5 — Certificate Generation + QR
1. **Standardized Certificate PDF Engine (`Server/src/services/certificatePdfService.js`):**
   - Implemented A4 landscape diploma generator (`841.89 x 595.28` pt) using `pdf-lib`.
   - Applied classical academic diploma typography with serif headings, Latin subheadings, university seals, recipient details, and gold decorative borders.
   - Embedded high-contrast QR code pointing to public verification URL (`${clientUrl}/verify/${certificateId}`) generated with `qrcode`.
   - Ensured clean object streams for maximum PDF viewer compatibility.
2. **Sequential Certificate ID & Storage Architecture (`Server/src/repositories/certificateRepository.js` & `Server/src/services/certificateService.js`):**
   - Added regex-guarded sequential ID allocation (`CERT-YYYY-000001`) with automatic fallback and rollback safety.
   - Local PDF file storage at `Server/storage/certificates/<certificate_id>.pdf`.
   - Exact byte SHA-256 cryptographic hashing (`crypto.createHash('sha256')`).
   - Atomic database transaction wrapping certificate insertion, request status linking, and audit logging (`CERTIFICATE_GENERATED`).
3. **Certificate Endpoints & Download Streams (`Server/src/routes/certificates.js`, `Server/src/routes/certificateRequests.js`, `Server/src/controllers/certificateController.js`):**
   - `POST /api/certificate-requests/:requestId/generate`: Generates PDF and persists metadata for `APPROVED` requests.
   - `GET /api/certificates/my`: Scoped certificate listing for authenticated students.
   - `GET /api/certificates/:certificateId`: Role-scoped metadata retrieval by UUID or Certificate ID.
   - `GET /api/certificates/:certificateId/download`: Secure binary stream with `application/pdf` and `Content-Disposition: inline; filename="<certificateId>.pdf"`.
4. **Follow-Up Enhancements (Routing, RBAC Workspaces, Student Provisioning, DB Reset):**
   - **Real URL Routing & RBAC Route Guards:** Integrated `react-router-dom` with real browser URLs (`/login`, `/verify`, `/pdf-inspector`, `/student/*`, `/department/*`, `/registrar/*`, `/admin/*`) with full direct refresh and browser back/forward history support; role protection enforced by `<ProtectedRoute allowedRoles={...}>`.
   - **Institution-Controlled Student Provisioning:** Built `POST /api/students` and `GET /api/students` allowing Institution Admins/Registrars to enroll students within their institution boundary with transactional profile creation and audit logs.
   - **Platform Admin Workspace:** Built global platform admin views (`PlatformAdminPortal.jsx`) for Institution Management, Global User Directory & RBAC, and System Telemetry/Audit metrics.
   - **Development Database Reset:** Added `npm run db:reset` script (`Server/src/scripts/resetDb.js`) for deterministic, clean baseline database re-seeding with standard baseline accounts (password: `Password@123`).
   - **Data Snapshot Completeness & Case Normalization:** Ensured admission/graduation cohorts are joined in all request queries and snapshots; SHA-256 hashes normalized to lowercase hex strings.
5. **Testing Suite:**
   - Total backend tests passing: 97 / 97 across all 6 integration test suites.
   - Total smart contract tests: 4 / 4 passing.
   - Client production build: passing (0 errors).
6. **Manual Testing Bug Fixes (Registrar Registry & PDF Inspector):**
   - Fixed blank student Name and Roll Number in Registrar Student Registry by normalizing serialization to dual camelCase and snake_case in `studentController.js` and supporting fallback property access in `RegistrarPortal.jsx` and `PlatformAdminPortal.jsx`.
   - Fixed Student Cohort defaulting to fallback 2022–2026 by referencing `admissionYear`/`admission_year` and `graduationYear`/`graduation_year`.
   - Added live file upload / drag-and-drop input to `PdfInspectorView.jsx` and implemented real cryptographic PDF inspection backend endpoint `POST /api/certificates/inspect` with raw SHA-256 byte extraction, text parsing, and ledger comparison.

### Phase 6 — Smart Contract Foundation
1. **`CertiChain.sol` Solidity Implementation:**
   - Implemented OpenZeppelin 5.x `AccessControl`-based smart contract with `DEFAULT_ADMIN_ROLE` and `ISSUER_ROLE`.
   - Core state tracking: `Certificate` struct (`certHash`, `issuer`, `issueTimestamp`, `isRevoked`, `revokeTimestamp`, `recipientName`, `courseName`, `institutionName`).
   - Mappings: `certificates` (`string certId => Certificate`), `certificateExists` (`string certId => bool`).
   - State modifiers and functions: `issueCertificate`, `revokeCertificate`, `getCertificate`, `isCertificateValid`.
   - Custom Solidity error definitions: `CertificateAlreadyExists`, `CertificateNotFound`, `CertificateAlreadyRevoked`, `InvalidCertificateHash`, `EmptyCertificateId`.
2. **Comprehensive Unit Test Suite (`Blockchain/test/CertiChain.test.js`):**
   - 11 unit tests covering deployment, issuance, revocation, and negative edge cases (duplicate ID, empty ID, zero bytes32 hash, unauthorized revocation, deauthorized issuer, and validity checks).

### Phase 7 — Application ↔ Blockchain Integration
1. **Read-Only Backend Blockchain Verification Engine (`Server/src/services/blockchainService.js`):**
   - Connected `ethers.JsonRpcProvider` to local Hardhat node (`http://127.0.0.1:8545`, Chain ID `31337`).
   - Implemented `getOnChainCertificate(certificateId)` and `verifyOnChainCertificate(certificateId, expectedPdfHash)`.
   - Strictly non-custodial: Backend does not hold or require private keys.
2. **Atomic On-Chain Transaction Recording Endpoint (`POST /api/certificates/:certificateId/record-blockchain-tx`):**
   - Implemented in `certificateService.js` & `certificateController.js`, protected with `authorize(['INSTITUTION_ADMIN', 'PLATFORM_ADMIN'])`.
   - Pre-validates certificate status (`APPROVED` or existing `ISSUED` state with unrecorded tx), hash formatting (`0x...`), and duplicate transaction prevention.
   - Queries deployed contract via JSON-RPC to independently verify on-chain existence and match PDF SHA-256 with stored `certHash`.
   - Executes atomic SQL transaction: inserts record into `blockchain_transactions`, transitions `certificates.status` and `certificate_requests.status` to `ISSUED`, and records audit log `CERTIFICATE_ISSUED_ON_CHAIN`.
3. **Frontend Web3 Integration & Registrar Issuance Flow (`Client/src/`):**
   - `Client/src/services/web3Service.js`: Browser wallet provider wrapping `window.ethereum` for MetaMask wallet connection, automated network switching (`chainId: 31337`), and signing contract transaction `issueCertificate(certId, bytes32Hash, recipientName, courseName, institutionName)`.
   - `Client/src/components/Header.jsx`: Administrative wallet connection button with connected address preview and network status indicator (`Hardhat 31337`).
   - `Client/src/components/RegistrarPortal.jsx`: Added "Register on Blockchain" action in the approved certificates tab, with interactive `BlockchainIssuanceModal` presenting 4-stage real-time lifecycle tracking (Pre-Flight Checks → MetaMask Signature → Blockchain Confirmation → Backend Synchronization) and displaying the "Blockchain Registered" badge with tx hash.
4. **Testing & Verification:**
   - Smart Contract tests: 11 / 11 passing (`Blockchain/test/CertiChain.test.js`).
   - Server integration tests: 118 / 118 passing across all integration test suites (`Server/test/`).
   - Hardhat smart-contract tests: 11 / 11 passing (`Blockchain/test/CertiChain.test.js`).
   - Client production build: passing with 0 compilation errors (`npm run build`).

### Student Request Lifecycle Enforcement & Scalable History UI (Follow-up)
1. **Strict Single Active Request Business Rules (`Server/src/services/certificateRequestService.js`):**
   - A student can have only ONE active (non-rejected) certificate request in progress.
   - Any attempt to submit a duplicate request while a prior request is in `PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`, `APPROVED`, or `ISSUED` is blocked with HTTP `409 Conflict` and deterministic error codes (`EXISTING_REQUEST_PENDING_VERIFICATION`, `EXISTING_REQUEST_DEPARTMENT_VERIFIED`, `EXISTING_REQUEST_APPROVED`, `CERTIFICATE_ALREADY_ISSUED`).
   - When a request is `REJECTED`, the student is permitted to submit a brand new request; previous rejected requests remain immutable in the student's history.
   - Degree program and department are derived strictly and server-side from the authenticated user's authoritative `student_profiles` record.
2. **Scalable Student Portal UI (`Client/src/components/StudentPortal.jsx`):**
   - Replaced infinite vertical card list with a compact, structured **Request History Table** (Columns: Request ID, Submitted On, Academic Program, Current Status, Last Updated, Actions).
   - Added client-side search across Request ID, program name, and reason.
   - Added status filter pills with dynamic count badges (`All`, `Pending Dept`, `Dept Verified`, `Approved`, `Issued on Blockchain`, `Rejected`).
   - Added 10-item pagination with Prev/Next navigation and page counter.
   - Implemented interactive Request Detail Drawer/Modal showing complete 5-stage lifecycle timeline with local timestamps.
   - Request modal dynamically detects active request status and prevents re-submission from the UI.
3. **Repository Join & Authoritative Milestone Resolution (Regression Fix):**
   - Resolved relational mapping issue in `certificateRequestRepository.js` where `cr.certificate_id` was matched before on-chain issuance; updated all join clauses to `LEFT JOIN certificates c ON (cr.certificate_id = c.id OR c.request_id = cr.id)`.
   - Guaranteed exposure of authoritative `issued_certificate_id`, `certificate_generated_at` (`c.created_at`), `certificate_issued_at` (`c.issued_at`), `certificate_hash`, `transaction_hash`, and `block_number`.
   - Updated `RegistrarPortal.jsx` and `StudentPortal.jsx` to render Stage 4 as completed when `status === 'ISSUED'` or `certificate_generated_at` is populated, restoring the official Certificate PDF download action for both Registrar and Student.
   - Added 5 regression tests in `blockchainIssuance.test.js` validating milestone extraction and RBAC PDF download invariants (Student/Registrar download rules). Total Server tests passing: 123 / 123.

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
- Do NOT rewrite certificate generation or PDF templating logic.
- Do NOT store or require private keys on the backend.

## Next Phase & Task

- **Next Phase:** PHASE 8 — Public Verification & QR Scanner
- **Next Task:** Public verification page connecting directly to read-only blockchain verification and PDF Inspector validation.
