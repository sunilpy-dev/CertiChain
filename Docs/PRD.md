# CertiChain — Product Requirements Document

**Version:** 1.0  
**Status:** Locked MVP Specification  
**Project:** Blockchain-Based Academic Certificate Issuance & Verification Platform  
**Primary Certificate Type:** B.E. Degree Certificate  
**Target:** 4-day MPR / academic project

---

## 1. Product Overview

CertiChain is a blockchain-based academic certificate issuance and verification platform. It allows an educational institution to verify certificate eligibility, approve and issue a standardized digital B.E. degree certificate, register cryptographic proof of the finalized PDF on an Ethereum-compatible blockchain, and provide public verification through a QR code or Certificate ID.

The blockchain provides a tamper-evident trust layer. The certificate PDF itself is stored off-chain.

## 2. Problem Statement

Traditional digital certificate verification depends heavily on centralized institutional records. A verifier may need to trust a database or contact the institution to determine whether a certificate was genuinely issued, remains valid, or has been modified.

CertiChain addresses this by recording the cryptographic fingerprint of the finalized certificate on blockchain.

The PDF is hashed using SHA-256:

`Final PDF → SHA-256 → Certificate Hash → Blockchain`

The PDF is never stored on-chain.

## 3. Product Goal

Demonstrate a complete and meaningful blockchain-based certificate lifecycle:

`Request → Academic Verification → Approval → PDF Generation → Hashing → Blockchain Issuance → QR Verification → PDF Integrity Verification → Revocation`

Blockchain must solve a genuine authenticity, integrity, and revocation trust problem and must not be merely a decorative transaction log.

## 4. Users and Roles

### Platform Admin
- Register/manage institutions.
- Manage institution administrators.
- View platform-level information and audit information.
- Cannot issue or revoke certificates on behalf of institutions.

### Institution Admin / Registrar
- Manage institution users.
- Review verified certificate requests.
- Approve requests.
- Generate certificates.
- Issue certificates through the authorized institution wallet.
- View blockchain transaction information.
- Revoke issued certificates.
- Verify certificates.

### Department Officer
- View assigned students.
- Review academic information.
- Verify eligibility.
- Forward or reject certificate requests.
- Cannot issue or revoke certificates.

### Student
- Register/login.
- Maintain profile.
- Request certificates.
- View request status.
- View/download/share issued certificates.
- Verify certificates.
- Cannot issue, modify, or revoke certificates.

### Public Verifier
- No account required.
- Verify using QR or Certificate ID.
- View permitted official certificate details.
- Upload a standardized CertiChain PDF for integrity verification.
- Cannot modify application data.

## 5. Certificate Lifecycle

The locked MVP lifecycle is:

`PENDING_VERIFICATION`
→ `DEPARTMENT_VERIFIED`
→ `PENDING_APPROVAL`
→ `APPROVED`
→ `ISSUING`
→ `ISSUED`
→ `REVOKED`

`REJECTED` may occur from applicable review stages.

### Lifecycle rules

- Department Officer verifies academic eligibility.
- Registrar approves certificate issuance.
- Registrar initiates issuance using the authorized MetaMask wallet.
- `ISSUING` represents an in-progress blockchain transaction.
- A certificate must not become `ISSUED` until the blockchain transaction succeeds/confirmations are obtained.
- Failed blockchain issuance must not be falsely recorded as `ISSUED`.
- Issued certificate data is not silently editable.
- Correction/reissue workflows are outside the MVP.
- Revocation is available only to the Registrar/Institution Admin.

## 6. Certificate Data

The MVP supports one primary certificate type: B.E. Degree Certificate.

The certificate includes:
- Certificate ID
- Student name
- Roll number
- Course
- Department
- Academic/graduation year
- CGPA/grade
- Issuing institution
- Issuing authority
- Issue date
- QR code
- Verification information

The data model should permit future certificate types without redesigning the entire system.

## 7. Blockchain Responsibility

### On-chain
- Certificate ID
- Certificate SHA-256 hash
- Issuer wallet
- Issuance timestamp
- Current status
- Relevant revocation timestamp/status data

### Off-chain PostgreSQL
- Users
- Institutions
- Departments
- Student profiles
- Academic information
- Certificate requests
- Certificate metadata
- Local file storage references
- Blockchain transaction metadata
- Audit logs

### Never on-chain
- Passwords
- JWTs
- Private keys
- Full sensitive student records
- PDF files

## 8. Certificate Hashing

The finalized PDF is hashed with SHA-256 before blockchain registration.

The resulting hash is the certificate's digital fingerprint.

If the PDF is modified, its SHA-256 hash changes.

## 9. QR Verification

The QR code contains a verification URL or Certificate ID, not the entire certificate data.

Flow:

`QR → Certificate ID/URL → Public Verification Page → Backend → PostgreSQL + Blockchain → Result`

A normal phone camera is sufficient for the MVP. An in-browser camera QR scanner is out of scope.

## 10. PDF Integrity Verification

A verifier can upload the received CertiChain PDF.

Flow:

`Uploaded PDF → SHA-256 → Compare with blockchain-registered hash`

- Matching hash: exact digital document integrity verified.
- Mismatching hash: document has changed from the issued version.

Because CertiChain controls its own standardized PDF template, the system may also extract known structured fields and compare them with official data.

Example:

- Official CGPA: 8.65
- Uploaded CGPA: 10.00
- Result: mismatch / certificate modified

OCR is not used.

