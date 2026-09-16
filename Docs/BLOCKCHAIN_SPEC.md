# CertiChain — Blockchain Specification

## Network

Development network: Hardhat local Ethereum-compatible blockchain.

No mainnet or real cryptocurrency is required.

## Wallet

The authorized Institution Admin/Registrar uses MetaMask.

Private keys remain under wallet control and are never stored by CertiChain.

## On-Chain Certificate Record

The smart contract records:

- certificateId
- certificateHash
- issuerWallet
- issuedAt
- status
- revokedAt where applicable

## Certificate Status

The blockchain status model must support at minimum:

- ISSUED
- REVOKED

Application workflow statuses such as `PENDING_VERIFICATION` and `PENDING_APPROVAL` remain off-chain.

## Required Contract Operations

The contract must provide controlled operations equivalent to:

- issue/register certificate proof
- retrieve certificate proof
- revoke certificate
- retrieve certificate status

Exact Solidity function names will be finalized during implementation.

## Authorization

Only the authorized issuer wallet can issue or revoke certificates.

The contract must reject unauthorized callers.

## Events

The contract should emit events for important state changes, including:

- certificate issued
- certificate revoked

Events must include enough identifiers to correlate blockchain activity with the application certificate.

## Hash

The blockchain stores the SHA-256 hash of the finalized certificate PDF.

The PDF itself is never stored on-chain.

## Issuance Rule

Application state must not become `ISSUED` until the blockchain transaction succeeds and the required confirmation is obtained.

Transaction hash must be stored off-chain for audit/reference.

## Revocation Rule

Revocation changes blockchain status while preserving the original issuance proof.

Revocation reason is stored off-chain.
