# CertiChain

> **Multi-Tenant Blockchain-Based Academic Certificate Issuance, Verification & Lifecycle Management Platform**

CertiChain is a secure, decentralized academic credential management platform designed to eliminate credential fraud, streamline institutional review workflows, and provide instantaneous public cryptographic verification.

By combining multi-tenant relational data models in PostgreSQL, off-chain A4 landscape diploma generation with SHA-256 binary digests, and an immutable Ethereum-compatible smart contract settlement layer, CertiChain ensures academic credentials remain tamper-evident, verifiable, and strictly auditable throughout their complete lifecycle.

---

## 1. Project Overview

Traditional digital academic credential verification often relies on centralized databases or manual institutional verification, making it vulnerable to record manipulation, forged PDFs, and communication latency.

CertiChain addresses these challenges through a zero-trust hybrid architecture:
- **Off-Chain Operational State:** Comprehensive relational workflows, multi-tenant RBAC, student profile management, and append-only audit logging in PostgreSQL.
- **Cryptographic Document Fingerprinting:** Off-chain high-resolution PDF diploma generation with embedded Registrar signatures and QR codes, hashed using SHA-256 binary serialization.
- **On-Chain Settlement & Proofs:** Immutable Ethereum smart contract (`CertiChain.sol`) registering cryptographic document digests, issuer wallet addresses, block timestamps, and lifecycle statuses (`ISSUED`, `REVOKED`).
- **Decentralized Verification:** Instantaneous unauthenticated verification through QR code routing, Certificate ID lookups, and deep forensic PDF binary inspection.

---

## 2. Core Features

