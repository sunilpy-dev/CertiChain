# CertiChain — Blockchain Specification

## 1. Network & Blockchain Environment

- **Development Network:** Hardhat Local Ethereum Node (Chain ID: `31337`, RPC: `http://127.0.0.1:8545`)
- **Smart Contract Language:** Solidity `0.8.28` + OpenZeppelin Contracts `5.x` (`Ownable`)
- **Client Web3 Provider:** MetaMask Browser Extension with `ethers.js` (v6)

---

## 2. Smart Contract Architecture (`CertiChain.sol`)

The `CertiChain.sol` smart contract acts as an immutable, tamper-evident registry for academic certificate proof and lifecycle statuses.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

contract CertiChain is Ownable {
    enum Status { NOT_FOUND, ISSUED, REVOKED }

    struct CertificateRecord {
        string certificateId;
        bytes32 certificateHash;
        address issuerWallet;
        uint256 issuedAt;
        uint256 revokedAt;
        Status status;
    }

    mapping(string => CertificateRecord) private certificates;
    mapping(address => bool) public authorizedIssuers;

    event CertificateIssued(string indexed certificateId, bytes32 certificateHash, address indexed issuer, uint256 timestamp);
    event CertificateRevoked(string indexed certificateId, address indexed revoker, uint256 timestamp);
    event IssuerAuthorized(address indexed issuer);
    event IssuerRevoked(address indexed issuer);

    // Operations:
    // - authorizeIssuer(address issuer)
    // - revokeIssuer(address issuer)
    // - issueCertificate(string calldata certificateId, bytes32 certificateHash)
    // - revokeCertificate(string calldata certificateId)
    // - getCertificate(string calldata certificateId) returns (CertificateRecord memory)
    // - isCertificateValid(string calldata certificateId, bytes32 expectedHash) returns (bool, Status)
}
```

---

## 3. On-Chain State Model

### Stored On-Chain:
1. `certificateId` (string): Public certificate identifier (`CERT-YYYY-NNNNNN`).
2. `certificateHash` (bytes32): Cryptographic SHA-256 binary hash digest of the finalized PDF.
3. `issuerWallet` (address): EVM address of the authorized institutional Registrar.
4. `issuedAt` (uint256): Unix block timestamp of on-chain issuance.
5. `revokedAt` (uint256): Unix block timestamp of on-chain revocation (0 if active).
6. `status` (enum): `ISSUED` (1) or `REVOKED` (2).

### Strictly Off-Chain:
- PDF document files, student personal data, CGPA, courses, passwords, JWTs, and off-chain revocation reasons are **never** stored on the blockchain.

---

## 4. Issuer Authorization & MetaMask Security

### A. Smart Contract Role Enforcement
- Only addresses explicitly authorized (`authorizedIssuers[msg.sender] == true` or contract `owner()`) can invoke `issueCertificate` or `revokeCertificate`.
- All unauthorized callers are reverted with `UnauthorizedIssuer()`.

### B. Pre-Transaction MetaMask Issuer-Wallet Gating
- CertiChain frontend inspects the institution's registered issuer address (`institutions.wallet_address`).
- Before sending any gas transaction, it queries the connected MetaMask address.
- If the connected wallet does not match the institutional address, a dedicated `WalletMismatchModal` blocks the action and halts the transaction before invoking MetaMask.

### C. Backend Independent Transaction Verification
- The backend never trusts client-supplied transaction hashes blindly.
- Upon receiving a confirmation callback, `blockchainService.verifyCertificateIssuance` queries the Ethereum RPC node, inspects the receipt (`status === 1`), confirms the emitted log events, verifies the on-chain hash matches the stored SHA-256 digest, and confirms the `issuerWallet` matches the institutional registry.

---

## 5. Architectural Invariant

- **Zero Smart Contract Modifications:** The `CertiChain.sol` contract and its deployed bytecode remain locked. All multi-tenant scoping, academic consistency rules, and replacement certificate lifecycle gating are enforced in the application and database layer without redeploying the contract.
