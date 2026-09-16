# CertiChain — Certificate Specification

## 1. Primary Certificate

MVP certificate type:

**B.E. Degree Certificate**

The design should permit future certificate types.

## 2. Certificate ID

Format:

`CERT-YYYY-NNNNNN`

Example:

`CERT-2026-000001`

Requirements:
- globally unique,
- generated server-side,
- immutable after creation,
- safe to expose publicly.

## 3. Certificate Fields

The standardized certificate contains:

- Certificate ID
- Student Name
- Roll Number
- Course
- Department
- Graduation Year
- CGPA and/or Grade
- Institution Name
- Issuing Authority
- Issue Date
- QR Code
- Verification instruction

## 4. Snapshot Rule

When a certificate is generated, the certificate fields become issuance snapshots.

Later changes to a student profile must not silently change the issued certificate.

## 5. PDF Generation

Library: `pdf-lib` or another approved maintained library if a documented compatibility reason requires it.

The generated PDF must:
- be readable,
- have a stable standardized layout,
- contain all mandatory fields,
- contain the QR code,
- contain the Certificate ID,
- be saved using the controlled storage key.

## 6. QR Payload

The QR must contain a verification URL or equivalent identifier.

Example:

`/verify/CERT-2026-000001`

The QR must not contain unnecessary personal information or the entire certificate.

## 7. Hashing Rule

After the PDF is fully finalized:

`PDF bytes → SHA-256 → 64-character hexadecimal hash`

The hash stored in the database must match the hash registered on-chain.

Do not hash a temporary PDF and then modify the PDF afterward.

The correct sequence is:

`Finalize PDF → Save bytes → Hash exact bytes → Register hash`

## 8. Integrity Verification

### Hash-level check

Uploaded PDF hash equals official blockchain hash:

`MATCH → exact PDF bytes verified`

Uploaded PDF hash differs:

`MISMATCH → exact PDF changed`

### Field-level check

For the CertiChain-generated standardized PDF, extract known fields and compare with issuance snapshots.

This can provide a human-readable explanation of a mismatch.

Example:

```text
CGPA
Official: 8.65
Uploaded: 10.00
Result: MISMATCH
```

Field-level comparison is supplementary. The cryptographic hash comparison remains the authoritative exact-document integrity check.

## 9. Unsupported Documents

MVP does not support:
- OCR,
- scanned certificate interpretation,
- JPG,
- PNG,
- arbitrary third-party certificate templates.

## 10. Certificate Status

Application-visible certificate states:

- APPROVED
- ISSUING
- ISSUED
- REVOKED

Request workflow states are defined separately in `DATABASE_SCHEMA.md` and `PRD.md`.

Public verification should translate `ISSUED` into a clear user-facing valid/issued result and `REVOKED` into a revoked result.

## 11. Certificate Download

Only authorized users can access protected certificate files.

Public verification should not expose the raw PDF automatically unless the product explicitly provides a controlled public download route.

## 12. Visual Design

The certificate should resemble an official academic certificate, not an NFT/crypto collectible.

Use `DESIGN.md` as the UI direction and keep certificate content consistent with `PRD.md`.
