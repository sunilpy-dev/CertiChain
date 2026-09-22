# CertiChain — System Architecture

## 1. High-Level Architecture

CertiChain implements a zero-trust hybrid architecture uniting relational operational workflows in PostgreSQL, off-chain cryptographic PDF generation with SHA-256 byte-level digests, and an immutable Ethereum-compatible smart contract settlement layer.

```text
                    ┌───────────────────────────────────────────────┐
                    │               React 19 Frontend               │
                    │   Student / Dept Officer / Registrar / Admin  │
                    │      Public Verification & PDF Inspector      │
                    └───────────────────────┬───────────────────────┘
                                            │ HTTPS / JSON & Multipart
                                            ▼
                    ┌───────────────────────────────────────────────┐
                    │            Node.js + Express Backend          │
                    │  - Multi-Tenant RBAC & Department Scoping     │
                    │  - Certificate Request & Correction Engine    │
                    │  - Transactional Academic Profile Mutation    │
                    │  - PDF Generation + Registrar Signature + QR  │
                    │  - SHA-256 Binary Integrity Engine            │
                    │  - On-Chain Receipt & Proof Verification      │
                    │  - Immutable Audit Logging                    │
                    └───────────────┬───────────────┬───────────────┘
                                    │               │
                             SQL    │               │ JSON-RPC (ethers.js)
                                    ▼               ▼
                    ┌──────────────────┐  ┌─────────────────────────┐
                    │    PostgreSQL    │  │ Hardhat Local Blockchain│
                    │ Operational Data │  │ Solidity Smart Contract │
                    │ Snapshots & State│  │ Proofs / Status Registry│
                    │ Immutable Audit  │  │ (CertiChain.sol)        │
                    └──────────────────┘  └────────────┬────────────┘
                                                       │
                                                   MetaMask
                                                       │
                                            Authorized Issuer Wallet
```

---

## 2. Core Components & Responsibilities

### A. React 19 Client (`Client/`)
- **Role-Based Portals:** Scoped interfaces for Student, Department Officer, Registrar (`INSTITUTION_ADMIN`), and Platform Admin.
- **Navigation Model:** Certificate Requests and Academic Corrections operate as separate primary navigation modules. Statuses (`Approved`, `Issued`, `Revoked`, `Pending Dept`, `Rejected`, `Verified`) are internal filter controls synchronized with URL query parameters (`?status=...`).
- **Web3 Wallet Bridge:** Connects browser MetaMask wallet, validates network chain ID, checks issuer wallet authorization, and coordinates on-chain transactions without possessing private keys.
- **Zero-Trust Client Principle:** Frontend UI gating and disabled button states exist strictly for UX guidance. All permissions and state transitions are authoritatively enforced by the backend.

### B. Node.js + Express API Backend (`Server/`)
- **RBAC & Multi-Tenant Guard:** Enforces role permissions, institutional isolation (`institution_id`), and departmental scoping (`department_id`) on all routes.
- **Academic Correction Engine:** Orchestrates proposed record reviews and derives authoritative academic timelines (`cohort_start_year = graduation_year - 4`).
- **Authoritative Snapshot Binding:** Sources live academic metrics directly from `student_profiles` and `users` at certificate generation time.
- **PDF & Cryptographic Engine:** Formats A4 landscape diploma PDFs with vector seals, embeds registrar signature and QR code, serializes binary streams, and generates exact SHA-256 digests.
- **Blockchain Verification Service:** Validates on-chain receipts, event logs, hash equivalence, and issuer wallet authorization before confirming certificate state transitions.
- **PDF Inspector & Forensics:** Decompresses Flate content streams, parses font `/ToUnicode` CMaps, extracts rendered text coordinates, and executes dual hash + text field integrity audits.

### C. PostgreSQL Relational Store (`Database/`)
- Stores multi-tenant institutions, academic departments, authenticated users, student profiles, certificate request workflows, academic correction requests, immutable certificate snapshots, blockchain transaction receipts, and append-only audit logs.

### D. Ethereum Smart Contract (`Blockchain/contracts/CertiChain.sol`)
- OpenZeppelin `Ownable` contract deployed on local Hardhat Ethereum node.
- Stores on-chain mapping: `certificateId => CertificateRecord(certificateHash, issuerWallet, issuedAt, revokedAt, status)`.
- Enforces authorized issuer wallet permissions (`onlyAuthorizedIssuer`).
- Emits indexed events for issuance, revocation, and authority lifecycle.

### E. Local Off-Chain File Storage (`Server/storage/certificates/`)
- Persists generated PDF diploma binaries off-chain referenced by unique `storage_key`. PDFs are never stored directly on-chain.

---

