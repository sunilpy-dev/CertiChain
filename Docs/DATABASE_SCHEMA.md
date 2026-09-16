# CertiChain — Database Schema Specification

## 1. Database

Database: PostgreSQL.

The database stores application workflow, metadata, authorization context, and audit information. Blockchain remains the source of on-chain certificate proof/status.

## 2. Design Principles

- Use relational integrity and foreign keys.
- Use UUID primary keys for internal entities where practical.
- Certificate ID is a separate human-readable unique identifier.
- Store timestamps in UTC.
- Do not store private blockchain keys.
- Do not store PDF binary data in PostgreSQL for the MVP.
- Store controlled file/storage keys instead.
- Never silently mutate the authoritative fields of an issued certificate.

## 3. Core Tables

### institutions

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR | NOT NULL |
| code | VARCHAR | UNIQUE, NOT NULL |
| address | TEXT | optional |
| wallet_address | VARCHAR | UNIQUE, optional until configured |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

### departments

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| institution_id | UUID | FK institutions |
| name | VARCHAR | NOT NULL |
| code | VARCHAR | NOT NULL |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

Unique within institution: `(institution_id, code)`.

### users

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| institution_id | UUID | FK, nullable for platform admin |
| department_id | UUID | FK, nullable |
| role | ENUM | NOT NULL |
| full_name | VARCHAR | NOT NULL |
| email | VARCHAR | UNIQUE, NOT NULL |
| password_hash | TEXT | NOT NULL for password auth |
| is_active | BOOLEAN | DEFAULT true |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

Roles:
- PLATFORM_ADMIN
- INSTITUTION_ADMIN
- DEPARTMENT_OFFICER
- STUDENT

PUBLIC_VERIFIER is not an authenticated database role.

### student_profiles

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | UNIQUE FK users |
| institution_id | UUID | FK institutions |
| roll_number | VARCHAR | NOT NULL |
| course | VARCHAR | NOT NULL |
| department_id | UUID | FK departments |
| admission_year | SMALLINT | optional |
| graduation_year | SMALLINT | optional |
| cgpa | NUMERIC(4,2) | optional |
| grade | VARCHAR | optional |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

Unique within institution: `(institution_id, roll_number)`.

### certificate_requests

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| certificate_id | UUID | FK certificates, nullable until issued record is created |
| student_id | UUID | FK student_profiles |
| department_id | UUID | FK departments |
| requested_by | UUID | FK users |
| status | ENUM | NOT NULL |
| request_reason | TEXT | optional |
| rejection_reason | TEXT | optional |
| verified_by | UUID | FK users, nullable |
| verified_at | TIMESTAMPTZ | nullable |
| approved_by | UUID | FK users, nullable |
| approved_at | TIMESTAMPTZ | nullable |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

Request status:
- PENDING_VERIFICATION
- DEPARTMENT_VERIFIED
- PENDING_APPROVAL
- APPROVED
- ISSUING
- ISSUED
- REJECTED
- REVOKED

### certificates

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| certificate_id | VARCHAR | UNIQUE, NOT NULL |
| request_id | UUID | UNIQUE FK certificate_requests |
| institution_id | UUID | FK institutions |
| student_id | UUID | FK student_profiles |
| certificate_type | VARCHAR | NOT NULL |
| student_name_snapshot | VARCHAR | NOT NULL |
| roll_number_snapshot | VARCHAR | NOT NULL |
| course_snapshot | VARCHAR | NOT NULL |
| department_snapshot | VARCHAR | NOT NULL |
| graduation_year_snapshot | SMALLINT | nullable |
| cgpa_snapshot | NUMERIC(4,2) | nullable |
| grade_snapshot | VARCHAR | nullable |
| issuing_authority | VARCHAR | NOT NULL |
| issue_date | DATE | nullable until issued |
| status | ENUM | NOT NULL |
| storage_key | VARCHAR | nullable until PDF exists |
| mime_type | VARCHAR | nullable |
| file_size_bytes | BIGINT | nullable |
| certificate_hash | CHAR(64) | nullable until PDF finalized |
| issued_at | TIMESTAMPTZ | nullable |
| revoked_at | TIMESTAMPTZ | nullable |
| revocation_reason | TEXT | nullable |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |

Certificate status:
- APPROVED
- ISSUING
- ISSUED
- REVOKED

Snapshot fields are intentional: the issued certificate must retain the values that were actually issued, rather than changing when a student's profile changes.

### blockchain_transactions

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| certificate_id | UUID | FK certificates |
| tx_type | ENUM | ISSUE / REVOKE |
| transaction_hash | VARCHAR | UNIQUE, NOT NULL |
| wallet_address | VARCHAR | NOT NULL |
| block_number | BIGINT | nullable |
| confirmations | INTEGER | DEFAULT 0 |
| status | ENUM | PENDING / CONFIRMED / FAILED |
| error_message | TEXT | nullable |
| created_at | TIMESTAMPTZ | NOT NULL |
| confirmed_at | TIMESTAMPTZ | nullable |

### audit_logs

| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| actor_user_id | UUID | FK users, nullable for system/public |
| institution_id | UUID | FK institutions, nullable |
| action | VARCHAR | NOT NULL |
| entity_type | VARCHAR | NOT NULL |
| entity_id | UUID | nullable |
| metadata | JSONB | optional, must not contain secrets |
| ip_address | INET | optional |
| created_at | TIMESTAMPTZ | NOT NULL |

Audit events include important request, approval, issuance, revocation, authentication, and administrative actions.

## 4. Relationship Summary

```text
Institution
 ├── Departments
 ├── Users
 └── Students
       │
       └── Certificate Requests
                │
                └── Certificate
                       ├── Blockchain Transactions
                       └── Audit Events
```

## 5. Constraints

- A student belongs to one institution in the MVP.
- A Department Officer operates within their institution/department scope.
- An Institution Admin operates within their institution.
- Certificate IDs are globally unique.
- Certificate hash is 64 hexadecimal characters for SHA-256.
- Issued certificate snapshot fields are immutable at the application level.
- Revocation is a state transition, not deletion.
- Certificate records and blockchain transaction records must be retained for auditability.

## 6. Indexes

At minimum:
- users.email
- institutions.code
- departments.(institution_id, code)
- student_profiles.(institution_id, roll_number)
- certificates.certificate_id
- certificates.certificate_hash
- certificates.status
- certificate_requests.status
- certificate_requests.student_id
- blockchain_transactions.transaction_hash
- blockchain_transactions.certificate_id
- audit_logs.(entity_type, entity_id)
- audit_logs.created_at

## 7. Migration Rule

Schema changes must be made through versioned migrations. Do not modify production-like databases manually as a normal development workflow.