- **Multi-Tenant RBAC & Department Scoping:** Enforces 4 distinct authenticated roles (`PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `DEPARTMENT_OFFICER`, `STUDENT`) with strict institutional and departmental data isolation.
- **Two-Stage Academic Verification & Approval:** Department Officers evaluate and verify academic candidate eligibility; Registrars execute institutional approval and on-chain issuance.
- **Authoritative Academic Timeline Derivation:** Automatically derives academic cohort timelines from graduation year (`cohort_start_year = graduation_year - 4`) for 4-year degree programs, preventing contradictory records.
- **Academic Record Correction Workflow:** A dedicated 3-stage correction pipeline (`PENDING_VERIFICATION` → `DEPARTMENT_VERIFIED` → `APPROVED`) enabling verified profile updates with atomic database transactions and before/after audit trails.
- **Replacement Certificate Lifecycle Gating:** Enforces strict sequential replacement lifecycle rules (`OLD CERTIFICATE ISSUED` → `CORRECTION APPROVED` → `REPLACEMENT REQUEST` → `OLD CERTIFICATE REVOKED` → `NEW CERTIFICATE ISSUED`), preventing conflicting active certificates on-chain (`409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`).
- **Cryptographic PDF Engine & Embedded Signature:** Generates standardized A4 landscape diplomas with classical typography, vector seals, embedded Registrar script signatures, QR codes, and exact SHA-256 byte-level digests.
- **Zero-Trust Public Verification:** Instant unauthenticated QR code / Certificate ID lookup cross-referencing PostgreSQL records against live on-chain smart contract state via JSON-RPC.
- **Forensic PDF Inspector:** Deep binary parser that decompresses Flate streams, resolves font `/ToUnicode` CMaps, extracts rendered text coordinates, and detects forged or modified academic metrics.
- **MetaMask Issuer-Wallet Validation:** Cross-checks the connected browser wallet against the institution's registered issuer address before gas execution, with dedicated mismatch handling.
- **Append-Only Audit Logging:** Records immutable security, administrative, and state transition event trails with client IP addresses and structured metadata.

---

## 3. Core Workflows & Lifecycles

### A. Certificate Request Lifecycle

```text
Student Request
      ↓
PENDING_VERIFICATION ──── (Department Officer Rejects) ───► REJECTED (Terminal)
      ↓
DEPARTMENT_VERIFIED  ──── (Registrar Rejects) ────────────► REJECTED (Terminal)
      ↓
APPROVED (Registrar Approval & PDF Generation with Signature)
      ↓
ISSUING (MetaMask Transaction Broadcast)
      ↓
ISSUED (Confirmed on Blockchain & Settled in Database)
      ↓
Public Verification (Valid Certificate)
```

---

### B. Academic Correction Lifecycle

```text
Student Submits Correction
      ↓
PENDING_VERIFICATION ──── (Department Officer Rejects) ───► REJECTED (Terminal)
      ↓
DEPARTMENT_VERIFIED  ──── (Registrar Rejects) ────────────► REJECTED (Terminal)
      ↓
Registrar Approval (APPROVED)
      ↓
Atomic Database Update:
  ├── student_profiles (Roll Number, Course, Admission Year, Graduation Year, CGPA, Grade)
  ├── users (Full Legal Name)
  └── audit_logs (ACADEMIC_CORRECTION_APPROVED + STUDENT_ACADEMIC_RECORD_UPDATED)
```

---

### C. Replacement Certificate Lifecycle

```text
Old Certificate (Status: ISSUED)
      ↓
Academic Correction Approved (Authoritative Records Updated)
      ↓
Replacement Certificate Requested & Approved
      ↓
[Gating Rule: Backend blocks issuance until prior certificate is revoked]
      ↓
Old Certificate Revoked on Blockchain (Status: REVOKED)
      ↓
New Replacement Certificate Issued on Blockchain (Status: ISSUED)
```

---

## 4. System Architecture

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

## 5. Technology Stack

### Frontend (`Client/`)
- **Framework:** React 19, Vite
- **Styling & UI:** Tailwind CSS v4, Lucide React
- **Web3 Integration:** ethers.js (v6)

### Backend (`Server/`)
- **Runtime & Server:** Node.js, Express.js
- **Database Driver:** pg (node-postgres) with connection pooling
- **Authentication & Security:** bcryptjs (10 salt rounds), jsonwebtoken (JWT)
- **Document Processing:** pdf-lib, qrcode, multer, zlib (Flate decompression)
- **Cryptography:** Node.js native `crypto` module (SHA-256)

### Database (`Database/`)
- **Database Engine:** PostgreSQL 14+ with relational foreign keys and UUID primary keys

### Blockchain (`Blockchain/`)
- **Smart Contract Language:** Solidity `0.8.28`
- **Security Standards:** OpenZeppelin Contracts `5.x` (`Ownable`)
- **Development Framework:** Hardhat

---

## 6. Security Overview

- **Authoritative Backend Security:** Role verification, institutional scoping (`institution_id`), and departmental boundaries (`department_id`) are enforced on every backend route. Frontend UI gating is strictly for user experience.
- **Private Key Sovereignty:** Private keys never touch CertiChain servers, environment variables, or databases. Signing is handled exclusively in the user's browser via MetaMask.
- **Deterministic Hashing:** SHA-256 binary hash digests are computed across the serialized PDF bytes only **after** the Registrar signature and QR code are embedded.
- **Immutable Certificate Snapshots:** Generating or correcting records never mutates historical certificate records, PDF binaries, or on-chain digests.
- **No Concurrent Active Certificates:** Attempting to issue a replacement certificate while a prior certificate is active (`ISSUED`) is rejected with `409 PREVIOUS_CERTIFICATE_REVOCATION_REQUIRED`.
- **Zero-Trust Public Lookup:** Public verification sanitizes all outputs, exposing only authorized verification metadata while preventing PII or credential leakage.

---

## 7. Project Structure

```text
CertiChain/
├── Blockchain/              # Solidity contracts, Hardhat configuration & blockchain tests
│   ├── contracts/           # CertiChain.sol smart contract
│   ├── scripts/             # Deployment scripts (deploy.js)
│   ├── test/                # Hardhat contract test suite
│   ├── hardhat.config.js    # Hardhat network configuration
│   └── package.json
│
├── Client/                  # React 19 frontend application
│   ├── public/              # Static public assets
│   ├── src/                 # React components, pages, portals, services
│   │   ├── components/      # Role portals, verification views, modals
│   │   ├── services/        # API client & Web3 wallet bridge
│   │   ├── config/          # Blockchain & contract address config
│   │   └── context/         # Toast and notification contexts
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── Server/                  # Node.js + Express backend API server
│   ├── src/                 # Application source code
│   │   ├── config/          # Database & environment configurations
│   │   ├── controllers/     # Route controllers
│   │   ├── middleware/      # Authentication, RBAC & error handlers
│   │   ├── repositories/    # PostgreSQL data access layer
│   │   ├── routes/          # REST API route endpoints
│   │   ├── services/        # Business logic, PDF generator & blockchain verifier
│   │   └── server.js        # Express server entry point
│   ├── storage/             # Off-chain PDF storage directory
│   ├── test/                # 13 backend integration test suites (232 tests)
│   └── package.json
│
├── Database/                # PostgreSQL schema definitions and seed data
│   ├── schema.sql           # Complete relational database DDL schema
│   ├── seed.sql             # Safe academic seed dataset for testing
│   └── README.md
│
├── .gitignore               # Git ignore rules protecting secrets & artifacts
└── README.md                # Root project documentation
```

---

## 8. Local Setup & Execution Guide

### Prerequisites
- **Node.js:** v20.x or higher
- **PostgreSQL:** v14.x or higher
- **MetaMask:** Browser extension installed

---

### Step 1: Clone Repository & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/sunilpy-dev/CertiChain.git
cd CertiChain

# Install Blockchain dependencies
cd Blockchain && npm install

# Install Server dependencies
cd ../Server && npm install

# Install Client dependencies
cd ../Client && npm install

# Return to root directory
cd ..
```

---

### Step 2: Database Setup

Ensure PostgreSQL is running locally:

```bash
# Create database
psql -U postgres -c "CREATE DATABASE certichain;"

# Apply DDL Schema
psql -U postgres -d certichain -f Database/schema.sql

# Seed initial development data
psql -U postgres -d certichain -f Database/seed.sql
```

---

### Step 3: Configure Environment Variables

Create environment configuration files from the provided examples:

```bash
# Server configuration
cp Server/.env.example Server/.env
```

Edit `Server/.env` with your PostgreSQL database credentials and JWT secret:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=certichain
DB_USER=postgres
DB_PASSWORD=your_postgres_password_here

JWT_SECRET=your_secure_jwt_secret_min_32_characters_here
JWT_EXPIRES_IN=24h

BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=your_contract_deployed_address

STORAGE_DIR=storage/certificates
```

---

### Step 4: Start Local Blockchain & Deploy Contract

```bash
# Terminal 1: Start Hardhat local node
cd Blockchain
npx hardhat node

# Terminal 2: Deploy CertiChain smart contract
cd Blockchain
npx hardhat run scripts/deploy.js --network localhost
```

---

### Step 5: Start Backend API Server

```bash
# Terminal 3: Start Node.js backend
cd Server
npm run dev
```

---

### Step 6: Start Frontend Application

```bash
# Terminal 4: Start React client
cd Client
npm run dev
```

The application will be accessible at `http://localhost:5173`.

---

## 9. Development Seed Accounts

All default seeded development accounts use the password: `Password@123`

> **Note:** Integration tests may use separate fixture passwords (such as `Password123!`) for temporary test-created accounts; these are isolated test fixtures and are not the default seeded development credentials.

| Role | Email Address | Assigned Scope | Default Password |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin@certichain.local` | Global System Administration | `Password@123` |
| **Institution Admin (Registrar)** | `registrar@nit.local` | National Institute of Technology | `Password@123` |
| **Department Officer** | `officer.cse@nit.local` | Computer Science & Engineering (NIT) | `Password@123` |
| **Department Officer** | `officer.ece@nit.local` | Electronics & Communication (NIT) | `Password@123` |
| **Student** | `aarav.kumar@student.nit.local` | Computer Science & Engineering (NIT) | `Password@123` |

---

## 10. Automated Testing & Verification

```bash
# 1. Run Smart Contract Test Suite (Blockchain Layer)
cd Blockchain
npx hardhat test

# 2. Run Backend Integration Test Suite (13 Suites / 232 Tests)
cd ../Server
npm test

# 3. Verify Client Production Build
cd ../Client
npm run build
```

---

## 👨‍💻 Team

Final Year Project Team

- **Ahmed Ansari**  
🎓 Engineering Student | 💻 Technical Game Dev Enthusiast | ⚛️ Quantum ML Explorer  
📫 Connect: [GitHub Profile](https://github.com/PlatinumManX)

- Sarthak
- Sunil
- Yash

---

## License

This project is developed as an academic engineering project for verifiable digital credentials.
