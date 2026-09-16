# CertiChain — Project Rules

> **Purpose:** Non-negotiable rules for the CertiChain project.
> These rules apply to Antigravity, contributors, and generated code.

---

## 1. Architecture Rules

1. Do not change the approved architecture, technology stack, or core workflow without explicit approval.
2. Use the existing project structure:
   - `Client/` — React + Vite frontend
   - `Server/` — Node.js + Express backend
   - `Blockchain/` — Solidity contract and Hardhat configuration
   - `Database/` — database-related scripts/documentation
3. Do not replace PostgreSQL, Hardhat, MetaMask, ethers.js, Solidity/OpenZeppelin, local PDF storage, or other locked technologies without approval.
4. Prefer the smallest complete implementation that satisfies the current phase.

---

## 2. Blockchain Rules

1. Blockchain must solve a real trust, integrity, verification, or revocation problem.
2. Do not build a normal CRUD system and merely add a blockchain transaction for appearance.
3. The blockchain is the tamper-evident proof layer for certificate issuance and revocation.
4. Store only required proof/metadata on-chain:
   - certificate ID
   - certificate hash
   - issuer wallet
   - issuance timestamp
   - status/revocation information
5. Never store full certificate PDFs or sensitive personal data on-chain.
6. Never store passwords, JWTs, private keys, or secrets on-chain.
7. Never hard-code private keys, seed phrases, or credentials in source code.
8. A certificate must not become `ISSUED` until the required blockchain transaction succeeds and the application has the required confirmation/result.
9. Blockchain transaction failures must be represented honestly; never fake successful issuance.
10. Issuer authorization must be enforced by the smart contract/wallet model as well as the backend.

---

## 3. RBAC Rules

1. Backend authorization is mandatory. Hiding UI controls is not security.
2. Platform Admin manages platform/institution administration but does not issue certificates.
3. Institution Admin/Registrar can approve, generate, issue, verify, and revoke according to the workflow.
4. Department Officer can verify academic eligibility and reject/forward requests but cannot issue or revoke certificates.
5. Students can request, view, download, and share their certificates but cannot issue or revoke them.
6. Public verifiers do not need an account to perform public verification.
7. Never trust a role supplied by the frontend.
8. Every protected endpoint must verify authentication and authorization server-side.

---

## 4. Certificate Rules

1. The primary MVP certificate is the B.E. Degree Certificate.
2. Issued certificates use a finalized snapshot of the relevant academic/certificate fields.
3. Do not silently modify an issued certificate.
4. Reissue/correction workflows are outside the MVP unless explicitly approved.
5. Generate the final PDF first, then hash the exact finalized PDF bytes.
6. The blockchain hash must correspond to the exact PDF presented for integrity verification.
7. QR codes must contain a verification URL/identifier, not sensitive certificate data.
8. QR verification and PDF integrity verification are separate capabilities:
   - QR/Certificate ID verifies issuance/status.
   - PDF upload verifies exact digital-file integrity.
9. MVP PDF integrity verification supports the project's standardized PDF format only.
10. Do not add OCR, JPG/PNG certificate verification, or arbitrary document interpretation without approval.

---

## 5. Data & Privacy Rules

1. Use PostgreSQL for application data.
2. Store certificate PDFs locally for the zero-budget MVP.
3. Database records should use controlled storage references rather than machine-specific absolute paths.
4. Never commit real student personal data, certificates, credentials, private keys, or secrets to Git.
5. Use dummy/test data during development and demonstrations.
6. Minimize personal data returned by public verification endpoints.
7. Validate and sanitize user-controlled input at trust boundaries.
8. Log security-relevant actions without exposing passwords, tokens, private keys, or unnecessary sensitive data.

---

## 6. Dependency & Supply-Chain Rules

1. Do not install packages merely because an AI agent suggests them.
2. Before adding a dependency, check:
   - official package/repository source
   - maintainer/project legitimacy
   - current stable version
   - known security advisories
   - maintenance/activity
   - license
   - compatibility with this project
