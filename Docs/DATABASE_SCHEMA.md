# CertiChain — Database Schema Specification

## 1. Relational Database Architecture

**Database Engine:** PostgreSQL 14+  
**Extensions:** `uuid-ossp`, `pgcrypto`  
**Purpose:** Manages multi-tenant administrative state, departmental scopes, student academic profiles, certificate lifecycles, academic corrections, transaction tracking, and append-only audit logging.

---

## 2. Core Enum Types

```sql
CREATE TYPE user_role AS ENUM (
    'PLATFORM_ADMIN',
    'INSTITUTION_ADMIN',
    'DEPARTMENT_OFFICER',
    'STUDENT'
);

CREATE TYPE request_status AS ENUM (
    'PENDING_VERIFICATION',
    'DEPARTMENT_VERIFIED',
    'PENDING_APPROVAL',
    'APPROVED',
    'ISSUING',
    'ISSUED',
    'REJECTED',
    'REVOKED'
);

CREATE TYPE certificate_status AS ENUM (
    'APPROVED',
    'ISSUING',
    'ISSUED',
    'REVOKED'
);

CREATE TYPE tx_type AS ENUM (
    'ISSUE',
    'REVOKE'
);

CREATE TYPE tx_status AS ENUM (
    'PENDING',
    'CONFIRMED',
    'FAILED'
);
```

---

## 3. Entity Definitions

### 1. `institutions`
Stores institutional tenant identities and authoritative blockchain issuer wallet configurations.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique institution identifier |
| `name` | VARCHAR(255) | NOT NULL | Full institution name |
| `code` | VARCHAR(50) | UNIQUE, NOT NULL | Institution code (e.g., `NIT`) |
| `email_domain` | VARCHAR(100) | NULLABLE | Canonical domain for authority emails (e.g., `nit.local`) |
| `address` | TEXT | NULLABLE | Physical campus address |
| `wallet_address` | VARCHAR(42) | UNIQUE, NULLABLE | Checksummed EVM address authorized to issue/revoke on-chain |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Record creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Record update timestamp |

---

### 2. `departments`
Stores academic departments grouped within an institution.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique department identifier |
| `institution_id` | UUID | NOT NULL, FK `institutions(id)` ON DELETE CASCADE | Parent institution reference |
| `name` | VARCHAR(255) | NOT NULL | Department name (e.g., `Computer Science & Engineering`) |
| `code` | VARCHAR(50) | NOT NULL | Department code (e.g., `CSE`) |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Record creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Record update timestamp |

- **Composite Unique Constraint:** `CONSTRAINT uq_institution_dept_code UNIQUE (institution_id, code)`

---

