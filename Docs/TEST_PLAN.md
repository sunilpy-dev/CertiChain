# CertiChain — Test & Verification Specification

## 1. Test Architecture & Methodology

CertiChain implements a comprehensive multi-layered automated verification strategy:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        Hardhat Smart Contract Tests                     │
│         CertiChain.sol (Authorization, Issuance, Revocation, Reverts)  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│                    Backend Integration Test Suite (Node.js)             │
│   - 13 Test Suites / 228 Automated Integration Tests                   │
│   - Real PostgreSQL Database Operations & Parameterized Queries        │
│   - Full HTTP Route, Controller, Repository & Middleware Coverage      │
│   - Cryptographic PDF Byte Hashing & Forensic Stream Parsing           │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│                       Client Production Build Test                      │
│                 Vite + React 19 Strict Type & Build Check              │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Automated Test Suites & Coverage

### A. Smart Contract Test Suite (`Blockchain/test/CertiChain.test.js`)
- **Command:** `npx hardhat test` (in `Blockchain/`)
- **Scope:** 4 Passing Tests (100% Passing)
  1. **Owner Authority:** Contract owner can authorize new institutional issuer wallets.
  2. **Authorized Issuance:** Authorized issuer wallet successfully registers certificate ID and SHA-256 hash digest.
  3. **Unauthorized Reversion:** Rejects issuance attempts by non-authorized wallets with `UnauthorizedIssuer()`.
  4. **Authorized Revocation:** Authorized issuer wallet successfully executes certificate revocation.

---

### B. Backend Integration Test Suites (`Server/test/`)
- **Command:** `npm test` (in `Server/`)
- **Runner:** `node --test --test-concurrency=1`
- **Scope:** 13 Comprehensive Suites / **228 Automated Tests (100% Passing, 0 Failures)**

| Suite | Test Target | Key Validations & Invariants Verified |
| :--- | :--- | :--- |
| **1. `health.test.js`** | API & Database Health | Validates `/api/health` returns `200 OK` and active PostgreSQL connection pool status. |
| **2. `database.test.js`** | Repositories & Base Queries | Tests CRUD operations on `institutions`, `departments`, `users`, `student_profiles`, `certificates`, `blockchain_transactions`, and `audit_logs` repositories. |
| **3. `auth.test.js`** | Authentication & User Management | Verifies student registration, duplicate email rejection (409), password hashing, login token issuance, generic error user enumeration protection, `/api/auth/me` safe profile retrieval, and token expiration handling. |
| **4. `rbac.test.js`** | Core RBAC Permissions | Verifies role boundaries: Platform Admin, Institution Admin, Department Officer, and Student across protected routes. |
| **5. `certificateRequests.test.js`** | Request Lifecycle & Gating | Tests student creation, duplicate request blocking, Department Officer verification (`DEPARTMENT_VERIFIED`), mandatory rejection reasons, Registrar approval (`APPROVED`), re-issuance eligibility rules, and mutual exclusion with corrections. |
| **6. `academicCorrections.test.js`** | Academic Correction Workflow | Tests correction submission, 0-change rejection, CGPA bounds [0.00–10.00], 1-active-correction constraint (409), department verification, rejection reasons, Registrar approval atomic profile updates, derived admission year (`gradYear - 4`), and audit logging. |
| **7. `certificateGeneration.test.js`** | PDF Engine & Sequential IDs | Verifies generation from `APPROVED` request, sequential ID assignment (`CERT-YYYY-NNNNNN`), authoritative profile snapshot freezing, PDF physical existence, exact byte SHA-256 calculation, and student unissued download gating (403). |
| **8. `certificateService.test.js`** | Blockchain Recording & Gating | Tests `recordBlockchainTransaction`, transaction hash format validation, JSON-RPC receipt verification, hash comparison, issuer wallet matching, database transaction rollback on failure, and **replacement certificate conflict gating (`409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`)**. |
| **9. `blockchainService.test.js`** | On-Chain Proof Verification | Tests hash normalization, mock RPC provider network checks, receipt parsing, on-chain record retrieval, issuer wallet authorization verification, and revocation verification pipelines. |
| **10. `pdfIntegrity.test.js`** | Cryptographic & Forensic Inspector | Tests `/api/certificates/inspect`, exact byte SHA-256 match, tampered CGPA/Name detection, font `/ToUnicode` CMap parsing, Flate stream decompression, coordinate reconstruction, and side-by-side field comparison. |
| **11. `publicVerification.test.js`** | Zero-Trust Public Lookup | Tests `/api/certificates/public/verify/:id`, accurate classification (`VALID`, `REVOKED`, `INTEGRITY_MISMATCH`, `NOT_FOUND`, `BLOCKCHAIN_UNAVAILABLE`), exact ID isolation, null timestamp normalization, and privacy filtering of sensitive internal IDs. |
| **12. `phase10_rbac_scoping.test.js`** | Multi-Tenant Tenant Isolation | Tests institution onboarding, department creation, unique department codes per institution, authority provisioning, department-prefixed roll number validation, cross-tenant department assignment rejection, and roster visibility scoping. |
| **13. `phase10_2_wallet_domain.test.js`| Issuer Wallet & Domain Safety | Tests EVM address checksumming, issuer wallet rotation audit logs, base domain `@<domain>` enforcement for authorities, derived `@student.<domain>` enforcement for students, and missing-wallet issuance rejection (`400 MISSING_INSTITUTION_WALLET`). |

