# CertiChain — Scope Guard

## Purpose

Prevent uncontrolled feature growth during AI-assisted development.

## MVP Must Protect

The mandatory path is:

`Student Request → Department Verification → Registrar Approval → PDF Generation → SHA-256 → MetaMask → Smart Contract → Issued → QR/ID Verification → PDF Integrity Check → Revocation`

## Never Add Without Explicit Approval

- IPFS
- Cloud storage
- OCR
- Image/JPG/PNG verification
- Mobile apps
- Mainnet deployment
- Real cryptocurrency
- NFT functionality
- AI document verification
- Email/SMS infrastructure
- Complex ERP integrations
- Advanced analytics
- Unnecessary microservices
- New database technology
- New blockchain platform

## Architecture Rules

1. Do not replace blockchain with a normal database.
2. Do not remove PDF hashing.
3. Do not store PDFs on-chain.
4. Do not store private keys in the application.
5. Do not let frontend-only RBAC protect privileged actions.
6. Do not let students issue or revoke certificates.
7. Do not let Department Officers issue or revoke certificates.
8. Do not mark a certificate `ISSUED` before successful blockchain confirmation.
9. Do not silently edit issued certificate data.
10. Do not expose private student information through public verification.

## Four-Day Rule

If a proposed feature is not required for the end-to-end demonstration, defer it unless it can be added without destabilizing the core flow.

When uncertain, prefer the simplest implementation that preserves the architecture and trust model.
