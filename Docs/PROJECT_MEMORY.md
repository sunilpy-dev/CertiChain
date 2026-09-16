# CertiChain — Project Memory

## Project Identity

**Name:** CertiChain  
**Purpose:** Blockchain-based academic certificate issuance and verification platform.  
**Primary certificate:** B.E. Degree Certificate.  
**Implementation window:** approximately 4 days.

## Current Status

- **Previous Phase:** PHASE 0 — Foundation (Completed)
- **Completed Phase:** PHASE 1 — Project Setup & Foundation (Completed)
- **Current Phase:** PHASE 2 — Database + Backend Foundation (Ready to begin)
- **Task Status:** Setup verified across Client, Server, Blockchain, and Database tiers.

## Completed Work (Phase 0 & Phase 1)

1. **Governance & Documentation:** Established and locked all 18 specifications, PRD, RBAC, Blockchain, Security, and Architecture rules.
2. **Database Foundation (Database/):**
   - Created PostgreSQL DDL Database/schema.sql (8 tables, enums, FK relationships, indexes).
   - Created Database/seed.sql with safe dummy academic data and bcrypt hashes.
   - Created Database/README.md.
3. **Server Tier (Server/):**
   - Express server initialized with official, secure packages (express, pg, jsonwebtoken, cryptjs, pdf-lib, qrcode, multer, ethers, cors, dotenv).
   - Configured environment loader (src/config/env.js), PostgreSQL pool (src/config/db.js), centralized error handler, JWT auth/RBAC middleware, and /api/health route.
   - Verified with unit test (Server/test/health.test.js passed).
4. **Blockchain Tier (Blockchain/):**
   - Hardhat local network workspace initialized.
   - Solidity smart contract Blockchain/contracts/CertiChain.sol (Solidity 0.8.28 + OpenZeppelin 5.x Ownable) implemented with authorized issuer verification, issuance, lookup, and revocation.
   - Verified compilation (
px hardhat compile passed).
   - Verified unit tests (Blockchain/test/CertiChain.test.js: 4/4 passing).
5. **Client Tier (Client/):**
   - React 19 + Vite 6 + Tailwind CSS v4 initialized.
   - Institutional academic UI shell created (Client/src/App.jsx).
   - Verified production build (
pm run build passed with zero errors).
6. **Security & Repository Safety:**
   - Configured root .gitignore ensuring zero secrets, private keys, or generated certificate PDFs are tracked.
   - Provided .env.example in Server/, Client/, and Blockchain/.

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

PENDING_VERIFICATION → DEPARTMENT_VERIFIED → PENDING_APPROVAL → APPROVED → ISSUING → ISSUED → REVOKED

REJECTED can occur at applicable review stages.

ISSUING exists so a failed blockchain transaction is not incorrectly represented as ISSUED.

## Locked Roles

- PLATFORM_ADMIN
- INSTITUTION_ADMIN
- DEPARTMENT_OFFICER
- STUDENT
- PUBLIC_VERIFIER

## Work That Must NOT Be Repeated

- Do NOT re-initialize Client, Server, or Blockchain workspaces.
- Do NOT rewrite or modify Database/schema.sql without schema change justification.
- Do NOT change Client/ or Server/ folder names.

## Next Phase & Task

- **Next Phase:** PHASE 2 — Database + Backend Foundation
- **Next Task:** Implement backend database models, repositories, and migration runners for PostgreSQL tables.