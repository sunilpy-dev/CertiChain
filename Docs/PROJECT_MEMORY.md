# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

- **Previous Phase:** PHASE 4 — Certificate Request Workflow (Completed & Verified)
- **Completed Phase:** PHASE 5 — Certificate Generation + QR (Completed & Verified)
- **Current Phase:** PHASE 6 — Blockchain Issuance (Ready to begin)
- **Task Status:** Standardized certificate generation pipeline implemented end-to-end: Sequential Certificate ID generator (`CERT-YYYY-NNNNNN`), high-resolution PDF rendering with `pdf-lib` + QR code (`qrcode`), deterministic SHA-256 binary digest calculation, local disk persistence (`Server/storage/certificates/`), DB metadata & snapshot persistence with transactional atomicity, secure download streaming endpoint (`GET /api/certificates/:id/download`), student list endpoint (`GET /api/certificates/my`), single certificate query (`GET /api/certificates/:id`), generation endpoint (`POST /api/certificate-requests/:requestId/generate`), audit logging (`CERTIFICATE_GENERATED`), full UI integration with Generate & Download buttons across Registrar and Student portals, and 34 integration tests (93 total server tests passing, 0 failing, 4/4 Hardhat contract tests passing, Client build 0 errors).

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

### Phase 9 — PDF Integrity Verification & Forensic Stream Analysis
1. **Cryptographic SHA-256 Byte Inspection (`Server/src/services/certificateService.js` & `Server/src/controllers/certificateController.js`):**
   - Implemented `POST /api/certificates/inspect` endpoint receiving raw uploaded PDF file bytes via `multer` (memory storage).
   - Computes deterministic SHA-256 over exact uploaded binary stream (`crypto.createHash('sha256')`).
   - Resolves canonical certificate record from PostgreSQL by document hash, certificate ID, or roll number.
   - Queries live `CertiChain` smart contract via `blockchainService.getOnChainCertificate()` to verify on-chain hash and status.
   - Accurately classifies verdicts: `VERIFIED`, `TAMPERED`, `REVOKED`, `UNREGISTERED`, or `BLOCKCHAIN_UNAVAILABLE`.
2. **Robust Content Stream Parser & Scoped CMap Decoder:**
   - Decompresses all raw Flate content streams (`zlib.inflateSync` / `zlib.inflateRawSync`) tolerating damaged XRef tables from hex/manual edits.
   - Parses font `/ToUnicode` CMaps strictly inside `beginbfchar ... endbfchar` and `beginbfrange ... endbfrange` blocks, properly mapping custom glyph codes (e.g. `\x00\x03` → `'9'`, `\x00\x01` → `'3'`, `\x00\x02` → `'7'`, `\x00\x04` → `'8'`) without corrupting standard ASCII character spaces.
   - Reconstructs text lines using precise coordinate extraction (`Tm`, `Td`, `TD`, `T*`, `Tf`, `Tj`, `TJ`), grouping tokens by Y-coordinate and sorting horizontally by X-coordinate.
   - Accurately extracts all student attributes without truncation or canonical fallbacks: Graduate Name (e.g., `Aarav Bhagat`), Roll Number (e.g., `2022-CSE-043`), CGPA (e.g., `8.69 CGPA`), Cohort (e.g., `2023 – 2027`), Graduation Year (`2027`), and Issue Date (`September 18, 2026`).
3. **Frontend Cryptographic Inspector & Responsive Layout (`Client/src/components/PdfInspectorView.jsx`):**
   - Side-by-side comparison table rendering uploaded PDF values, canonical values, and field statuses (`MATCH`, `MISMATCH`, `NOT_EXTRACTED`).
   - Blockchain Integrity Anchor Card displaying network, smart contract address, on-chain ledger status, issuer wallet, issuance transaction hash, and block height.
   - Responsive, full-width container layout adapting across mobile, tablet, and desktop screens.
4. **Testing Suite:**
   - 17 dedicated PDF Integrity tests in `Server/test/pdfIntegrity.test.js` (including real specimen `Certificate-2022-CSE-043.pdf` verification with frozen SHA-256 `c33fe34aa07b2388fbb41e9fd5ab3654c5268203cdb6573099959837952aa526`).
   - All 160 backend integration tests passing with 0 failures.
   - Client production build passing with 0 errors.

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

