# CertiChain

> **Multi-Tenant Blockchain-Based Academic Certificate Issuance, Verification & Lifecycle Management Platform**

CertiChain is an enterprise-grade, zero-trust academic credential platform designed to eliminate credential fraud, streamline institutional review workflows, and provide instantaneous public cryptographic verification. 

By combining multi-tenant relational data models in PostgreSQL, off-chain A4 diploma generation with SHA-256 binary hashing, and an immutable Ethereum-compatible smart contract settlement layer, CertiChain ensures that degrees are tamper-evident, cryptographically verifiable, and auditable throughout their lifecycle.

---

## Key Features & Highlights

- **Multi-Tenant RBAC & Department Scoping:** Strict 4-tier role separation (`PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, `STUDENT`) with institutional and departmental data isolation.
- **Two-Stage Academic Verification & Approval:** Department Officers verify candidate eligibility; Registrars execute institutional approval and on-chain issuance.
- **Authoritative Academic Timeline Derivation:** Derives cohort timelines strictly from graduation year (`cohort_start_year = graduation_year - 4`) for 4-year engineering programs.
- **Academic Record Correction Workflow:** Dedicated 3-stage correction pipeline (`PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED` → `APPROVED`) with atomic PostgreSQL mutations and before/after audit trails.
- **Replacement Certificate Lifecycle Gating:** Enforces strict sequential lifecycle (`OLD CERTIFICATE ISSUED` → `CORRECTION APPROVED` → `REPLACEMENT REQUEST` → `OLD CERTIFICATE REVOKED` → `NEW CERTIFICATE ISSUED`), preventing conflicting active certificates on-chain (`409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`).
- **Cryptographic PDF Engine & Embedded Signature:** Generates high-resolution vector PDF diplomas with embedded Registrar script signatures, QR codes, and deterministic SHA-256 byte-level digests.
- **Zero-Trust Public Verification:** Instant unauthenticated QR code / Certificate ID lookup comparing database records directly against live smart contract state via JSON-RPC.
- **Forensic PDF Inspector:** Deep binary parser that decompresses Flate streams, resolves font `/ToUnicode` CMaps, extracts rendered text coordinates, and detects forged academic metrics.
- **MetaMask Issuer-Wallet Safety Gating:** Cross-checks the connected browser wallet against the institution's registered issuer address before gas execution, with dedicated mismatch handling.

---

## System Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                          React 19 Frontend Client                      │
│     Student Portal | Officer Portal | Registrar Portal | Admin Portal  │
│                   Public Verification | PDF Inspector                  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS / JSON & Multipart
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        Node.js + Express Backend                       │
│    - Multi-Tenant RBAC & Scoping       - Transactional DB Mutations    │
│    - PDF Generator & Signer Engine     - SHA-256 Binary Hasher         │
│    - On-Chain Receipt Verifier         - Append-Only Audit Logging     │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │ SQL                            │ JSON-RPC
                    ▼                                ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│         PostgreSQL Database          │  │   Hardhat Local Blockchain   │
│  - Tenants, Departments, Users       │  │   CertiChain.sol Contract    │
│  - Immutable Certificate Snapshots   │  │   Proof / Status Mapping     │
│  - Request & Correction Lifecycles   │  │   Authorized Issuer Guard    │
└──────────────────────────────────────┘  └──────────────┬───────────────┘
                                                         │
                                                     MetaMask
                                                         │
                                              Authorized Issuer Wallet
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Lucide React, ethers.js v6 |
| **Backend** | Node.js, Express, pg (PostgreSQL driver), bcryptjs, jsonwebtoken, pdf-lib, qrcode |
| **Database** | PostgreSQL 14+ with relational foreign keys, unique constraints, and audit logs |
| **Blockchain** | Solidity 0.8.28, Hardhat, OpenZeppelin Contracts 5.x (`Ownable`) |
| **Testing** | Node.js Test Runner (`node --test`), Hardhat Test Suite, Vite Build |

---

## Core Lifecycles & Workflows

### 1. Certificate Request Lifecycle
```text
STUDENT REQUEST ──► PENDING_VERIFICATION ──► DEPARTMENT_VERIFIED ──► APPROVED ──► ISSUING ──► ISSUED
                          │                         │
                          ▼                         ▼
                       REJECTED                  REJECTED
```

### 2. Academic Correction Lifecycle
```text
STUDENT CORRECTION ──► PENDING_VERIFICATION ──► DEPARTMENT_VERIFIED ──► REGISTRAR APPROVAL (APPROVED)
                             │                         │
                             ▼                         ▼
                          REJECTED                  REJECTED
```

### 3. Replacement Certificate Lifecycle
```text
OLD CERTIFICATE (ISSUED) ──► CORRECTION APPROVED ──► REPLACEMENT REQUEST ──► OLD CERTIFICATE REVOKED ──► NEW CERTIFICATE ISSUED
```

---

## Getting Started

### Prerequisites
- **Node.js:** v20.x or higher
- **PostgreSQL:** v14.x or higher
- **MetaMask Extension:** Installed in your web browser

---

### Installation & Setup

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/sunilpy-dev/CertiChain.git
   cd CertiChain
   ```

2. **Setup PostgreSQL Database:**
   ```bash
   # Create database
   psql -U postgres -c "CREATE DATABASE certichain;"

   # Run schema & initial seed data
   psql -U postgres -d certichain -f Database/schema.sql
   psql -U postgres -d certichain -f Database/seed.sql
   ```

3. **Install Dependencies:**
   ```bash
   # Root / Blockchain
   cd Blockchain && npm install
   
   # Server
   cd ../Server && npm install
   
   # Client
   cd ../Client && npm install
   ```

4. **Configure Environment Variables:**
   - Copy `Server/.env.example` to `Server/.env` and adjust database credentials and JWT secret if needed.

5. **Start Local Blockchain Node & Deploy Contract:**
   ```bash
   # Terminal 1: Start Hardhat Node
   cd Blockchain
   npx hardhat node

   # Terminal 2: Deploy Smart Contract
   cd Blockchain
   npx hardhat run scripts/deploy.js --network localhost
   ```

6. **Start Backend Server:**
   ```bash
   # Terminal 3: Start Server
   cd Server
   npm run dev
   ```

7. **Start Frontend Application:**
   ```bash
   # Terminal 4: Start Client
   cd Client
   npm run dev
   ```

---

## Seed Accounts (Development & Demo)

All default seeded accounts use password: `Password123!`

| Role | Email | Scope / Department |
| :--- | :--- | :--- |
| **Platform Admin** | `admin@certichain.local` | Global System Administration |
| **Institution Admin (Registrar)** | `registrar@nit.local` | National Institute of Technology |
| **Department Officer** | `officer.cse@nit.local` | Computer Science & Engineering (NIT) |
| **Department Officer** | `officer.ece@nit.local` | Electronics & Communication (NIT) |
| **Student** | `aarav.kumar@student.nit.local` | Computer Science & Engineering (NIT) |

---

## Automated Verification & Testing

CertiChain is backed by a 100% automated test suite across all architectural layers:

```bash
# 1. Run Blockchain Smart Contract Tests (4 Tests)
cd Blockchain
npx hardhat test

# 2. Run Backend Integration Test Suite (13 Suites / 228 Tests)
cd ../Server
npm test

# 3. Run Client Production Build
cd ../Client
npm run build
```

---

## Documentation Index

Detailed architectural, security, database, and specification documentation is maintained in the `Docs/` directory:

- [`Docs/ARCHITECTURE.md`](Docs/ARCHITECTURE.md) — End-to-end system architecture, component lifecycles, and failure modes.
- [`Docs/API_SPEC.md`](Docs/API_SPEC.md) — Comprehensive REST API endpoint specification with error codes.
- [`Docs/DATABASE_SCHEMA.md`](Docs/DATABASE_SCHEMA.md) — Entity-relationship models, tables, columns, constraints, and audit logging.
- [`Docs/SECURITY.md`](Docs/SECURITY.md) — Multi-tenant RBAC, threat modeling, and cryptographic invariants.
- [`Docs/CERTIFICATE_SPEC.md`](Docs/CERTIFICATE_SPEC.md) — Standardized PDF visual specifications, signature embedding, and forensic analysis.
- [`Docs/BLOCKCHAIN_SPEC.md`](Docs/BLOCKCHAIN_SPEC.md) — Smart contract specifications, on-chain state, and MetaMask integration.
- [`Docs/RBAC_SPEC.md`](Docs/RBAC_SPEC.md) — Role-based access control matrix and multi-tenant scoping.
- [`Docs/TEST_PLAN.md`](Docs/TEST_PLAN.md) — Automated test suite coverage and live demonstration runbook.
- [`Docs/PROJECT_MEMORY.md`](Docs/PROJECT_MEMORY.md) — Architectural decision log (DEC-001 through DEC-031).
