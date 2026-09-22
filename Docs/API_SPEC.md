# CertiChain — API Specification

## 1. API Architecture & Principles

- **Base Path:** `/api`
- **Format:** JSON for standard request and response payloads; `multipart/form-data` for PDF document upload.
- **Authentication:** Bearer JWT in `Authorization` header (`Bearer <token>`).
- **Authorization:** Authoritative server-side RBAC and multi-tenant scoping (`institution_id`, `department_id`).
- **Error Standard:** Structured JSON responses with clear application codes and human-readable messages.
- **Security Invariant:** Sensitive fields (passwords, JWT secrets, server disk paths) are never exposed.

---

## 2. Authentication Endpoints

### POST `/api/auth/register`
- **Purpose:** Public self-registration (strictly restricted to `STUDENT` accounts).
- **Access:** Public.
- **Request Body:**
  ```json
  {
    "fullName": "Aarav Sharma",
    "email": "aarav.kumar@student.nit.local",
    "password": "Password123!"
  }
  ```
- **Validation:** Enforces password complexity (min 8 chars), email format matching institutional student domain `@student.<domain>`, and rejects privileged role escalation attempts with `403 FORBIDDEN`.
- **Response (201 Created):**
  ```json
  {
    "user": {
      "id": "f0000000-0000-0000-0000-000000000004",
      "fullName": "Aarav Sharma",
      "email": "aarav.kumar@student.nit.local",
      "role": "STUDENT",
      "institutionId": "a0000000-0000-0000-0000-000000000001"
    },
    "token": "eyJhbGciOi..."
  }
  ```

### POST `/api/auth/login`
- **Purpose:** Authenticate user and issue JWT.
- **Access:** Public.
- **Request Body:**
  ```json
  {
    "email": "registrar@nit.local",
    "password": "Password123!"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "user": {
      "id": "f0000000-0000-0000-0000-000000000002",
      "fullName": "Dr. Rajesh K. Verma",
      "email": "registrar@nit.local",
      "role": "INSTITUTION_ADMIN",
      "institutionId": "a0000000-0000-0000-0000-000000000001",
      "departmentId": null,
      "institutionName": "National Institute of Technology",
      "institutionEmailDomain": "nit.local",
      "institutionWalletAddress": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
    },
    "token": "eyJhbGciOi..."
  }
  ```

### GET `/api/auth/me`
- **Purpose:** Retrieve authenticated user profile with institutional metadata and wallet address.
- **Access:** Authenticated (`STUDENT`, `DEPARTMENT_OFFICER`, `INSTITUTION_ADMIN`, `PLATFORM_ADMIN`).

---

## 3. Student Profile & Enrollment Endpoints

### GET `/api/students/me`
- **Purpose:** Retrieve authenticated student's academic profile and records.
- **Access:** `STUDENT`.

### PUT `/api/students/me`
- **Purpose:** Update editable contact details.
- **Access:** `STUDENT`. Rejects attempts to modify academic metrics (roll number, CGPA, grade, graduation year) with `403 FORBIDDEN_ACADEMIC_MODIFICATION`.

### POST `/api/students`
- **Purpose:** Enroll/provision student record.
- **Access:** `INSTITUTION_ADMIN` (any department in institution), `DEPARTMENT_OFFICER` (assigned department only).
- **Validation:** Validates roll number department code consistency and ensures `graduationYear >= admissionYear`.

### GET `/api/students`
- **Purpose:** List student roster.
- **Access:** `INSTITUTION_ADMIN` (all departments in institution), `DEPARTMENT_OFFICER` (assigned department only).

---

## 4. Certificate Request Lifecycle Endpoints

### POST `/api/certificate-requests`
- **Purpose:** Student initiates degree certificate request.
- **Access:** `STUDENT`.
- **Request Body:**
  ```json
  {
    "requestReason": "Graduation degree certificate requirement"
  }
  ```