## 3. Authoritative Certificate Lifecycles

### A. Initial Certificate Request Lifecycle

```text
STUDENT REQUEST
       ↓
PENDING_VERIFICATION ──── (Department Officer Rejects) ───► REJECTED (Terminal)
       ↓
DEPARTMENT_VERIFIED  ──── (Registrar Rejects) ────────────► REJECTED (Terminal)
       ↓
PENDING_APPROVAL / APPROVED
       ↓
CERTIFICATE GENERATION (PDF Created + Signature Embedded + SHA-256 Calculated)
       ↓
ISSUING (MetaMask Transaction Broadcast)
       ↓
ISSUED (Confirmed on Blockchain + Confirmed in DB)
       ↓
REVOKED (On-Chain Revocation with Mandatory Off-Chain Reason)
```

- **Rejection Behavior:** A rejected request is terminal for that workflow instance. Resubmission of a fresh request is permitted once the rejected state is finalized.
- **Authoritative Verification Timestamp:** Department Officer eligibility verification generates an authoritative server-side timestamp (`verified_at`).

---

### B. Academic Correction Lifecycle

```text
STUDENT SUBMITS PROPOSED CORRECTION
       ↓
PENDING_VERIFICATION ──── (Department Officer Rejects) ───► REJECTED (Terminal)
       ↓
DEPARTMENT_VERIFIED  ──── (Registrar Rejects) ────────────► REJECTED (Terminal)
       ↓
REGISTRAR APPROVAL
       ↓
ATOMIC DATABASE MUTATION:
  ├── student_profiles (course, roll_number, cgpa, grade, graduation_year, admission_year)
  ├── users (full_name)
  └── audit_logs (ACADEMIC_CORRECTION_APPROVED + STUDENT_ACADEMIC_RECORD_UPDATED)
```

- **Role Separation:**
  - **Student:** Submits proposed corrections with mandatory justification. Limited to at most 1 active correction.
  - **Department Officer:** Verifies departmental academic validity; cannot mutate institutional profile records.
  - **Registrar:** Performs final institutional review and executes atomic database profile mutation.

---

### C. Replacement Certificate Lifecycle & Gating

When a student requires a corrected certificate after an initial certificate has already been issued:

```text
OLD CERTIFICATE (Status: ISSUED)
       ↓
ACADEMIC CORRECTION APPROVED (Authoritative Profile Updated)
       ↓
REPLACEMENT CERTIFICATE REQUEST (Status: APPROVED, PDF Generated)
       ↓
[GATE: Backend Rejects Issuance with 409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED
       if Old Certificate is still ISSUED]
       ↓
OLD CERTIFICATE REVOKED ON-CHAIN (Status: REVOKED)
       ↓
NEW CERTIFICATE ISSUED ON-CHAIN (Status: ISSUED)
```

- **Concurrent Certificate Protection:** Two active `ISSUED` certificates cannot simultaneously exist for the same student on the blockchain or in PostgreSQL.
- **Enforced Sequence:** Old Certificate must be formally revoked on-chain before the replacement certificate can complete on-chain confirmation.

---

## 4. Mutual Exclusion & Business Rules

1. **Active Certificate Request Blocks Correction:** A student with an in-progress certificate request (`PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`, `PENDING_APPROVAL`, `APPROVED`, `ISSUING`) cannot submit an academic correction (`409 ACTIVE_CERTIFICATE_REQUEST_EXISTS`).
2. **Active Academic Correction Blocks Certificate Request:** A student with an in-progress correction (`PENDING_VERIFICATION`, `DEPARTMENT_VERIFIED`) cannot submit a certificate request (`409 CORRECTION_IN_PROGRESS`).
3. **Single Active Correction Constraint:** Only 1 active academic correction can exist per student (`409 ACTIVE_CORRECTION_EXISTS`).
4. **Resubmission on Rejection:** Terminal `REJECTED` states clear the active block, permitting the student to submit a new request or correction.
5. **Issued Certificate Protection:** A student with an active `ISSUED` certificate cannot request a duplicate certificate (`409 CERTIFICATE_ALREADY_ISSUED`).
6. **Post-Revocation Correction Requirement:** A student whose certificate was revoked must complete an approved academic correction before requesting a replacement certificate (`403 REVOKED_CERTIFICATE_CORRECTION_REQUIRED`).
7. **Post-Issuance Correction Eligibility:** Approving an academic correction after certificate issuance unlocks eligibility to request a replacement certificate (`approved_at > issued_at`).

---

## 5. Authoritative Academic Timeline

For the implemented 4-year Bachelor of Engineering program:

