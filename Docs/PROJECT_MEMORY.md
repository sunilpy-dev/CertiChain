# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Multi-tenant blockchain-based academic credential issuance, integrity verification, and lifecycle management platform.  
**Primary certificate:** Bachelor of Engineering / Bachelor of Technology Degree Certificate.  
**Architecture:** Zero-trust hybrid architecture combining PostgreSQL relational state, local cryptographic PDF generation with SHA-256 binary digests, and immutable Ethereum-compatible smart contract proofs.

---

## Current Status

- **Completed Phases:** PHASE 0 through PHASE 10 + STEP 1, STEP 2, STEP 3, STEP 4, STEP 4 STABILIZATION, STEP 4 HARDENING (Completed & Verified)
- **Current Baseline:** Step 4 Hardening — Certificate Re-Issuance Eligibility, Correction Action Gating & Registrar Signature
- **Verification Status:**
  - **Backend Automated Test Suite:** All test suites passing (0 failures).
  - **Smart Contract Test Suite:** **4 / 4 Hardhat tests passing (0 failures)**.
  - **Frontend Production Build:** Vite build passing with **0 errors**.
  - **Check Ready:** All components, tests, and user experience flows verified end-to-end.

---

## Completed Work & Phase Architecture

### Phase 0 — Foundation
- Established and locked all 18 specifications, PRD, RBAC, Blockchain, Security, and Architecture rules.

### Phase 1 — Project Setup
- Initialized React 19 + Vite + Tailwind CSS v4 in `Client/`.
- Initialized Node.js + Express backend foundation in `Server/`.
- Initialized Hardhat local workspace with `CertiChain.sol` (Solidity 0.8.28 + OpenZeppelin 5.x) in `Blockchain/`.
- Configured root `.gitignore` and `.env.example` templates.

### Phase 2 — Database + Backend Foundation
- Initialized active PostgreSQL database (`certichain`) with relational tables (`institutions`, `departments`, `users`, `student_profiles`, `certificates`, `certificate_requests`, `blockchain_transactions`, `audit_logs`).
- Implemented backend database repository models (`Server/src/repositories/`) using parameterized SQL queries with `pg`.
- Populated safe academic seed data (`Database/seed.sql`).

### Phase 3 — Authentication + RBAC Foundation
1. **Authentication Service (`Server/src/services/authService.js`):**
   - Password hashing and verification using `bcryptjs` (salt rounds: 10).
   - JWT generation & verification using `jsonwebtoken` with structured claims (`id`, `email`, `role`, `institutionId`, `departmentId`).
   - Secure registration logic restricting public self-registration to `STUDENT` accounts only and blocking arbitrary privilege escalation.
   - Secure login logic with generic error messages preventing user enumeration.
   - Safe profile extraction (`getMe`) ensuring `password_hash` is never exposed.
