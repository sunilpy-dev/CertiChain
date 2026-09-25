# CertiChain — Blockchain & Smart Contract Layer

The `Blockchain/` package contains the Ethereum-compatible smart contract (`CertiChain.sol`), Hardhat development environment, deployment scripts, and automated contract test suite for CertiChain.

---

## Smart Contract Architecture (`CertiChain.sol`)

The `CertiChain.sol` contract acts as an immutable, tamper-evident decentralized registry for academic certificate proof and lifecycle statuses.

- **Solidity Version:** `^0.8.28`
- **Security Standard:** OpenZeppelin Contracts `5.x` (`Ownable`)
- **Primary Data Model:**
  ```solidity
  struct CertificateRecord {
      string certificateId;
      bytes32 certificateHash;
      address issuerWallet;
      uint256 issuedAt;
      uint256 revokedAt;
      Status status; // NOT_FOUND (0), ISSUED (1), REVOKED (2)
  }
  ```

---

## Core Operations

1. **`authorizeIssuer(address issuer)`:** Contract owner authorizes an institutional Registrar wallet address to issue/revoke certificates.
2. **`issueCertificate(string certificateId, bytes32 certificateHash)`:** Authorized issuer wallet registers a certificate ID and its corresponding SHA-256 PDF byte digest.
3. **`revokeCertificate(string certificateId)`:** Authorized issuer wallet marks an issued certificate as revoked on-chain while preserving the original issuance proof.
4. **`getCertificate(string certificateId)`:** Public view method returning the on-chain certificate record.
5. **`isCertificateValid(string certificateId, bytes32 expectedHash)`:** Public view method verifying hash match and active `ISSUED` status.

---

## Setup & Local Blockchain

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Hardhat Node
```bash
npx hardhat node
```
This runs a local Ethereum JSON-RPC node at `http://127.0.0.1:8545` with pre-funded accounts.

### 3. Deploy Smart Contract
In a separate terminal, deploy the contract to the local network:
```bash
npx hardhat run scripts/deploy.js --network localhost
```
Note the deployed contract address (default: `your_deployed_contract_address`) and configure it in `Server/.env`.

---

## Testing

Run the automated smart contract test suite:
```bash
npx hardhat test
```
Executes 8 comprehensive smart contract tests (100% passing, 0 failures):
1. Contract owner can authorize a new issuer (`IssuerAuthorized` event emitted, `authorizedIssuers` mapping set to `true`).
2. Duplicate authorization attempts revert with `"CertiChain: Already authorized"`.
3. Non-owner accounts cannot authorize issuers (`OwnableUnauthorizedAccount` custom error).
4. Multi-tenant isolation: authorizing Institution A does not authorize Institution B.
5. Institutions cannot self-authorize.
6. Authorized issuer can issue certificates (`CertificateIssued` event emitted, record stored with status `ISSUED`).
7. Unauthorized wallets are rejected when attempting issuance (`"CertiChain: Caller is not an authorized issuer"`).
8. Authorized issuer can revoke certificates (`CertificateRevoked` event emitted, status updated to `REVOKED`, `revokedAt > 0`).

