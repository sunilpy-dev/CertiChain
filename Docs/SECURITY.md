# CertiChain — Security Specification

## 1. Security Goals

Protect:
- user accounts,
- student data,
- certificate files,
- issuer authority,
- blockchain integrity,
- API authorization,
- dependency supply chain.

## 2. Authentication

- Passwords must be securely hashed.
- Never store plaintext passwords.
- Authentication tokens/secrets must not be hard-coded.
- Use secure environment configuration.
- Apply appropriate expiration/rotation rules to authentication credentials.

## 3. Authorization

Backend APIs must enforce:
- authentication,
- role,
- institution scope,
- department scope,
- resource ownership.

Frontend route guards are convenience only.

## 4. Blockchain Security

- Private keys remain in MetaMask.
- Never put private keys in `.env`, source, database, or Git.
- Smart contract must enforce authorized issuer.
- Validate transaction receipt/confirmation.
- Never trust a client-provided transaction hash without verifying the transaction.
- Never mark certificates issued before successful confirmation.
- Never store PDFs on-chain.

## 5. Certificate Security

- Certificate IDs must be generated server-side.
- Issued snapshot data must be protected from silent modification.
- SHA-256 must be calculated from the exact finalized PDF bytes.
- Hashes must be compared securely.
- Revocation must be controlled and auditable.

## 6. File Upload Security

Uploaded PDFs are untrusted.

Apply:
- size limits,
- MIME/type checks,
- file signature/content checks,
- safe temporary storage,
- parser error handling,
- path traversal prevention,
- controlled cleanup.

Never construct filesystem paths directly from arbitrary user input.

## 7. File Access

Do not expose:
- absolute server paths,
- storage directories,
- directory listings.

Use controlled backend routes.

## 8. Input Validation

Validate all:
- request bodies,
- query parameters,
- path parameters,
- uploaded files,
- Certificate IDs,
- wallet addresses,
- state transitions.

Do not rely only on frontend validation.

## 9. Database Security

- Use parameterized queries/ORM.
- Apply least-privilege database credentials.
- Use foreign keys and constraints.
- Do not store secrets in metadata/audit logs.
- Do not expose raw database errors to clients.

## 10. Public Verification Privacy

Expose only explicitly approved public fields.

Do not expose:
- email,
- password hashes,
- internal database IDs,
- private audit information,
- filesystem paths,
- unnecessary personal information.

## 11. Auditability

Record important actions:
- login/security events where appropriate,
- certificate request,
- verification,
- approval,
- issuance,
- blockchain transaction,
- revocation,
- administrative changes.

Audit metadata must not contain secrets.

## 12. Dependency Security

Follow `DEPENDENCY_SECURITY.md`.

If a package or download is suspicious or affected by an unresolved serious vulnerability, stop and investigate before installation.

## 13. Environment Security

Use:
- `.env` for local secrets,
- `.env.example` without real secrets,
- `.gitignore` for secrets and local storage.

Never commit:
- `.env`,
- wallet seeds,
- private keys,
- real student documents,
- database passwords,
- API keys.

## 14. Error Handling

Errors returned to users must be safe and useful.

Do not expose:
- stack traces,
- SQL queries,
- filesystem internals,
- private configuration,
- secrets.

Log technical details securely on the server when appropriate.

## 15. Threat Scenarios

The system must be designed against:

1. Student attempting privileged API access.
2. Department Officer attempting issuance.
3. Unauthorized wallet attempting smart-contract issuance.
4. Modified certificate PDF.
5. Forged Certificate ID.
6. QR copied to a different modified document.
7. Path traversal through file handling.
8. Malicious PDF upload.
9. Compromised dependency.
10. Database/blockchain inconsistency.
11. Replay/duplicate issuance attempts.
12. Accidental post-hash PDF modification.

## 16. Security Priority

When functionality and security conflict, do not weaken security merely to make the demo work. Prefer a smaller secure implementation.
