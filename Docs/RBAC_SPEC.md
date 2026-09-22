# CertiChain — RBAC & Multi-Tenant Specification

## 1. System Roles

CertiChain enforces a 4-tier authenticated role hierarchy plus unauthenticated public verification:

1. **`PLATFORM_ADMIN` (Platform Administrator):** Global administrative authority. Manages institutions, creates departments, rotates issuer wallet configurations, and provisions Registrars and Department Officers across all tenants.
2. **`INSTITUTION_ADMIN` (Registrar):** Institutional authority. Approves verified certificate requests, generates diplomas, executes blockchain issuance and revocation transactions with the registered issuer wallet, approves academic record corrections with atomic profile updates, and manages student rosters across all departments in their institution.
3. **`DEPARTMENT_OFFICER` (Department Reviewer):** Department-scoped review officer. Evaluates and verifies academic candidate eligibility for certificate requests and academic correction requests within their assigned department roster, and enrolls students into their assigned department. Cannot issue, generate, or revoke certificates.
4. **`STUDENT` (Degree Candidate):** Authenticated student. Requests degree certificates, submits academic record corrections with justifications, tracks request status, views academic snapshots, and downloads issued PDF certificates. Cannot issue, verify, approve, or revoke certificates.
5. **`PUBLIC_VERIFIER` (Unauthenticated Public):** Public verifier. Zero-trust verification of certificate authenticity and cryptographic inspection of uploaded PDF documents.

---

## 2. Capability & Permission Matrix

| Capability | Platform Admin | Institution Admin (Registrar) | Department Officer | Student | Public Verifier |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Onboard Institutions & Manage Base Domains** | **YES** | NO | NO | NO | NO |
| **Rotate Institutional Issuer Wallets** | **YES** | NO | NO | NO | NO |
| **Create Academic Departments** | **YES** | NO | NO | NO | NO |
| **Provision Registrars & Officers** | **YES** | NO | NO | NO | NO |
| **Enroll Students (All Departments)** | **YES** | **YES** | NO | NO | NO |
| **Enroll Students (Assigned Department Only)** | **YES** | **YES** | **YES** | NO | NO |
| **View Student Roster (Institution Scope)** | **YES** | **YES** | NO | NO | NO |
| **View Student Roster (Department Scope)** | **YES** | **YES** | **YES** | NO | NO |
| **Create Certificate Request** | NO | NO | NO | **OWN ONLY** | NO |
| **Verify Certificate Request Eligibility** | NO | NO | **YES** (Dept) | NO | NO |
| **Approve Certificate Request** | NO | **YES** | NO | NO | NO |
| **Generate Certificate PDF & Snapshot** | NO | **YES** | NO | NO | NO |
| **Execute Blockchain Issuance (MetaMask)** | NO | **YES** | NO | NO | NO |
| **Execute Blockchain Revocation (MetaMask)** | NO | **YES** | NO | NO | NO |
| **Submit Academic Record Correction** | NO | NO | NO | **OWN ONLY** | NO |
| **Verify Academic Record Correction** | NO | NO | **YES** (Dept) | NO | NO |
| **Approve Academic Correction (Atomic Update)**| NO | **YES** | NO | NO | NO |
| **Download Issued Certificate PDF** | NO | **YES** | NO | **OWN (Issued Only)** | NO |
| **Verify Certificate via QR / ID** | **YES** | **YES** | **YES** | **YES** | **YES** |
| **Inspect Uploaded PDF Document** | **YES** | **YES** | **YES** | **YES** | **YES** |
| **Directly Mutate Issued Certificate Snapshot** | **NO** | **NO** | **NO** | **NO** | **NO** |

---

## 3. Multi-Tenant Scoping & Isolation Hierarchy

### A. Institutional Boundary Enforcement
- All data queries for `INSTITUTION_ADMIN` and `DEPARTMENT_OFFICER` are scoped by `institution_id`.
- Attempts to query or mutate records belonging to a different institution return `403 FORBIDDEN` (or `404 NOT_FOUND`).

### B. Departmental Boundary Enforcement
- `DEPARTMENT_OFFICER` queries are strictly isolated to `department_id`.
- Attempts to verify certificate requests or corrections outside the officer's assigned department return `403 FORBIDDEN`.

### C. Student Ownership Enforcement
- `STUDENT` accounts can only access their own profile, requests, corrections, and issued certificates (`requested_by = user.id` or `student_id = studentProfile.id`).

---

## 4. Authoritative Backend Security Principle

- **No Client-Side Trust:** Frontend tab visibility, disabled button states, and form validations are user experience conveniences only.
- **Strict Server-Side Authorization:** Every backend route independently validates JWT authenticity, role permissions, tenant scoping, and workflow state transition rules, preventing URL manipulation or direct API bypass.
