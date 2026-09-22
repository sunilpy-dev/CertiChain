# CertiChain — Product Requirements Document (PRD)

**Version:** 2.0 (Final Implemented Baseline)  
**Status:** Completed & Verified  
**Product:** Multi-Tenant Blockchain-Based Academic Certificate Issuance, Verification & Lifecycle Platform  
**Primary Certificate Type:** Bachelor of Engineering (B.E.) Degree Certificate  

---

## 1. Executive Summary

CertiChain solves the core trust, integrity, and operational lifecycle challenges in academic credential issuance. By uniting multi-tenant institutional workflows in PostgreSQL, off-chain cryptographic PDF generation with SHA-256 binary hashing, and an immutable Ethereum-compatible smart contract settlement layer, CertiChain delivers a tamper-evident, decentralized verification system.

---

## 2. User Roles & Personas

### 1. `PLATFORM_ADMIN` (Platform Administrator)
- Onboard new educational institutions with custom institutional email domains.
- Manage institutional issuer wallet addresses and record wallet rotations.
- Create academic departments and assign unique departmental codes per institution.
- Provision Registrars (`INSTITUTION_ADMIN`) and Department Officers (`DEPARTMENT_OFFICER`).

### 2. `INSTITUTION_ADMIN` (Registrar)
- Review departmental-verified certificate requests.
- Approve certificate requests and generate standardized PDF diplomas with embedded digital signatures.
- Execute on-chain certificate issuance and revocation transactions using an authorized MetaMask wallet.
- Review and approve department-verified academic corrections, executing atomic profile updates.
- Enroll students across all departments in their institution.

### 3. `DEPARTMENT_OFFICER` (Department Reviewer)
- Review student certificate requests within their assigned department.
- Verify academic candidate eligibility against departmental grade records.
- Review and verify student academic record corrections within their department.
- Enroll students directly into their assigned department roster.

### 4. `STUDENT` (Degree Candidate)
- Submit initial and replacement certificate requests.
- Submit academic record corrections with justification.
- View real-time status and authoritative academic profile snapshot.
- Download official PDF certificate upon blockchain confirmation.

### 5. `PUBLIC_VERIFIER` (Public / Employers / Third Parties)
- Unauthenticated zero-trust verification via Certificate ID or QR code.
- Cryptographic PDF document inspection via drag-and-drop file upload.

---

## 3. Core Functional Workflows

### A. Certificate Request Lifecycle
```text
STUDENT REQUEST ──► PENDING_VERIFICATION ──► DEPARTMENT_VERIFIED ──► APPROVED ──► ISSUING ──► ISSUED
                          │                         │
                          ▼                         ▼
                       REJECTED                  REJECTED
```

### B. Academic Correction Lifecycle
```text
STUDENT CORRECTION ──► PENDING_VERIFICATION ──► DEPARTMENT_VERIFIED ──► REGISTRAR APPROVAL (APPROVED)
                             │                         │
                             ▼                         ▼
                          REJECTED                  REJECTED
```

### C. Replacement Certificate Lifecycle
```text
OLD CERTIFICATE (ISSUED) ──► CORRECTION APPROVED ──► REPLACEMENT REQUEST ──► OLD CERTIFICATE REVOKED ──► NEW CERTIFICATE ISSUED
```

---

## 4. Key Business & Mutual Exclusion Rules

1. **Active Request Gating:** Active certificate request blocks academic correction submission (`409 ACTIVE_CERTIFICATE_REQUEST_EXISTS`).
2. **Active Correction Gating:** Active academic correction blocks certificate request submission (`409 CORRECTION_IN_PROGRESS`).
3. **Single Correction Limit:** Maximum 1 active academic correction per student (`409 ACTIVE_CORRECTION_EXISTS`).
4. **Resubmission on Rejection:** Terminal `REJECTED` states permit resubmission of fresh requests or corrections.
5. **Issued Certificate Protection:** A student with an active `ISSUED` certificate cannot submit duplicate requests (`409 CERTIFICATE_ALREADY_ISSUED`).
6. **Post-Revocation Correction Requirement:** A student whose certificate was revoked must complete an approved academic correction before requesting a new certificate (`403 REVOKED_CERTIFICATE_CORRECTION_REQUIRED`).
7. **Post-Issuance Correction Eligibility:** An approved academic correction unlocks eligibility to request a replacement certificate.
8. **Replacement Conflict Gating:** A replacement certificate cannot be issued on-chain until the prior certificate is revoked (`409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`).

---

## 5. Technical Architecture Summary

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons, ethers.js v6.
- **Backend:** Node.js, Express, pg (PostgreSQL driver), bcryptjs, jsonwebtoken, pdf-lib, qrcode.
- **Database:** PostgreSQL 14+ with relational foreign keys and append-only audit logging.
- **Blockchain:** Ethereum-compatible Solidity smart contract (`CertiChain.sol`) deployed on local Hardhat network.
- **Forensic Inspection:** Flate stream decompression, font `/ToUnicode` CMap parsing, rendered text coordinate reconstruction.
