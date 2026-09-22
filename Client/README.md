# CertiChain — Frontend Client

The `Client/` package is the user-facing web application for CertiChain, built with React 19, Vite, and Tailwind CSS v4.

---

## Architecture & Portals

The client provides dedicated, role-scoped workspaces and public verification tools:

- **Student Portal:** Submit degree certificate requests, submit academic record corrections, view authoritative academic profiles, and download issued PDF certificates.
- **Department Officer Portal:** Review candidate academic eligibility for certificate requests and corrections scoped strictly to assigned academic departments.
- **Registrar Portal (`INSTITUTION_ADMIN`):** Approve verified certificate requests, generate standardized PDF diplomas with digital signatures, issue and revoke certificates on-chain using MetaMask, and approve academic record corrections.
- **Platform Admin Portal:** Onboard institutional tenants, manage institutional email domains, create academic departments, rotate issuer wallet addresses, and provision Registrars and Department Officers.
- **Public Verification View:** Unauthenticated QR code and Certificate ID verification querying live blockchain proofs.
- **Cryptographic PDF Inspector:** Drag-and-drop document integrity inspector performing deep binary Flate decompression, font `/ToUnicode` CMap parsing, and field comparison.

---

## Technology Stack

- **Framework:** React 19 + Vite
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Web3 Bridge:** ethers.js (v6) for browser MetaMask wallet connectivity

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

Default configuration:
```env
VITE_API_URL=http://localhost:5000/api
VITE_BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545
```

### 3. Start Development Server
```bash
npm run dev
```
The application will be available at `http://localhost:5173`.

### 4. Production Build
```bash
npm run build
```
Generates optimized static assets in `dist/`.
