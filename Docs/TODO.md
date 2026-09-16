# CertiChain — TODO

## Current Phase

**PHASE 3 — Authentication + RBAC**

## Completed

### PHASE 0 — Foundation
- [x] Define product concept and primary certificate type (B.E. Degree).
- [x] Define core certificate lifecycle.
- [x] Define roles and backend RBAC model.
- [x] Define on-chain proof vs off-chain storage boundaries.
- [x] Create complete documentation set.

### PHASE 1 — Project Setup
- [x] Initialize React 19 + Vite 6 + Tailwind CSS v4 in `Client/`.
- [x] Initialize Node.js + Express backend foundation in `Server/`.
- [x] Initialize Hardhat workspace + OpenZeppelin in `Blockchain/`.
- [x] Implement initial `CertiChain.sol` Solidity contract and verify tests.
- [x] Configure root `.gitignore` and `.env.example` across all tiers.

### PHASE 2 — Database + Backend Foundation
- [x] Initialize and verify active PostgreSQL database connection.
- [x] Apply `Database/schema.sql` (8 relational tables, enums, FKs, indexes).
- [x] Populate safe development seed data (`Database/seed.sql`).
- [x] Implement backend database repository layer with parameterized SQL queries (`Server/src/repositories/`).
- [x] Implement database initialization and verification scripts (`Server/src/scripts/`).
- [x] Verify database health endpoint (`database: "connected"`) and repository integration tests (10/10 tests passed).

## Next (Phase 3 — Authentication + RBAC)

- [ ] Implement password verification / hashing utility using `bcryptjs`.
- [ ] Implement JWT token generation & safe payload decoding service.
- [ ] Implement `/api/auth/register`, `/api/auth/login`, and `/api/auth/me` endpoints.
- [ ] Implement RBAC middleware verifying roles (`PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, `STUDENT`) and institution/department ownership boundaries.
- [ ] Write automated authentication and RBAC integration tests.

## Later Phases

- [ ] PHASE 4: Certificate Request Workflow
- [ ] PHASE 5: Certificate Generation (pdf-lib) + QR
- [ ] PHASE 6: Smart Contract Deployment & Verification
- [ ] PHASE 7: Blockchain Issuance Integration
- [ ] PHASE 8: Public Verification API & UI
- [ ] PHASE 9: PDF Integrity Verification (SHA-256 + Tamper Detection)
- [ ] PHASE 10: Revocation Management
- [ ] PHASE 11: UI/UX Completion
- [ ] PHASE 12: Testing + Demo Hardening
