# CertiChain — Changelog

## 2026-09-16 — Phase 2: Database + Backend Foundation Completed

### Added
- **PostgreSQL Database:** Initialized and applied `Database/schema.sql` (8 tables: `institutions`, `departments`, `users`, `student_profiles`, `certificates`, `certificate_requests`, `blockchain_transactions`, `audit_logs`) on active database `certichain`.
- **Seed Data:** Populated safe dummy development data (`Database/seed.sql`) containing institution, 3 departments, and 4 role accounts.
- **Repository Layer:** Implemented 8 database access repositories (`Server/src/repositories/`) using parameterized SQL queries with `pg`.
- **Database Scripts:** Added `Server/src/scripts/initDb.js` and `Server/src/scripts/verifyDb.js`.
- **Testing:** Added `Server/test/database.test.js` with 8 repository integration tests, updated `Server/test/health.test.js` to assert live database connectivity (10/10 tests passing).

## 2026-09-16 — Phase 1: Project Setup & Foundation Completed

### Added
- **Database:** `Database/schema.sql` and `Database/seed.sql` specification files.
- **Server:** Node.js Express architecture with health route and test suite.
- **Blockchain:** Hardhat local environment with `Blockchain/contracts/CertiChain.sol` (Solidity 0.8.28 + OpenZeppelin Ownable).
- **Client:** React 19 + Vite 6 + Tailwind CSS v4 application shell.
- **Security & Config:** Root `.gitignore`, `.env.example` in all subprojects.

## 2026-09-15 — Foundation

### Added
- Product requirements specification, architecture, security policy, and project memory.