- **Gating Guards:**
  - `409 CORRECTION_IN_PROGRESS`: If active academic correction is pending or department-verified.
  - `409 CERTIFICATE_ALREADY_ISSUED`: If active `ISSUED` certificate exists and no newer approved correction exists.
  - `403 REVOKED_CERTIFICATE_CORRECTION_REQUIRED`: If prior certificate was revoked without an approved correction.
- **Response (201 Created):** Request created with initial status `PENDING_VERIFICATION`.

### GET `/api/certificate-requests`
- **Purpose:** List certificate requests.
- **Access:** Role-scoped (`STUDENT`: own requests; `DEPARTMENT_OFFICER`: assigned department; `INSTITUTION_ADMIN`: institution queue; `PLATFORM_ADMIN`: global queue).
- **Query Parameters:** `?status=PENDING_VERIFICATION|DEPARTMENT_VERIFIED|APPROVED|ISSUED|REJECTED`

### GET `/api/certificate-requests/:id`
- **Purpose:** Get specific request detail.
- **Access:** Scoped by role and tenant.

### POST `/api/certificate-requests/:id/verify`
- **Purpose:** Department Officer verifies candidate academic eligibility.
- **Access:** `DEPARTMENT_OFFICER`.
- **Lifecycle Transition:** `PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED` (records server-authoritative `verified_at` and `verified_by`).

### POST `/api/certificate-requests/:id/approve`
- **Purpose:** Registrar approves verified request.
- **Access:** `INSTITUTION_ADMIN`.
- **Lifecycle Transition:** `DEPARTMENT_VERIFIED` → `APPROVED`. Rejects unverified requests with `400`.

### POST `/api/certificate-requests/:id/reject`
- **Purpose:** Reject certificate request.
- **Access:** `DEPARTMENT_OFFICER` or `INSTITUTION_ADMIN`.
- **Request Body:** `{"reason": "CGPA requirement not met."}` (mandatory non-empty reason).
- **Lifecycle Transition:** Any review state → `REJECTED` (terminal).

---

## 5. Academic Correction Workflow Endpoints

### POST `/api/academic-corrections`
- **Purpose:** Student submits proposed academic profile correction.
- **Access:** `STUDENT`.
- **Request Body:**
  ```json
  {
    "proposedFullName": "Aarav Kumar",
    "proposedRollNumber": "2022-CSE-043",
    "proposedCourse": "B.E. Computer Engineering",
    "proposedGraduationYear": 2026,
    "proposedCgpa": 9.15,
    "proposedGrade": "First Class with Distinction",
    "correctionReason": "Official grade re-evaluation revision"
  }
  ```
- **Gating Guards:**
  - `409 ACTIVE_CERTIFICATE_REQUEST_EXISTS`: If active certificate request is in progress.
  - `409 ACTIVE_CORRECTION_EXISTS`: If student already has a pending or department-verified correction.
  - `400 VALIDATION_ERROR`: If no fields are modified or CGPA is out of bounds [0.00–10.00].
- **Response (201 Created):** Created with status `PENDING_VERIFICATION`.

### GET `/api/academic-corrections`
- **Purpose:** List correction requests scoped by role.
- **Access:** `STUDENT` (own), `DEPARTMENT_OFFICER` (department queue), `INSTITUTION_ADMIN` (institution queue).

### GET `/api/academic-corrections/:id`
- **Purpose:** Retrieve single correction request with Before/After comparison and derived timeline.
- **Access:** Scoped by role and tenant.

### PUT `/api/academic-corrections/:id/verify`
- **Purpose:** Department Officer verifies departmental accuracy of proposed correction.
- **Access:** `DEPARTMENT_OFFICER`.
- **Lifecycle Transition:** `PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED` (records `verified_at`, `verified_by`).