2. **Authentication & RBAC Middleware (`Server/src/middleware/auth.js`):**
   - `authenticate`: Extracts Bearer token, verifies signature & expiration, and verifies user is active in PostgreSQL.
   - `authorize(allowedRoles)`: Enforces role permissions across `PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, and `STUDENT`.
   - `requireInstitutionScope`: Enforces institutional boundary isolation, preventing cross-institution data access.
   - `requireDepartmentScope`: Enforces departmental boundary isolation, isolating Department Officers to assigned departments.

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

### Phase 5 — Certificate Generation + QR
1. **Standardized Certificate PDF Engine (`Server/src/services/certificatePdfService.js`):**
   - Implemented A4 landscape diploma generator (`841.89 x 595.28` pt) using `pdf-lib`.
   - Applied classical academic diploma typography with serif headings, university seals, recipient details, and gold decorative borders.
   - Embedded high-contrast QR code pointing to public verification URL (`${clientUrl}/verify/${certificateId}`) generated with `qrcode`.
2. **Sequential Certificate ID & Storage Architecture (`Server/src/repositories/certificateRepository.js` & `Server/src/services/certificateService.js`):**
   - Added sequential ID allocation (`CERT-YYYY-NNNNNN`) with automatic fallback and rollback safety.
   - Local PDF file storage at `Server/storage/certificates/<certificate_id>.pdf`.
   - Exact byte SHA-256 cryptographic hashing (`crypto.createHash('sha256')`).
   - Atomic database transaction wrapping certificate insertion, request status linking, and audit logging (`CERTIFICATE_GENERATED`).
3. **Certificate Endpoints & Download Streams (`Server/src/routes/certificates.js`, `Server/src/routes/certificateRequests.js`, `Server/src/controllers/certificateController.js`):**
   - `POST /api/certificate-requests/:requestId/generate`: Generates PDF and persists metadata for `APPROVED` requests.
   - `GET /api/certificates/my`: Scoped certificate listing for authenticated students.
   - `GET /api/certificates/:certificateId`: Role-scoped metadata retrieval by UUID or Certificate ID.
   - `GET /api/certificates/:certificateId/download`: Secure binary stream with `application/pdf` and `Content-Disposition: inline; filename="<certificateId>.pdf"`.

### Phase 6 — Smart Contract (`CertiChain.sol`)
1. **Contract Architecture (`Blockchain/contracts/CertiChain.sol`):**
   - Standard OpenZeppelin `Ownable` contract deployed on local Hardhat Ethereum node.
   - Primary mapping `certificates[certificateId] => CertificateRecord`.
   - `CertificateRecord` struct: `certificateId`, `certificateHash` (bytes32), `issuerWallet`, `issuedAt`, `revokedAt`, `status` (`NOT_FOUND`, `ISSUED`, `REVOKED`).
   - `onlyAuthorizedIssuer` modifier permitting contract owner or addresses in `authorizedIssuers[msg.sender]`.
   - Methods: `issueCertificate(certificateId, certificateHash)`, `revokeCertificate(certificateId)`, `getCertificate(certificateId)`, `isCertificateValid(certificateId, expectedHash)`.
   - Emits indexed events: `CertificateIssued`, `CertificateRevoked`, `IssuerAuthorized`, `IssuerRevoked`.

### Phase 7 — Blockchain Issuance & Gating
1. **MetaMask & Web3 Integration (`Client/src/services/web3Service.js` & `Server/src/services/blockchainService.js`):**
   - Registrar connects browser MetaMask wallet and executes `CertiChain.issueCertificate(certificateId, certificateHash)`.
   - On transaction confirmation, frontend submits transaction hash to `POST /api/certificates/:certificateId/record-blockchain-tx`.
   - Backend queries blockchain node via JSON-RPC, validates receipt status (`status === 1`), extracts block height and timestamp, confirms `issuerWallet` from on-chain event, and atomically transitions DB record (`APPROVED` → `ISSUED`).

### Phase 8 — Public Certificate Verification
1. **Zero-Trust Public Verification (`Server/src/controllers/certificateController.js` & `Client/src/components/PublicVerificationView.jsx`):**
   - Unauthenticated endpoint `GET /api/certificates/public/verify/:certificateId`.
   - Compares PostgreSQL canonical certificate hash against on-chain smart contract record via JSON-RPC.
   - Accurately classifies and reports verification status:
     - `VALID`: On-chain record matches PostgreSQL record and is active.
     - `INTEGRITY_MISMATCH`: On-chain hash does not match stored document hash.
     - `REVOKED`: Certificate was formally revoked on-chain.
     - `NOT_FOUND`: Certificate identifier does not exist in registry.
     - `BLOCKCHAIN_UNAVAILABLE`: Graceful degradation when blockchain RPC node is unreachable.
   - Response sanitization strictly filters out sensitive internal IDs and personal data.

### Phase 9 — PDF Integrity Verification & Forensic Stream Analysis
1. **Cryptographic Binary Inspection (`Server/src/services/certificateService.js` & `Client/src/components/PdfInspectorView.jsx`):**
   - `POST /api/certificates/inspect` endpoint receives raw uploaded PDF file bytes via memory storage.
   - Computes deterministic SHA-256 over exact binary stream (`crypto.createHash('sha256')`).
   - Resolves canonical record from PostgreSQL and verifies on-chain ledger proof.
   - Decompresses Flate content streams (`zlib.inflateSync` / `zlib.inflateRawSync`) tolerating damaged XRef tables.
   - Decodes scoped font `/ToUnicode` CMaps (`beginbfchar`/`beginbfrange`) to map custom glyphs without corrupting ASCII spaces.
   - Reconstructs text coordinates (`Tm`, `Td`, `T*`, `Tj`, `TJ`) and accurately extracts fields: Graduate Name, Roll Number, CGPA, Cohort, Graduation Year, and Issue Date.
   - Renders side-by-side comparison matrix with field status indicators (`MATCH`, `MISMATCH`, `NOT_EXTRACTED`).

---

### Phase 10 / Phase 10.0.2 — Multi-Tenant RBAC, Institutional Identity & Issuer Wallet Safety

#### 1. Database Schema & Multi-Tenant Scoping
- **Schema Modification (`Database/schema.sql`):** Added `email_domain VARCHAR(100)` to the `institutions` table.
- **Relational Invariants:**
  - `institutions`: `id` (UUID PK), `name`, `code` (UNIQUE), `email_domain`, `wallet_address` (UNIQUE EVM address), `address`.
  - `departments`: `id` (UUID PK), `institution_id` (FK), `name`, `code`, `CONSTRAINT uq_institution_dept_code UNIQUE (institution_id, code)`.
  - `users`: `id` (UUID PK), `institution_id` (FK), `department_id` (FK), `role`, `full_name`, `email` (UNIQUE), `password_hash`, `is_active`.
  - `student_profiles`: `id` (UUID PK), `user_id` (UNIQUE FK), `institution_id` (FK), `department_id` (FK), `roll_number`, `course`, `admission_year`, `graduation_year`, `cgpa`, `grade`, `CONSTRAINT uq_institution_roll_number UNIQUE (institution_id, roll_number)`.

#### 2. Multi-Tenant Authorization & Scope Hierarchy

| Role | Scope | Student Enrollment | Department Scope | Authority Management | Issuer Wallet Enforcement |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PLATFORM_ADMIN`** | Global (All Tenants) | Any institution / Any department | All departments across institutions | Onboard Institutions, Rotate Wallets, Create Departments, Provision Registrars & Officers | Manages & Rotates Wallets |
| **`INSTITUTION_ADMIN` (Registrar)** | Institution-wide | Any department in own institution | All departments in institution | View institution user directory | Must issue on-chain using matching `institution.wallet_address` |
| **`DEPARTMENT_OFFICER`** | Department-scoped | **Strictly locked to assigned department** | Assigned department only | No authority provisioning | None |
| **`STUDENT`** | Self Profile | Forbidden (`403 FORBIDDEN`) | N/A | Forbidden | None |

