# CertiChain — Security Specification

## 1. Security Philosophy & Architecture

CertiChain is engineered with a **zero-trust defense-in-depth model**:
- Client inputs and browsers are untrusted.
- Blockchain nodes are treated as an independent state verification layer.
- PostgreSQL enforces relational integrity and multi-tenant scoping.
- Cryptographic digests bind physical PDF binaries deterministically.
- All authorization decisions are computed authoritatively on the backend.

---

## 2. Authentication & Credential Protection

1. **Password Security:** Passwords hashed using `bcryptjs` with 10 salt rounds. Plaintext passwords are never stored or logged.
2. **JWT Security:** Stateless JSON Web Tokens signed with server-side secrets (`JWT_SECRET`) containing user ID, role, and tenant scopes. Expired or tampered tokens are rejected with `401 UNAUTHORIZED`.
3. **User Enumeration Protection:** Authentication failure messages are generic (`"Invalid email or password"`) across all login attempts.
4. **Privilege Escalation Prevention:** Self-registration endpoint (`/api/auth/register`) strictly permits `STUDENT` accounts. Privileged roles (`PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`) can only be provisioned by authorized administrative workflows.

---

## 3. Multi-Tenant RBAC & Resource Scoping

1. **Authoritative Backend Scoping:**
   - Platform Admin: Global platform management.
   - Institution Admin (Registrar): Scoped strictly to `institution_id`.
   - Department Officer: Scoped strictly to assigned `department_id` within `institution_id`.
   - Student: Strictly isolated to own profile (`user_id` / `student_id`).
2. **Anti-Bypass Protection:** Direct API calls, crafted HTTP payloads, and URL manipulation are checked on every protected endpoint before executing database queries or business logic.

---

## 4. Blockchain & Issuer-Wallet Security

1. **Private Key Sovereignty:** Private keys never touch CertiChain servers, environment variables, or databases. Signing is handled exclusively in the user's MetaMask extension.
2. **On-Chain Authorization (`CertiChain.sol`):** The smart contract enforces `onlyAuthorizedIssuer` on `issueCertificate` and `revokeCertificate`, rejecting unauthorized addresses.
3. **Pre-Transaction Safety Gating:** Frontend cross-references the connected MetaMask account against the institutional registered issuer wallet, halting the flow on mismatch before any gas transaction is created.
4. **Independent On-Chain Verification:** Backend independent verification (`blockchainService.verifyCertificateIssuance`) validates mined transaction receipts, confirms event parameters, and asserts hash equivalence with the stored record.
5. **No Blind Trust of Hashes:** Zero-hash (`0x0000...`) or arbitrary transaction hashes from clients are rejected.

---

## 5. Academic Consistency & Replacement Security

1. **Authoritative Timeline Derivation:** For the 4-year B.E. program, `admission_year = graduation_year - 4`. This derivation prevents students or officers from asserting inconsistent cohort timelines.
2. **Authoritative Generation Snapshot:** Live database records from `student_profiles` and `users` are queried at generation time, preventing stale request payloads from contaminating degree certificates.
3. **Immutable Historical Snapshots:** Generating or correcting records never mutates historical certificate records or SHA-256 hashes.
4. **Concurrent Certificate Conflict Prevention:** Attempting to issue a replacement certificate while a prior certificate is active (`ISSUED`) is rejected with `409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`. The prior certificate must be formally revoked on-chain first.

---

## 6. Cryptographic PDF Integrity & Forensic Security

1. **Deterministic Byte Hashing:** SHA-256 binary hash digest is computed across the serialized PDF bytes only **after** the Registrar signature and QR code are embedded.
2. **Forensic Content Stream Auditing:** The PDF Inspector decompresses Flate streams, resolves font `/ToUnicode` CMaps, reconstructs text coordinate streams, and cross-checks rendered text against database records.
3. **Upload Security:** Uploaded files for verification are processed in memory with strict MIME type checking, size caps (10 MB), and safe error handling without filesystem path traversal risks.

---

## 7. Append-Only Audit Logging

Critical security and state transitions produce immutable records in `audit_logs`:
- `USER_REGISTERED`, `USER_LOGIN`
- `ISSUER_WALLET_ROTATED`
- `CERTIFICATE_REQUEST_VERIFIED`, `CERTIFICATE_REQUEST_APPROVED`, `CERTIFICATE_REQUEST_REJECTED`
- `ACADEMIC_CORRECTION_VERIFIED`, `ACADEMIC_CORRECTION_REJECTED`, `ACADEMIC_CORRECTION_APPROVED`
- `STUDENT_ACADEMIC_RECORD_UPDATED`
- `CERTIFICATE_GENERATED`
- `CERTIFICATE_ISSUED_ON_BLOCKCHAIN`
- `CERTIFICATE_REVOKED_ON_BLOCKCHAIN`

Audit records capture `actor_user_id`, `institution_id`, `action`, `entity_type`, `entity_id`, structured `metadata` (before/after snapshots), client `ip_address`, and server timestamp (`created_at`).

---

## 8. Security Invariants Checklist

- [x] `CertiChain.sol` source and bytecode remain unmodified.
- [x] Smart contract private keys are never stored on backend or in Git.
- [x] Backend RBAC remains the authoritative security boundary.
- [x] Historical certificates remain immutable snapshots.
- [x] Public verification remains unauthenticated and safe from PII leakage.
- [x] Multi-tenant isolation prevents cross-tenant data access.
- [x] Active certificate replacement requires on-chain revocation of prior certificate.
- [x] UI button states are supplemented by authoritative backend validation.