---

### C. Client Production Build Validation (`Client/`)
- **Command:** `npm run build` (in `Client/`)
- **Scope:** Complete production build with Vite, React 19, and Tailwind CSS v4.
- **Verification:** **0 Build Errors**, zero lint blockers, generated optimized production assets in `dist/`.

---

## 3. Manual Verification Checklist

For live project demonstration and academic evaluation:

1. **Platform Setup:**
   - Log in as Platform Admin (`admin@certichain.local`).
   - Verify onboarded institution (`NIT`), departments (`CSE`, `ECE`, `MECH`), and institutional base domain (`nit.local`).
2. **Student Enrollment & Request:**
   - Log in as Student (`aarav.kumar@student.nit.local`).
   - Submit degree certificate request (`PENDING_VERIFICATION`).
3. **Department Verification:**
   - Log in as Department Officer (`officer.cse@nit.local`).
   - Verify academic candidate eligibility (`DEPARTMENT_VERIFIED`).
4. **Registrar Approval & Generation:**
   - Log in as Registrar (`registrar@nit.local`).
   - Approve request (`APPROVED`), generate certificate PDF with embedded signature (`Dr. Rajesh K. Verma`).
5. **Blockchain Issuance (MetaMask):**
   - Connect MetaMask authorized issuer wallet (`0x70997970C51812dc3A010C7d01b50e0d17dc79C8`).
   - Execute on-chain registration transaction; verify status transitions to `ISSUED`.
6. **Public Verification & PDF Inspection:**
   - Open Public Verification page using Certificate ID or QR code; confirm `VALID` verdict.
   - Upload original issued PDF in PDF Inspector; confirm `VERIFIED` (100% byte and field match).
   - Upload modified PDF (tampered CGPA); confirm `TAMPERED` verdict and red field mismatch indicator.
7. **Academic Correction & Replacement Lifecycle:**
   - Log in as Student, submit academic record correction (e.g. revise graduation year to 2027).
   - Department Officer verifies; Registrar approves (atomically updates profile and derives cohort `2023 – 2027`).
   - Student submits replacement certificate request; Registrar generates new certificate.
   - Attempt to issue new certificate before revoking old certificate; confirm `409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED` blocks issuance.
   - Registrar revokes old certificate on-chain with mandatory reason; status becomes `REVOKED`.
   - Registrar issues replacement certificate on-chain; status becomes `ISSUED`.