#### 3. Institutional Email Architecture

- **Canonical Base Domain:** Configured per institution on `institutions.email_domain` (e.g. `nit.local`). Normalizes leading `@` and whitespace on creation/update.
- **Authority Email Architecture:**
  - Registrar / Institution Admin: `username@<institution.email_domain>` (e.g., `registrar@nit.local`).
  - Department Officer: `username@<institution.email_domain>` (e.g., `officer.cse@nit.local`).
  - `POST /api/admin/users` validates and enforces that authority accounts belong to `@<institution.email_domain>`.
  - Provisioning of `PLATFORM_ADMIN` via user provisioning endpoint is explicitly disallowed (`VALIDATION_ERROR`).
- **Student Email Architecture (Derived Subdomain):**
  - Base domain: `<institution.email_domain>` (e.g. `nit.local`).
  - Derived student subdomain: `student.<institution.email_domain>` (e.g. `student.nit.local`).
  - Student email format: `username@student.<institution.email_domain>` (e.g., `aarav.kumar@student.nit.local`, `sunil@student.nit.local`).
  - Backend authoritative enforcement: `studentController.provisionStudent` and `authService.register` dynamically derive `student.${inst.email_domain}` and reject emails not matching `@student.<domain>` (`400 INVALID_EMAIL_DOMAIN`).
  - Frontend UX: In Registrar and Department Officer student provisioning forms, the user enters only the username in the local-part field while the static badge displays `@student.<domain>`.

#### 4. Institutional Issuer-Wallet Lifecycle & Pre-Issuance Safety
- **EVM Address Validation & Checksumming:** Validated using `ethers.isAddress` and checksummed with `ethers.getAddress` in `adminController.js`.
- **Wallet Rotation & Immutable Audit Logging:** Updating an institution's wallet via `PUT /api/admin/institutions/:id` creates an `ISSUER_WALLET_ROTATED` audit log recording `previous_wallet`, `new_wallet`, actor, and timestamp.
- **Missing-Wallet Issuance Protection:** `certificateService.recordBlockchainTransaction` checks `institution_wallet` on the certificate's parent institution and rejects with `400 MISSING_INSTITUTION_WALLET` if unconfigured.
- **Pre-Issuance MetaMask Safety Gating (`RegistrarPortal.jsx`):**
  - When Registrar clicks "Register on Blockchain", frontend inspects `institutionWalletAddress` from `/api/auth/me`.
  - Retrieves current connected MetaMask account via `web3Service.getConnectedAccount()`.
  - If mismatched or not connected, displays a blocking `WalletMismatchModal` showing Authoritative Registered Wallet vs Connected MetaMask Wallet and halts the flow before initiating any gas-incurring transaction.

