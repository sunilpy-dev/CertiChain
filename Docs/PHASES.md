# CertiChain — Implementation Phases

## Rules

- Complete phases in order unless a dependency requires otherwise.
- Do not begin a later phase by inventing missing requirements.
- A phase is complete only when its acceptance criteria are met.
- Protect the end-to-end demo path above cosmetic enhancements.
- If time becomes constrained, reduce polish before reducing core functionality.

---

## PHASE 0 — Foundation

### Objective
Establish project documentation, scope, architecture decisions, and safe development rules.

### Deliverables
- Documentation set
- Repository structure
- Git initialization
- Environment configuration strategy
- Dependency security policy

### Acceptance
- Agent can identify source of truth.
- No architectural ambiguity blocks implementation.

---

## PHASE 1 — Project Setup

### Objective
Create frontend, backend, blockchain, and database foundations.

### Tasks
- Initialize React/Vite frontend.
- Initialize Node/Express backend.
- Initialize Hardhat/Solidity workspace.
- Configure PostgreSQL connection.
- Configure environment variables.
- Establish base folder structure.
- Add safe dependency lockfiles.

### Acceptance
- Frontend starts.
- Backend starts.
- Hardhat network/contracts compile.
- Database connection can be validated.
- No secrets committed.

---

## PHASE 2 — Database + Backend Foundation

### Objective
Implement core relational schema and backend structure.

### Tasks
- Users/roles.
- Institutions/departments.
- Student profiles.
- Academic records.
- Certificate requests.
- Certificate metadata.
- Blockchain transaction metadata.
- Audit records.
- Migrations/seed strategy.

### Acceptance
- Schema is relational and consistent with specifications.
- Basic CRUD/service structure exists.
- Dummy seed data works.

---

## PHASE 3 — Authentication + RBAC

### Objective
Secure application access.

### Tasks
- Registration/login.
- Password hashing.
- JWT/session handling.
- Authentication middleware.
- Role middleware.
- Resource/institution ownership checks.
- Role-specific route protection.

### Acceptance
- Each role can access only permitted APIs.
- Unauthorized privileged actions return appropriate errors.
- Student cannot issue/revoke.

---

## PHASE 4 — Certificate Request Workflow

### Objective
Implement the off-chain certificate lifecycle.

### Tasks
- Student request.
- Department review.
- Eligibility verification.
- Rejection.
- Registrar review.
- Approval.
- Status transitions.
- Audit events.

### Acceptance
A request can travel from student submission to `APPROVED` using the correct roles and transitions.

---

## PHASE 5 — Certificate Generation + QR

### Objective
Generate the standardized certificate.

### Tasks
- Certificate template.
- Certificate ID generation.
- PDF generation.
- QR generation.
- Verification URL.
- Local PDF storage.
- SHA-256 generation.
- Certificate metadata persistence.

### Acceptance
An approved request produces a readable standardized PDF with QR and deterministic stored metadata.

---

## PHASE 6 — Smart Contract

### Objective
Implement the certificate proof contract.

### Tasks
- Certificate structure.
- Issuer authorization.
- Issue/register operation.
- Lookup.
- Revocation.
- Events.
- Contract tests.
- Local deployment.

### Acceptance
Authorized wallet can issue/revoke; unauthorized wallet is rejected.

---

## PHASE 7 — Blockchain Issuance

### Objective
Connect Registrar workflow to MetaMask/blockchain.

### Tasks
- Wallet connection.
- Transaction preparation.
- Transaction confirmation.
- Error handling.
- Transaction hash persistence.
- `ISSUING → ISSUED` transition.

### Acceptance
A real local blockchain transaction registers the certificate hash and the application reflects the confirmed result.

---

## PHASE 8 — Public Verification

### Objective
Allow anyone to verify a certificate.

### Tasks
- QR verification URL.
- Certificate ID lookup.
- PostgreSQL + blockchain verification.
- Public result page.
- Status display.
- Blockchain proof display.

### Acceptance
A valid issued certificate can be verified without login.

---

## PHASE 9 — PDF Integrity Verification

### Objective
Detect modified certificate PDFs.

### Tasks
- Secure PDF upload.
- File validation.
- SHA-256 calculation.
- Blockchain hash comparison.
- Standardized field extraction.
- Field comparison result.
- Clear tampering result.

### Acceptance
Original PDF passes. A modified PDF fails. A changed supported field can be shown where extraction succeeds.

---

## PHASE 10 — Multi-Tenant Institutional RBAC, Scoping & Revocation

### Objective
Implement multi-tenant institutional isolation, department-level scoping, and trustworthy certificate revocation.

### Tasks
- Multi-tenant relational schema (`institutions.email_domain`, `departments.uq_institution_dept_code`).
- Platform Admin institution and department management.
- Authority provisioning (`INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`) with domain validation.
- Department Officer department-locking and roll-number code validation.
- Registrar-only revoke action with off-chain reason and on-chain status tracking.
- Audit records for all authority mutations.

### Acceptance
- Multi-tenant boundaries strictly isolate institution data.
- Department Officers are strictly scoped to their assigned departments.
- A revoked certificate remains traceable but is publicly shown as `REVOKED`.

---

## PHASE 10.0.2 — Institutional Identity, Derived Student Subdomain & Issuer-Wallet Safety

### Objective
Establish institutional email domain enforcement, derived student subdomains, institutional issuer-wallet lifecycle, and pre-issuance MetaMask safety gating.

### Tasks
- Institutional base domain configuration (`institutions.email_domain`).
- Derived student email subdomain architecture (`username@student.<institution.email_domain>`).
- EVM address validation and checksumming (`ethers.getAddress`).
- Issuer-wallet rotation with immutable audit logs (`ISSUER_WALLET_ROTATED`).
- Pre-issuance MetaMask wallet safety matching with blocking `WalletMismatchModal`.
- Backend missing-wallet issuance rejection (`400 MISSING_INSTITUTION_WALLET`).
- Academic timeline validation (`graduationYear >= admissionYear`) and responsive metric layout.

### Acceptance
- Authority accounts use `@<email_domain>` and student accounts strictly use `@student.<email_domain>`.
- Mismatched or unconfigured issuer wallets are blocked before incurring blockchain gas fees.
- All integration suites pass with 100% success (191/191 tests).

---

## PHASE 11 — UI/UX Completion

### Objective
Implement approved Stitch/design specifications.

### Tasks
- Dashboards.
- Navigation.
- Forms.
- Tables.
- Certificate views.
- Verification page.
- Loading/error/empty states.
- Responsive layouts.

### Acceptance
All core roles can complete their workflows through the UI.

---

## PHASE 12 — Testing + Demo Hardening

### Objective
Make the project reliable for evaluation.

### Tasks
- Unit tests.
- API integration tests.
- Smart contract tests.
- RBAC tests.
- End-to-end/manual demo.
- Tampering test.
- Revocation test.
- Error-path testing.
- Seed/reset procedure.
- README/demo instructions.

### Acceptance
The complete success scenario in `PRD.md` works from start to finish.

---

## Final Demo Order

1. Student login.
2. Student requests certificate.
3. Officer verifies.
4. Registrar approves.
5. PDF generated.
6. MetaMask transaction.
7. Blockchain confirmation.
8. Certificate issued.
9. QR/Certificate ID public verification.
10. Original PDF integrity check.
11. Modify CGPA in a copy.
12. Upload modified PDF and show failure.
13. Registrar revokes.
14. Verify again and show `REVOKED`.
