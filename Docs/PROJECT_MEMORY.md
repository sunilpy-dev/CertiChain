# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

Foundation documentation created.

Current work stage: pre-implementation / project setup.

## Locked Architectural Decisions

| ID | Decision |
|---|---|
| DEC-001 | PostgreSQL is the application database. |
| DEC-002 | Hardhat local Ethereum-compatible network is the MVP blockchain. |
| DEC-003 | MetaMask is used by the authorized institution issuer. |
| DEC-004 | ethers.js is used for blockchain interaction. |
| DEC-005 | Solidity + OpenZeppelin are used for the smart contract. |
| DEC-006 | Final certificate PDFs are stored on the local filesystem for MVP. |
| DEC-007 | SHA-256 is used as the certificate PDF integrity fingerprint. |
| DEC-008 | PDF files are never stored on-chain. |
| DEC-009 | QR contains a verification URL/Certificate ID. |
| DEC-010 | Public verification does not require login. |
| DEC-011 | PDF verification uses SHA-256 plus standardized field comparison where supported. |
| DEC-012 | OCR is not used. |
| DEC-013 | JPG/PNG certificate verification is not used. |
| DEC-014 | MVP primary certificate is B.E. Degree Certificate. |
| DEC-015 | Registrar/Institution Admin is the authorized certificate issuer. |
| DEC-016 | Department Officer verifies eligibility but cannot issue/revoke. |
| DEC-017 | Student cannot issue/revoke certificates. |
| DEC-018 | Issued certificates cannot be silently edited. |
| DEC-019 | Reissue/correction workflow is outside MVP. |
| DEC-020 | No paid cloud/API dependency is required for MVP. |

## Locked Certificate Lifecycle

`PENDING_VERIFICATION → DEPARTMENT_VERIFIED → PENDING_APPROVAL → APPROVED → ISSUING → ISSUED → REVOKED`

`REJECTED` can occur at applicable review stages.

`ISSUING` exists so a failed blockchain transaction is not incorrectly represented as `ISSUED`.

## Locked Roles

- PLATFORM_ADMIN
- INSTITUTION_ADMIN
- DEPARTMENT_OFFICER
- STUDENT
- PUBLIC_VERIFIER

## On-Chain Data

At minimum:

- certificateId
- certificateHash
- issuerWallet
- issuedAt
- status
- relevant revocation timestamp/status data

## Off-Chain Data

- users
- institutions
- departments
- student profiles
- academic information
- certificate requests
- certificate metadata
- storage references
- blockchain transaction metadata
- audit logs

## Security Principles

- No private keys in source/database.
- Backend-enforced RBAC.
- No sensitive unnecessary data on-chain.
- Dependency supply-chain security is mandatory.
- Use verified official package/repository sources.
- Prefer stable, maintained, secure versions.
- Stop and report suspicious dependencies.

## Current Documents

- `PRD.md`
- `SCOPE_GUARD.md`
- `RBAC_SPEC.md`
- `BLOCKCHAIN_SPEC.md`
- `AGENTS.md`
- `PROJECT_MEMORY.md`
- `PHASES.md`
- `DESIGN.md`
- `DEPENDENCY_SECURITY.md`
- `TODO.md`
- `CHANGELOG.md`

## Change Policy

When a locked decision changes, assign a new decision ID or update the existing decision explicitly, explain the reason, and record the date/change in `CHANGELOG.md`.

Do not silently rewrite history.
