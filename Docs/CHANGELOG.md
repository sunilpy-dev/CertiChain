# CertiChain — Changelog

## 2026-09-16 — Phase 1: Project Setup & Foundation Completed

### Added
- **Database:** Database/schema.sql (PostgreSQL 8-table relational DDL with UUID PKs, ENUMs, and indexes) and Database/seed.sql with safe dummy academic data.
- **Server:** Node.js Express architecture (Server/src/app.js, Server/src/server.js, Server/src/config/, Server/src/middleware/, Server/src/routes/health.js) with zero vulnerability audit.
- **Blockchain:** Hardhat local environment with Blockchain/contracts/CertiChain.sol (Solidity 0.8.28 + OpenZeppelin Ownable) and 4 unit tests passing.
- **Client:** React 19 + Vite 6 + Tailwind CSS v4 application shell (Client/src/App.jsx) with clean build.
- **Security & Config:** Root .gitignore, .env.example in all subprojects.

## 2026-09-15 — Foundation

### Added
- Product requirements specification.
- Scope guard.
- RBAC specification.
- Blockchain specification.
- Antigravity agent constitution.
- Persistent project memory.
- Four-day implementation phases.
- UI/UX design specification.
- Dependency and supply-chain security policy.
- Database schema, API specification, Architecture, Security, and Test plan documents.