### PUT `/api/academic-corrections/:id/approve`
- **Purpose:** Registrar executes institutional approval of verified correction.
- **Access:** `INSTITUTION_ADMIN`.
- **Lifecycle Transition:** `DEPARTMENT_VERIFIED` → `APPROVED`.
- **Atomic Operations:**
  1. Derives `admission_year = graduation_year - 4`.
  2. Updates `student_profiles` (roll number, course, admission year, graduation year, CGPA, grade).
  3. Updates `users.full_name` if modified.
  4. Writes immutable audit logs: `ACADEMIC_CORRECTION_APPROVED` and `STUDENT_ACADEMIC_RECORD_UPDATED`.

### PUT `/api/academic-corrections/:id/reject`
- **Purpose:** Reject academic correction.
- **Access:** `DEPARTMENT_OFFICER` or `INSTITUTION_ADMIN`.
- **Request Body:** `{"reason": "Discrepancy with official physical grade ledger."}` (mandatory).
- **Lifecycle Transition:** Transition to `REJECTED` (terminal).

---

## 6. Certificate Generation & Blockchain Endpoints

### POST `/api/certificate-requests/:requestId/generate`
- **Purpose:** Generate standardized PDF diploma and record snapshot metadata.
- **Access:** `INSTITUTION_ADMIN`.
- **Actions:**
  1. Validates request status is `APPROVED`.
  2. Queries authoritative `student_profiles` & `users` tables for live data.
  3. Allocates sequential Certificate ID (`CERT-YYYY-NNNNNN`).
  4. Embeds Registrar signature, QR code, and academic metrics into PDF.
  5. Computes SHA-256 byte digest over exact finalized PDF stream.
  6. Persists certificate record with immutable snapshots and status `APPROVED`.

### POST `/api/certificates/:certificateId/record-blockchain-tx`
- **Purpose:** Record confirmed on-chain certificate issuance transaction.
- **Access:** `INSTITUTION_ADMIN` (or `PLATFORM_ADMIN`).
- **Request Body:** `{"transactionHash": "0x..."}` (or snake_case `transaction_hash`).
- **Backend Validations:**
  1. Verifies certificate status is `APPROVED`.
  2. Checks for conflicting active certificate: if another certificate for the student is currently `ISSUED`, rejects with `409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`.
  3. Queries Ethereum node via JSON-RPC, validates receipt (`status === 1`), confirms on-chain hash matches stored SHA-256 digest, and verifies `issuerWallet` matches institution's configured address.
  4. Atomically updates certificate status to `ISSUED`, request status to `ISSUED`, inserts `blockchain_transactions` record, and creates `CERTIFICATE_ISSUED_ON_BLOCKCHAIN` audit log.

### POST `/api/certificates/:certificateId/record-blockchain-revocation`
- **Purpose:** Record confirmed on-chain certificate revocation transaction.
- **Access:** `INSTITUTION_ADMIN`.
- **Request Body:**
  ```json
  {
    "transactionHash": "0x...",
    "revocationReason": "Revoked following formal academic record re-evaluation."
  }
  ```
- **Validation:** Validates on-chain status is `REVOKED`, verifies issuer wallet authorization, requires non-empty revocation reason (min 10 chars), updates certificate to `REVOKED`, and creates `CERTIFICATE_REVOKED_ON_BLOCKCHAIN` audit log.

### GET `/api/certificates/my`
- **Purpose:** List student's own certificates with blockchain proof metadata.
- **Access:** `STUDENT`.

### GET `/api/certificates/:id`
- **Purpose:** Retrieve single certificate metadata by UUID or Certificate ID.
- **Access:** Role-scoped.

### GET `/api/certificates/:id/download`
- **Purpose:** Stream official PDF certificate binary (`application/pdf`).
- **Access:** Authorized student (only if certificate status is `ISSUED`), or Institution Admin (preview allowed for `APPROVED` or `ISSUED`).

---

## 7. Public Verification & PDF Forensic Inspection Endpoints