JPG/PNG verification is not part of the MVP.

## 11. Public Verification Information

A public verifier may see:
- Certificate ID
- Student name
- Course
- Department
- Academic/graduation year
- Issue date
- Issuing institution
- Issuing authority
- Certificate status
- Blockchain proof/transaction reference where appropriate

Private account information and unnecessary sensitive data must not be exposed.

## 12. Revocation

Only the Institution Admin/Registrar can revoke an issued certificate.

The revocation status is recorded on-chain.

The revocation reason is stored off-chain.

The original issuance proof remains available; the certificate status changes to `REVOKED`.

## 13. Wallet Model

MetaMask is used by the authorized institution issuer.

The institution wallet signs the blockchain issuance/revocation transaction.

Private keys must never be stored in:
- PostgreSQL,
- source code,
- frontend code,
- backend configuration files committed to Git.

The backend must not pretend to be the user's wallet.

## 14. Storage

Certificate PDFs are stored on the local server filesystem for the MVP.

Conceptual structure:

```text
backend/
└── storage/
    └── certificates/
        ├── CERT-2026-000001.pdf
        └── CERT-2026-000002.pdf
```

The database stores a controlled storage identifier/key rather than exposing machine-specific absolute paths.

Actual student PDFs must not be committed to GitHub. Dummy data should be used for repository demonstrations.

## 15. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| UI | Tailwind CSS |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| Authentication | JWT + secure password hashing |
| Smart Contract | Solidity |
| Contract Libraries | OpenZeppelin |
| Local Blockchain | Hardhat |
| Wallet | MetaMask |
| Blockchain SDK | ethers.js |
| PDF Generation | pdf-lib |
| QR Generation | qrcode |
| Hashing | Node.js crypto / SHA-256 |
| PDF Text Extraction | Node PDF text extraction library |
| File Storage | Local filesystem |
| Version Control | Git + GitHub |

The project is designed to run locally without paid cloud services or real cryptocurrency.

## 16. Mandatory MVP Features

### Authentication
- Login
- Registration where applicable
- Backend-enforced RBAC

### Institution
- Institution management
- Institution users
- Authorized issuer wallet

### Student
- Profile
- Certificate request
- Request status
- Certificate viewing
- Certificate download

### Department
- Academic verification
- Request approval/rejection at department stage

### Registrar
- Certificate approval
- PDF generation
- Blockchain issuance
- Transaction information
- Certificate revocation

### Blockchain
- Smart contract
- Certificate registration
- Certificate lookup
- Certificate status
- Revocation
- Transaction reference

### Verification
- QR verification
- Certificate ID verification
- PDF upload
- SHA-256 integrity verification
- Basic standardized-field comparison

### Auditability
- Certificate lifecycle history
- Blockchain transaction information
- Important system actions

## 17. Out of Scope

The MVP does not include:
- IPFS
- Cloud storage
- Paid APIs
- Ethereum mainnet
- Real cryptocurrency
- OCR
- JPG/PNG certificate verification
- Mobile application
- Native iOS/Android app
- Email/SMS infrastructure
- AI document verification
- Advanced analytics
- Multi-university production deployment
- Advanced correction/reissue workflow
- Complex ERP integration
- Biometric authentication
- In-browser QR camera scanner
- Cryptocurrency payments
- NFT certificates

## 18. Security Requirements

The system must:
1. Hash passwords before storage.
2. Never store plaintext passwords.
3. Never store private blockchain keys.
4. Enforce RBAC on backend APIs.
5. Validate uploaded files.
6. Restrict certificate file access.
7. Prevent students from issuing certificates.
8. Prevent Department Officers from issuing certificates.
9. Prevent unauthorized revocation.
10. Avoid unnecessary personal information on-chain.
11. Validate blockchain transaction success before marking a certificate `ISSUED`.
12. Store secrets/configuration through environment variables.
13. Maintain important audit records.

## 19. Four-Day Priority

### Priority 1 — Core demonstration
`RBAC → Request → Academic Verification → Approval → PDF → SHA-256 → Blockchain Issuance → QR → Public Verification → PDF Tamper Detection → Revocation`

### Priority 2
- Polished dashboards
- Audit history
- Better error handling
- Transaction details
- UI refinement

### Priority 3
Optional enhancements only if the core flow is stable.

No enhancement may compromise the mandatory end-to-end flow.

## 20. Success Criteria

The project succeeds when the following can be demonstrated end-to-end:

1. Student requests a B.E. certificate.
2. Department Officer verifies eligibility.
3. Registrar approves the request.
4. CertiChain generates the standardized PDF.
5. SHA-256 hash is calculated.
6. Authorized MetaMask wallet registers the certificate on the local blockchain.
7. Certificate becomes `ISSUED`.
8. QR code opens public verification.
9. Public verifier can verify the Certificate ID and official status.
10. Original PDF passes integrity verification.
11. Modified PDF fails integrity verification.
12. A modified field such as CGPA can be identified through standardized field comparison where extraction succeeds.
13. Registrar revokes the certificate.
14. Public verification shows `REVOKED`.

## 21. Core Non-Negotiable Principle

CertiChain is not a normal CRUD certificate system with a blockchain transaction attached.

Blockchain must provide meaningful:
- authenticity evidence,
- document integrity evidence,
- issuer evidence,
- and revocation state.

The application database manages operational workflow and metadata; blockchain provides the independent tamper-evident proof layer.

---

**End of PRD**
