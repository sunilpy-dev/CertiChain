# CertiChain — Backend API Server

The `Server/` package is the core backend API and business logic engine for CertiChain, built with Node.js, Express, and PostgreSQL.

---

## Responsibilities & Architecture

- **Multi-Tenant Scoping & RBAC:** Enforces institutional (`institution_id`) and departmental (`department_id`) access control across all routes.
- **Workflow State Engines:** Orchestrates Certificate Request lifecycles, Academic Record Corrections, and Replacement Certificate eligibility gating.
- **Transactional Consistency:** Derives academic timeline cohorts (`cohort_start_year = graduation_year - 4`) and performs atomic profile updates upon Registrar approval.
- **Cryptographic PDF Engine:** Generates standardized A4 landscape diplomas with embedded Registrar signatures and QR codes, computing exact SHA-256 byte-level digests.
- **On-Chain Verification:** Validates mined Ethereum transaction receipts, event logs, hash matching, and issuer wallet authorization before confirming certificate state transitions.
- **Forensic PDF Inspection:** Decompresses Flate streams, parses font `/ToUnicode` CMaps, extracts rendered text coordinates, and executes dual hash + text field integrity audits.
- **Append-Only Audit Logging:** Immutable security and lifecycle tracking with Before/After metadata snapshots.

---

## Technology Stack

- **Runtime:** Node.js (v20+)
- **Web Framework:** Express.js
- **Database Driver:** `pg` (node-postgres) with connection pooling
- **Security:** `bcryptjs`, `jsonwebtoken`
- **PDF & QR Generation:** `pdf-lib`, `qrcode`, `multer`
- **Blockchain Interface:** `ethers.js` (v6)

---

## Setup & Execution

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Configuration
Copy the `.env.example` file:
```bash
cp .env.example .env
```

Configure your local environment variables in `.env`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=certichain
DB_USER=postgres
DB_PASSWORD=your_postgres_password

JWT_SECRET=your_jwt_secret_min_32_characters_here
JWT_EXPIRES_IN=24h

BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3

STORAGE_DIR=storage/certificates
```

### 3. Start Server
```bash
# Development mode (with nodemon)
npm run dev

# Production start
npm start
```
The server will run at `http://localhost:5000`.

---

## Testing

Run the complete 13-suite automated backend integration test suite:
```bash
npm test
```
Runs 228 automated tests covering authentication, RBAC, request workflows, academic corrections, PDF generation, blockchain transactions, and forensic document inspection.