$$\text{cohort\_start\_year} = \text{graduation\_year} - 4$$
$$\text{cohort} = \text{`\$\{cohort\_start\_year\} – \$\{graduation\_year\}'}$$

- **Transactional Derivation:** Upon Registrar approval of a graduation year change, `admission_year` is automatically derived as `graduation_year - 4` and updated transactionally on `student_profiles`.
- **Derived Display:** Prevents independent, contradictory cohort configurations across databases, certificates, and user portals.

---

## 6. Certificate Snapshot Immutability

When a certificate is generated, authoritative academic metrics are permanently frozen into immutable snapshot columns on the `certificates` table:
- `student_name_snapshot`
- `roll_number_snapshot`
- `course_snapshot`
- `department_snapshot`
- `graduation_year_snapshot`
- `cgpa_snapshot`
- `grade_snapshot`
- `admission_year`

$$\begin{matrix}
\text{Student Profile (Mutable via Correction)} & \xrightarrow{\text{generate}} & \text{Certificate Record (Immutable Snapshot)} \\
\downarrow & & \downarrow \\
\text{Future Certificate Generation} & & \text{Historical Verification \& PDF Inspection}
\end{matrix}$$

- Subsequent academic corrections update student profiles for *future* certificate requests but **never** mutate historical certificate snapshots, PDF files, or on-chain records.

---

## 7. Cryptographic PDF Integrity & Signing Ordering

The ordering of certificate assembly is strictly deterministic:

$$\text{Certificate Data} \longrightarrow \text{Embed Registrar Signature} \longrightarrow \text{Embed QR Code} \longrightarrow \text{Finalize PDF Bytes} \longrightarrow \text{SHA-256 Digest} \longrightarrow \text{Register On-Chain}$$

1. **Registrar Signature:** Embedded script signature (`Dr. Rajesh K. Verma`) is placed above the signature line prior to document finalization.
2. **Binary Finalization:** The complete PDF binary is serialized into its permanent byte sequence.
3. **Cryptographic Fingerprint:** Deterministic SHA-256 hash calculated from exact finalized bytes.
4. **On-Chain Proof:** The SHA-256 digest is registered on the smart contract. Any post-issuance alteration to text, images, or metadata alters the SHA-256 digest and immediately invalidates verification.

---

## 8. MetaMask Issuer-Wallet Verification & Pre-Issuance Gating

- **Authoritative Issuer Wallet:** Each institution maintains a registered EVM issuer address (`institutions.wallet_address`).
- **Pre-Transaction Safety Gating:** When Registrar initiates blockchain issuance or revocation, the frontend inspects the active connected MetaMask account.
- **Mismatch Priority & Cleanup:** If a mismatched wallet is detected:
  1. The transaction flow halts before invoking MetaMask or incurring gas fees.
  2. The issuance/revocation modal is immediately closed and reset.
  3. The "Issuer Wallet Mismatch Detected" modal is rendered as the sole blocking dialog.
  4. Safe address extraction (`safeNormalizeAddress`) prevents runtime exceptions during account switching and retry.

---

## 9. On-Chain vs. Off-Chain Architecture Matrix

| Layer / Feature | Off-Chain (PostgreSQL / Local Storage) | On-Chain (Smart Contract) |
| :--- | :--- | :--- |
| **User Accounts & Credentials** | `users` (bcrypt password hashes, roles) | None (Never stored on-chain) |
| **Student Profiles & Timeline** | `student_profiles` (roll number, CGPA, cohort) | None |
| **Request & Correction Lifecycles** | `certificate_requests`, `academic_corrections` | None |
| **Digital Certificate File** | Off-chain PDF storage (`Server/storage/certificates/`) | None (PDFs are never on-chain) |
| **Certificate Integrity Proof** | `certificates.certificate_hash` (SHA-256) | `CertificateRecord.certificateHash` (bytes32) |
| **Issuance Proof & Authority** | `blockchain_transactions`, `certificates.issued_at` | `CertificateRecord.issuerWallet`, `issuedAt` |
| **Revocation Proof & Reason** | `certificates.revocation_reason` (mandatory text) | `CertificateRecord.status = REVOKED`, `revokedAt` |
| **Traceability & Auditing** | `audit_logs` (immutable event trail) | Contract indexed events (`CertificateIssued`, `CertificateRevoked`) |

---

## 10. Architectural Invariants

- **`CertiChain.sol` Stability:** Smart contract source code and deployment bytecode remain locked and are not modified casually.
- **Authoritative Backend Security:** Role enforcement, institutional scoping, and department isolation are executed authoritatively on backend APIs.
- **Cryptographic Independence:** Verification does not rely on trusting a centralized API alone; public verifiers can cross-validate PostgreSQL records against independent smart contract state.