### 3. `users`
Stores authenticated user accounts and institutional/departmental role assignments.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique user identifier |
| `institution_id` | UUID | NULLABLE, FK `institutions(id)` ON DELETE SET NULL | Institutional tenant scope |
| `department_id` | UUID | NULLABLE, FK `departments(id)` ON DELETE SET NULL | Departmental scope (for `DEPARTMENT_OFFICER`) |
| `role` | `user_role` | NOT NULL | Role: `PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, `STUDENT` |
| `full_name` | VARCHAR(255) | NOT NULL | User's full legal name |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | Normalized email address |
| `password_hash` | TEXT | NOT NULL | bcrypt password hash (10 salt rounds) |
| `is_active` | BOOLEAN | DEFAULT `true` | Active status flag |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Registration timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Profile update timestamp |

---

### 4. `student_profiles`
Stores live authoritative academic metrics and enrollment records for students.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique student profile identifier |
| `user_id` | UUID | UNIQUE, NOT NULL, FK `users(id)` ON DELETE CASCADE | Corresponding user account |
| `institution_id` | UUID | NOT NULL, FK `institutions(id)` ON DELETE CASCADE | Enrolled institution reference |
| `department_id` | UUID | NULLABLE, FK `departments(id)` ON DELETE SET NULL | Assigned department reference |
| `roll_number` | VARCHAR(100) | NOT NULL | Department-prefixed roll number (e.g., `2022-CSE-043`) |
| `course` | VARCHAR(255) | NOT NULL | Academic degree program (e.g., `B.E. Computer Engineering`) |
| `admission_year` | SMALLINT | NULLABLE | Cohort start year (derived as `graduation_year - 4`) |
| `graduation_year` | SMALLINT | NULLABLE | Graduation year (e.g., `2026`) |
| `cgpa` | NUMERIC(4,2) | NULLABLE | Cumulative Grade Point Average [0.00–10.00] |
| `grade` | VARCHAR(50) | NULLABLE | Division/Honors (e.g., `First Class with Distinction`) |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Enrollment timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Last authoritative record update |

- **Composite Unique Constraint:** `CONSTRAINT uq_institution_roll_number UNIQUE (institution_id, roll_number)`

---

### 5. `certificates`
Stores generated degree certificates with permanent immutable academic snapshots and cryptographic digests.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Internal database UUID |
| `certificate_id` | VARCHAR(100) | UNIQUE, NOT NULL | Public identifier (`CERT-YYYY-NNNNNN`) |
| `request_id` | UUID | UNIQUE, FK `certificate_requests(id)` | Linked certificate request |
| `institution_id` | UUID | NOT NULL, FK `institutions(id)` ON DELETE RESTRICT | Issuing institution |
| `student_id` | UUID | NOT NULL, FK `student_profiles(id)` ON DELETE RESTRICT | Recipient student profile |
| `certificate_type` | VARCHAR(100) | NOT NULL | Certificate type (`BE_DEGREE`) |
| `student_name_snapshot` | VARCHAR(255) | NOT NULL | Frozen recipient name at generation |
| `roll_number_snapshot` | VARCHAR(100) | NOT NULL | Frozen roll number at generation |
| `course_snapshot` | VARCHAR(255) | NOT NULL | Frozen degree course at generation |
| `department_snapshot` | VARCHAR(255) | NOT NULL | Frozen department name at generation |
| `graduation_year_snapshot` | SMALLINT | NULLABLE | Frozen graduation year at generation |
| `cgpa_snapshot` | NUMERIC(4,2) | NULLABLE | Frozen CGPA at generation |
| `grade_snapshot` | VARCHAR(50) | NULLABLE | Frozen honors/division at generation |
| `issuing_authority` | VARCHAR(255) | NOT NULL | Authority title (`Registrar`) |
| `issue_date` | DATE | NULLABLE | Document calendar issue date |
| `status` | `certificate_status`| NOT NULL, DEFAULT `'APPROVED'` | Status: `APPROVED`, `ISSUING`, `ISSUED`, `REVOKED` |
| `storage_key` | VARCHAR(500) | NULLABLE | Off-chain storage key (`CERT-YYYY-NNNNNN.pdf`) |
| `mime_type` | VARCHAR(100) | DEFAULT `'application/pdf'` | File MIME type |
| `file_size_bytes` | BIGINT | NULLABLE | Physical file size in bytes |
| `certificate_hash` | CHAR(64) | NULLABLE | Cryptographic SHA-256 binary hash digest |
| `issued_at` | TIMESTAMPTZ | NULLABLE | On-chain blockchain issuance confirmation timestamp |
| `revoked_at` | TIMESTAMPTZ | NULLABLE | On-chain blockchain revocation confirmation timestamp |
| `revocation_reason` | TEXT | NULLABLE | Mandatory off-chain revocation reason |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Record generation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Status update timestamp |

---

### 6. `certificate_requests`
Stores student certificate requests and review workflow state transitions.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique request identifier |
| `certificate_id` | UUID | NULLABLE, FK `certificates(id)` | Linked certificate (upon generation) |
| `student_id` | UUID | NOT NULL, FK `student_profiles(id)` | Requesting student |
| `department_id` | UUID | NOT NULL, FK `departments(id)` | Target department scope |
| `requested_by` | UUID | NOT NULL, FK `users(id)` | User account submitting request |
| `status` | `request_status` | NOT NULL, DEFAULT `'PENDING_VERIFICATION'` | Current workflow status |
| `request_reason` | TEXT | NULLABLE | Student justification |
| `rejection_reason` | TEXT | NULLABLE | Mandatory reason on rejection |
| `verified_by` | UUID | NULLABLE, FK `users(id)` | Department Officer reviewer |
| `verified_at` | TIMESTAMPTZ | NULLABLE | Authoritative server timestamp of verification |
| `approved_by` | UUID | NULLABLE, FK `users(id)` | Registrar reviewer |
| `approved_at` | TIMESTAMPTZ | NULLABLE | Timestamp of Registrar approval |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Submission timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Workflow update timestamp |

---

### 7. `academic_corrections`
Stores student requests for academic record corrections and institutional approval state.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique correction identifier |
| `student_id` | UUID | NOT NULL, FK `student_profiles(id)` ON DELETE CASCADE | Associated student profile |
| `user_id` | UUID | NOT NULL, FK `users(id)` ON DELETE CASCADE | Requesting student user account |
| `institution_id` | UUID | NOT NULL, FK `institutions(id)` ON DELETE CASCADE | Institutional tenant reference |
| `department_id` | UUID | NOT NULL, FK `departments(id)` ON DELETE RESTRICT | Departmental review scope |
| `proposed_full_name` | VARCHAR(255) | NULLABLE | Proposed revised legal name |
| `proposed_roll_number`| VARCHAR(100) | NULLABLE | Proposed revised roll number |
| `proposed_course` | VARCHAR(255) | NULLABLE | Proposed revised degree course |
| `proposed_graduation_year` | SMALLINT | NULLABLE | Proposed revised graduation year |
| `proposed_cgpa` | NUMERIC(4,2) | NULLABLE | Proposed revised CGPA [0.00–10.00] |
| `proposed_grade` | VARCHAR(50) | NULLABLE | Proposed revised division/grade |
| `correction_reason` | TEXT | NOT NULL | Mandatory student explanation |
| `rejection_reason` | TEXT | NULLABLE | Mandatory reason on rejection |
| `status` | VARCHAR(50) | NOT NULL, DEFAULT `'PENDING_VERIFICATION'` | `PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`, `APPROVED`, `REJECTED` |
| `verified_by` | UUID | NULLABLE, FK `users(id)` | Department Officer who verified request |
| `verified_at` | TIMESTAMPTZ | NULLABLE | Department verification timestamp |
| `approved_by` | UUID | NULLABLE, FK `users(id)` | Registrar who approved request |
| `approved_at` | TIMESTAMPTZ | NULLABLE | Registrar approval timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Request submission timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Status transition timestamp |

---

### 8. `blockchain_transactions`
Stores on-chain transaction metadata, confirmation tracking, and network receipts.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique transaction tracking UUID |
| `certificate_id` | UUID | NOT NULL, FK `certificates(id)` ON DELETE CASCADE | Target certificate |
| `tx_type` | `tx_type` | NOT NULL | Transaction type: `ISSUE` or `REVOKE` |
| `transaction_hash` | VARCHAR(100) | UNIQUE, NOT NULL | Ethereum transaction hash (`0x...`) |
| `wallet_address` | VARCHAR(42) | NOT NULL | Submitting issuer wallet address |
| `block_number` | BIGINT | NULLABLE | Mined block height |
| `confirmations` | INTEGER | DEFAULT 0 | Confirmation count |
| `status` | `tx_status` | NOT NULL, DEFAULT `'PENDING'` | Status: `PENDING`, `CONFIRMED`, `FAILED` |
| `error_message` | TEXT | NULLABLE | Revert reason if failed |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Broadcast timestamp |
| `confirmed_at` | TIMESTAMPTZ | NULLABLE | On-chain settlement timestamp |

---

### 9. `audit_logs`
Stores immutable security, administrative, and state transition audit records.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` | Unique log identifier |
| `actor_user_id` | UUID | NULLABLE, FK `users(id)` ON DELETE SET NULL | User who initiated action |
| `institution_id` | UUID | NULLABLE, FK `institutions(id)` ON DELETE SET NULL | Institutional tenant context |
| `action` | VARCHAR(100) | NOT NULL | Action identifier (e.g., `ACADEMIC_CORRECTION_APPROVED`) |
| `entity_type` | VARCHAR(100) | NOT NULL | Target entity type (`academic_corrections`, `certificates`) |
| `entity_id` | UUID | NULLABLE | Target entity UUID |
| `metadata` | JSONB | NULLABLE | Structured before/after snapshots and parameters |
| `ip_address` | INET | NULLABLE | Client IP address |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Immutable log creation timestamp |

---

## 4. Entity Relationship Diagram

```text
institutions (1) ──── (N) departments
     │                         │
    (1)                       (1)
     │                         │
     ▼                         ▼
   users (1) ─────────── (1) student_profiles
     │                                │
     ├────────────────────────────────┤
     │                                │
     ▼                                ▼
certificate_requests (1) ◄──► (1) academic_corrections
     │
     ▼
certificates (1) ──── (N) blockchain_transactions
     │
     ▼
audit_logs (append-only)
```