### GET `/api/certificates/public/verify/:certificateId`
- **Purpose:** Unauthenticated zero-trust public certificate lookup and verification.
- **Access:** Public (No authentication required).
- **Verifications Performed:**
  - Compares canonical database hash against on-chain smart contract `CertificateRecord`.
  - Classifies verification verdict: `VALID`, `REVOKED`, `INTEGRITY_MISMATCH`, `NOT_FOUND`, or `BLOCKCHAIN_UNAVAILABLE`.
  - Excludes all internal UUIDs, user IDs, and confidential information.

### POST `/api/certificates/inspect`
- **Purpose:** Unauthenticated cryptographic PDF forensic inspection.
- **Access:** Public (Multipart file upload `pdf`).
- **Inspection Pipeline:**
  1. Calculates SHA-256 byte digest of uploaded file.
  2. Resolves canonical database record and queries on-chain proof.
  3. Decompresses Flate streams, parses font `/ToUnicode` CMaps, extracts rendered text coordinates.
  4. Performs dual-layer verification: Exact byte SHA-256 comparison + extracted text field comparison (Name, Roll Number, CGPA, Cohort, Graduation Year, Issue Date).
  5. Returns structured inspection matrix with field-level match statuses.

---

## 8. Institution & Authority Administration Endpoints

### GET `/api/admin/institutions`
- **Purpose:** List onboarded institutions.
- **Access:** `PLATFORM_ADMIN`.

### POST `/api/admin/institutions`
- **Purpose:** Onboard new institution.
- **Access:** `PLATFORM_ADMIN`.
- **Fields:** `name`, `code`, `emailDomain` (canonical base domain), `walletAddress` (checksummed EVM address), `address`.

### PUT `/api/admin/institutions/:id`
- **Purpose:** Update institution details or rotate authorized issuer wallet.
- **Access:** `PLATFORM_ADMIN` (creates `ISSUER_WALLET_ROTATED` audit log).

### POST `/api/admin/institutions/:institutionId/departments`
- **Purpose:** Create academic department within institution.
- **Access:** `PLATFORM_ADMIN`.

### POST `/api/admin/users`
- **Purpose:** Provision Registrar (`INSTITUTION_ADMIN`) or Department Officer (`DEPARTMENT_OFFICER`).
- **Access:** `PLATFORM_ADMIN`. Enforces email domain matching `@<institution.email_domain>`. Rejects `PLATFORM_ADMIN` self-provisioning.

---

## 9. Error Response Standards

```json
{
  "error": {
    "code": "PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED",
    "message": "Cannot issue new certificate. A previously issued certificate exists and must be revoked before a new certificate can be registered."
  }
}
```

### Standard Error Codes
| Code | HTTP Status | Description |
| :--- | :---: | :--- |
| `VALIDATION_ERROR` | 400 | Missing or invalid request parameters |
| `MISSING_INSTITUTION_WALLET` | 400 | Institution has no configured issuer wallet address |
| `UNAUTHORIZED` | 401 | Missing, expired, or invalid JWT |
| `FORBIDDEN` | 403 | Authenticated user lacks required role or tenant permission |
| `REVOKED_CERTIFICATE_CORRECTION_REQUIRED` | 403 | Certificate request blocked after revocation without approved correction |
| `FORBIDDEN_DOWNLOAD_UNISSUED` | 403 | Student cannot download certificate before blockchain issuance |
| `CERTIFICATE_NOT_FOUND` | 404 | Certificate identifier does not exist |
| `CERTIFICATE_ALREADY_ISSUED` | 409 | Duplicate certificate request blocked for already-issued student |
| `CORRECTION_IN_PROGRESS` | 409 | Certificate request blocked while academic correction is active |
| `ACTIVE_CERTIFICATE_REQUEST_EXISTS` | 409 | Academic correction blocked while certificate request is active |
| `ACTIVE_CORRECTION_EXISTS` | 409 | Duplicate academic correction submission blocked |
| `PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED` | 409 | Blockchain issuance blocked while previous certificate remains active |
| `BLOCKCHAIN_UNAVAILABLE` | 503 | JSON-RPC provider unreachable |