#### 5. Academic Data Integrity & Responsive Form UX
- **Department-Specific Roll Number Validation:** Backend verifies that the enrolled student's roll number contains the target department's code (e.g. `2022-CSE-043` for `CSE`, rejecting `2022-ECE-043`).
- **Academic Timeline Validation:** Both frontend forms and backend `studentController.js` enforce that `graduationYear >= admissionYear` (rejecting invalid timelines with `400 VALIDATION_ERROR`).
- **Form Layout & Alignment:** Academic metrics grid in Student Provisioning modals (**Admission Year**, **Graduation Year**, **CGPA**, **Grade / Division**) uses uniform label heights and padding for consistent horizontal alignment across desktop, tablet, and mobile views (`sm:grid-cols-2 lg:grid-cols-4`).
- **Password Visibility:** Consistent `Eye` / `EyeOff` password toggle controls across all provisioning modals.
- **Dual Table/Card Responsive Layout:** Platform Admin, Registrar, and Department Officer workspaces implement dual desktop `<table>` and mobile `<div className="md:hidden">` card views.

---

## Locked Architectural Decisions

| ID | Decision |
|---|---|
| DEC-001 | PostgreSQL is the application database. |
| DEC-002 | Hardhat local Ethereum-compatible network is the MVP blockchain. |
| DEC-003 | MetaMask is used by the authorized institution issuer. |
| DEC-004 | ethers.js is used for blockchain interaction. |
| DEC-005 | Solidity + OpenZeppelin are used for the smart contract (`CertiChain.sol`). |
| DEC-006 | Final certificate PDFs are stored on the local filesystem for MVP. |
| DEC-007 | SHA-256 is used as the certificate PDF integrity fingerprint. |
| DEC-008 | PDF files are never stored on-chain. |
| DEC-009 | QR contains a verification URL/Certificate ID. |
| DEC-010 | Public verification does not require login. |
| DEC-011 | PDF verification uses SHA-256 byte digest plus forensic content stream text extraction. |
| DEC-012 | OCR is not used. |
| DEC-013 | JPG/PNG certificate verification is not used. |
| DEC-014 | MVP primary certificate is B.E. / B.Tech Degree Certificate. |
| DEC-015 | Registrar/Institution Admin is the authorized certificate issuer. |
| DEC-016 | Department Officer verifies academic eligibility but cannot issue or revoke. |
| DEC-017 | Student cannot issue or revoke certificates. |
| DEC-018 | Issued certificates cannot be silently edited. |
| DEC-019 | Reissue/correction workflow is outside MVP. |
| DEC-020 | No paid cloud/API dependency is required for MVP. |
| DEC-021 | Institutions have a base `email_domain`; Student emails are derived as `@student.<email_domain>`; Authority emails use `@<email_domain>`. |
| DEC-022 | Institutional issuer wallet is stored on `institutions.wallet_address` (checksummed) and enforced both in pre-issuance MetaMask checks and backend transaction recording. |
| DEC-023 | Certificate Revocation is executed on-chain via smart contract `revokeCertificate()` by authorized Registrar wallet, validated independently on-chain by backend `verifyCertificateRevocation()`, captures mandatory off-chain reason (min 10 chars), updates status to `REVOKED`, and creates immutable audit log while preserving public verification traceability. |
| DEC-024 | Blockchain timestamps (`issued_at`, `revoked_at`, `confirmed_at`) are strictly dynamic and authoritative. Zero/null Solidity timestamp values are rendered as `null` or "Pending confirmation", eliminating fake 12:00 AM / 1970-01-01 fallbacks. Document calendar issue date (`issue_date`) is strictly decoupled from blockchain ledger confirmation timestamps. |
| DEC-025 | Institutional wallet verification operates across 6 explicit conceptual states: `NOT_CONFIGURED`, `WALLET_CONNECTED`, `WALLET_MISMATCH`, `VERIFIED`, `VERIFICATION_UNAVAILABLE`, `NETWORK_MISMATCH`. Stored registry configuration is explicitly distinguished from live on-chain/MetaMask verification. |
| DEC-026 | Department Officer verification timestamps (`verified_at`) are authoritative, generated by the backend server clock upon successful eligibility verification (`POST /api/certificate-requests/:id/verify`), and displayed distinctly from submission time (`created_at`) across desktop tables, mobile candidate cards, and candidate evaluation modals without static/fake fallbacks. |
| DEC-027 | Student Academic Correction workflow operates across a dedicated 3-stage lifecycle (`PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED` → `APPROVED` / `REJECTED`). Registrar approval atomically updates `student_profiles` and `users.full_name` in a single database transaction with Before/After audit logging. Certificate request eligibility is gated: submissions are blocked if a correction is in-progress (`409 CORRECTION_IN_PROGRESS`) or if a certificate was revoked without an approved post-revocation correction (`403 REVOKED_CERTIFICATE_CORRECTION_REQUIRED`). |
| DEC-028 | Primary navigation separation and mutual exclusion consistency (Step 4 Stabilization): For all non-platform-admin roles (`STUDENT`, `DEPARTMENT_OFFICER`, `INSTITUTION_ADMIN`), Certificate Requests and Academic Corrections exist as separate primary modules in sidebar and workspace. Statuses (`Approved`, `Issued`, `Revoked`, `Pending Dept`, `Rejected`, `Verified`) exist strictly as internal status filter pills/dropdowns with URL query parameter synchronization (`?status=...`). Submissions are mutually exclusive: active certificate requests block correction creation (`409 ACTIVE_CERTIFICATE_REQUEST_EXISTS`), active corrections block certificate requests (`409 CORRECTION_IN_PROGRESS`), while terminal states (`REJECTED`) permit resubmission. |
| DEC-029 | Certificate Re-Issuance Eligibility, Action Gating & Registrar Signature (Step 4 Hardening): (1) Re-Issuance Eligibility Business Rules: Case A (Never Issued) allows request; Case B (Currently Active/Issued) blocks new request (`409 CERTIFICATE_ALREADY_ISSUED`) and disables UI button unless revoked or a subsequent approved correction exists; Case C (Revoked) requires post-revocation approved correction (`403 REVOKED_CERTIFICATE_CORRECTION_REQUIRED`) to unlock a re-issuance request, which is disabled again once replacement is issued; Case D (Approved Correction After Issuance) unlocks a new certificate request (`approved_at > issued_at`), which is disabled again once re-issued. (2) Action Gating: Active certificate requests (`PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`, `PENDING_APPROVAL`, `APPROVED`, `ISSUING`) visibly and authoritatively block academic correction submissions (`409 ACTIVE_CERTIFICATE_REQUEST_EXISTS`); active corrections (`PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`) visibly and authoritatively block certificate requests (`409 CORRECTION_IN_PROGRESS`). Only 1 active correction allowed at a time (`409 ACTIVE_CORRECTION_EXISTS`). (3) Authorized Registrar script signature (`Dr. Rajesh K. Verma`) is embedded in PDF generation above the signature line prior to cryptographic SHA-256 byte hashing and blockchain issuance. |
| DEC-030 | MetaMask Issuer Verification & Revocation Modal Lifecycle Stabilization: (1) Modal Priority & Mutual Exclusivity: When issuer-wallet verification detects that the connected MetaMask account does not match the registered institutional issuer address during revocation (or issuance), the revocation flow is immediately stopped, the "Revoke Academic Credential" modal is closed, revocation state is reset, and ONLY the "Issuer Wallet Mismatch Detected" modal is shown as the blocking modal. Generic "Action Failed" toast is suppressed for expected wallet mismatches. (2) Mismatch Cleanup: Closing or dismissing the mismatch modal clears all temporary verification/revocation state cleanly without leaving stale state. (3) Safe Address Normalization & Extraction: Exported `safeNormalizeAddress` and `extractAddressString` in `web3Service.js` to eliminate runtime type mismatches when reading wallet connection results (`connectWallet()` returning an object `{ provider, signer, address, chainId }` vs string) and prevent `acc.toLowerCase is not a function`. (4) Retry Verification: Re-reads connected MetaMask account safely; if mismatched, remains in mismatch modal with updated display and no exception; if matched, closes mismatch modal, verifies address, and restores clean revocation confirmation flow without auto-submitting transactions. |
| DEC-031 | Final Academic Consistency & Correction UX Hardening: (1) Authoritative Academic Timeline & Cohort Derivation: For 4-year Bachelor of Engineering programs, academic cohort/timeline is derived strictly from `graduation_year` (`cohort_start_year = graduation_year - 4`, `cohort = ${cohort_start_year} – ${graduation_year}`). On correction approval, `admission_year = graduation_year - 4` is atomically updated and persisted in `student_profiles` and recorded in audit log snapshots. (2) Authoritative Certificate Generation Snapshot: All certificate PDF generation and snapshot attributes are sourced directly from authoritative `student_profiles` & `users` tables, ensuring stale request payloads never contaminate degree certificates. (3) Immutable Historical Certificate Snapshot: Approving an academic correction never rewrites historical certificate PDFs or SHA-256 digests; PDF Inspector and Public Verification continue validating historical certificates against their stored digest. (4) Replacement Certificate Issuance Gating: A replacement certificate cannot be confirmed/issued on-chain while another active `ISSUED` certificate exists for the same student (`409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`). The prior certificate must be revoked on-chain first. (5) Correction History UI & Button State Consistency: Displays Previous vs Corrected values, Derived Academic Timeline, and `"These corrected academic records will be used for the next certificate issuance."` notice upon approval across Student, Registrar, and Department Officer portals, with consistent tooltip and disabled states on desktop and mobile. |

