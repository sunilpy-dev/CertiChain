# CertiChain — Test Plan

## 1. Objective

Verify that CertiChain's core workflow, RBAC, blockchain proof, PDF integrity model, and revocation behavior work reliably for the MPR demonstration.

## 2. Test Levels

- Unit tests
- API/integration tests
- Smart contract tests
- RBAC/security tests
- PDF/hash tests
- End-to-end/manual demo tests

## 3. Authentication Tests

- Valid login succeeds.
- Invalid password fails.
- Unknown user fails.
- Password is never returned by API.
- Protected route rejects unauthenticated request.
- Inactive user cannot authenticate/use protected functions.

## 4. RBAC Tests

### Student
- Can create own request.
- Can view own certificate.
- Cannot approve.
- Cannot issue.
- Cannot revoke another certificate.

### Department Officer
- Can verify assigned/in-scope requests.
- Cannot issue.
- Cannot revoke.
- Cannot access another institution's records.

### Institution Admin
- Can approve.
- Can generate.
- Can issue.
- Can revoke within institution scope.

### Platform Admin
- Can manage institutions.
- Cannot impersonate institutional issuance authority.

### Public
- Can verify public certificate.
- Cannot access authenticated endpoints or private data.

## 5. Certificate Lifecycle Tests

Valid:
`PENDING_VERIFICATION → DEPARTMENT_VERIFIED → PENDING_APPROVAL → APPROVED → ISSUING → ISSUED`

Revocation:
`ISSUED → REVOKED`

Invalid transitions must fail.

Examples:
- Student directly setting `ISSUED`.
- Officer skipping to `ISSUED`.
- Re-issuing an already issued certificate.
- Revoking an unissued certificate.

## 6. PDF Tests

- Required fields appear.
- Certificate ID appears.
- QR appears.
- PDF opens correctly.
- Generated file is stored correctly.
- SHA-256 is 64 hexadecimal characters.
- Hash is calculated after final PDF generation.

## 7. Integrity Tests

### Test A — Original
Upload exact issued PDF.

Expected:
`hashMatch = true`
`overallResult = VALID`

### Test B — Modified CGPA
Change `8.65` to `10.00`.

Expected:
`hashMatch = false`
`overallResult = TAMPERED`
Field comparison identifies CGPA mismatch where extraction succeeds.

### Test C — Modified Name
Change a supported name field.

Expected:
Hash mismatch and field mismatch where extraction succeeds.

### Test D — Invalid/unsupported PDF
Upload non-PDF or malformed file.

Expected:
Safe validation error.

## 8. Blockchain Tests

### Contract
- Authorized issuer can issue.
- Unauthorized account cannot issue.
- Authorized issuer can revoke.
- Unauthorized account cannot revoke.
- Certificate lookup returns correct record.
- Events are emitted.

### Application
- Transaction hash is stored.
- Confirmation is required.
- Failed transaction does not produce `ISSUED`.
- Duplicate issuance is rejected.

## 9. Revocation Tests

- Registrar can revoke valid certificate.
- Student cannot revoke.
- Officer cannot revoke.
- Revocation reason is stored off-chain.
- Blockchain status becomes revoked.
- Public verification shows revoked.

## 10. Public Verification Tests

- Valid Certificate ID returns correct public record.
- Unknown Certificate ID returns not found.
- Issued certificate shows valid/issued status.
- Revoked certificate shows revoked status.
- Blockchain/application inconsistency is not silently hidden.

## 11. Security Tests

- SQL injection payloads are rejected/safely handled.
- Path traversal attempts fail.
- Oversized uploads fail.
- Unsupported file types fail.
- Unauthorized API calls return `403`.
- Unauthenticated calls return `401`.
- Secrets are absent from responses/logs.
- Private keys are absent from repository.

## 12. Manual End-to-End Demo

Execute in this exact order:

1. Login as Student.
2. Create B.E. certificate request.
3. Login as Department Officer.
4. Verify eligibility.
5. Login as Registrar.
6. Approve request.
7. Generate certificate.
8. Connect authorized MetaMask wallet.
9. Issue certificate on local blockchain.
10. Confirm transaction.
11. Show issued certificate and QR.
12. Open public verification through QR.
13. Verify Certificate ID and blockchain proof.
14. Upload original PDF.
15. Show successful integrity verification.
16. Create a modified copy with changed CGPA.
17. Upload modified PDF.
18. Show hash mismatch and field mismatch.
19. Revoke certificate as Registrar.
20. Verify publicly again.
21. Show `REVOKED`.

## 13. Acceptance Gate

The project is ready for final demonstration only when:

- core workflow passes,
- RBAC passes,
- smart contract tests pass,
- original PDF passes integrity check,
- modified PDF fails,
- revocation works,
- public verification works,
- no secrets are committed,
- dependency/security checks are acceptable,
- application can be reset/restarted reliably.

## 14. Regression Rule

Every major change must run the relevant tests before being considered complete. Never claim success based only on compilation.
