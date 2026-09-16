# CertiChain — System Architecture

## 1. High-Level Architecture

```text
                    ┌──────────────────────┐
                    │      React UI        │
                    │  Student / Staff /   │
                    │    Verification      │
                    └──────────┬───────────┘
                               │ HTTPS/JSON
                               ▼
                    ┌──────────────────────┐
                    │   Node + Express     │
                    │ Auth / RBAC / API    │
                    │ Workflow / Services  │
                    └──────┬───────┬───────┘
                           │       │
                    SQL    │       │ ethers.js
                           ▼       ▼
                 ┌────────────┐  ┌─────────────────┐
                 │ PostgreSQL │  │ Hardhat Network │
                 │ Workflow  │  │ Solidity        │
                 │ Metadata  │  │ Certificate     │
                 │ Audit     │  │ Proof/Status    │
                 └────────────┘  └────────┬────────┘
                                          │
                                      MetaMask
                                          │
                                  Authorized Issuer
```

## 2. Major Components

### Frontend
React/Vite application.

Responsibilities:
- role-specific UI,
- authentication state,
- forms/tables,
- certificate views,
- verification interface,
- wallet connection UI.

Frontend is not trusted for authorization.

### Backend
Node.js + Express.

Responsibilities:
- authentication,
- authorization,
- business workflow,
- validation,
- certificate generation orchestration,
- file handling,
- SHA-256,
- database access,
- blockchain coordination,
- public verification API,
- audit logging.

### PostgreSQL
Stores operational/application data.

### Blockchain
Stores the independent certificate proof/status layer.

### Local File Storage
Stores generated certificate PDFs off-chain.

### MetaMask
Controls the authorized issuer wallet.

## 3. Request Flow

```text
Student
  ↓
React
  ↓
POST /certificate-requests
  ↓
Express authentication/RBAC
  ↓
PostgreSQL
```

## 4. Academic Verification Flow

```text
Department Officer
  ↓
Request
  ↓
Backend RBAC
  ↓
Validate state
  ↓
PostgreSQL update
  ↓
Audit log
```

## 5. Certificate Issuance Flow

```text
Approved Request
       ↓
Generate Certificate ID
       ↓
Create standardized PDF
       ↓
Generate QR
       ↓
Finalize PDF
       ↓
SHA-256
       ↓
Store PDF locally
       ↓
Store metadata/hash in PostgreSQL
       ↓
Registrar connects MetaMask
       ↓
Smart Contract transaction
       ↓
Wait for confirmation
       ↓
Store transaction metadata
       ↓
Certificate = ISSUED
```

## 6. Why Hashing Must Occur Before Blockchain Issuance

The hash represents exact PDF bytes.

Therefore:

`Final PDF → Hash → Blockchain`

not:

`Hash → Modify PDF → Blockchain`

Any post-hash PDF modification must invalidate the integrity proof.

## 7. Public Verification Flow

```text
QR / Certificate ID
        ↓
Public React Verification Page
        ↓
GET /api/verification/certificates/:id
        ↓
Backend
   ┌────┴────┐
   ▼         ▼
PostgreSQL Blockchain
   └────┬────┘
        ▼
Verification Result
```

The backend should compare the application record and blockchain proof and report inconsistencies rather than blindly trusting one source.

## 8. PDF Integrity Flow

```text
Verifier uploads PDF
        ↓
Backend validates file
        ↓
SHA-256
        ↓
Compare with official hash
        ↓
Optional standardized field extraction
        ↓
Integrity Result
```

## 9. Revocation Flow

```text
Registrar
   ↓
Revoke request
   ↓
Backend authorization
   ↓
MetaMask / authorized wallet
   ↓
Smart Contract
   ↓
Confirmed revoke
   ↓
PostgreSQL status + reason
   ↓
Public verification = REVOKED
```

## 10. Trust Boundaries

### Browser → Backend
Treat all client input as untrusted.

### Backend → Database
Use parameterized queries/ORM and validation.

### Backend → Blockchain
Validate certificate state, issuer wallet, hash, and transaction result.

### Uploaded PDF → Backend
Treat as untrusted input. Validate type, size, content, and parsing failures.

### MetaMask
Wallet controls signing. Backend must not possess the private key.

## 11. Failure Handling

### Database unavailable
Do not perform partial certificate issuance.

### Blockchain unavailable
Certificate remains in an appropriate non-issued state; do not claim `ISSUED`.

### Transaction rejected
Keep certificate non-issued and record the failure safely.

### PDF generation failure
Do not initiate blockchain issuance.

### Hash mismatch
Report integrity failure; do not overwrite the official hash.

### Public database/blockchain inconsistency
Flag the inconsistency rather than silently choosing a source.

## 12. Architectural Principle

PostgreSQL answers:

`What is the application's workflow and operational record?`

Blockchain answers:

`What certificate proof/status was registered by the authorized issuer?`

Local storage answers:

`Where is the actual digital certificate file?`

No single layer should be incorrectly used as a replacement for another.