---

## Locked Academic Correction Lifecycle

`PENDING_VERIFICATION → DEPARTMENT_VERIFIED → APPROVED` (or `REJECTED` by Department Officer / Registrar)

- **Student**: Submits academic correction with proposed fields and mandatory reason. Only 1 active correction allowed at a time.
- **Department Officer**: Reviews proposed changes against departmental grade sheets; verifies (`DEPARTMENT_VERIFIED`, recording `verified_at` and `verified_by`) or rejects (`REJECTED`, requiring reason).
- **Registrar (Institution Admin)**: Reviews verified correction with Before vs After comparison; approves (`APPROVED`, executing atomic update of `student_profiles` + `users.full_name` and writing `ACADEMIC_CORRECTION_APPROVED` + `STUDENT_ACADEMIC_RECORD_UPDATED` audit logs) or rejects (`REJECTED`).
- **Certificate Request Eligibility Gating**: Students cannot request a certificate while a correction is active (`PENDING_VERIFICATION` or `DEPARTMENT_VERIFIED`). Students with a `REVOKED` certificate must complete an approved academic correction before requesting a new certificate.

---

## Locked Certificate Lifecycle

`PENDING_VERIFICATION → DEPARTMENT_VERIFIED → PENDING_APPROVAL → APPROVED → ISSUING → ISSUED → REVOKED`