3. Never install obvious typosquats, suspicious packages, abandoned packages, unofficial forks, or malicious-looking modules.
4. Do not use deprecated libraries when a maintained official alternative exists.
5. Prefer the latest stable and security-safe compatible version rather than blindly using `latest`.
6. Tailwind CSS should use the stable v4+ line unless a documented compatibility/security reason requires otherwise.
7. For libraries such as Axios, use a currently supported version with known vulnerabilities addressed; a historical vulnerability does not automatically make the entire library prohibited.
8. Avoid unnecessary dependencies. Prefer built-in platform functionality when practical.
9. Preserve package lockfiles and use reproducible installs.
10. Do not download or execute random binaries/scripts from untrusted sources.
11. If dependency safety is uncertain, stop and report the concern instead of silently proceeding.

---

## 7. Scope Rules

1. Follow the approved PRD and `SCOPE_GUARD.md`.
2. Do not add features just because they are technically interesting.
3. Do not introduce paid cloud services, paid APIs, mainnet deployment, real cryptocurrency, or unnecessary third-party infrastructure.
4. Do not expand the MVP into a generic university ERP.
5. Do not add mobile apps, OCR, arbitrary document formats, or unrelated blockchain features without approval.
6. When a useful idea is outside the current phase, record it as a future item instead of implementing it immediately.

---

## 8. Antigravity Implementation Rules

1. Before substantial work, read:
   - `AGENTS.md`
   - `PROJECT_MEMORY.md`
   - `PRD.md`
   - `SCOPE_GUARD.md`
   - `PHASES.md`
   - the relevant technical specification
   - `TODO.md`
2. Inspect existing code before creating or replacing files.
3. Do not rewrite unrelated working code.
4. Before major changes, state the intended implementation approach.
5. Implement one coherent scope at a time.
6. Run relevant tests, builds, linting, or validation after changes.
7. Never claim that a test, build, deployment, or verification succeeded unless it was actually performed.
8. Update `TODO.md`, `PROJECT_MEMORY.md`, or `CHANGELOG.md` when a meaningful project state/decision changes.
9. If requirements conflict, follow this priority:
   **Human instruction > locked project rules/specifications > current phase > existing implementation > agent suggestion.**
10. If an instruction is ambiguous and could materially affect architecture, security, data integrity, or scope, stop and ask rather than guessing.

---

## 9. Git Rules

1. Keep commits focused and understandable.
2. Do not commit secrets, private keys, `.env` files containing secrets, real certificates, or real student data.
3. Use `.gitignore` for generated/local-only files such as storage contents and local environment files.
4. Do not delete Git history or perform destructive repository operations without explicit approval.
5. Review the diff before considering a substantial task complete.

---

## 10. Quality Rules

1. Prefer clear, maintainable code over clever code.
2. Keep security-sensitive logic explicit and easy to audit.
3. Handle loading, empty, success, failure, and transaction-pending states where relevant.
4. Return consistent API errors.
5. Do not hide failures behind generic success messages.
6. Keep public verification understandable to a non-technical verifier.
7. The certificate UI should look like an academic/institutional system, not a cryptocurrency/NFT dashboard.

---

## 11. Demo Integrity Rules

1. The demo must demonstrate an actual blockchain-backed issuance flow.
2. The demo should show the relationship between:
   **certificate PDF → SHA-256 hash → blockchain record → QR/public verification**.
3. A tampered PDF should fail exact hash verification.
4. A revoked certificate should report its revoked status.
5. The demo must use safe dummy data.
6. Never fabricate blockchain transaction hashes, confirmation states, or verification results.

---

## 12. When in Doubt

**Do not guess when guessing could affect security, blockchain integrity, RBAC, certificate correctness, dependencies, or project scope.**

Stop, explain the uncertainty, and ask for approval/clarification.
