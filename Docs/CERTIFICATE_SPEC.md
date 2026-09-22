# CertiChain — Certificate Specification

## 1. Primary Certificate Specification

**Type:** Bachelor of Engineering (B.E.) Degree Certificate  
**Format:** A4 Landscape (`841.89 × 595.28` points / `297 × 210` mm)  
**Engine:** `pdf-lib` vector document generation with custom font mapping  
**Storage Architecture:** Off-chain local file storage (`Server/storage/certificates/<certificate_id>.pdf`) with cryptographic on-chain hash registration.

---

## 2. Certificate Identifier (Certificate ID)

- **Format:** `CERT-YYYY-NNNNNN` (e.g., `CERT-2026-000001`)
- **Generation:** Server-side sequential allocation with fallback padding.
- **Scope:** Globally unique, immutable, safe for public QR routing and verification lookup.

---

## 3. Standardized Visual Layout & Elements

The certificate layout incorporates official academic diploma styling:

1. **Header & Institutional Seal:** Official university seal vector graphics, classical serif typography, and institution name.
2. **Recipient Details:** Student Full Legal Name, Department-Prefixed Roll Number.
3. **Degree & Academic Timeline:** Degree program title, Academic Cohort (`Cohort: ${admissionYear} – ${graduationYear}` derived as `graduationYear - 4`), and Graduation Year.
4. **Performance Metrics:** Cumulative Grade Point Average (CGPA) and Division / Honors classification.
5. **Issuing Authority & Digital Signature:**
   - Script signature (`Dr. Rajesh K. Verma`) rendered above the Registrar signature line.
   - Issuing authority title and calendar Issue Date (`issue_date`).
6. **Verification QR Code:** High-contrast QR code generated via `qrcode`, pointing directly to the public verification URL (`${clientUrl}/verify/${certificateId}`).
7. **Security Border:** Multi-tiered guilloche border with gold corner accents and integrity verification instructions.

---

## 4. Authoritative Snapshot & Derivation Rules

### A. Authoritative Source Binding
At the moment of certificate generation (`POST /api/certificate-requests/:id/generate`), the backend queries the authoritative `student_profiles` and `users` tables directly. It **never** uses stale request payloads or client-supplied metrics.

### B. Authoritative Academic Timeline Derivation
For 4-year Bachelor of Engineering programs:
$$\text{admission\_year} = \text{graduation\_year} - 4$$
$$\text{cohort} = \text{`\$\{graduation\_year - 4\} – \$\{graduation\_year\}'}$$
Example: Graduation Year 2026 derives Cohort `2022 – 2026`.

### C. Permanent Snapshot Immutability
The generated certificate record permanently freezes the recipient's academic snapshot:
- `student_name_snapshot`
- `roll_number_snapshot`
- `course_snapshot`
- `department_snapshot`
- `graduation_year_snapshot`
- `cgpa_snapshot`
- `grade_snapshot`
- `admission_year`

Subsequent academic profile corrections modify the student's live profile for *future* certificates but **never mutate historical certificate snapshots, PDF documents, or on-chain digests**.

---

## 5. Cryptographic Hashing & Signing Ordering

The generation and hashing pipeline follows a strict cryptographic ordering:

```text
Student Profile Data Fetched
             ↓
PDF Diploma Layout Formatted
             ↓
Registrar Signature Embedded (Dr. Rajesh K. Verma)
             ↓
Public Verification QR Code Embedded
             ↓
PDF Document Stream Serialized (.save())
             ↓
SHA-256 Binary Hash Computed (crypto.createHash('sha256'))
             ↓
PDF Saved to Off-Chain Storage Key
             ↓
SHA-256 Registered in Database (certificates.certificate_hash)
             ↓
Registrar Issues Certificate on Blockchain with SHA-256 Digest
```

### Why Ordering Matters:
1. The Registrar signature and QR code are integral visual elements of the final document.
2. Generating the SHA-256 digest on the finalized byte stream guarantees that **any subsequent alteration to text, signatures, seals, or metadata alters the SHA-256 digest and causes immediate verification failure**.

---

## 6. Public Verification & PDF Forensic Inspection

### A. Zero-Trust Public Verification (`GET /api/certificates/public/verify/:id`)
- Queries the PostgreSQL record and compares `certificate_hash` against the on-chain smart contract record fetched via JSON-RPC.
- Reports clear verdicts: `VALID`, `REVOKED`, `INTEGRITY_MISMATCH`, `NOT_FOUND`, or `BLOCKCHAIN_UNAVAILABLE`.
- Strict data sanitization filters out all private identifiers and passwords.

### B. Cryptographic PDF Document Inspection (`POST /api/certificates/inspect`)
- Accepts uploaded PDF files, computes the exact SHA-256 binary digest, and matches against the blockchain registry.
- Performs forensic content stream inspection:
  1. Decompresses Flate streams (`zlib.inflateSync`).
  2. Resolves custom font `/ToUnicode` CMaps to decode glyph IDs without corrupting character spacing.
  3. Reconstructs text coordinates (`Tm`, `Td`, `Tj`, `TJ`) and extracts: Graduate Name, Roll Number, CGPA, Cohort, Graduation Year, and Issue Date.
  4. Renders side-by-side verification matrix highlighting any modified or tampered academic fields.