`REJECTED` can occur at applicable review stages (`verify` or `approve`).

---

## Locked Roles & Permissions

- **`PLATFORM_ADMIN`**: Global platform administrator. Manages institutions, academic departments, rotates issuer wallets, and provisions Registrars and Department Officers.
- **`INSTITUTION_ADMIN` (Registrar)**: Institutional administrator. Approves verified degree candidate requests, generates PDFs, executes blockchain issuance transactions using the registered institutional issuer wallet, executes blockchain revocation transactions with mandatory off-chain reason, approves verified academic corrections with atomic profile updates, and enrolls students across departments in their institution.
- **`DEPARTMENT_OFFICER`**: Departmental review officer. Evaluates and verifies academic candidate eligibility for student certificate requests and academic correction requests within their assigned department, and enrolls students into their assigned department roster. Cannot issue or revoke certificates.
- **`STUDENT`**: Degree candidate. Requests degree certificates, submits academic correction requests, views status, downloads issued PDF certificate, and views academic snapshot. Cannot issue or revoke certificates.
- **`PUBLIC_VERIFIER`**: Unauthenticated public verifier. Verifies certificate authenticity via QR code / Certificate ID or inspects uploaded PDF files for cryptographic integrity. Displays `REVOKED` verdict with timestamp and reason for revoked certificates.

---

## Work That Must NOT Be Repeated

- Do NOT modify or redeploy `Blockchain/contracts/CertiChain.sol`.
- Do NOT rewrite authentication endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
- Do NOT rewrite password verification or JWT signing logic.
- Do NOT weaken RBAC role and multi-tenant boundary checks.
- Do NOT rewrite certificate generation or PDF templating logic.
- Do NOT modify Phase 8 public verification or Phase 9 PDF forensic inspection logic.
- Do NOT change student email domain architecture away from derived `@student.<institution.email_domain>`.
- Do NOT modify Phase 10 revocation transaction verification or off-chain reason enforcement.
- Do NOT introduce fake/static timestamp fallbacks to `issue_date` for blockchain ledger confirmation fields.
- Do NOT bypass academic correction gating rules (`CORRECTION_IN_PROGRESS` or `REVOKED_CERTIFICATE_CORRECTION_REQUIRED`).
