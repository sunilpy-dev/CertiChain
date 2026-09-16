# CertiChain — TODO

## Current Phase

**PHASE 2 — Database + Backend Foundation**

## Completed

### PHASE 0 — Foundation
- [x] Define product concept and primary certificate type (B.E. Degree).
- [x] Define core certificate lifecycle.
- [x] Define roles and backend RBAC model.
- [x] Define on-chain proof vs off-chain storage boundaries.
- [x] Create complete documentation set (PRD.md, SCOPE_GUARD.md, RBAC_SPEC.md, BLOCKCHAIN_SPEC.md, AGENTS.md, PROJECT_MEMORY.md, PHASES.md, DESIGN.md, DEPENDENCY_SECURITY.md, DATABASE_SCHEMA.md, API_SPEC.md, CERTIFICATE_SPEC.md, ARCHITECTURE.md, SECURITY.md, TEST_PLAN.md).

### PHASE 1 — Project Setup
- [x] Initialize React 19 + Vite 6 + Tailwind CSS v4 in Client/.
- [x] Initialize Node.js + Express backend foundation in Server/.
- [x] Initialize Hardhat workspace + OpenZeppelin in Blockchain/.
- [x] Implement initial CertiChain.sol Solidity contract and verify tests (4/4 passed).
- [x] Implement PostgreSQL DDL Database/schema.sql and Database/seed.sql.
- [x] Configure root .gitignore and .env.example across all tiers.
- [x] Verify builds and tests across all tiers.

## Next (Phase 2)

- [ ] Connect PostgreSQL pool to active instance and test migrations.
- [ ] Implement backend entity models / database query helpers (Institutions, Departments, Users, Student Profiles, Certificate Requests, Certificates, Blockchain Transactions, Audit Logs).
- [ ] Implement seed runner script for development.
- [ ] Prepare service layer for Phase 3 (Auth & RBAC).

## Later Phases

- [ ] PHASE 3: Authentication + RBAC
- [ ] PHASE 4: Certificate Request Workflow
- [ ] PHASE 5: Certificate Generation (pdf-lib) + QR
- [ ] PHASE 6: Smart Contract Deployment & Verification
- [ ] PHASE 7: Blockchain Issuance Integration
- [ ] PHASE 8: Public Verification API & UI
- [ ] PHASE 9: PDF Integrity Verification (SHA-256 + Tamper Detection)
- [ ] PHASE 10: Revocation Management
- [ ] PHASE 11: UI/UX Completion
- [ ] PHASE 12: Testing + Demo Hardening